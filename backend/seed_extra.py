"""Auto-generate extra_info.json: military + economy (World Bank), space (Wikidata),
fresh population with year (World Bank) and Turkish country names (Wikidata).

Run from the backend folder:
    py seed_extra.py
"""
import json
import sys
import csv
import io
import urllib.parse
import urllib.request
from pathlib import Path

DATA_DIR = Path(__file__).parent / "data"
COUNTRIES_FILE = DATA_DIR / "countries.json"
OUT = DATA_DIR / "extra_info.json"

MILITARY_INDICATORS = {
    "MS.MIL.XPND.CD": ("Askeri harcama", "money"),
    "MS.MIL.XPND.GD.ZS": ("Harcama / GSYH", "percent"),
    "MS.MIL.TOTL.P1": ("Silahlı kuvvet personeli", "int"),
}

ECONOMY_INDICATORS = {
    "NY.GDP.MKTP.CD": ("GSYH", "money"),
    "NY.GDP.PCAP.CD": ("Kişi başı GSYH", "money_small"),
    "FP.CPI.TOTL.ZG": ("Enflasyon (TÜFE)", "percent"),
    "SL.UEM.TOTL.ZS": ("İşsizlik", "percent"),
}

SOCIETY_INDICATORS = {
    "SP.DYN.LE00.IN": ("Yaşam beklentisi", "years"),
    "SP.URB.TOTL.IN.ZS": ("Kentleşme", "percent"),
    "IT.NET.USER.ZS": ("İnternet kullanımı", "percent"),
    "SE.ADT.LITR.ZS": ("Okuryazarlık", "percent"),
    "EN.GHG.CO2.PC.CE.AR5": ("CO₂ / kişi", "tons"),
}

POPULATION_INDICATOR = "SP.POP.TOTL"

SERIES_INDICATORS = {
    "SP.POP.TOTL": "population",
    "NY.GDP.MKTP.CD": "gdp",
    "FP.CPI.TOTL.ZG": "inflation",
    "MS.MIL.XPND.CD": "military",
    "SP.DYN.LE00.IN": "life_expectancy",
    "NY.GDP.PCAP.CD": "gdp_per_capita",
    "SL.UEM.TOTL.ZS": "unemployment",
    "SP.URB.TOTL.IN.ZS": "urbanization",
    "IT.NET.USER.ZS": "internet",
    "SE.ADT.LITR.ZS": "literacy",
    "EN.GHG.CO2.PC.CE.AR5": "co2_per_capita",
    "MS.MIL.XPND.GD.ZS": "military_pct_gdp",
    "MS.MIL.TOTL.P1": "armed_forces",
    # Satin alma gucu paritesine gore, sabit 2021 uluslararasi $: yillar ve
    # ulkeler arasi karsilastirilabilir (Gapminder grafigi icin). 1990'dan itibaren.
    "NY.GDP.PCAP.PP.KD": "gdp_pc_ppp",
}
SERIES_RANGE = "1985:2035"

# Ham (sayisal) gosterge degerleri: tablo, harita boyama ve siralama icin.
INDICATORS_OUT = DATA_DIR / "indicators.json"
INDICATOR_KEYS = {
    "SP.POP.TOTL": "population",
    "NY.GDP.MKTP.CD": "gdp",
    "NY.GDP.PCAP.CD": "gdp_per_capita",
    "FP.CPI.TOTL.ZG": "inflation",
    "SL.UEM.TOTL.ZS": "unemployment",
    "MS.MIL.XPND.CD": "military",
    "MS.MIL.XPND.GD.ZS": "military_pct_gdp",
    "MS.MIL.TOTL.P1": "armed_forces",
    "SP.DYN.LE00.IN": "life_expectancy",
    "SP.URB.TOTL.IN.ZS": "urbanization",
    "IT.NET.USER.ZS": "internet",
    "SE.ADT.LITR.ZS": "literacy",
    "EN.GHG.CO2.PC.CE.AR5": "co2_per_capita",
}
SERIES_OUT = DATA_DIR / "series.json"

SATCAT_URL = "https://celestrak.org/pub/satcat.csv"

