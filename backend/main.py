import json
import re
import threading
import time
import urllib.request
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

DATA_DIR = Path(__file__).parent / "data"
FRONTEND_DIR = Path(__file__).parent.parent / "frontend"
BOUNDARIES_FILE = DATA_DIR / "boundaries.geojson"
COUNTRIES_FILE = DATA_DIR / "countries.json"
EXTRA_FILE = DATA_DIR / "extra_info.json"
TLE_CACHE = DATA_DIR / "tle_cache.json"
TLE_MAX_AGE_S = 6 * 3600
SERIES_FILE = DATA_DIR / "series.json"
PLATES_FILE = DATA_DIR / "plates.geojson"
PLATE_BOUNDARIES_FILE = DATA_DIR / "plate_boundaries.geojson"
PLATE_POLES_FILE = DATA_DIR / "plate_poles.json"
SPACE_STATS_FILE = DATA_DIR / "space_stats.json"

CELESTRAK_QUERIES = [
    ("CATNR=25544", "featured"),
    ("NAME=TURKSAT", "featured"),
    ("NAME=GOKTURK", "featured"),
    ("NAME=IMECE", "featured"),
    ("GROUP=gnss", "gnss"),
    ("NAME=SENTINEL", "eo"),
    ("NAME=LANDSAT", "eo"),
    ("NAME=SPOT", "eo"),
    ("CATNR=25994", "eo"),
    ("CATNR=27424", "eo"),
]

ISO_ALIASES = {
    "KOS": "UNK",
    "SDS": "SSD",
    "SAH": "ESH",
    "PSX": "PSE",
}

REGION_OVERRIDES = {
    "TUR": "Avrupa",
}

_tle_lock = threading.Lock()
_tle_last_fail = 0.0
TLE_RETRY_AFTER_S = 10 * 60


def tle_cache_fresh() -> bool:
    return TLE_CACHE.exists() and time.time() - TLE_CACHE.stat().st_mtime < TLE_MAX_AGE_S


def refresh_tle_cache() -> None:
    """CelesTrak'ten TLE ceker ve cache'e yazar. Kilit sayesinde ayni anda tek indirme yapilir."""
    global _tle_last_fail
    with _tle_lock:
        if tle_cache_fresh() or time.time() - _tle_last_fail < TLE_RETRY_AFTER_S:
            return
        try:
            sats = fetch_tles_from_celestrak()
            if not sats:
                _tle_last_fail = time.time()
                return
            merged = sats
            if TLE_CACHE.exists():
                try:
                    old_sats = json.loads(TLE_CACHE.read_text(encoding="utf-8"))
                    names = {s["name"] for s in sats}
                    merged = sats + [s for s in old_sats if s["name"] not in names]
                except json.JSONDecodeError:
                    pass
            tmp = TLE_CACHE.with_suffix(".tmp")
            tmp.write_text(json.dumps(merged), encoding="utf-8")
            tmp.replace(TLE_CACHE)
        except Exception as e:
            _tle_last_fail = time.time()
            print(f"UYARI: TLE guncellemesi basarisiz: {e}")


def refresh_tle_in_background() -> None:
    if not _tle_lock.locked():
        threading.Thread(target=refresh_tle_cache, daemon=True).start()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Sunucu acilir acilmaz TLE'leri arka planda cek; ilk ziyaretci beklemesin.
    if not tle_cache_fresh():
        refresh_tle_in_background()
    yield


app = FastAPI(title="Interactive Globe API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["GET"],
    allow_headers=["*"],
)
app.add_middleware(GZipMiddleware, minimum_size=1000)


_json_cache: dict[Path, tuple[float, object]] = {}


def load_json(path: Path, required: bool):
    """Dosyayi bir kez parse edip bellekte tutar; dosya degisirse (mtime) yeniden okur."""
    if not path.exists():
        if required:
            raise HTTPException(503, f"{path.name} not found. Run seed_data.py first.")
        return {}
    mtime = path.stat().st_mtime
    cached = _json_cache.get(path)
    if cached and cached[0] == mtime:
        return cached[1]
    data = json.loads(path.read_text(encoding="utf-8"))
    _json_cache[path] = (mtime, data)
    return data


@app.get("/api/boundaries")
def boundaries() -> FileResponse:
    if not BOUNDARIES_FILE.exists():
        raise HTTPException(503, "boundaries.geojson not found.")
    return FileResponse(BOUNDARIES_FILE, media_type="application/geo+json")


