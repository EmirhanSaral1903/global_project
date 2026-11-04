"""Fetch country data from countries.dev and cache it locally.

Run once before starting the backend:
    py seed_data.py
"""
import json
import sys
import urllib.error
import urllib.request
from pathlib import Path

FIELDS = (
    "name,nativeName,alpha3Code,capital,region,subregion,population,area,"
    "borders,flags,currencies,languages,timezones,callingCodes,demonym,latlng"
)
URL = f"https://countries.dev/countries?fields={FIELDS}"
OUT = Path(__file__).parent / "data" / "countries.json"


def fetch() -> list[dict]:
    req = urllib.request.Request(
        URL,
        headers={"User-Agent": "globe-seed/1.0", "Accept": "application/json"},
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            body = resp.read().decode("utf-8", errors="replace")
    except urllib.error.HTTPError as e:
        detail = e.read().decode("utf-8", errors="replace")[:500]
        sys.exit(f"API HTTP {e.code} dondu.\nURL: {URL}\nYanit: {detail}")
    except urllib.error.URLError as e:
        sys.exit(f"Baglanti hatasi: {e.reason}\n(Internet / DNS / proxy kontrol et)")

    try:
        raw = json.loads(body)
    except json.JSONDecodeError:
        sys.exit(f"API JSON dondurmedi. Ilk 300 karakter:\n{body[:300]}")

    if not isinstance(raw, list) or not raw or not isinstance(raw[0], dict):
        sys.exit(f"Beklenmeyen yanit: {body[:300]}")
    return raw


def fmt_currencies(items: list) -> str:
    out = []
    for c in items or []:
        code = c.get("code") or ""
        symbol = c.get("symbol") or ""
        if code:
            out.append(f"{code} ({symbol})" if symbol else code)
    return ", ".join(out)


def fmt_timezones(items: list) -> str:
    items = items or []
    text = ", ".join(items[:4])
    if len(items) > 4:
        text += f" +{len(items) - 4}"
    return text


def transform(raw: list[dict]) -> dict[str, dict]:
    countries = {}
    for c in raw:
        code = c.get("alpha3Code")
        if not code:
            continue
        flags = c.get("flags") or {}
        capital = c.get("capital")
        countries[code] = {
            "name": c.get("name", ""),
            "official_name": c.get("nativeName", ""),
            "capital": [capital] if capital else [],
            "population": c.get("population") or 0,
            "area_km2": c.get("area") or 0,
            "region": c.get("region", ""),
            "subregion": c.get("subregion", ""),
            "flag_url": flags.get("svg") or flags.get("png", ""),
            "flag_alt": "",
            "borders": c.get("borders") or [],
            "currency": fmt_currencies(c.get("currencies")),
            "languages": ", ".join(
                l.get("name", "") for l in (c.get("languages") or []) if l.get("name")
            ),
            "timezones": fmt_timezones(c.get("timezones")),
            "calling_code": "+" + c["callingCodes"][0]
            if c.get("callingCodes")
            else "",
            "demonym": c.get("demonym", ""),
            "latlng": c.get("latlng") or None,
        }
    return countries


def main() -> None:
    raw = fetch()
    countries = transform(raw)
    if len(countries) < 100:
        sys.exit(f"Sadece {len(countries)} ulke geldi — veri eksik gorunuyor, dosya yazilmadi.")
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(countries, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Wrote {len(countries)} countries -> {OUT}")


if __name__ == "__main__":
    main()