# CelesTrak SATCAT OWNER codes -> ISO 3166-1 alpha-3 (major space actors)
SATCAT_OWNER_TO_ISO = {
    "US": "USA", "CIS": "RUS", "PRC": "CHN", "UK": "GBR", "FR": "FRA",
    "GER": "DEU", "JPN": "JPN", "IND": "IND", "IT": "ITA", "CA": "CAN",
    "AUS": "AUS", "BRAZ": "BRA", "TURK": "TUR", "ISRA": "ISR", "IRAN": "IRN",
    "NKOR": "PRK", "SKOR": "KOR", "SPN": "ESP", "NETH": "NLD", "ARGN": "ARG",
    "EGYP": "EGY", "INDO": "IDN", "PAKI": "PAK", "POL": "POL", "SAFR": "ZAF",
    "SAUD": "SAU", "SING": "SGP", "SWED": "SWE", "SWTZ": "CHE", "THAI": "THA",
    "UAE": "ARE", "UKR": "UKR", "MEX": "MEX", "NOR": "NOR", "DEN": "DNK",
    "FIN": "FIN", "GREC": "GRC", "HUN": "HUN", "CZCH": "CZE", "BELA": "BLR",
    "KAZ": "KAZ", "AZER": "AZE", "CHLE": "CHL", "COL": "COL", "PERU": "PER",
    "VENZ": "VEN", "VTNM": "VNM", "MALA": "MYS", "NIG": "NGA", "MORO": "MAR",
    "BGD": "BGD", "BOL": "BOL", "ECU": "ECU", "QAT": "QAT", "KWT": "KWT",
    "BELG": "BEL", "AUST": "AUT", "POR": "PRT", "IRAQ": "IRQ", "LUXE": "LUX",
    "NZ": "NZL", "IRE": "IRL", "ROM": "ROU", "EST": "EST", "LTU": "LTU",
}

OPERATIONAL_CODES = {"+", "P", "B", "S"}

SPACE_STATS_OUT = DATA_DIR / "space_stats.json"

# CelesTrak SATCAT LAUNCH_SITE kodlari -> ad ve koordinat
LAUNCH_SITES = {
    "AFETR": ("Cape Canaveral, ABD", 28.47, -80.57),
    "AFWTR": ("Vandenberg, ABD", 34.74, -120.57),
    "WLPIS": ("Wallops Island, ABD", 37.94, -75.46),
    "KSCUT": ("Uchinoura, Japonya", 31.25, 131.08),
    "TANSC": ("Tanegashima, Japonya", 30.40, 130.97),
    "TTMTR": ("Baykonur, Kazakistan", 45.96, 63.31),
    "PKMTR": ("Plesetsk, Rusya", 62.93, 40.57),
    "SVOBO": ("Svobodny, Rusya", 51.82, 128.33),
    "VOSTO": ("Vostochny, Rusya", 51.88, 128.33),
    "KYMTR": ("Kapustin Yar, Rusya", 48.57, 46.25),
    "FRGUI": ("Kourou, Fransız Guyanası", 5.24, -52.77),
    "SRILR": ("Satish Dhawan, Hindistan", 13.73, 80.23),
    "JSC": ("Jiuquan, Çin", 40.96, 100.30),
    "TSC": ("Taiyuan, Çin", 38.85, 111.61),
    "XSC": ("Xichang, Çin", 28.25, 102.03),
    "WSC": ("Wenchang, Çin", 19.61, 110.95),
    "SEAL": ("Sea Launch (Odyssey)", 0.0, -154.0),
    "SMTS": ("Shahroud, İran", 36.20, 55.32),
    "SEM": ("Semnan, İran", 35.23, 53.95),
    "YAVNE": ("Palmachim, İsrail", 31.88, 34.68),
    "YUN": ("Sohae, Kuzey Kore", 39.66, 124.71),
    "TNSTA": ("Tonghae, Kuzey Kore", 40.86, 129.67),
    "NSC": ("Naro, Güney Kore", 34.43, 127.53),
    "ALC": ("Alcântara, Brezilya", -2.37, -44.40),
    "WOOMERA": ("Woomera, Avustralya", -30.96, 136.50),
    "HGSTR": ("Hammaguir, Cezayir", 30.90, -3.02),
    "SNMLP": ("San Marco, Kenya", -2.94, 40.21),
    "KWAJ": ("Kwajalein, Marshall Adaları", 9.05, 167.74),
    "OREN": ("Yasny, Rusya", 51.10, 59.85),
    "SUBL": ("Denizaltı fırlatma", 0.0, 0.0),
    "ERAS": ("Deniz platformu (Çin)", 34.90, 121.19),
    "RLLC": ("Mahia, Yeni Zelanda", -39.26, 177.86),
    "SPKI": ("Sriharikota (eski), Hindistan", 13.73, 80.23),
    "KODAK": ("Kodiak, ABD", 57.44, -152.34),
}