@app.get("/api/countries")
def country_list() -> list[dict]:
    countries = load_json(COUNTRIES_FILE, required=True)
    extra = load_json(EXTRA_FILE, required=False)
    out = []
    for code, data in countries.items():
        name_tr = extra.get(code, {}).get("overrides", {}).get("name_tr")
        out.append(
            {
                "code": code,
                "name": name_tr or data["name"],
                "name_en": data["name"],
                "latlng": data.get("latlng"),
            }
        )
    out.sort(key=lambda c: c["name"])
    return out


@app.get("/api/countries/{iso_code}")
def country(iso_code: str) -> dict:
    countries = load_json(COUNTRIES_FILE, required=True)
    extra = load_json(EXTRA_FILE, required=False)

    code = iso_code.strip().upper()
    code = ISO_ALIASES.get(code, code)
    data = countries.get(code)
    if data is None:
        raise HTTPException(404, f"No data for ISO code '{code}'.")

    if code in REGION_OVERRIDES:
        data = {**data, "region": REGION_OVERRIDES[code]}

    country_extra = extra.get(code, {})
    overrides = country_extra.get("overrides", {})
    data = {**data}
    if overrides.get("population"):
        data["population"] = overrides["population"]
        data["population_year"] = overrides.get("population_year", "")
    if overrides.get("name_tr"):
        data["name_tr"] = overrides["name_tr"]
    if overrides.get("wiki_url"):
        data["wiki_url"] = overrides["wiki_url"]

    def display_name(c: str) -> str:
        return extra.get(c, {}).get("overrides", {}).get("name_tr") or countries[c]["name"]

    neighbors = [
        {"code": b, "name": display_name(b)}
        for b in data["borders"]
        if b in countries
    ]
    return {
        "iso_code": code,
        **data,
        "borders": neighbors,
        "military": country_extra.get("military"),
        "economy": country_extra.get("economy"),
        "society": country_extra.get("society"),
        "space": country_extra.get("space"),
    }


def parse_tle_text(text: str, group: str) -> list[dict]:
    lines = [ln.rstrip() for ln in text.splitlines() if ln.strip()]
    sats = []
    i = 0
    while i + 2 < len(lines):
        name, l1, l2 = lines[i], lines[i + 1], lines[i + 2]
        if l1.startswith("1 ") and l2.startswith("2 "):
            sats.append(
                {"name": name.strip(), "line1": l1, "line2": l2, "group": group}
            )
            i += 3
        else:
            i += 1
    return sats


def fetch_tles_from_celestrak() -> list[dict]:
    """Her sorgu bagimsiz: biri basarisiz olursa digerleri yine de doner."""
    sats, seen = [], set()
    for i, (query, group) in enumerate(CELESTRAK_QUERIES):
        if i:
            time.sleep(1.5)  # CelesTrak hiz sinirlamasini tetiklememek icin
        url = f"https://celestrak.org/NORAD/elements/gp.php?{query}&FORMAT=TLE"
        req = urllib.request.Request(url, headers={"User-Agent": "globe-app/1.0"})
        try:
            with urllib.request.urlopen(req, timeout=15) as resp:
                text = resp.read().decode("utf-8", errors="replace")
        except Exception as e:
            print(f"UYARI: CelesTrak {query} alinamadi: {e}")
            if not sats:
                # Ilk sorgu bile basarisizsa sunucu CelesTrak'e ulasamiyor
                # (bazi bulut IP'leri engelli); digerlerini deneyip beklemeyelim.
                break
            continue
        parsed = parse_tle_text(text, group)
        if not parsed:
            print(f"UYARI: CelesTrak {query} bos yanit dondu")
            continue
        for sat in parsed:
            if sat["name"] not in seen:
                sats.append(sat)
                seen.add(sat["name"])
        print(f"CelesTrak {query}: {len(parsed)} uydu")
    return sats


@app.get("/api/tle-sources")
def tle_sources() -> list[dict]:
    """Sunucu CelesTrak'e ulasamazsa tarayicinin dogrudan cekecegi sorgular."""
    return [{"query": q, "group": g} for q, g in CELESTRAK_QUERIES]


