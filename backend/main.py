import json
import time
import urllib.parse
import urllib.request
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
WIKI_CACHE = DATA_DIR / "wiki_cache.json"
WIKI_MAX_AGE_S = 7 * 86400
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

app = FastAPI(title="Interactive Globe API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["GET"],
    allow_headers=["*"],
)
app.add_middleware(GZipMiddleware, minimum_size=1000)


def load_json(path: Path, required: bool):
    if not path.exists():
        if required:
            raise HTTPException(503, f"{path.name} not found. Run seed_data.py first.")
        return {}
    return json.loads(path.read_text(encoding="utf-8"))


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
    while i + 2 < len(lines) + 1:
        if i + 2 >= len(lines):
            break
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
            with urllib.request.urlopen(req, timeout=45) as resp:
                text = resp.read().decode("utf-8", errors="replace")
        except Exception as e:
            print(f"UYARI: CelesTrak {query} alinamadi: {e}")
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


@app.get("/api/satellites")
def satellites() -> list[dict]:
    cache_fresh = (
        TLE_CACHE.exists()
        and time.time() - TLE_CACHE.stat().st_mtime < TLE_MAX_AGE_S
    )
    if not cache_fresh:
        try:
            sats = fetch_tles_from_celestrak()
            if sats:
                merged = sats
                if TLE_CACHE.exists():
                    try:
                        old_sats = json.loads(TLE_CACHE.read_text(encoding="utf-8"))
                        names = {s["name"] for s in sats}
                        merged = sats + [s for s in old_sats if s["name"] not in names]
                    except json.JSONDecodeError:
                        pass
                TLE_CACHE.write_text(json.dumps(merged), encoding="utf-8")
        except Exception as e:
            print(f"UYARI: TLE guncellemesi basarisiz: {e}")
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


@app.get("/api/table")
def country_table() -> list[dict]:
    """Ulke bazli sayisal tablo — veri penceresi ve disa aktarim icin."""
    import re

    countries = load_json(COUNTRIES_FILE, required=True)
    series = load_json(SERIES_FILE, required=False)
    extra = load_json(EXTRA_FILE, required=False)

    def latest(code: str, key: str):
        vals = series.get(code, {}).get(key)
        return vals[-1][1] if vals else None

    def latest_year(code: str, key: str):
        vals = series.get(code, {}).get(key)
        return vals[-1][0] if vals else None

    rows = []
    for code, d in countries.items():
        ex = extra.get(code, {})
        pop = latest(code, "population") or d.get("population") or None
        area = d.get("area_km2") or None
        gdp = latest(code, "gdp")
        mil = latest(code, "military")

        sat_payloads = sat_active = None
        space = ex.get("space", {})
        m = re.match(r"(\d+)\s*\(aktif:\s*(\d+)\)", space.get("Yörüngedeki yükler", ""))
        if m:
            sat_payloads, sat_active = int(m.group(1)), int(m.group(2))

        rows.append(
            {
                "code": code,
                "name": ex.get("overrides", {}).get("name_tr") or d.get("name", ""),
                "name_en": d.get("name", ""),
                "region": d.get("region", ""),
                "capital": (d.get("capital") or [None])[0],
                "population": pop,
                "population_year": latest_year(code, "population"),
                "area_km2": area,
                "density": (pop / area) if pop and area else None,
                "gdp": gdp,
                "gdp_per_capita": (gdp / pop) if gdp and pop else None,
                "inflation": latest(code, "inflation"),
                "military": mil,
                "military_pct_gdp": (mil / gdp * 100) if mil and gdp else None,
                "military_per_capita": (mil / pop) if mil and pop else None,
                "satellites": sat_payloads,
                "satellites_active": sat_active,
                "latlng": d.get("latlng"),
            }
        )
    rows.sort(key=lambda r: r["name"])
    return rows


@app.get("/api/metrics")
def metrics() -> dict:
    countries = load_json(COUNTRIES_FILE, required=True)
    series = load_json(SERIES_FILE, required=False)

    def latest(code: str, key: str):
        vals = series.get(code, {}).get(key)
        return vals[-1][1] if vals else None

    out = {}
    for code, d in countries.items():
        out[code] = {
            "area_km2": d.get("area_km2") or 0,
            "population": latest(code, "population") or d.get("population") or 0,
            "gdp": latest(code, "gdp") or 0,
            "military": latest(code, "military") or 0,
        }
    return out


@app.get("/api/wiki/{iso_code}")
def wiki_summary(iso_code: str) -> dict:
    countries = load_json(COUNTRIES_FILE, required=True)
    extra = load_json(EXTRA_FILE, required=False)
    code = ISO_ALIASES.get(iso_code.strip().upper(), iso_code.strip().upper())
    data = countries.get(code)
    if data is None:
        raise HTTPException(404, f"No data for ISO code '{code}'.")
    title = extra.get(code, {}).get("overrides", {}).get("name_tr") or data["name"]

    cache = {}
    if WIKI_CACHE.exists():
        try:
            cache = json.loads(WIKI_CACHE.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            cache = {}
    entry = cache.get(code)
    if entry and time.time() - entry.get("ts", 0) < WIKI_MAX_AGE_S:
        return {k: entry[k] for k in ("title", "extract", "url")}

    api_url = (
        "https://tr.wikipedia.org/api/rest_v1/page/summary/"
        + urllib.parse.quote(title.replace(" ", "_"))
    )
    try:
        req = urllib.request.Request(
            api_url, headers={"User-Agent": "globe-app/1.0", "Accept": "application/json"}
        )
        with urllib.request.urlopen(req, timeout=15) as resp:
            j = json.loads(resp.read().decode("utf-8"))
        extract = j.get("extract", "")
        page_url = (
            j.get("content_urls", {}).get("desktop", {}).get("page")
            or f"https://tr.wikipedia.org/wiki/{urllib.parse.quote(title)}"
        )
        if not extract:
            raise ValueError("empty extract")
    except Exception:
        if entry:
            return {k: entry[k] for k in ("title", "extract", "url")}
        raise HTTPException(404, "Wikipedia ozeti bulunamadi.")

    cache[code] = {
        "title": j.get("title", title),
        "extract": extract,
        "url": page_url,
        "ts": time.time(),
    }
    try:
        WIKI_CACHE.write_text(json.dumps(cache, ensure_ascii=False), encoding="utf-8")
    except OSError:
        pass
    return {k: cache[code][k] for k in ("title", "extract", "url")}


app.mount("/", StaticFiles(directory=FRONTEND_DIR, html=True), name="frontend")