def orbit_regime(period_min, apogee_km, perigee_km):
    if period_min is None:
        return "bilinmiyor"
    if apogee_km is not None and perigee_km is not None:
        if apogee_km - perigee_km > 20000:
            return "HEO"
    if period_min < 225:
        return "LEO"
    if period_min < 1200:
        return "MEO"
    if period_min < 1800:
        return "GEO"
    return "yüksek"

SPARQL_AGENCIES = """
SELECT ?iso ?agencyLabel ?inception WHERE {
  ?agency wdt:P31/wdt:P279* wd:Q1146988 .
  ?agency wdt:P17 ?country .
  ?country wdt:P298 ?iso .
  OPTIONAL { ?agency wdt:P571 ?inception }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "tr,en". }
}
"""

SPARQL_TR_SITELINKS = """
SELECT ?iso ?article WHERE {
  ?country wdt:P298 ?iso .
  ?article schema:about ?country .
  ?article schema:isPartOf <https://tr.wikipedia.org/> .
}
"""

SPARQL_TR_NAMES = """
SELECT ?iso ?label WHERE {
  ?country wdt:P298 ?iso .
  ?country rdfs:label ?label .
  FILTER(LANG(?label) = "tr")
}
"""

CURATED = {
    "TUR": {
        "military": {
            "NATO üyeliği": "1952'den beri",
            "Yerli platformlar": "Bayraktar TB2 / Akıncı, KAAN, Altay, TCG Anadolu",
        },
        "space": {
            "Program": "Milli Uzay Programı (2021)",
            "Uydular": "Türksat serisi, Göktürk-1/2, RASAT, İMECE (2023)",
            "İlk astronot": "Alper Gezeravcı, Axiom Ax-3 (Ocak 2024)",
        },
    },
    "USA": {"space": {"Yörünge fırlatma": "Var", "İnsanlı uçuş": "Var"}},
    "RUS": {"space": {"Yörünge fırlatma": "Var", "İnsanlı uçuş": "Var"}},
    "CHN": {"space": {"Yörünge fırlatma": "Var", "İnsanlı uçuş": "Var"}},
    "IND": {"space": {"Yörünge fırlatma": "Var"}},
    "JPN": {"space": {"Yörünge fırlatma": "Var"}},
    "FRA": {"space": {"Yörünge fırlatma": "Ariane (ESA ortaklığı)"}},
    "IRN": {"space": {"Yörünge fırlatma": "Var"}},
    "ISR": {"space": {"Yörünge fırlatma": "Var"}},
    "PRK": {"space": {"Yörünge fırlatma": "Var"}},
    "KOR": {"space": {"Yörünge fırlatma": "Var"}},
}


def http_json(url: str) -> object:
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "globe-seed/1.0", "Accept": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=120) as resp:
        return json.load(resp)


def fmt_money(v: float) -> str:
    if v >= 1e12:
        return f"{v / 1e12:.2f}".replace(".", ",") + " trilyon $"
    if v >= 1e9:
        return f"{v / 1e9:.1f}".replace(".", ",") + " milyar $"
    if v >= 1e6:
        return f"{v / 1e6:.0f} milyon $"
    return f"{v:,.0f} $".replace(",", ".")


def fmt_int(v: float) -> str:
    return f"{int(v):,}".replace(",", ".")


def fmt_value(v: float, kind: str) -> str:
    if kind == "money":
        return fmt_money(v)
    if kind == "money_small":
        return fmt_int(v) + " $"
    if kind == "percent":
        return "%" + f"{v:.1f}".replace(".", ",")
    if kind == "years":
        return f"{v:.1f}".replace(".", ",") + " yıl"
    if kind == "tons":
        return f"{v:.1f}".replace(".", ",") + " t"
    return fmt_int(v)


def fetch_indicator(indicator: str, valid_codes: set) -> dict:
    url = (
        "https://api.worldbank.org/v2/country/all/indicator/"
        f"{indicator}?format=json&mrnev=1&per_page=500"
    )
    try:
        payload = http_json(url)
        if not isinstance(payload, list) or len(payload) < 2 or payload[1] is None:
            raise ValueError("beklenmeyen yanit")
    except Exception:
        return fetch_indicator_range(indicator, valid_codes)
    out = {}
    for row in payload[1]:
        code = row.get("countryiso3code")
        value = row.get("value")
        if code in valid_codes and value is not None:
            out[code] = (value, row.get("date"))
    return out