@app.get("/api/satellites")
def satellites() -> list[dict]:
    if not TLE_CACHE.exists():
        refresh_tle_cache()  # cache hic yoksa beklemek zorunda (arka plan indirmesi suruyorsa onu bekler)
    elif not tle_cache_fresh():
        refresh_tle_in_background()  # eski cache'i hemen don, arka planda yenile
    if not TLE_CACHE.exists():
        raise HTTPException(
            503,
            "TLE verisi alinamadi: CelesTrak'e ulasilamiyor ve yerel cache yok. "
            "Birkac dakika sonra sayfayi yenile.",
        )
    sats = json.loads(TLE_CACHE.read_text(encoding="utf-8"))
    if not sats:
        raise HTTPException(503, "TLE cache bos veya bozuk.")
    return sats


@app.get("/api/series/{iso_code}")
def country_series(iso_code: str) -> dict:
    series = load_json(SERIES_FILE, required=False)
    code = ISO_ALIASES.get(iso_code.strip().upper(), iso_code.strip().upper())
    data = series.get(code)
    if not data:
        raise HTTPException(404, f"No series for ISO code '{code}'.")
    return data


# Turetilmis seriler: (pay, payda) — yuzolcumu sabit kabul edilir
DERIVED_SERIES = {
    "density": ("population", "area_km2"),
    "military_per_capita": ("military", "population"),
}


def _series_for(key: str, code: str, s: dict, countries: dict) -> list:
    if key in DERIVED_SERIES:
        num_key, den_key = DERIVED_SERIES[key]
        num = s.get(num_key) or []
        if den_key == "area_km2":
            area = countries.get(code, {}).get("area_km2")
            return [[y, v / area] for y, v in num if area] if area else []
        den = dict(s.get(den_key) or [])
        return [[y, v / den[y]] for y, v in num if den.get(y)]
    return s.get(key) or []


@app.get("/api/indicator-series/{key}")
def indicator_series(key: str) -> dict:
    """Bir gostergenin tum ulkelerdeki yillik serisi (harita yil kaydiricisi icin).

    min_year/max_year: en kalabalik yilin en az %40'i kadar ulkenin verisi olan
    ilk ve son yil — kenarlardaki seyrek yillar kaydiriciya alinmaz.
    """
    series = load_json(SERIES_FILE, required=False)
    countries = load_json(COUNTRIES_FILE, required=True)
    data, counts = {}, {}
    for code, s in series.items():
        rows = _series_for(key, code, s, countries)
        if rows:
            data[code] = rows
            for y, _ in rows:
                counts[y] = counts.get(y, 0) + 1
    if not data:
        raise HTTPException(404, f"'{key}' icin seri yok.")
    peak = max(counts.values())
    dense = sorted(y for y, n in counts.items() if n >= 0.4 * peak)
    return {"key": key, "min_year": dense[0], "max_year": dense[-1], "data": data}


@app.get("/api/gapminder")
def gapminder() -> dict:
    """Balon grafigi icin tum ulkelerin kisi basi GSYH (PPP), yasam beklentisi
    ve nufus serileri. Seriler [[yil, deger], ...] bicimindedir."""
    series = load_json(SERIES_FILE, required=False)
    countries = load_json(COUNTRIES_FILE, required=True)
    extra = load_json(EXTRA_FILE, required=False)
    rows, years = [], set()
    for code, s in series.items():
        if not (s.get("gdp_pc_ppp") and s.get("life_expectancy") and s.get("population")):
            continue
        c = countries.get(code, {})
        row = {
            "code": code,
            "name": extra.get(code, {}).get("overrides", {}).get("name_tr") or c.get("name", code),
            "region": REGION_OVERRIDES.get(code, c.get("region", "")),
            "gdp": s["gdp_pc_ppp"],
            "life": s["life_expectancy"],
            "pop": s["population"],
        }
        years.update(y for y, _ in row["gdp"])
        rows.append(row)
    if not rows:
        raise HTTPException(503, "Gapminder serileri yok — `py seed_extra.py` calistir.")
    return {"min_year": min(years), "max_year": max(years), "countries": rows}


def _point_in_ring(lat: float, lng: float, ring: list) -> bool:
    inside = False
    n = len(ring)
    for i in range(n):
        x1, y1 = ring[i][0], ring[i][1]
        x2, y2 = ring[(i + 1) % n][0], ring[(i + 1) % n][1]
        if (y1 > lat) != (y2 > lat):
            xint = x1 + (lat - y1) * (x2 - x1) / (y2 - y1)
            if lng < xint:
                inside = not inside
    return inside