def fetch_indicator_range(indicator: str, valid_codes: set) -> dict:
    """Fallback: mrnev reddedilirse yil araligindan cekip son degeri al."""
    url = (
        "https://api.worldbank.org/v2/country/all/indicator/"
        f"{indicator}?format=json&per_page=20000&date=2010:2035"
    )
    payload = http_json(url)
    if not isinstance(payload, list) or len(payload) < 2 or payload[1] is None:
        raise ValueError("beklenmeyen yanit (range)")
    best = {}
    for row in payload[1]:
        code = row.get("countryiso3code")
        value = row.get("value")
        year = row.get("date")
        if code in valid_codes and value is not None and year and year.isdigit():
            if code not in best or int(year) > int(best[code][1]):
                best[code] = (value, year)
    return best


def build_indicators(raw: dict) -> dict:
    """{ulke: {anahtar: [deger, yil]}} — World Bank ham verisinden."""
    out = {}
    for indicator, key in INDICATOR_KEYS.items():
        for code, (value, year) in raw.get(indicator, {}).items():
            yr = int(year) if str(year).isdigit() else None
            out.setdefault(code, {})[key] = [value, yr]
    return out


def fetch_wb_sections(valid_codes: set) -> tuple[dict, dict]:
    result = {}
    raw = {}
    for section, indicators in (
        ("military", MILITARY_INDICATORS),
        ("economy", ECONOMY_INDICATORS),
        ("society", SOCIETY_INDICATORS),
    ):
        for indicator, (label, kind) in indicators.items():
            try:
                data = fetch_indicator(indicator, valid_codes)
            except Exception as e:
                print(f"UYARI: World Bank {indicator} alinamadi: {e}")
                continue
            raw[indicator] = data
            for code, (value, year) in data.items():
                result.setdefault(code, {}).setdefault(section, {})[label] = (
                    f"{fmt_value(value, kind)} ({year})"
                )
            print(f"World Bank {indicator}: ok ({len(data)} ulke)")
    try:
        pop = fetch_indicator(POPULATION_INDICATOR, valid_codes)
        raw[POPULATION_INDICATOR] = pop
        for code, (value, year) in pop.items():
            result.setdefault(code, {}).setdefault("overrides", {}).update(
                {"population": int(value), "population_year": year}
            )
        print(f"World Bank {POPULATION_INDICATOR}: ok ({len(pop)} ulke)")
    except Exception as e:
        print(f"UYARI: nufus gostergesi alinamadi: {e}")

    spend = raw.get("MS.MIL.XPND.CD", {})
    pop = raw.get(POPULATION_INDICATOR, {})
    for code in set(spend) & set(pop):
        (s_val, s_year), (p_val, _) = spend[code], pop[code]
        if p_val > 0:
            result[code]["military"]["Kişi başına harcama"] = (
                f"{fmt_int(s_val / p_val)} $ ({s_year})"
            )
    return result, raw


def fetch_satcat(valid_codes: set) -> dict:
    req = urllib.request.Request(
        SATCAT_URL, headers={"User-Agent": "globe-seed/1.0"}
    )
    try:
        with urllib.request.urlopen(req, timeout=180) as resp:
            text = resp.read().decode("utf-8", errors="replace")
    except Exception as e:
        print(f"UYARI: SATCAT alinamadi: {e}")
        return {}

    stats = {}
    global_stats = {
        "regimes": {},
        "types": {},
        "sites": {},
        "total_rows": 0,
        "in_orbit": 0,
        "decayed": 0,
    }
    for row in csv.DictReader(io.StringIO(text)):
        global_stats["total_rows"] += 1
        otype = (row.get("OBJECT_TYPE") or "?").strip() or "?"
        decayed_g = bool((row.get("DECAY_DATE") or "").strip())
        if decayed_g:
            global_stats["decayed"] += 1
        else:
            global_stats["in_orbit"] += 1
            global_stats["types"][otype] = global_stats["types"].get(otype, 0) + 1

            def _f(key):
                v = (row.get(key) or "").strip()
                try:
                    return float(v)
                except ValueError:
                    return None

            reg = orbit_regime(_f("PERIOD"), _f("APOGEE"), _f("PERIGEE"))
            global_stats["regimes"][reg] = global_stats["regimes"].get(reg, 0) + 1

        site = (row.get("LAUNCH_SITE") or "").strip()
        launch_g = (row.get("LAUNCH_DATE") or "").strip()
        if site:
            s = global_stats["sites"].setdefault(
                site, {"count": 0, "first": "", "last": ""}
            )
            s["count"] += 1
            if launch_g:
                if not s["first"] or launch_g < s["first"]:
                    s["first"] = launch_g
                if launch_g > s["last"]:
                    s["last"] = launch_g

    for row in csv.DictReader(io.StringIO(text)):
        owner = (row.get("OWNER") or "").strip()
        iso = SATCAT_OWNER_TO_ISO.get(owner)
        if iso not in valid_codes:
            continue
        st = stats.setdefault(
            iso,
            {"total": 0, "payloads": 0, "active": 0, "latest": ("", ""), "names": []},
        )
        st["total"] += 1
        if (row.get("OBJECT_TYPE") or "").strip() != "PAY":
            continue
        decayed = bool((row.get("DECAY_DATE") or "").strip())
        if decayed:
            continue
        st["payloads"] += 1
        launch = (row.get("LAUNCH_DATE") or "").strip()
        if (row.get("OPS_STATUS_CODE") or "").strip() in OPERATIONAL_CODES:
            st["active"] += 1
            st["names"].append((launch, (row.get("OBJECT_NAME") or "").strip()))
        if launch > st["latest"][1]:
            st["latest"] = ((row.get("OBJECT_NAME") or "").strip(), launch)

    sites_out = []
    for code, s in global_stats["sites"].items():
        meta = LAUNCH_SITES.get(code)
        if not meta:
            continue
        name, lat, lng = meta
        sites_out.append(
            {
                "code": code,
                "name": name,
                "lat": lat,
                "lng": lng,
                "count": s["count"],
                "first": s["first"][:4],
                "last": s["last"][:4],
            }
        )
    sites_out.sort(key=lambda x: -x["count"])
    unmatched = sorted(
        (c for c in global_stats["sites"] if c not in LAUNCH_SITES),
        key=lambda c: -global_stats["sites"][c]["count"],
    )[:8]
    SPACE_STATS_OUT.write_text(
        json.dumps(
            {
                "regimes": global_stats["regimes"],
                "types": global_stats["types"],
                "in_orbit": global_stats["in_orbit"],
                "decayed": global_stats["decayed"],
                "total_rows": global_stats["total_rows"],
                "sites": sites_out,
            },
            ensure_ascii=False,
        ),
        encoding="utf-8",
    )
    print(
        f"SATCAT istatistik: {global_stats['in_orbit']} yorungede, "
        f"{len(sites_out)} firlatma sahasi eslesti"
        + (f" (eslesmeyen kodlar: {', '.join(unmatched)})" if unmatched else "")
    )
    print(f"SATCAT: {len(stats)} ulke icin katalog verisi")
    out = {}
    for iso, st in stats.items():
        space = {
            "Yörüngedeki yükler": f"{st['payloads']} (aktif: {st['active']})",
            "Kataloglanmış nesne": fmt_int(st["total"]),
        }
        name, launch = st["latest"]
        if name:
            space["Son fırlatılan yük"] = f"{name} ({launch[:4]})"
        active_names = [n for _, n in sorted(st["names"], reverse=True) if n]
        if active_names:
            shown = active_names[:10]
            more = len(active_names) - len(shown)
            space["Aktif yükler"] = ", ".join(shown) + (f" (+{more})" if more > 0 else "")
        out[iso] = {"space": space}
    return out


def fetch_series(valid_codes: set) -> dict:
    out = {}
    for indicator, key in SERIES_INDICATORS.items():
        url = (
            "https://api.worldbank.org/v2/country/all/indicator/"
            f"{indicator}?format=json&per_page=20000&date={SERIES_RANGE}"
        )
        try:
            payload = http_json(url)
            if not isinstance(payload, list) or len(payload) < 2 or payload[1] is None:
                raise ValueError("beklenmeyen yanit")
        except Exception as e:
            print(f"UYARI: World Bank serisi {indicator} alinamadi: {e}")
            continue
        rows = 0
        for row in payload[1]:
            code = row.get("countryiso3code")
            value = row.get("value")
            year = row.get("date")
            if code in valid_codes and value is not None and year and year.isdigit():
                out.setdefault(code, {}).setdefault(key, []).append(
                    [int(year), value]
                )
                rows += 1
        print(f"World Bank serisi {indicator}: ok ({rows} satir)")
    for code in out:
        for key in out[code]:
            out[code][key].sort()
    return out