def _point_in_geometry(lat: float, lng: float, geom: dict) -> bool:
    polys = (
        [geom["coordinates"]]
        if geom["type"] == "Polygon"
        else geom["coordinates"]
    )
    for poly in polys:
        if not poly:
            continue
        if _point_in_ring(lat, lng, poly[0]):
            if not any(_point_in_ring(lat, lng, hole) for hole in poly[1:]):
                return True
    return False


@app.get("/api/plate-boundaries")
def plate_boundaries() -> FileResponse:
    if not PLATE_BOUNDARIES_FILE.exists():
        raise HTTPException(503, "plate_boundaries.geojson yok.")
    return FileResponse(PLATE_BOUNDARIES_FILE, media_type="application/geo+json")


@app.get("/api/plate")
def plate_at(lat: float, lng: float) -> dict:
    plates = load_json(PLATES_FILE, required=False)
    poles = load_json(PLATE_POLES_FILE, required=False)
    if not plates:
        raise HTTPException(503, "plates.geojson yok.")
    lng = ((lng + 540) % 360) - 180
    for f in plates.get("features", []):
        if _point_in_geometry(lat, lng, f["geometry"]):
            code = f["properties"].get("Code", "")
            pole = poles.get(code)
            return {
                "code": code,
                "name": f["properties"].get("PlateName", code),
                "pole": pole,
                "poles": poles,
            }
    raise HTTPException(404, "Bu noktada levha bulunamadi.")


@app.get("/api/space-stats")
def space_stats() -> dict:
    stats = load_json(SPACE_STATS_FILE, required=False)
    if not stats:
        raise HTTPException(
            503, "space_stats.json yok — `py seed_extra.py` calistir."
        )
    return stats


INDICATORS_FILE = DATA_DIR / "indicators.json"

# indicators.json'dan tabloya giden sayisal sutunlar
TABLE_INDICATORS = (
    "population", "gdp", "gdp_per_capita", "inflation", "unemployment",
    "military", "military_pct_gdp", "armed_forces", "life_expectancy",
    "urbanization", "internet", "literacy", "co2_per_capita",
)


@app.get("/api/table")
def country_table() -> list[dict]:
    """Ulke bazli sayisal tablo — veri penceresi, harita boyama ve siralama icin.

    Her satirda `years` alani, degerin hangi yila ait oldugunu verir
    (World Bank'ta son yil ulkeden ulkeye degisir).
    """
    countries = load_json(COUNTRIES_FILE, required=True)
    indicators = load_json(INDICATORS_FILE, required=False)
    extra = load_json(EXTRA_FILE, required=False)

    rows = []
    for code, d in countries.items():
        ex = extra.get(code, {})
        ind = indicators.get(code, {})
        row = {
            "code": code,
            "name": ex.get("overrides", {}).get("name_tr") or d.get("name", ""),
            "name_en": d.get("name", ""),
            "region": REGION_OVERRIDES.get(code, d.get("region", "")),
            "capital": (d.get("capital") or [None])[0],
            "area_km2": d.get("area_km2") or None,
            "latlng": d.get("latlng"),
        }
        years = {}
        for key in TABLE_INDICATORS:
            value, year = ind.get(key, (None, None))
            row[key] = value
            if year:
                years[key] = year
        if not row["population"] and d.get("population"):
            row["population"] = d["population"]

        pop, area, gdp, mil = row["population"], row["area_km2"], row["gdp"], row["military"]
        row["density"] = pop / area if pop and area else None
        row["military_per_capita"] = mil / pop if mil and pop else None
        if "military" in years:
            years["military_per_capita"] = years["military"]

        row["satellites"] = row["satellites_active"] = None
        m = re.match(r"(\d+)\s*\(aktif:\s*(\d+)\)", ex.get("space", {}).get("Yörüngedeki yükler", ""))
        if m:
            row["satellites"], row["satellites_active"] = int(m.group(1)), int(m.group(2))

        row["years"] = years
        rows.append(row)
    rows.sort(key=lambda r: r["name"])
    return rows


app.mount("/", StaticFiles(directory=FRONTEND_DIR, html=True), name="frontend")