def sparql(query: str) -> list[dict]:
    url = (
        "https://query.wikidata.org/sparql?format=json&query="
        + urllib.parse.quote(query)
    )
    payload = http_json(url)
    return payload.get("results", {}).get("bindings", [])


def fetch_space_agencies(valid_codes: set) -> dict:
    try:
        bindings = sparql(SPARQL_AGENCIES)
    except Exception as e:
        print(f"UYARI: Wikidata uzay ajanslari alinamadi: {e}")
        return {}
    agencies = {}
    for b in bindings:
        code = b.get("iso", {}).get("value")
        name = b.get("agencyLabel", {}).get("value", "")
        inception = b.get("inception", {}).get("value", "")
        if code not in valid_codes or not name or name.startswith("Q"):
            continue
        year = inception[:4] if inception else ""
        entry = f"{name} ({year})" if year else name
        agencies.setdefault(code, [])
        if entry not in agencies[code] and len(agencies[code]) < 3:
            agencies[code].append(entry)
    print(f"Wikidata: {len(agencies)} ulke icin uzay ajansi bulundu")
    return {
        code: {"space": {"Uzay ajansı": ", ".join(lst)}}
        for code, lst in agencies.items()
    }


def fetch_wiki_links(valid_codes: set) -> dict:
    try:
        bindings = sparql(SPARQL_TR_SITELINKS)
    except Exception as e:
        print(f"UYARI: Wikidata trwiki baglantilari alinamadi: {e}")
        return {}
    links = {}
    for b in bindings:
        code = b.get("iso", {}).get("value")
        url = b.get("article", {}).get("value", "")
        if code not in valid_codes or "/wiki/" not in url or code in links:
            continue
        title = urllib.parse.unquote(url.split("/wiki/")[-1]).replace("_", " ")
        links[code] = {"overrides": {"wiki_url": url, "name_tr": title}}
    print(f"Wikidata: {len(links)} ulke icin trwiki makale baglantisi bulundu")
    return links


def fetch_turkish_names(valid_codes: set) -> dict:
    try:
        bindings = sparql(SPARQL_TR_NAMES)
    except Exception as e:
        print(f"UYARI: Wikidata Turkce adlar alinamadi: {e}")
        return {}
    names = {}
    for b in bindings:
        code = b.get("iso", {}).get("value")
        label = b.get("label", {}).get("value", "")
        if code in valid_codes and label and code not in names:
            names[code] = label
    print(f"Wikidata: {len(names)} ulke icin Turkce ad bulundu")
    return {code: {"overrides": {"name_tr": name}} for code, name in names.items()}


def merge(base: dict, overlay: dict) -> None:
    for code, sections in overlay.items():
        for section, fields in sections.items():
            base.setdefault(code, {}).setdefault(section, {}).update(fields)


def main() -> None:
    if not COUNTRIES_FILE.exists():
        sys.exit("countries.json yok — once `py seed_data.py` calistir.")
    valid_codes = set(json.loads(COUNTRIES_FILE.read_text(encoding="utf-8")))

    result = {}
    wb_sections, wb_raw = fetch_wb_sections(valid_codes)
    merge(result, wb_sections)
    indicators = build_indicators(wb_raw)
    if indicators:
        INDICATORS_OUT.write_text(json.dumps(indicators), encoding="utf-8")
        print(f"Wrote indicators for {len(indicators)} countries -> {INDICATORS_OUT}")
    merge(result, fetch_space_agencies(valid_codes))
    merge(result, fetch_satcat(valid_codes))
    merge(result, fetch_wiki_links(valid_codes))
    merge(result, fetch_turkish_names(valid_codes))
    merge(result, CURATED)

    if not result:
        sys.exit("Hicbir kaynaktan veri gelmedi, dosya yazilmadi.")
    OUT.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Wrote extra info for {len(result)} countries -> {OUT}")

    series = fetch_series(valid_codes)
    if series:
        SERIES_OUT.write_text(json.dumps(series), encoding="utf-8")
        print(f"Wrote series for {len(series)} countries -> {SERIES_OUT}")
    else:
        print("UYARI: seri verisi uretilemedi, series.json yazilmadi.")


if __name__ == "__main__":
    main()
