const API_BASE = "/api";
const EARTH_RADIUS_KM = 6371;
const SAT_UPDATE_MS = 250;
const TRACK_MINUTES = 45;
const FOOTPRINT_POINTS = 72;
const EXCLUDED_SATS = new Set(["TURKSAT 1B", "TURKSAT 1C", "TURKSAT 2A"]);
const DEG = Math.PI / 180;

const statusEl = document.getElementById("status");
const panel = document.getElementById("panel");
const panelBody = document.getElementById("panel-body");
const panelError = document.getElementById("panel-error");

const MU_KM3_S2 = 398600.4418;

const TR_NAMES = {
  AFG: "Afganistan", ALB: "Arnavutluk", DZA: "Cezayir", AGO: "Angola",
  ARG: "Arjantin", ARM: "Ermenistan", AUS: "Avustralya", AUT: "Avusturya",
  AZE: "Azerbaycan", BHS: "Bahamalar", BHR: "Bahreyn", BGD: "Bangladeş",
  BRB: "Barbados", BLR: "Belarus", BEL: "Belçika", BLZ: "Belize",
  BEN: "Benin", BTN: "Butan", BOL: "Bolivya", BIH: "Bosna-Hersek",
  BWA: "Botsvana", BRA: "Brezilya", BRN: "Brunei", BGR: "Bulgaristan",
  BFA: "Burkina Faso", BDI: "Burundi", KHM: "Kamboçya", CMR: "Kamerun",
  CAN: "Kanada", CPV: "Yeşil Burun Adaları", CAF: "Orta Afrika Cumhuriyeti",
  TCD: "Çad", CHL: "Şili", CHN: "Çin", COL: "Kolombiya", COM: "Komorlar",
  COG: "Kongo Cumhuriyeti", COD: "Demokratik Kongo Cumhuriyeti",
  CRI: "Kosta Rika", CIV: "Fildişi Sahili", HRV: "Hırvatistan", CUB: "Küba",
  CYP: "Kıbrıs Cumhuriyeti", CZE: "Çekya", DNK: "Danimarka", DJI: "Cibuti",
  DOM: "Dominik Cumhuriyeti", ECU: "Ekvador", EGY: "Mısır",
  SLV: "El Salvador", GNQ: "Ekvator Ginesi", ERI: "Eritre", EST: "Estonya",
  SWZ: "Esvatini", ETH: "Etiyopya", FJI: "Fiji", FIN: "Finlandiya",
  FRA: "Fransa", GAB: "Gabon", GMB: "Gambiya", GEO: "Gürcistan",
  DEU: "Almanya", GHA: "Gana", GRC: "Yunanistan", GRL: "Grönland",
  GTM: "Guatemala", GIN: "Gine", GNB: "Gine-Bissau", GUY: "Guyana",
  HTI: "Haiti", HND: "Honduras", HUN: "Macaristan", ISL: "İzlanda",
  IND: "Hindistan", IDN: "Endonezya", IRN: "İran", IRQ: "Irak",
  IRL: "İrlanda", ISR: "İsrail", ITA: "İtalya", JAM: "Jamaika",
  JPN: "Japonya", JOR: "Ürdün", KAZ: "Kazakistan", KEN: "Kenya",
  PRK: "Kuzey Kore", KOR: "Güney Kore", KWT: "Kuveyt", KGZ: "Kırgızistan",
  LAO: "Laos", LVA: "Letonya", LBN: "Lübnan", LSO: "Lesotho",
  LBR: "Liberya", LBY: "Libya", LTU: "Litvanya", LUX: "Lüksemburg",
  MKD: "Kuzey Makedonya", MDG: "Madagaskar", MWI: "Malavi",
  MYS: "Malezya", MDV: "Maldivler", MLI: "Mali", MLT: "Malta",
  MRT: "Moritanya", MUS: "Mauritius", MEX: "Meksika", MDA: "Moldova",
  MNG: "Moğolistan", MNE: "Karadağ", MAR: "Fas", MOZ: "Mozambik",
  MMR: "Myanmar", NAM: "Namibya", NPL: "Nepal", NLD: "Hollanda",
  NZL: "Yeni Zelanda", NIC: "Nikaragua", NER: "Nijer", NGA: "Nijerya",
  NOR: "Norveç", OMN: "Umman", PAK: "Pakistan", PAN: "Panama",
  PNG: "Papua Yeni Gine", PRY: "Paraguay", PER: "Peru", PHL: "Filipinler",
  POL: "Polonya", PRT: "Portekiz", QAT: "Katar", ROU: "Romanya",
  RUS: "Rusya", RWA: "Ruanda", WSM: "Samoa", STP: "São Tomé ve Príncipe",
  SAU: "Suudi Arabistan", SEN: "Senegal", SRB: "Sırbistan",
  SYC: "Seyşeller", SLE: "Sierra Leone", SGP: "Singapur",
  SVK: "Slovakya", SVN: "Slovenya", SLB: "Solomon Adaları",
  SOM: "Somali", ZAF: "Güney Afrika Cumhuriyeti", SSD: "Güney Sudan",
  ESP: "İspanya", LKA: "Sri Lanka", SDN: "Sudan", SUR: "Surinam",
  SWE: "İsveç", CHE: "İsviçre", SYR: "Suriye", TWN: "Tayvan",
  TJK: "Tacikistan", TZA: "Tanzanya", THA: "Tayland", TLS: "Doğu Timor",
  TGO: "Togo", TON: "Tonga", TTO: "Trinidad ve Tobago", TUN: "Tunus",
  TUR: "Türkiye", TKM: "Türkmenistan", UGA: "Uganda", UKR: "Ukrayna",
  ARE: "Birleşik Arap Emirlikleri", GBR: "Birleşik Krallık",
  USA: "Amerika Birleşik Devletleri", URY: "Uruguay", UZB: "Özbekistan",
  VUT: "Vanuatu", VEN: "Venezuela", VNM: "Vietnam", YEM: "Yemen",
  ZMB: "Zambiya", ZWE: "Zimbabve", PSE: "Filistin", ESH: "Batı Sahra",
  UNK: "Kosova", ATA: "Antarktika",
};

const ISO_ALIASES_F = { KOS: "UNK", SDS: "SSD", SAH: "ESH", PSX: "PSE" };

// Sensor swath widths (km) and colors for Earth-observation satellites.
// Sources: ESA Sentinel Online, USGS Landsat missions, Airbus SPOT, NASA MODIS.
const EO_SENSORS = [
  { match: /SENTINEL-1/, mission: "Sentinel-1", swathKm: 250, sensor: "SAR (IW)", color: "#f72585" },
  { match: /SENTINEL-2/, mission: "Sentinel-2", swathKm: 290, sensor: "MSI", color: "#06d6a0" },
  { match: /SENTINEL-3/, mission: "Sentinel-3", swathKm: 1270, sensor: "OLCI", color: "#4cc9f0" },
  { match: /SENTINEL-5|SENTINEL-6/, mission: "Sentinel-5P/6", swathKm: 2600, sensor: "TROPOMI", color: "#b5179e" },
  { match: /LANDSAT/, mission: "Landsat", swathKm: 185, sensor: "OLI/TIRS", color: "#ffb703" },
  { match: /SPOT/, mission: "SPOT", swathKm: 60, sensor: "NAOMI", color: "#ff8fab" },
  { match: /TERRA|AQUA/, mission: "Terra/Aqua", swathKm: 2330, sensor: "MODIS", color: "#8ecae6" },
];

const EO_DEFAULT = { mission: "Diğer EO", swathKm: 120, sensor: "—", color: "#adb5bd" };

let showSwaths = true;
const hiddenMissions = new Set();
let eoDefaultsApplied = false;
const EO_DEFAULT_ON = "Sentinel-2";

// ---------- Jeodezi ----------
// WGS84 geodesy helpers: UTM, MGRS, Vincenty, polygon area
const WGS84 = { a: 6378137.0, f: 1 / 298.257223563 };

function toUtm(lat, lng) {
  const { a, f } = WGS84;
  const e2 = f * (2 - f);
  const ep2 = e2 / (1 - e2);
  const k0 = 0.9996;
  let zone = Math.floor((lng + 180) / 6) + 1;
  // Norveç ve Svalbard istisnalari
  if (lat >= 56 && lat < 64 && lng >= 3 && lng < 12) zone = 32;
  if (lat >= 72 && lat < 84) {
    if (lng >= 0 && lng < 9) zone = 31;
    else if (lng >= 9 && lng < 21) zone = 33;
    else if (lng >= 21 && lng < 33) zone = 35;
    else if (lng >= 33 && lng < 42) zone = 37;
  }
  const lon0 = ((zone - 1) * 6 - 180 + 3) * DEG;
  const phi = lat * DEG;
  const lam = lng * DEG;
  const N = a / Math.sqrt(1 - e2 * Math.sin(phi) ** 2);
  const T = Math.tan(phi) ** 2;
  const C = ep2 * Math.cos(phi) ** 2;
  const A = Math.cos(phi) * (lam - lon0);
  const M =
    a *
    ((1 - e2 / 4 - (3 * e2 ** 2) / 64 - (5 * e2 ** 3) / 256) * phi -
      ((3 * e2) / 8 + (3 * e2 ** 2) / 32 + (45 * e2 ** 3) / 1024) *
        Math.sin(2 * phi) +
      ((15 * e2 ** 2) / 256 + (45 * e2 ** 3) / 1024) * Math.sin(4 * phi) -
      ((35 * e2 ** 3) / 3072) * Math.sin(6 * phi));
  const easting =
    k0 *
      N *
      (A +
        ((1 - T + C) * A ** 3) / 6 +
        ((5 - 18 * T + T ** 2 + 72 * C - 58 * ep2) * A ** 5) / 120) +
    500000;
  let northing =
    k0 *
    (M +
      N *
        Math.tan(phi) *
        (A ** 2 / 2 +
          ((5 - T + 9 * C + 4 * C ** 2) * A ** 4) / 24 +
          ((61 - 58 * T + T ** 2 + 600 * C - 330 * ep2) * A ** 6) / 720));
  if (lat < 0) northing += 10000000;
  const bands = "CDEFGHJKLMNPQRSTUVWX";
  const band =
    lat >= -80 && lat <= 84 ? bands[Math.floor((lat + 80) / 8)] : "";
  return { zone, band, easting, northing, hemisphere: lat >= 0 ? "N" : "S" };
}

function toMgrs(lat, lng, precision = 5) {
  const u = toUtm(lat, lng);
  const set = ((u.zone - 1) % 6) + 1;
  const colLetters = ["ABCDEFGH", "JKLMNPQR", "STUVWXYZ"][(set - 1) % 3];
  const col = Math.floor(u.easting / 100000);
  const colLetter = colLetters[col - 1];
  const rowLetters = set % 2 === 1 ? "ABCDEFGHJKLMNPQRSTUV" : "FGHJKLMNPQRSTUVABCDE";
  const row = Math.floor(u.northing / 100000) % 20;
  const rowLetter = rowLetters[row];
  const div = 10 ** (5 - precision);
  const e = String(Math.floor((u.easting % 100000) / div)).padStart(precision, "0");
  const n = String(Math.floor((u.northing % 100000) / div)).padStart(precision, "0");
  return `${u.zone}${u.band} ${colLetter}${rowLetter} ${e} ${n}`;
}

function vincenty(lat1, lon1, lat2, lon2) {
  const { a, f } = WGS84;
  const b = a * (1 - f);
  const L = (lon2 - lon1) * DEG;
  const U1 = Math.atan((1 - f) * Math.tan(lat1 * DEG));
  const U2 = Math.atan((1 - f) * Math.tan(lat2 * DEG));
  const sinU1 = Math.sin(U1), cosU1 = Math.cos(U1);
  const sinU2 = Math.sin(U2), cosU2 = Math.cos(U2);
  let lambda = L, lambdaP, iter = 0;
  let sinLambda, cosLambda, sinSigma, cosSigma, sigma, sinAlpha, cos2Alpha, cos2SigmaM, C;
  do {
    sinLambda = Math.sin(lambda);
    cosLambda = Math.cos(lambda);
    sinSigma = Math.sqrt(
      (cosU2 * sinLambda) ** 2 + (cosU1 * sinU2 - sinU1 * cosU2 * cosLambda) ** 2
    );
    if (sinSigma === 0) return { distance: 0, azimuth: 0, backAzimuth: 0 };
    cosSigma = sinU1 * sinU2 + cosU1 * cosU2 * cosLambda;
    sigma = Math.atan2(sinSigma, cosSigma);
    sinAlpha = (cosU1 * cosU2 * sinLambda) / sinSigma;
    cos2Alpha = 1 - sinAlpha ** 2;
    cos2SigmaM = cos2Alpha !== 0 ? cosSigma - (2 * sinU1 * sinU2) / cos2Alpha : 0;
    C = (f / 16) * cos2Alpha * (4 + f * (4 - 3 * cos2Alpha));
    lambdaP = lambda;
    lambda =
      L +
      (1 - C) *
        f *
        sinAlpha *
        (sigma +
          C * sinSigma * (cos2SigmaM + C * cosSigma * (-1 + 2 * cos2SigmaM ** 2)));
  } while (Math.abs(lambda - lambdaP) > 1e-12 && ++iter < 200);
  const u2 = (cos2Alpha * (a * a - b * b)) / (b * b);
  const A = 1 + (u2 / 16384) * (4096 + u2 * (-768 + u2 * (320 - 175 * u2)));
  const B = (u2 / 1024) * (256 + u2 * (-128 + u2 * (74 - 47 * u2)));
  const deltaSigma =
    B *
    sinSigma *
    (cos2SigmaM +
      (B / 4) *
        (cosSigma * (-1 + 2 * cos2SigmaM ** 2) -
          (B / 6) * cos2SigmaM * (-3 + 4 * sinSigma ** 2) * (-3 + 4 * cos2SigmaM ** 2)));
  const distance = b * A * (sigma - deltaSigma);
  const az = Math.atan2(cosU2 * sinLambda, cosU1 * sinU2 - sinU1 * cosU2 * cosLambda);
  const backAz = Math.atan2(cosU1 * sinLambda, -sinU1 * cosU2 + cosU1 * sinU2 * cosLambda);
  return {
    distance,
    azimuth: ((az / DEG) + 360) % 360,
    backAzimuth: ((backAz / DEG) + 180 + 360) % 360,
  };
}

function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371008.8;
  const dLat = (lat2 - lat1) * DEG;
  const dLon = (lon2 - lon1) * DEG;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * DEG) * Math.cos(lat2 * DEG) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function geodesicArea(points) {
  // Karney/Chamberlain-Duquette yaklasimi: kuresel fazla ile alan (m^2)
  if (points.length < 3) return 0;
  const R = 6371008.8;
  let total = 0;
  for (let i = 0; i < points.length; i++) {
    const [lat1, lon1] = points[i];
    const [lat2, lon2] = points[(i + 1) % points.length];
    total +=
      (lon2 - lon1) * DEG * (2 + Math.sin(lat1 * DEG) + Math.sin(lat2 * DEG));
  }
  return Math.abs((total * R * R) / 2);
}

const hiddenFeatured = new Set();
let measureMode = false;
let measurePoints = [];
let showPlates = false;
let showSites = false;
let platePaths = [];
let launchSites = [];
let plateInfo = null;
let plateFrame = "NNR";
let platePoles = {};

function eulerVelocity(pole, lat, lng) {
  // pole: [plat, plon, omega deg/Myr]; donus: {speed mm/yr, azimuth deg}
  const [plat, plon, omega] = pole;
  const w = (omega * DEG) / 1e6; // rad/yil
  const pl = plat * DEG;
  const pn = plon * DEG;
  const wv = [
    w * Math.cos(pl) * Math.cos(pn),
    w * Math.cos(pl) * Math.sin(pn),
    w * Math.sin(pl),
  ];
  const la = lat * DEG;
  const lo = lng * DEG;
  const r = [
    EARTH_RADIUS_KM * Math.cos(la) * Math.cos(lo),
    EARTH_RADIUS_KM * Math.cos(la) * Math.sin(lo),
    EARTH_RADIUS_KM * Math.sin(la),
  ];
  const v = [
    wv[1] * r[2] - wv[2] * r[1],
    wv[2] * r[0] - wv[0] * r[2],
    wv[0] * r[1] - wv[1] * r[0],
  ];
  const e = [-Math.sin(lo), Math.cos(lo), 0];
  const n = [
    -Math.sin(la) * Math.cos(lo),
    -Math.sin(la) * Math.sin(lo),
    Math.cos(la),
  ];
  const ve = (v[0] * e[0] + v[1] * e[1] + v[2] * e[2]) * 1e6; // mm/yil
  const vn = (v[0] * n[0] + v[1] * n[1] + v[2] * n[2]) * 1e6;
  return {
    speed: Math.hypot(ve, vn),
    azimuth: (Math.atan2(ve, vn) / DEG + 360) % 360,
  };
}

function poleToVector(pole) {
  const [plat, plon, omega] = pole;
  const pl = plat * DEG;
  const pn = plon * DEG;
  return [
    omega * Math.cos(pl) * Math.cos(pn),
    omega * Math.cos(pl) * Math.sin(pn),
    omega * Math.sin(pl),
  ];
}

function vectorToPole(v) {
  const omega = Math.hypot(v[0], v[1], v[2]);
  if (omega === 0) return [0, 0, 0];
  return [
    Math.asin(v[2] / omega) / DEG,
    Math.atan2(v[1], v[0]) / DEG,
    omega,
  ];
}

function relativePole(codeA, codeB) {
  const a = platePoles[codeA];
  const b = platePoles[codeB];
  if (!a || !b) return null;
  const va = poleToVector(a);
  const vb = poleToVector(b);
  return vectorToPole([va[0] - vb[0], va[1] - vb[1], va[2] - vb[2]]);
}

async function loadPlateBoundaries() {
  if (platePaths.length) return;
  try {
    const res = await fetch(`${API_BASE}/plate-boundaries`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const gj = await res.json();
    layerStatus(`${gj.features.length} levha sınırı çizgisi yüklendi`);
    for (const f of gj.features) {
      const coords = f.geometry.coordinates.map((c) => [c[1], c[0], 0.004]);
      for (const seg of splitAtAntimeridian(coords)) {
        platePaths.push({ coords: seg, color: "#e0aaff99" });
      }
    }
  } catch (err) {
    layerStatus(`Levha sınırları alınamadı: ${err.message}`);
    const cb = document.getElementById("plates-toggle");
    if (cb) cb.checked = false;
    showPlates = false;
  }
}

function layerStatus(msg) {
  const el = document.getElementById("layer-status");
  if (el) el.textContent = msg;
}

async function loadLaunchSites() {
  if (launchSites.length) return;
  try {
    const res = await fetch(`${API_BASE}/space-stats`);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.detail || `HTTP ${res.status}`);
    }
    const stats = await res.json();
    spaceStats = stats;
    launchSites = (stats.sites || []).map((s) => ({
      ...s,
      isSite: true,
      alt: 0.01,
    }));
    if (launchSites.length === 0) {
      layerStatus("Fırlatma sahası verisi boş — `py seed_extra.py` çalıştır.");
    } else {
      layerStatus(`${launchSites.length} fırlatma sahası yüklendi`);
    }
  } catch (err) {
    layerStatus(`Fırlatma sahaları alınamadı: ${err.message}`);
    const cb = document.getElementById("sites-toggle");
    if (cb) cb.checked = false;
    showSites = false;
  }
}

// ---- Depremler (USGS canli GeoJSON; CORS acik, tarayicidan dogrudan cekilir) ----
const USGS_FEED = (feed) =>
  `https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/${feed}.geojson`;
const QUAKE_RING_MAX_AGE_MS = 24 * 3600 * 1000;
let showQuakes = false;
let quakes = [];
let quakeFeedLoaded = null;

function quakeColor(depthKm) {
  if (depthKm < 70) return "#ff4d4d"; // sig
  if (depthKm < 300) return "#ffb020"; // orta
  return "#4dabf7"; // derin
}

function fmtAgo(ms) {
  const min = Math.round(ms / 60000);
  if (min < 60) return `${min} dk önce`;
  const h = Math.round(min / 60);
  if (h < 48) return `${h} sa önce`;
  return `${Math.round(h / 24)} gün önce`;
}

async function loadQuakes(feed) {
  if (quakeFeedLoaded === feed) return;
  layerStatus("Depremler yükleniyor…");
  try {
    const res = await fetch(USGS_FEED(feed));
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const gj = await res.json();
    quakes = gj.features
      .filter((f) => f.geometry && f.properties.mag != null)
      .map((f) => {
        const [lng, lat, depth] = f.geometry.coordinates;
        const p = f.properties;
        return {
          lat,
          lng,
          depthKm: depth,
          mag: p.mag,
          place: p.place || "—",
          time: p.time,
          url: p.url,
          tsunami: p.tsunami === 1,
          color: quakeColor(depth),
        };
      })
      .sort((a, b) => a.mag - b.mag); // buyukler en ustte cizilsin
    quakeFeedLoaded = feed;
    const biggest = quakes[quakes.length - 1];
    layerStatus(
      `${quakes.length} deprem` +
        (biggest ? ` · en büyük M${biggest.mag.toFixed(1)} ${biggest.place}` : "")
    );
  } catch (err) {
    quakes = [];
    quakeFeedLoaded = null;
    layerStatus(`Deprem verisi alınamadı: ${err.message}`);
  }
}

function renderQuakes() {
  const list = showQuakes ? quakes : [];
  globe.pointsData(list);
  // Son 24 saatteki M4.5+ depremler etrafinda yayilan halkalar
  const now = Date.now();
  globe.ringsData(
    list.filter((q) => q.mag >= 4.5 && now - q.time < QUAKE_RING_MAX_AGE_MS)
  );
}

function quakeTooltip(q) {
  const when = new Date(q.time).toLocaleString("tr-TR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
  const esc = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  return (
    `<div class="globe-tooltip quake-tooltip">` +
    `<b>M${q.mag.toFixed(1)}</b> · ${esc(q.place)}<br>` +
    `Derinlik ${fmtNum(q.depthKm, 0)} km · ${when} (${fmtAgo(Date.now() - q.time)})` +
    (q.tsunami ? `<br>⚠ Tsunami uyarısı` : "") +
    `<br><span class="quake-hint">tıkla: USGS sayfası</span></div>`
  );
}

async function fetchPlateAt(lat, lng) {
  try {
    const res = await fetch(`${API_BASE}/plate?lat=${lat}&lng=${lng}`);
    plateInfo = res.ok ? await res.json() : null;
    if (plateInfo && plateInfo.poles) platePoles = plateInfo.poles;
  } catch {
    plateInfo = null;
  }
  renderStationBox();
}

let showTracks = true;
let showFootprints = true;
let showTerminator = true;

let coverageOn = false;
let coverageCells = new Map(); // key -> {lat, lng, color, t}
let coverageLastSim = 0;
const COVERAGE_GRID_DEG = 2;
const COVERAGE_MAX_CELLS = 22000;
let coverageDirty = false;
let coverageLastPush = 0;

function eoInfo(name) {
  const n = name.toUpperCase();
  for (const s of EO_SENSORS) if (s.match.test(n)) return s;
  return EO_DEFAULT;
}

let choroplethMode = "none";
let choroColors = null;
let choroValues = null; // ulke -> ham deger (hover etiketi icin)

function polyIso(feature) {
  const iso = isoOf(feature);
  return ISO_ALIASES_F[iso] || iso;
}

function fmtCompactMoney(v) {
  if (v >= 1e12) return (v / 1e12).toFixed(1).replace(".", ",") + " tn $";
  if (v >= 1e9) return (v / 1e9).toFixed(0) + " mr $";
  if (v >= 1e6) return (v / 1e6).toFixed(0) + " mn $";
  return Math.round(v).toLocaleString("tr-TR") + " $";
}

function fmtCompactCount(v) {
  if (v >= 1e9) return (v / 1e9).toFixed(2).replace(".", ",") + " mr";
  if (v >= 1e6) return (v / 1e6).toFixed(1).replace(".", ",") + " mn";
  if (v >= 1e3) return (v / 1e3).toFixed(0) + " b";
  return Math.round(v).toString();
}

// Bir tablo sutunundaki degeri sutunun birimine gore kisa yazar
function fmtColVal(col, v) {
  if (v == null || Number.isNaN(v)) return "—";
  switch (col.fmt) {
    case "money":
      return fmtCompactMoney(v);
    case "count":
      return fmtCompactCount(v);
    case "pct":
      return "%" + fmtNum(v, 1);
    default:
      return fmtNum(v, col.digits ?? 1) + (col.unit ? ` ${col.unit}` : "");
  }
}

function mapColumns() {
  return DATA_COLUMNS.countries.filter((c) => c.scale);
}

function rampColor(t) {
  const a = [18, 49, 79];
  const b = [255, 176, 32];
  const c = a.map((av, i) => Math.round(av + (b[i] - av) * t));
  return `rgba(${c[0]}, ${c[1]}, ${c[2]}, 0.85)`;
}

// Yillik serisi olan gostergeler (yuzolcumu ve uydu sayilari icin seri yok)
const CHORO_SERIES_KEYS = new Set([
  "population", "density", "gdp", "gdp_per_capita", "inflation", "unemployment",
  "life_expectancy", "urbanization", "internet", "literacy", "co2_per_capita",
  "military", "military_pct_gdp", "military_per_capita", "armed_forces",
]);
// Secilen yilda deger yoksa en fazla bu kadar yil onceki deger kullanilir
// (okuryazarlik gibi seyrek olculen gostergeler icin); ipucunda gercek yil yazar.
const CHORO_LOOKBACK_YEARS = 5;
const CHORO_PLAY_MS = 700;

let choroYear = null; // null: her ulkenin en son degeri
let choroYears = null; // ulke -> degerin yili
const choroSeriesCache = new Map(); // key -> Promise<{min_year,max_year,data,scale}>
let choroPlayTimer = null;

function seriesValueAt(rows, year) {
  for (let i = rows.length - 1; i >= 0; i--) {
    const [y, v] = rows[i];
    if (y <= year) return year - y <= CHORO_LOOKBACK_YEARS ? [v, y] : null;
  }
  return null;
}

// Renk araligi tum yillarin degerlerinden: yil degisince renkler karsilastirilabilir kalir
function scaleFromValues(values, log) {
  const vals = values.filter((v) => v != null && (!log || v > 0)).sort((a, b) => a - b);
  if (!vals.length) return null;
  return {
    lo: vals[Math.floor(0.02 * (vals.length - 1))],
    hi: vals[Math.ceil(0.98 * (vals.length - 1))],
  };
}

function ensureIndicatorSeries(col) {
  if (!choroSeriesCache.has(col.key)) {
    const p = (async () => {
      const res = await fetch(`${API_BASE}/indicator-series/${col.key}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const d = await res.json();
      const all = [];
      for (const rows of Object.values(d.data)) for (const [y, v] of rows) if (y >= d.min_year) all.push(v);
      d.scale = scaleFromValues(all, col.scale === "log");
      return d;
    })();
    p.catch(() => choroSeriesCache.delete(col.key)); // hata: sonra tekrar denensin
    choroSeriesCache.set(col.key, p);
  }
  return choroSeriesCache.get(col.key);
}

function stopChoroPlay() {
  if (choroPlayTimer) clearInterval(choroPlayTimer);
  choroPlayTimer = null;
  document.getElementById("choro-play").textContent = "▶";
}

function setupChoroplethSelect() {
  const sel = document.getElementById("choropleth-select");
  for (const c of mapColumns()) {
    const opt = document.createElement("option");
    opt.value = c.key;
    opt.textContent = c.label;
    sel.appendChild(opt);
  }
  sel.addEventListener("change", () => applyChoropleth(sel.value));

  const slider = document.getElementById("choro-year");
  slider.addEventListener("input", () => {
    stopChoroPlay();
    choroYear = Number(slider.value);
    recolorChoropleth();
  });
  document.getElementById("choro-latest").addEventListener("click", () => {
    stopChoroPlay();
    choroYear = null;
    recolorChoropleth();
  });
  document.getElementById("choro-play").addEventListener("click", async () => {
    if (choroPlayTimer) return stopChoroPlay();
    const d = await choroSeriesFor(choroplethMode);
    if (!d) return;
    if (choroYear == null || choroYear >= d.max_year) choroYear = d.min_year;
    document.getElementById("choro-play").textContent = "❚❚";
    recolorChoropleth();
    choroPlayTimer = setInterval(() => {
      if (choroYear >= d.max_year) return stopChoroPlay();
      choroYear += 1;
      recolorChoropleth();
    }, CHORO_PLAY_MS);
  });
}

async function choroSeriesFor(key) {
  if (!CHORO_SERIES_KEYS.has(key)) return null;
  const col = mapColumns().find((c) => c.key === key);
  try {
    return await ensureIndicatorSeries(col);
  } catch {
    return null;
  }
}

async function applyChoropleth(key) {
  stopChoroPlay();
  choroplethMode = key;
  choroYear = null;
  const sel = document.getElementById("choropleth-select");
  if (sel.value !== key) sel.value = key;
  const col = mapColumns().find((c) => c.key === key);
  const timeBox = document.getElementById("choro-time");
  if (!col) {
    choroColors = choroValues = choroYears = null;
    timeBox.classList.add("hidden");
    document.getElementById("choropleth-legend").classList.add("hidden");
    document.getElementById("layer-status").textContent = "";
    globe.polygonCapColor(globe.polygonCapColor());
    return;
  }
  document.getElementById("layer-status").textContent = "Yükleniyor…";
  const [, series] = await Promise.all([ensureCountryTable(), choroSeriesFor(key)]);
  if (choroplethMode !== key) return; // bu arada baska gosterge secildi
  timeBox.classList.toggle("hidden", !series);
  if (series) {
    const slider = document.getElementById("choro-year");
    slider.min = series.min_year;
    slider.max = series.max_year;
    slider.step = 1;
  }
  await recolorChoropleth();
}

async function recolorChoropleth() {
  const key = choroplethMode;
  const col = mapColumns().find((c) => c.key === key);
  if (!col) return;
  const legend = document.getElementById("choropleth-legend");
  const status = document.getElementById("layer-status");
  const log = col.scale === "log";
  const series = await choroSeriesFor(key);
  if (choroplethMode !== key) return;

  // Degerler: secilen yil (seriden) ya da her ulkenin en son degeri (tablodan)
  const entries = [];
  if (choroYear != null && series) {
    for (const [code, rows] of Object.entries(series.data)) {
      const hit = seriesValueAt(rows, choroYear);
      if (hit && (!log || hit[0] > 0)) entries.push([code, hit[0], hit[1]]);
    }
  } else {
    for (const r of countryTable || []) {
      const v = r[key];
      if (v != null && (!log || v > 0)) entries.push([r.code, v, r.years && r.years[key]]);
    }
  }
  if (entries.length === 0) {
    choroColors = choroValues = choroYears = null;
    legend.classList.add("hidden");
    status.textContent = choroYear != null ? `${choroYear} için veri yok.` : "Bu gösterge için veri yok.";
    globe.polygonCapColor(globe.polygonCapColor());
    return;
  }
  const scale =
    (series && series.scale) || scaleFromValues(entries.map((e) => e[1]), log);
  const f = log ? Math.log : (x) => x;
  const fLo = f(scale.lo);
  const fHi = f(scale.hi);
  choroColors = {};
  choroValues = {};
  choroYears = {};
  for (const [code, v, y] of entries) {
    const t = fHi > fLo ? Math.min(1, Math.max(0, (f(v) - fLo) / (fHi - fLo))) : 0.5;
    choroColors[code] = rampColor(t);
    choroValues[code] = v;
    if (y) choroYears[code] = y;
  }
  document.getElementById("legend-min").textContent = "≤ " + fmtColVal(col, scale.lo);
  document.getElementById("legend-max").textContent = "≥ " + fmtColVal(col, scale.hi);
  document.getElementById("legend-note").textContent =
    `${col.label} · ${log ? "logaritmik" : "doğrusal"} ölçek` +
    (series ? " · renk aralığı tüm yıllarda sabit" : "");
  legend.classList.remove("hidden");

  const slider = document.getElementById("choro-year");
  if (series) slider.value = choroYear ?? series.max_year;
  document.getElementById("choro-latest").classList.toggle("active", choroYear == null);
  status.textContent =
    choroYear != null
      ? `${choroYear} · ${entries.length} ülke`
      : `Son değerler · ${entries.length} ülke (yıl ülkeye göre değişir)`;
  globe.polygonCapColor(globe.polygonCapColor());
}

function countryTooltip(d) {
  const name = d.properties.NAME;
  const col = mapColumns().find((c) => c.key === choroplethMode);
  if (!col || !choroValues) return `<span class="globe-tooltip">${name}</span>`;
  const code = polyIso(d);
  const v = choroValues[code];
  const year = choroYears && choroYears[code];
  return (
    `<span class="globe-tooltip">${name}<br><b>${col.label}:</b> ` +
    `${fmtColVal(col, v)}${v != null && year ? ` (${year})` : ""}</span>`
  );
}

const REGION_TR = {
  Africa: "Afrika",
  Americas: "Amerikalar",
  Asia: "Asya",
  Europe: "Avrupa",
  Oceania: "Okyanusya",
  Antarctic: "Antarktika",
  "Polar": "Kutup",
};

const SUBREGION_TR = {
  "Northern Africa": "Kuzey Afrika",
  "Western Africa": "Batı Afrika",
  "Eastern Africa": "Doğu Afrika",
  "Middle Africa": "Orta Afrika",
  "Southern Africa": "Güney Afrika",
  "Northern America": "Kuzey Amerika",
  "Central America": "Orta Amerika",
  "South America": "Güney Amerika",
  Caribbean: "Karayipler",
  "Central Asia": "Orta Asya",
  "Eastern Asia": "Doğu Asya",
  "South-Eastern Asia": "Güneydoğu Asya",
  "Southern Asia": "Güney Asya",
  "Western Asia": "Batı Asya",
  "Northern Europe": "Kuzey Avrupa",
  "Western Europe": "Batı Avrupa",
  "Eastern Europe": "Doğu Avrupa",
  "Southern Europe": "Güney Avrupa",
  "Central Europe": "Orta Avrupa",
  "Australia and New Zealand": "Avustralya ve Yeni Zelanda",
  Melanesia: "Melanezya",
  Micronesia: "Mikronezya",
  Polynesia: "Polinezya",
};

const CONSTELLATION_COLORS = {
  GPS: "#c77dff",
  GLONASS: "#ff5d5d",
  GALILEO: "#00bbf9",
  BEIDOU: "#fee440",
  QZSS: "#f15bb5",
  NavIC: "#ff9e00",
  GNSS: "#8d99ae",
};

let hoverD = null;
let satData = [];
let trackPaths = [];
let elevationMask = 10;
const hiddenConstellations = new Set();
let timeScale = 1;
let simTime = Date.now();
let lastTick = Date.now();
let lastTrackSim = 0;
let selectedSat = null;
let station = null;
let trackSat = false;
let passCache = null;
let sunNow = null;
const sunMarker = { isSun: true, lat: 0, lng: 0, alt: 0.06 };

function isoOf(feature) {
  const p = feature.properties;
  return p.ISO_A3 !== "-99" ? p.ISO_A3 : p.ADM0_A3;
}

const globe = Globe()(document.getElementById("globe"))
  .globeImageUrl("vendor/img/earth-blue-marble.jpg")
  .bumpImageUrl("vendor/img/earth-topology.png")
  .backgroundImageUrl("vendor/img/night-sky.png")
  .polygonAltitude((d) => (d === hoverD ? 0.04 : 0.008))
  .polygonCapColor((d) => {
    if (d === hoverD) return "rgba(255, 176, 32, 0.55)";
    const c = choroColors && choroColors[polyIso(d)];
    return c || "rgba(120, 170, 255, 0.12)";
  })
  .polygonSideColor(() => "rgba(120, 170, 255, 0.08)")
  .polygonStrokeColor(() => "rgba(180, 210, 255, 0.6)")
  .polygonsTransitionDuration(200)
  .polygonLabel(countryTooltip)
  .onPolygonHover((d) => {
    hoverD = d;
    document.body.style.cursor = d ? "pointer" : "default";
    globe
      .polygonAltitude(globe.polygonAltitude())
      .polygonCapColor(globe.polygonCapColor());
  })
  .onPolygonClick((d, ev, { lat, lng }) => {
    if (measureMode) return addMeasurePoint(lat, lng);
    showCountry(isoOf(d));
  })
  .onGlobeClick(({ lat, lng }) => {
    if (measureMode) addMeasurePoint(lat, lng);
  })
  .htmlLat("lat")
  .htmlLng("lng")
  .htmlAltitude("alt")
  .htmlElement((d) => {
    const el = document.createElement("div");
    if (d.isStation) {
      el.className = "station-marker";
      el.textContent = "▲";
      return el;
    }
    if (d.isSite) {
      el.className = "site-marker";
      el.textContent = "▮";
      el.title = `${d.name} — ${d.count} fırlatma (${d.first}–${d.last})`;
      el.addEventListener("click", (ev) => {
        ev.stopPropagation();
        setStation(d.lat, d.lng);
      });
      return el;
    }
    if (d.isSun) {
      el.className = "sun-marker";
      el.textContent = "☀";
      el.title = "Güneş alt-noktası";
      return el;
    }
    const compact = d.group === "gnss" || (d.group === "eo" && d !== selectedSat);
    el.className = compact ? "sat-marker sat-marker-gnss" : "sat-marker";
    el.innerHTML =
      compact
        ? `<span class="sat-marker-dot" style="background:${d.color}"></span>`
        : `<span class="sat-marker-dot" style="background:${d.color}"></span>` +
          `<span class="sat-marker-label" style="color:${d.color}">${d.name}</span>`;
    if (d.group === "eo") el.title = `${d.name} — ${d.eo.mission}, ${d.eo.swathKm} km`;
    if (d.group !== "gnss") {
      el.classList.add("sat-marker-clickable");
      el.addEventListener("click", (ev) => {
        ev.stopPropagation();
        showSatellite(d);
      });
    }
    return el;
  })
  .onGlobeRightClick(({ lat, lng }) => setStation(lat, lng))
  .onPolygonRightClick((d, ev, { lat, lng }) => setStation(lat, lng))
  .pathPointLat((p) => p[0])
  .pathPointLng((p) => p[1])
  .pathPointAlt((p) => p[2])
  .pathColor((d) => d.color)
  .pathStroke(1.2)
  .hexBinPointLat("lat")
  .hexBinPointLng("lng")
  .hexBinPointWeight("hits")
  .hexBinResolution(2)
  .hexMargin(0.05)
  .hexAltitude(0.002)
  .hexTopColor((d) => d.points[0].color + "aa")
  .hexSideColor((d) => d.points[0].color + "55")
  .hexBinMerge(false)
  .hexTransitionDuration(0)
  .pointLat("lat")
  .pointLng("lng")
  .pointColor("color")
  .pointAltitude((q) => 0.004 + Math.max(0, q.mag - 2) * 0.006)
  .pointRadius((q) => 0.12 + Math.max(0, q.mag - 2) * 0.12)
  .pointResolution(8)
  .pointsMerge(false)
  .pointsTransitionDuration(0)
  .pointLabel(quakeTooltip)
  .onPointClick((q) => {
    if (measureMode) return addMeasurePoint(q.lat, q.lng);
    if (q.url) window.open(q.url, "_blank", "noopener");
  })
  .ringLat("lat")
  .ringLng("lng")
  .ringColor((q) => (t) => `rgba(255, 77, 77, ${1 - t})`)
  .ringMaxRadius((q) => q.mag * 1.2)
  .ringPropagationSpeed(2)
  .ringRepeatPeriod(1400)
  .pathDashLength((d) => (d.dash ? 0.012 : 1))
  .pathDashGap((d) => (d.dash ? 0.008 : 0))
  .pathTransitionDuration(0);

globe.controls().autoRotate = true;
globe.controls().autoRotateSpeed = 0.35;
globe.controls().minDistance = 140;
globe.controls().maxDistance = 1600;

// Sol alttaki uydu listesi, katman kutusu uzadikca (durum metni, deprem secenekleri)
// onun altina binmesin: yuksekligini katman kutusunun alt kenarina gore ayarla.
function fitSatLegend() {
  const layer = document.querySelector(".layer-box");
  const legend = document.getElementById("sat-legend");
  if (!layer || !legend) return;
  const free = window.innerHeight - layer.getBoundingClientRect().bottom - 10 - 16;
  legend.style.maxHeight = `${Math.max(120, free)}px`;
}
new ResizeObserver(fitSatLegend).observe(document.querySelector(".layer-box"));

function resize() {
  globe.width(window.innerWidth).height(window.innerHeight);
  fitSatLegend();
}
window.addEventListener("resize", resize);
resize();

function localTimeFromTz(tzText) {
  if (!tzText) return null;
  const m = tzText.match(/UTC([+-])(\d{2}):(\d{2})/);
  if (!m) return tzText.startsWith("UTC") ? null : null;
  const sign = m[1] === "-" ? -1 : 1;
  const offsetMin = sign * (Number(m[2]) * 60 + Number(m[3]));
  const local = new Date(simTime + offsetMin * 60000);
  const hh = String(local.getUTCHours()).padStart(2, "0");
  const mm = String(local.getUTCMinutes()).padStart(2, "0");
  const multi = tzText.includes(",") ? ", ilk dilim" : "";
  return `${hh}:${mm} (UTC${m[1]}${m[2]}:${m[3]}${multi})`;
}

let countryList = [];

async function loadCountryList() {
  try {
    const res = await fetch(`${API_BASE}/countries`);
    countryList = res.ok ? await res.json() : [];
  } catch {
    countryList = [];
  }
}

function setupSearch() {
  const input = document.getElementById("country-search");
  const results = document.getElementById("search-results");
  if (!input || !results) return;

  const hide = () => results.classList.add("hidden");

  input.addEventListener("input", () => {
    const q = input.value.trim().toLocaleLowerCase("tr");
    if (q.length < 2) {
      hide();
      return;
    }
    const matches = countryList
      .filter(
        (c) =>
          c.name.toLocaleLowerCase("tr").includes(q) ||
          (c.name_en || "").toLowerCase().includes(q)
      )
      .slice(0, 8);
    results.innerHTML = "";
    if (matches.length === 0) {
      hide();
      return;
    }
    for (const c of matches) {
      const item = document.createElement("button");
      item.className = "search-item";
      item.textContent = c.name;
      item.addEventListener("mousedown", (ev) => {
        ev.preventDefault();
        input.value = "";
        hide();
        showCountry(c.code);
      });
      results.appendChild(item);
    }
    results.classList.remove("hidden");
  });

  input.addEventListener("blur", () => setTimeout(hide, 150));
  input.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") {
      input.value = "";
      hide();
      input.blur();
    }
    if (ev.key === "Enter") {
      const first = results.querySelector(".search-item");
      if (first) first.dispatchEvent(new MouseEvent("mousedown"));
    }
  });
}

async function loadBoundaries() {
  try {
    const res = await fetch(`${API_BASE}/boundaries`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const geojson = await res.json();
    globe.polygonsData(geojson.features);
    statusEl.textContent = `${geojson.features.length} countries`;
  } catch (err) {
    statusEl.textContent = `boundary load failed: ${err.message}`;
  }
}

function gnssConstellation(name) {
  const n = name.toUpperCase();
  if (n.includes("NAVSTAR") || n.startsWith("GPS")) return "GPS";
  if (n.includes("GLONASS") || n.includes("COSMOS")) return "GLONASS";
  if (n.includes("GALILEO") || n.includes("GSAT")) return "GALILEO";
  if (n.includes("BEIDOU")) return "BEIDOU";
  if (n.includes("QZS")) return "QZSS";
  if (n.includes("IRNSS") || n.includes("NVS")) return "NavIC";
  return "GNSS";
}

function satColor(name, group) {
  if (group === "eo") return eoInfo(name).color;
  if (group === "gnss") return CONSTELLATION_COLORS[gnssConstellation(name)];
  const n = name.toUpperCase();
  if (n.includes("ISS")) return "#ffd166";
  if (n.includes("TURKSAT")) return "#4cc9f0";
  if (n.includes("GOKTURK")) return "#80ed99";
  if (n.includes("IMECE")) return "#f4845f";
  return "#e0e0e0";
}

function satPosition(rec, date) {
  const pv = satellite.propagate(rec, date);
  if (!pv.position) return null;
  const gmst = satellite.gstime(date);
  const geo = satellite.eciToGeodetic(pv.position, gmst);
  const v = pv.velocity;
  return {
    lat: satellite.degreesLat(geo.latitude),
    lng: satellite.degreesLong(geo.longitude),
    alt: geo.height / EARTH_RADIUS_KM,
    altKm: geo.height,
    speedKmS: v ? Math.hypot(v.x, v.y, v.z) : null,
    positionEci: pv.position,
    gmst,
  };
}

function orbitalParams(rec) {
  const nRadS = rec.no / 60;
  const a = Math.cbrt(MU_KM3_S2 / (nRadS * nRadS));
  const e = rec.ecco;
  return {
    inclinationDeg: rec.inclo / DEG,
    periodMin: (2 * Math.PI) / rec.no,
    eccentricity: e,
    apogeeKm: a * (1 + e) - EARTH_RADIUS_KM,
    perigeeKm: a * (1 - e) - EARTH_RADIUS_KM,
    noradId: rec.satnum,
  };
}

function sunState(date) {
  const jd = date.getTime() / 86400000 + 2440587.5;
  const n = jd - 2451545.0;
  const L = (280.46 + 0.9856474 * n) % 360;
  const g = ((357.528 + 0.9856003 * n) % 360) * DEG;
  const lambda = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * DEG;
  const eps = (23.439 - 0.0000004 * n) * DEG;
  const alpha = Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda));
  const delta = Math.asin(Math.sin(eps) * Math.sin(lambda));
  const gmst = satellite.gstime(date);
  let lng = (alpha - gmst) / DEG;
  lng = ((lng + 540) % 360) - 180;
  return {
    lat: delta / DEG,
    lng,
    unit: {
      x: Math.cos(delta) * Math.cos(alpha),
      y: Math.cos(delta) * Math.sin(alpha),
      z: Math.sin(delta),
    },
    gmst,
  };
}

function satEclipsed(positionEci, sun) {
  const r = positionEci;
  const s = r.x * sun.unit.x + r.y * sun.unit.y + r.z * sun.unit.z;
  if (s > 0) return false;
  const dx = r.x - s * sun.unit.x;
  const dy = r.y - s * sun.unit.y;
  const dz = r.z - s * sun.unit.z;
  return Math.hypot(dx, dy, dz) < EARTH_RADIUS_KM;
}

function sunElevationAt(observerGd, sun) {
  const AU = 1.496e8;
  const eci = {
    x: sun.unit.x * AU,
    y: sun.unit.y * AU,
    z: sun.unit.z * AU,
  };
  const ecf = satellite.eciToEcf(eci, sun.gmst);
  return satellite.ecfToLookAngles(observerGd, ecf).elevation / DEG;
}

function greatCircle(lat0, lng0, radiusRad, points) {
  const lat1 = lat0 * DEG;
  const lng1 = lng0 * DEG;
  const coords = [];
  for (let i = 0; i <= points; i++) {
    const brg = (i / points) * 2 * Math.PI;
    const lat2 = Math.asin(
      Math.sin(lat1) * Math.cos(radiusRad) +
        Math.cos(lat1) * Math.sin(radiusRad) * Math.cos(brg)
    );
    const lng2 =
      lng1 +
      Math.atan2(
        Math.sin(brg) * Math.sin(radiusRad) * Math.cos(lat1),
        Math.cos(radiusRad) - Math.sin(lat1) * Math.sin(lat2)
      );
    coords.push([lat2 / DEG, (((lng2 / DEG) + 540) % 360) - 180, 0.012]);
  }
  return coords;
}

function splitAtAntimeridian(coords) {
  const segments = [];
  let seg = [];
  for (const c of coords) {
    if (seg.length && Math.abs(c[1] - seg[seg.length - 1][1]) > 180) {
      if (seg.length > 1) segments.push(seg);
      seg = [];
    }
    seg.push(c);
  }
  if (seg.length > 1) segments.push(seg);
  return segments;
}

function footprintCircle(lat0, lng0, altRatio) {
  // angular radius of the visibility cap: r = acos(Re / (Re + h))
  const r = Math.acos(1 / (1 + altRatio));
  return splitAtAntimeridian(greatCircle(lat0, lng0, r, FOOTPRINT_POINTS));
}

function visibleSats() {
  const items = satData.filter((s) => {
    if (s.group === "gnss") return !hiddenConstellations.has(s.constellation);
    if (s.group === "eo") return !hiddenMissions.has(s.eo.mission);
    return !hiddenFeatured.has(s.name);
  });
  if (station) items.push(station);
  if (sunNow && showTerminator) items.push(sunMarker);
  if (showSites) items.push(...launchSites);
  return items;
}

function destPoint(latDeg, lngDeg, bearingRad, angDist) {
  const lat1 = latDeg * DEG;
  const lng1 = lngDeg * DEG;
  const lat2 = Math.asin(
    Math.sin(lat1) * Math.cos(angDist) +
      Math.cos(lat1) * Math.sin(angDist) * Math.cos(bearingRad)
  );
  const lng2 =
    lng1 +
    Math.atan2(
      Math.sin(bearingRad) * Math.sin(angDist) * Math.cos(lat1),
      Math.cos(angDist) - Math.sin(lat1) * Math.sin(lat2)
    );
  return [lat2 / DEG, (((lng2 / DEG) + 540) % 360) - 180];
}

function initialBearing(lat1d, lng1d, lat2d, lng2d) {
  const lat1 = lat1d * DEG;
  const lat2 = lat2d * DEG;
  const dLng = (lng2d - lng1d) * DEG;
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return Math.atan2(y, x);
}

function swathEdges(sat) {
  const halfAng = sat.eo.swathKm / 2 / EARTH_RADIUS_KM;
  const stepMin = 0.5;
  const spanMin = 12;
  const left = [];
  const right = [];
  for (let m = -spanMin; m <= spanMin; m += stepMin) {
    const p0 = satPosition(sat.rec, new Date(simTime + m * 60000));
    const p1 = satPosition(sat.rec, new Date(simTime + (m + 0.05) * 60000));
    if (!p0 || !p1) continue;
    const brg = initialBearing(p0.lat, p0.lng, p1.lat, p1.lng);
    const l = destPoint(p0.lat, p0.lng, brg - Math.PI / 2, halfAng);
    const r = destPoint(p0.lat, p0.lng, brg + Math.PI / 2, halfAng);
    left.push([l[0], l[1], 0.006]);
    right.push([r[0], r[1], 0.006]);
  }
  return [left, right];
}

function coverageKey(lat, lng) {
  const r = Math.round(lat / COVERAGE_GRID_DEG);
  const c = Math.round(lng / COVERAGE_GRID_DEG);
  return `${r}:${c}`;
}

function accumulateCoverage() {
  if (!coverageOn) return;
  const stepMs = 30000;
  const from = coverageLastSim;
  const to = simTime;
  if (to <= from) {
    coverageLastSim = to;
    return;
  }
  // cap work per tick: at high time scales sample a bounded number of steps
  const rawSteps = Math.ceil((to - from) / stepMs);
  const steps = Math.min(rawSteps, 400);
  const dt = (to - from) / steps;

  for (const s of satData) {
    if (s.group !== "eo" || hiddenMissions.has(s.eo.mission)) continue;
    if (selectedSat && selectedSat.group === "eo" && s !== selectedSat) continue;
    const halfAng = s.eo.swathKm / 2 / EARTH_RADIUS_KM;
    const halfDeg = (halfAng / DEG);
    for (let i = 0; i < steps; i++) {
      const t = from + i * dt;
      const p0 = satPosition(s.rec, new Date(t));
      const p1 = satPosition(s.rec, new Date(t + 3000));
      if (!p0 || !p1) continue;
      const brg = initialBearing(p0.lat, p0.lng, p1.lat, p1.lng);
      const across = Math.max(1, Math.round(halfDeg / COVERAGE_GRID_DEG));
      for (let k = -across; k <= across; k++) {
        const off = (k / across) * halfAng;
        const pt =
          k === 0
            ? [p0.lat, p0.lng]
            : destPoint(p0.lat, p0.lng, brg + (off > 0 ? Math.PI / 2 : -Math.PI / 2), Math.abs(off));
        const key = coverageKey(pt[0], pt[1]);
        const cell = coverageCells.get(key);
        if (cell) {
          cell.t = t;
          cell.hits++;
        } else {
          coverageCells.set(key, {
            lat: Math.round(pt[0] / COVERAGE_GRID_DEG) * COVERAGE_GRID_DEG,
            lng: Math.round(pt[1] / COVERAGE_GRID_DEG) * COVERAGE_GRID_DEG,
            color: s.color,
            t,
            hits: 1,
          });
        }
      }
    }
  }
  coverageLastSim = to;

  if (coverageCells.size > COVERAGE_MAX_CELLS) {
    const sorted = [...coverageCells.entries()].sort((a, b) => a[1].t - b[1].t);
    for (let i = 0; i < sorted.length - COVERAGE_MAX_CELLS; i++) {
      coverageCells.delete(sorted[i][0]);
    }
  }
  coverageDirty = true;
  const now = Date.now();
  if (now - coverageLastPush > 1000) {
    coverageLastPush = now;
    coverageDirty = false;
    globe.hexBinPointsData([...coverageCells.values()]);
    const el = document.getElementById("coverage-stat");
    if (el) {
      const pct =
        (coverageCells.size * COVERAGE_GRID_DEG * COVERAGE_GRID_DEG * 100) /
        (360 * 180);
      el.textContent = `${coverageCells.size} hücre · yüzeyin ~%${pct.toFixed(
        1
      )}'i`;
    }
  }
}

function resetCoverage() {
  coverageCells = new Map();
  coverageLastSim = simTime;
  globe.hexBinPointsData([]);
  const el = document.getElementById("coverage-stat");
  if (el) el.textContent = "";
}

function fmtDistance(m) {
  if (m < 1000) return `${fmtNum(m, 1)} m`;
  if (m < 100000) return `${fmtNum(m / 1000, 3)} km`;
  return `${fmtNum(m / 1000, 2)} km`;
}

function fmtArea(m2) {
  if (m2 < 1e6) return `${fmtNum(m2, 0)} m²`;
  if (m2 < 1e10) return `${fmtNum(m2 / 1e6, 2)} km²`;
  return `${fmtNum(m2 / 1e6, 0)} km²`;
}

function addMeasurePoint(lat, lng) {
  measurePoints.push([lat, lng]);
  renderMeasure();
  refreshPaths();
}

function clearMeasure() {
  measurePoints = [];
  renderMeasure();
  refreshPaths();
}

function measurePaths() {
  if (measurePoints.length < 2) return [];
  const out = [];
  for (let i = 0; i < measurePoints.length - 1; i++) {
    const [a, b] = [measurePoints[i], measurePoints[i + 1]];
    const seg = [];
    // buyuk daire boyunca ara noktalar (gorsel dogruluk icin)
    for (let t = 0; t <= 1.0001; t += 0.02) {
      const lat = a[0] + (b[0] - a[0]) * t;
      let dLng = b[1] - a[1];
      if (Math.abs(dLng) > 180) dLng -= Math.sign(dLng) * 360;
      seg.push([lat, a[1] + dLng * t, 0.008]);
    }
    for (const s of splitAtAntimeridian(seg)) {
      out.push({ coords: s, color: "#00f5d4" });
    }
  }
  return out;
}

function renderMeasure() {
  const box = document.getElementById("measure-readout");
  if (!box) return;
  if (measurePoints.length === 0) {
    box.innerHTML =
      `<p class="plate-note">Küre üzerine tıklayarak nokta ekle.</p>`;
    return;
  }
  let html = "";
  let total = 0;
  let totalHav = 0;
  for (let i = 0; i < measurePoints.length - 1; i++) {
    const [a, b] = [measurePoints[i], measurePoints[i + 1]];
    const v = vincenty(a[0], a[1], b[0], b[1]);
    const h = haversine(a[0], a[1], b[0], b[1]);
    total += v.distance;
    totalHav += h;
    html +=
      `<p class="station-row">${i + 1}→${i + 2}: <b>${fmtDistance(v.distance)}</b>` +
      ` · az ${fmtNum(v.azimuth, 2)}° / geri ${fmtNum(v.backAzimuth, 2)}°</p>`;
  }
  if (measurePoints.length >= 2) {
    html += `<p class="station-row">Toplam: <b>${fmtDistance(total)}</b></p>`;
    html +=
      `<p class="plate-note">Küresel (haversine) farkı: ` +
      `${fmtNum(total - totalHav, 1)} m</p>`;
  }
  if (measurePoints.length >= 3) {
    html += `<p class="station-row">Alan: <b>${fmtArea(geodesicArea(measurePoints))}</b></p>`;
  }
  const last = measurePoints[measurePoints.length - 1];
  html += `<p class="plate-note">Son nokta: ${fmtNum(last[0], 5)}°, ${fmtNum(last[1], 5)}° · ${
    toMgrs(last[0], last[1], 4)
  }</p>`;
  box.innerHTML = html;
}

function refreshPaths() {
  const extras = [];
  for (const s of satData) {
    if (s.group === "gnss") continue;
    if (s.group === "eo") {
      if (hiddenMissions.has(s.eo.mission) || !showSwaths) continue;
      if (selectedSat && selectedSat.group === "eo" && s !== selectedSat) continue;
      for (const edge of swathEdges(s)) {
        for (const seg of splitAtAntimeridian(edge)) {
          extras.push({ coords: seg, color: s.color + "cc" });
        }
      }
      continue;
    }
    if (hiddenFeatured.has(s.name) || !showFootprints) continue;
    for (const seg of footprintCircle(s.lat, s.lng, s.alt)) {
      extras.push({ coords: seg, color: s.color + "55" });
    }
  }
  if (sunNow && showTerminator) {
    for (const seg of splitAtAntimeridian(
      greatCircle(sunNow.lat, sunNow.lng, Math.PI / 2, 120)
    )) {
      extras.push({ coords: seg, color: "#ffd60a66", dash: true });
    }
  }
  if (station) {
    for (const s of satData) {
      if (s.group === "gnss" || s.look == null || s.look.elevationDeg < elevationMask)
        continue;
      extras.push({
        coords: [
          [station.lat, station.lng, 0.01],
          [s.lat, s.lng, s.alt],
        ],
        color: s.color + "aa",
      });
    }
  }
  globe
    .pathsData([
      ...(showTracks ? trackPaths : []),
      ...(showPlates ? platePaths : []),
      ...measurePaths(),
      ...extras,
    ])
    .pathPoints("coords");
}

function computeLookAngles(sat) {
  if (!station || !sat.positionEci) return null;
  const ecf = satellite.eciToEcf(sat.positionEci, sat.gmst);
  const look = satellite.ecfToLookAngles(station.observerGd, ecf);
  return {
    azimuthDeg: look.azimuth / DEG,
    elevationDeg: look.elevation / DEG,
    rangeKm: look.rangeSat,
  };
}

function tick() {
  const realNow = Date.now();
  simTime += (realNow - lastTick) * timeScale;
  lastTick = realNow;

  const simDate = new Date(simTime);
  sunNow = sunState(simDate);
  sunMarker.lat = sunNow.lat;
  sunMarker.lng = sunNow.lng;
  for (const s of satData) {
    const pos = satPosition(s.rec, simDate);
    if (pos) Object.assign(s, pos);
    s.look = computeLookAngles(s);
    s.eclipsed = s.positionEci ? satEclipsed(s.positionEci, sunNow) : null;
  }
  if (trackSat && selectedSat) {
    globe.pointOfView(
      {
        lat: selectedSat.lat,
        lng: selectedSat.lng,
        altitude: Math.max(0.8, selectedSat.alt + 0.6),
      },
      0
    );
  }
  accumulateCoverage();
  if (Math.abs(simTime - lastTrackSim) > 5 * 60000) buildGroundTracks();
  globe.htmlElementsData(visibleSats());
  refreshPaths();
  updateClock();
  if (selectedSat) renderSatelliteLive();
  if (station) renderStationBox();
}

function updateClock() {
  const el = document.getElementById("sim-clock");
  const d = new Date(simTime);
  const offsetMin = Math.round((simTime - Date.now()) / 60000);
  el.textContent =
    d.toLocaleTimeString("tr-TR") +
    (timeScale === 1 && offsetMin === 0 ? "" : ` (${offsetMin >= 0 ? "+" : ""}${offsetMin} dk)`);
}

function buildGroundTracks() {
  const now = simTime;
  lastTrackSim = simTime;
  trackPaths = [];
  for (const s of satData) {
    if (s.group === "gnss") continue;
    if (s.group === "eo" && hiddenMissions.has(s.eo.mission)) continue;
    if (s.group === "featured" && hiddenFeatured.has(s.name)) continue;
    const coords = [];
    const win = s.group === "eo" ? 15 : TRACK_MINUTES;
    for (let m = -win; m <= win; m += 1) {
      const pos = satPosition(s.rec, new Date(now + m * 60000));
      if (pos) coords.push([pos.lat, pos.lng, pos.alt]);
    }
    for (const seg of splitAtAntimeridian(coords)) {
      trackPaths.push({ coords: seg, color: s.color });
    }
  }
}

function redrawLayers() {
  globe.htmlElementsData(visibleSats());
  buildGroundTracks();
  refreshPaths();
}

function setupDisplayToggles() {
  const map = {
    "toggle-tracks": (v) => (showTracks = v),
    "toggle-footprints": (v) => (showFootprints = v),
    "toggle-terminator": (v) => (showTerminator = v),
  };
  for (const [id, setter] of Object.entries(map)) {
    const el = document.getElementById(id);
    el.addEventListener("change", () => {
      setter(el.checked);
      redrawLayers();
    });
  }
  document.getElementById("hide-all-sats").addEventListener("click", () => {
    for (const s of satData) {
      if (s.group === "featured") hiddenFeatured.add(s.name);
      if (s.group === "gnss") hiddenConstellations.add(s.constellation);
      if (s.group === "eo") hiddenMissions.add(s.eo.mission);
    }
    showTracks = false;
    showFootprints = false;
    showTerminator = false;
    document.getElementById("toggle-tracks").checked = false;
    document.getElementById("toggle-footprints").checked = false;
    document.getElementById("toggle-terminator").checked = false;
    renderLegend();
    redrawLayers();
  });
}

function renderLegend() {
  const box = document.getElementById("sat-legend");
  const list = document.getElementById("sat-legend-list");
  list.innerHTML = "";
  for (const s of satData) {
    if (s.group !== "featured") continue;
    const li = document.createElement("li");
    const label = document.createElement("label");
    label.className = "sat-legend-gnss";
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = !hiddenFeatured.has(s.name);
    cb.addEventListener("change", () => {
      if (cb.checked) hiddenFeatured.delete(s.name);
      else hiddenFeatured.add(s.name);
      redrawLayers();
    });
    const dot = document.createElement("span");
    dot.className = "sat-dot";
    dot.style.background = s.color;
    const text = document.createElement("span");
    text.textContent = s.name;
    label.append(cb, dot, text);
    li.appendChild(label);
    list.appendChild(li);
  }
  const eoBox = document.getElementById("eo-toggles");
  eoBox.innerHTML = "";
  const eoCounts = {};
  for (const s of satData) {
    if (s.group === "eo") {
      eoCounts[s.eo.mission] = eoCounts[s.eo.mission] || { n: 0, info: s.eo };
      eoCounts[s.eo.mission].n++;
    }
  }
  if (!eoDefaultsApplied && Object.keys(eoCounts).length > 0) {
    for (const mission of Object.keys(eoCounts)) {
      if (mission !== EO_DEFAULT_ON) hiddenMissions.add(mission);
    }
    eoDefaultsApplied = true;
    globe.htmlElementsData(visibleSats());
    buildGroundTracks();
    refreshPaths();
  }
  if (Object.keys(eoCounts).length > 0) {
    const head = document.createElement("p");
    head.className = "sat-legend-title";
    head.textContent = "Gözlem Uyduları";
    eoBox.appendChild(head);
    for (const [mission, { n, info }] of Object.entries(eoCounts).sort()) {
      const label = document.createElement("label");
      label.className = "sat-legend-gnss";
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = !hiddenMissions.has(mission);
      cb.addEventListener("change", () => {
        if (cb.checked) hiddenMissions.delete(mission);
        else hiddenMissions.add(mission);
        globe.htmlElementsData(visibleSats());
        buildGroundTracks();
        refreshPaths();
      });
      const dot = document.createElement("span");
      dot.className = "sat-dot";
      dot.style.background = info.color;
      const text = document.createElement("span");
      text.textContent = `${mission} (${n}) · ${info.swathKm} km`;
      label.append(cb, dot, text);
      eoBox.appendChild(label);
    }
    const swathLabel = document.createElement("label");
    swathLabel.className = "sat-legend-gnss swath-toggle";
    const scb = document.createElement("input");
    scb.type = "checkbox";
    scb.checked = showSwaths;
    scb.addEventListener("change", () => {
      showSwaths = scb.checked;
      refreshPaths();
    });
    const stext = document.createElement("span");
    stext.textContent = "Tarama şeritleri";
    swathLabel.append(scb, stext);
    eoBox.appendChild(swathLabel);
  }

  const togglesBox = document.getElementById("constellation-toggles");
  togglesBox.innerHTML = "";
  const counts = {};
  for (const s of satData) {
    if (s.group === "gnss") counts[s.constellation] = (counts[s.constellation] || 0) + 1;
  }
  for (const [constellation, count] of Object.entries(counts).sort()) {
    const label = document.createElement("label");
    label.className = "sat-legend-gnss";
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = !hiddenConstellations.has(constellation);
    cb.addEventListener("change", () => {
      if (cb.checked) hiddenConstellations.delete(constellation);
      else hiddenConstellations.add(constellation);
      globe.htmlElementsData(visibleSats());
      if (station) renderStationBox();
    });
    const dot = document.createElement("span");
    dot.className = "sat-dot";
    dot.style.background = CONSTELLATION_COLORS[constellation];
    const text = document.createElement("span");
    text.textContent = `${constellation} (${count})`;
    label.append(cb, dot, text);
    togglesBox.appendChild(label);
  }
  box.classList.remove("hidden");
}

const BROWSER_TLE_CACHE_KEY = "tle-cache-v1";
const BROWSER_TLE_MAX_AGE_MS = 2 * 3600 * 1000; // CelesTrak veriyi ~2 saatte bir gunceller

function parseTleText(text, group) {
  const lines = text.split(/\r?\n/).map((l) => l.trimEnd()).filter((l) => l.trim());
  const out = [];
  for (let i = 0; i + 2 < lines.length; ) {
    const [name, l1, l2] = [lines[i], lines[i + 1], lines[i + 2]];
    if (l1.startsWith("1 ") && l2.startsWith("2 ")) {
      out.push({ name: name.trim(), line1: l1, line2: l2, group });
      i += 3;
    } else {
      i += 1;
    }
  }
  return out;
}

// Sunucu CelesTrak'e ulasamazsa (bazi bulut IP'leri engelli) TLE'leri tarayicidan
// dogrudan ceker. Sonuc localStorage'da tutulur, CelesTrak'e gereksiz yuk binmez.
function satStatus(msg) {
  let el = document.getElementById("sat-status");
  if (!el) {
    el = document.createElement("span");
    el.id = "sat-status";
    el.className = "hud-status";
    statusEl.after(el);
  }
  el.textContent = msg ? ` · ${msg}` : "";
}

async function fetchTlesFromBrowser() {
  try {
    const cached = JSON.parse(localStorage.getItem(BROWSER_TLE_CACHE_KEY) || "null");
    if (cached && Date.now() - cached.ts < BROWSER_TLE_MAX_AGE_MS && cached.sats.length) {
      return cached.sats;
    }
  } catch (_) {
    /* bozuk cache: yok say */
  }
  const sources = await (await fetch(`${API_BASE}/tle-sources`)).json();
  satStatus("uydular CelesTrak'ten yükleniyor…");
  // Sorgular paralel gider; Promise.all sirayi korur, tekrar eden adlar elenir.
  const results = await Promise.all(
    sources.map(async ({ query, group }) => {
      try {
        const res = await fetch(
          `https://celestrak.org/NORAD/elements/gp.php?${query}&FORMAT=TLE`
        );
        return res.ok ? parseTleText(await res.text(), group) : [];
      } catch (_) {
        return []; // tek sorgu basarisiz: digerleriyle devam
      }
    })
  );
  const sats = [];
  const seen = new Set();
  for (const s of results.flat()) {
    if (!seen.has(s.name)) {
      seen.add(s.name);
      sats.push(s);
    }
  }
  if (sats.length) {
    try {
      localStorage.setItem(BROWSER_TLE_CACHE_KEY, JSON.stringify({ ts: Date.now(), sats }));
    } catch (_) {
      /* kota dolu: cache'siz devam */
    }
  }
  return sats;
}

async function loadSatellites() {
  try {
    let tles = null;
    try {
      const res = await fetch(`${API_BASE}/satellites`);
      if (res.ok) tles = await res.json();
    } catch (_) {
      /* asagida tarayici yedegine dus */
    }
    if (!tles || !tles.length) {
      tles = await fetchTlesFromBrowser();
      satStatus("");
    }
    if (!tles.length) throw new Error("CelesTrak'e ulaşılamadı");
    satData = tles
      .filter((t) => !EXCLUDED_SATS.has(t.name.toUpperCase()))
      .map((t) => ({
        name: t.name,
        group: t.group || "featured",
        constellation:
          (t.group || "featured") === "gnss" ? gnssConstellation(t.name) : null,
        eo: (t.group || "featured") === "eo" ? eoInfo(t.name) : null,
        rec: satellite.twoline2satrec(t.line1, t.line2),
        lat: 0,
        lng: 0,
        alt: 0,
        color: satColor(t.name, t.group),
      }))
      .filter((s) => satPosition(s.rec, new Date()) !== null);
    if (satData.length === 0) throw new Error("TLE parse edilemedi");
    buildGroundTracks();
    tick();
    renderLegend();
    setupDisplayToggles();
    setInterval(tick, SAT_UPDATE_MS);
  } catch (err) {
    satStatus(`uydu verisi yok (${err.message})`);
  }
}

async function showCountry(iso) {
  globe.controls().autoRotate = false;
  selectedSat = null;
  document.getElementById("sat-body").classList.add("hidden");
  panel.classList.remove("hidden");
  panelBody.classList.remove("hidden");
  panelBody.classList.add("loading");
  panelError.classList.add("hidden");

  try {
    const res = await fetch(`${API_BASE}/countries/${iso}`);
    if (res.status === 404) {
      showError(`Bu bölge için veri yok (${iso}).`);
      return;
    }
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      showError(body.detail || `HTTP ${res.status}`);
      return;
    }
    const data = await res.json();
    const tableReady = ensureCountryTable(); // siralama sekmesi icin, paralel
    let seriesData = null;
    try {
      const sres = await fetch(`${API_BASE}/series/${data.iso_code}`);
      if (sres.ok) seriesData = await sres.json();
    } catch {
      seriesData = null;
    }
    await tableReady;
    renderCountry(data, seriesData);
  } catch (err) {
    showError(`Backend'e ulaşılamadı: ${err.message}`);
  } finally {
    panelBody.classList.remove("loading");
  }
}

function renderCountry(c, series) {
  panelBody.classList.remove("hidden");
  panelError.classList.add("hidden");

  const flag = document.getElementById("panel-flag");
  flag.src = c.flag_url;
  flag.alt = c.flag_alt || `${c.name} bayrağı`;

  const region = REGION_TR[c.region] || c.region;
  const subregion = SUBREGION_TR[c.subregion] || c.subregion;
  document.getElementById("panel-region").textContent = [region, subregion]
    .filter(Boolean)
    .join(" / ");

  const trName = c.name_tr || TR_NAMES[c.iso_code] || c.name;
  document.getElementById("panel-name").textContent = trName;
  const subtitle = [trName !== c.name ? c.name : "", c.official_name]
    .filter((t) => t && t !== trName)
    .join(" · ");
  document.getElementById("panel-official").textContent = subtitle;

  const tabs = [];

  const generalRows = [
    ["Başkent", c.capital.join(", ") || "—"],
    [
      "Nüfus",
      c.population.toLocaleString("tr-TR") +
        (c.population_year ? ` (${c.population_year})` : ""),
    ],
    ["Yüzölçümü", `${c.area_km2.toLocaleString("tr-TR")} km²`],
    ["ISO A3", c.iso_code],
  ];
  if (c.area_km2 > 0 && c.population > 0) {
    generalRows.push([
      "Nüfus yoğunluğu",
      `${fmtNum(c.population / c.area_km2, 1)} kişi/km²`,
    ]);
  }
  if (c.currency) generalRows.push(["Para birimi", c.currency]);
  if (c.languages) generalRows.push(["Diller", c.languages]);
  if (c.calling_code) generalRows.push(["Telefon", c.calling_code]);
  if (c.timezones) generalRows.push(["Saat dilimi", c.timezones]);
  const localTime = localTimeFromTz(c.timezones);
  if (localTime) generalRows.push(["Yerel saat", localTime]);
  tabs.push({
    label: "Genel",
    render: (el) => {
      const wiki = document.createElement("a");
      wiki.className = "wiki-page-link";
      wiki.href =
        c.wiki_url ||
        "https://tr.wikipedia.org/wiki/" +
          encodeURIComponent(trName.replace(/ /g, "_"));
      wiki.target = "_blank";
      wiki.rel = "noopener";
      wiki.textContent = "Wikipedia sayfasını aç →";
      el.appendChild(wiki);
      el.appendChild(buildGrid(generalRows, 2));
      const popChart = chartBlock("Nüfus", series && series.population, "count");
      if (popChart) el.appendChild(popChart);
      const nb = document.createElement("div");
      nb.className = "panel-borders";
      const dt = document.createElement("dt");
      dt.textContent = "Komşular";
      nb.appendChild(dt);
      const dd = document.createElement("dd");
      if (c.borders.length === 0) {
        dd.textContent = "Kara sınırı yok";
      } else {
        for (const n of c.borders) {
          const btn = document.createElement("button");
          btn.className = "neighbor-chip";
          btn.textContent = TR_NAMES[n.code] || n.name;
          btn.addEventListener("click", () => showCountry(n.code));
          dd.appendChild(btn);
        }
      }
      nb.appendChild(dd);
      el.appendChild(nb);
    },
  });

  // Her sekmede gosterilecek zaman serileri (sutun tanimlarindan bicimlenir)
  const colByKey = (k) => DATA_COLUMNS.countries.find((cc) => cc.key === k);
  const seriesChart = (key) => {
    const col = colByKey(key);
    return [col.label.replace(/\s*\([^)]*\)$/, ""), series && series[key], col];
  };
  const sectionCharts = {
    Toplum: ["life_expectancy", "urbanization", "internet", "literacy", "co2_per_capita"].map(seriesChart),
    Ekonomi: ["gdp", "gdp_per_capita", "inflation", "unemployment"].map(seriesChart),
    Askeri: ["military", "military_pct_gdp", "armed_forces"].map(seriesChart),
  };
  for (const [label, data] of [
    ["Toplum", c.society],
    ["Ekonomi", c.economy],
    ["Askeri", c.military],
    ["Uzay", c.space],
  ]) {
    const charts = (sectionCharts[label] || [])
      .map(([t, s, u]) => chartBlock(t, s, u))
      .filter(Boolean);
    const hasData = data && Object.keys(data).length > 0;
    if (!hasData && charts.length === 0) continue;
    tabs.push({
      label,
      render: (el) => {
        if (hasData) el.appendChild(buildGrid(Object.entries(data), 1));
        for (const chart of charts) el.appendChild(chart);
      },
    });
  }

  const row = countryRowByCode(c.iso_code);
  if (row) {
    tabs.push({ label: "Sıralama", render: (el) => renderRankings(el, row) });
  }

  const tabBar = document.getElementById("panel-tabs");
  const content = document.getElementById("panel-tab-content");
  tabBar.innerHTML = "";
  const activate = (tab, btn) => {
    content.innerHTML = "";
    tab.render(content);
    tabBar
      .querySelectorAll(".panel-tab")
      .forEach((b) => b.classList.toggle("active", b === btn));
  };
  tabs.forEach((tab, i) => {
    const btn = document.createElement("button");
    btn.className = "panel-tab";
    btn.textContent = tab.label;
    btn.addEventListener("click", () => activate(tab, btn));
    tabBar.appendChild(btn);
    if (i === 0) activate(tab, btn);
  });

  if (Array.isArray(c.latlng) && c.latlng.length === 2) {
    globe.pointOfView({ lat: c.latlng[0], lng: c.latlng[1], altitude: 1.7 }, 1000);
  }
}

// ---- Ulke siralamasi: dunyadaki sira, yuzdelik ve bolge medyanina gore ----
function median(arr) {
  const a = [...arr].sort((x, y) => x - y);
  const m = a.length >> 1;
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}

function rankInfo(row, col) {
  const v = row[col.key];
  if (v == null) return null;
  const vals = countryTable.map((r) => r[col.key]).filter((x) => x != null);
  const rank = 1 + vals.filter((x) => x > v).length;
  const regionVals = countryTable
    .filter((r) => r.region === row.region && r[col.key] != null)
    .map((r) => r[col.key]);
  return {
    v,
    rank,
    total: vals.length,
    pct: vals.length > 1 ? 1 - (rank - 1) / (vals.length - 1) : 1,
    regionMedian: regionVals.length >= 3 ? median(regionVals) : null,
    year: row.years && row.years[col.key],
  };
}

function regionCompare(col, v, med) {
  if (med == null) return "";
  if (col.scale === "log") {
    if (med <= 0) return "";
    const r = v / med;
    if (r >= 0.9 && r <= 1.1) return "≈ bölge medyanı";
    return `bölge medyanının ×${fmtNum(r, r >= 1 ? 1 : 2)}`;
  }
  const d = v - med;
  const unit = col.fmt === "pct" ? " puan" : col.unit ? ` ${col.unit}` : "";
  if (Math.abs(d) < 0.05 * Math.max(Math.abs(med), 1)) return "≈ bölge medyanı";
  return `bölge medyanından ${d > 0 ? "+" : "−"}${fmtNum(Math.abs(d), 1)}${unit}`;
}

function renderRankings(el, row) {
  const intro = document.createElement("p");
  intro.className = "rank-intro";
  intro.textContent =
    `Dünyadaki sırası (büyükten küçüğe) ve ${row.region || "bölge"} medyanıyla karşılaştırma. ` +
    "Bir göstergeye tıkla: haritada göster.";
  el.appendChild(intro);
  for (const col of mapColumns()) {
    const info = rankInfo(row, col);
    if (!info) continue;
    const item = document.createElement("button");
    item.className = "rank-item" + (choroplethMode === col.key ? " active" : "");
    item.title = "Haritada göster";
    const head = document.createElement("div");
    head.className = "rank-head";
    const name = document.createElement("span");
    name.className = "rank-label";
    name.textContent = col.label.replace(/\s*\([^)]*\)$/, "");
    const val = document.createElement("span");
    val.className = "rank-value";
    val.textContent = fmtColVal(col, info.v) + (info.year ? ` · ${info.year}` : "");
    head.append(name, val);
    const bar = document.createElement("div");
    bar.className = "rank-bar";
    const fill = document.createElement("i");
    fill.style.width = `${Math.round(info.pct * 100)}%`;
    bar.appendChild(fill);
    const foot = document.createElement("div");
    foot.className = "rank-foot";
    const pos = document.createElement("b");
    pos.textContent = `${info.rank}. / ${info.total}`;
    const cmp = document.createElement("span");
    cmp.textContent = regionCompare(col, info.v, info.regionMedian);
    foot.append(pos, cmp);
    item.append(head, bar, foot);
    item.addEventListener("click", () => {
      applyChoropleth(col.key);
      el.querySelectorAll(".rank-item").forEach((b) => b.classList.toggle("active", b === item));
    });
    el.appendChild(item);
  }
}

// unit: "count" | "money" | "percent" ya da bir DATA_COLUMNS sutun tanimi
function chartBlock(title, series, unit) {
  if (!series || series.length < 2) return null;
  const col = typeof unit === "string" ? { fmt: unit === "percent" ? "pct" : unit } : unit;
  const w = 300;
  const h = 56;
  const vals = series.map((p) => p[1]);
  const vMin = Math.min(...vals);
  const vMax = Math.max(...vals);
  const span = vMax - vMin || 1;
  const y0 = series[0][0];
  const ySpan = series[series.length - 1][0] - y0 || 1;
  // x yila gore: seyrek serilerde (or. okuryazarlik) zaman ekseni carpilmasin
  const xy = series.map(([yr, v]) => [
    ((yr - y0) / ySpan) * w,
    h - 3 - ((v - vMin) / span) * (h - 6),
  ]);
  const pts = xy.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  // Seyrek serilerde olculen yillari nokta olarak da goster
  const dots =
    series.length <= 20
      ? xy.map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.8" class="chart-dot"/>`).join("")
      : "";
  const first = series[0];
  const last = series[series.length - 1];
  const el = document.createElement("div");
  el.className = "chart";
  el.innerHTML =
    `<div class="chart-head"><span>${title} · ${first[0]}–${last[0]}</span>` +
    `<span class="chart-latest">${fmtColVal(col, last[1])}</span></div>` +
    `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">` +
    `<polyline points="${pts}" class="chart-line"/>${dots}</svg>`;
  return el;
}

function buildGrid(rows, columns) {
  const grid = document.createElement("dl");
  grid.className = "panel-grid";
  if (columns === 1) grid.style.gridTemplateColumns = "1fr";
  for (const [label, value] of rows) {
    const row = document.createElement("div");
    const k = document.createElement("dt");
    k.textContent = label;
    const v = document.createElement("dd");
    v.textContent = value;
    row.append(k, v);
    grid.appendChild(row);
  }
  return grid;
}

function showSatellite(sat) {
  selectedSat = sat;
  globe.controls().autoRotate = false;
  panel.classList.remove("hidden");
  panelBody.classList.add("hidden");
  panelError.classList.add("hidden");
  document.getElementById("sat-body").classList.remove("hidden");
  document.getElementById("sat-group").textContent =
    sat.group === "gnss" ? "GNSS" : "Uydu / Canlı takip";
  document.getElementById("sat-name").textContent = sat.name;
  trackSat = false;
  document.getElementById("sat-track").classList.remove("active");
  globe.htmlElementsData(visibleSats());
  refreshPaths();
  renderSatelliteLive();
  renderPasses();
}

function fmtNum(v, digits = 0) {
  return v.toLocaleString("tr-TR", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function tleAgeDays(rec) {
  const jd = rec.jdsatepoch + (rec.jdsatepochF || 0);
  const nowJd = simTime / 86400000 + 2440587.5;
  return nowJd - jd;
}

function renderSatelliteLive() {
  const s = selectedSat;
  if (!s) return;
  const p = orbitalParams(s.rec);
  const age = tleAgeDays(s.rec);
  const rows = [
    ["NORAD ID", String(p.noradId).trim()],
    ["Eğim", `${fmtNum(p.inclinationDeg, 2)}°`],
    ["Periyot", `${fmtNum(p.periodMin, 1)} dk`],
    ["Dışmerkezlik", p.eccentricity.toFixed(4)],
    ["Apogee", `${fmtNum(p.apogeeKm)} km`],
    ["Perigee", `${fmtNum(p.perigeeKm)} km`],
    ["Anlık yükseklik", s.altKm != null ? `${fmtNum(s.altKm)} km` : "—"],
    ["Anlık hız", s.speedKmS != null ? `${fmtNum(s.speedKmS, 2)} km/s` : "—"],
    ["Aydınlanma", s.eclipsed == null ? "—" : s.eclipsed ? "Dünya gölgesinde" : "Güneşte"],
    [
      "TLE yaşı",
      `${fmtNum(age, 1)} gün` + (age > 7 ? " ⚠" : ""),
    ],
  ];
  if (s.eo) {
    rows.splice(
      1,
      0,
      ["Misyon", s.eo.mission],
      ["Sensör", s.eo.sensor],
      ["Tarama genişliği", `${s.eo.swathKm} km`]
    );
    if (s.altKm != null) {
      const halfAng = s.eo.swathKm / 2 / EARTH_RADIUS_KM;
      const offNadir = Math.atan2(
        Math.sin(halfAng),
        1 + s.altKm / EARTH_RADIUS_KM - Math.cos(halfAng)
      );
      rows.push(["Kenar bakış açısı", `${fmtNum(offNadir / DEG, 1)}°`]);
    }
  }
  if (s.look) {
    rows.push(["İstasyondan yükseliş", `${fmtNum(s.look.elevationDeg, 1)}°`]);
    rows.push(["İstasyondan azimut", `${fmtNum(s.look.azimuthDeg, 1)}°`]);
    rows.push(["Menzil", `${fmtNum(s.look.rangeKm)} km`]);
  }
  const grid = document.getElementById("sat-grid");
  grid.innerHTML = "";
  for (const [label, value] of rows) {
    const row = document.createElement("div");
    const k = document.createElement("dt");
    k.textContent = label;
    const v = document.createElement("dd");
    v.textContent = value;
    row.append(k, v);
    grid.appendChild(row);
  }
}

function stationKey() {
  return station ? `${station.lat.toFixed(3)},${station.lng.toFixed(3)}` : "";
}

function elevationOf(rec, observerGd, date) {
  const pv = satellite.propagate(rec, date);
  if (!pv.position) return null;
  const gmst = satellite.gstime(date);
  const ecf = satellite.eciToEcf(pv.position, gmst);
  return satellite.ecfToLookAngles(observerGd, ecf).elevation / DEG;
}

function computePasses(sat) {
  const stepMs = 30000;
  const horizonEnd = simTime + 24 * 3600000;
  const passes = [];
  let current = null;
  let visibleCount = 0;
  let samples = 0;

  for (let t = simTime; t <= horizonEnd; t += stepMs) {
    const date = new Date(t);
    const el = elevationOf(sat.rec, station.observerGd, date);
    if (el == null) continue;
    samples++;
    const visible = el > elevationMask;
    if (visible) visibleCount++;
    if (visible && !current) {
      current = { start: t, maxEl: el, maxT: t };
    } else if (visible && current) {
      if (el > current.maxEl) {
        current.maxEl = el;
        current.maxT = t;
      }
    } else if (!visible && current) {
      current.end = t;
      passes.push(current);
      current = null;
      if (passes.length >= 6) break;
    }
  }
  if (current) {
    current.end = horizonEnd;
    passes.push(current);
  }
  if (samples > 0 && visibleCount === samples) return "always";
  if (passes.length === 0) return "none";

  for (const p of passes) {
    const peak = new Date(p.maxT);
    const peakSun = sunState(peak);
    const pv = satellite.propagate(sat.rec, peak);
    const sunlit = pv.position ? !satEclipsed(pv.position, peakSun) : false;
    const dark = sunElevationAt(station.observerGd, peakSun) < -6;
    p.visual = sunlit && dark;
  }
  return passes;
}

// ---- ISS gorunur gecisleri ----
// Ciplak gozle gorunurluk: uydu ufkun >=10 derece ustunde, uydu gunes isiginda
// ve gozlemci karanlikta (gunes ufkun 6 dereceden fazla altinda, sivil alacakaranlik).
const ISS_NORAD = "25544";
const VIS_MIN_EL = 10;
const VIS_SUN_MAX_EL = -6;
const VIS_HORIZON_DAYS = 5;
let issVisCache = null;

const COMPASS_TR = [
  "K", "KKD", "KD", "DKD", "D", "DGD", "GD", "GGD",
  "G", "GGB", "GB", "BGB", "B", "BKB", "KB", "KKB",
];
function compassTr(azDeg) {
  return COMPASS_TR[Math.round((((azDeg % 360) + 360) % 360) / 22.5) % 16];
}

function issSat() {
  return satData.find((s) => String(s.rec.satnum).trim() === ISS_NORAD) || null;
}

function lookAt(rec, observerGd, date) {
  const pv = satellite.propagate(rec, date);
  if (!pv.position) return null;
  const ecf = satellite.eciToEcf(pv.position, satellite.gstime(date));
  const la = satellite.ecfToLookAngles(observerGd, ecf);
  return {
    el: la.elevation / DEG,
    az: la.azimuth / DEG,
    rangeKm: la.rangeSat,
    eci: pv.position,
  };
}

function computeVisiblePasses(sat, observerGd, fromMs) {
  const end = fromMs + VIS_HORIZON_DAYS * 86400000;
  const passes = [];
  let cur = null;
  let prevAboveEclipsed = false;
  let t = fromMs;
  while (t <= end) {
    const date = new Date(t);
    const la = lookAt(sat.rec, observerGd, date);
    if (!la) break;
    let visible = false;
    let eclipsed = false;
    if (la.el >= VIS_MIN_EL) {
      const sun = sunState(date);
      const dark = sunElevationAt(observerGd, sun) < VIS_SUN_MAX_EL;
      eclipsed = satEclipsed(la.eci, sun);
      visible = dark && !eclipsed;
    }
    if (visible) {
      if (!cur) {
        cur = { start: t, startAz: la.az, startEl: la.el, maxEl: la.el, maxT: t, maxAz: la.az, minRange: la.rangeKm };
        // Ufuktan dogmuyor, gokyuzunun ortasinda golgeden cikarak beliriyor
        cur.fadesIn = prevAboveEclipsed;
      } else if (la.el > cur.maxEl) {
        Object.assign(cur, { maxEl: la.el, maxT: t, maxAz: la.az });
      }
      cur.end = t;
      cur.endAz = la.az;
      cur.minRange = Math.min(cur.minRange, la.rangeKm);
    } else if (cur) {
      // Ufka inmeden kayboluyorsa uydu Dunya'nin golgesine girmistir
      cur.fadesOut = eclipsed && la.el >= VIS_MIN_EL;
      passes.push(cur);
      cur = null;
    }
    prevAboveEclipsed = eclipsed && la.el >= VIS_MIN_EL;
    // Ufkun cok altindayken buyuk adim; yaklasirken 10 sn hassasiyet
    t += la.el < -10 ? 60000 : 10000;
  }
  if (cur) passes.push(cur);
  // Cok kisa (<1 dk) parlamalari ele
  return passes.filter((p) => p.end - p.start >= 60000);
}

function passQuality(maxEl) {
  if (maxEl >= 50) return { label: "mükemmel", cls: "q-great" };
  if (maxEl >= 30) return { label: "iyi", cls: "q-good" };
  return { label: "alçak", cls: "q-low" };
}

function renderIssVisible() {
  const box = document.getElementById("iss-visible-list");
  if (!box || !station) return;
  const iss = issSat();
  const key = iss
    ? `${stationKey()}|${Math.floor(simTime / 3600000)}`
    : "no-iss";
  if (issVisCache && issVisCache.key === key) return; // her tick'te yeniden cizme
  if (!iss) {
    box.innerHTML = `<p class="pass-hint">Uydu verisi bekleniyor…</p>`;
    issVisCache = { key };
    return;
  }
  const passes = computeVisiblePasses(iss, station.observerGd, simTime);
  issVisCache = { key, passes };
  if (!passes.length) {
    box.innerHTML =
      `<p class="pass-hint">5 gün içinde görünür geçiş yok. ` +
      `(ISS yalnızca alacakaranlıkta, güneş ışığı ona vururken görülebilir.)</p>`;
    return;
  }
  box.innerHTML = "";
  if (passes.some((p) => p.fadesIn || p.fadesOut)) {
    const hint = document.createElement("p");
    hint.className = "pass-hint";
    hint.textContent = "◐ Dünya'nın gölgesinden çıkar / gölgeye girer (ufukta değil, gökyüzünde)";
    box.appendChild(hint);
  }
  for (const p of passes) {
    const q = passQuality(p.maxEl);
    const d = new Date(p.start);
    const day = d.toLocaleDateString("tr-TR", { weekday: "short", day: "2-digit", month: "2-digit" });
    const mins = Math.max(1, Math.round((p.end - p.start) / 60000));
    const btn = document.createElement("button");
    btn.className = "pass-item vis-pass";
    btn.title =
      `Başlangıç ${fmtClock(p.start)} ${compassTr(p.startAz)} yönünde` +
      (p.fadesIn ? ` (${fmtNum(p.startEl, 0)}° yükseklikte gölgeden çıkarak belirir), ` : ", ") +
      `en yüksek ${fmtNum(p.maxEl, 0)}° (${fmtClock(p.maxT)}, ${compassTr(p.maxAz)}), ` +
      `bitiş ${fmtClock(p.end)} ${compassTr(p.endAz)}` +
      (p.fadesOut ? " — Dünya'nın gölgesine girerek kaybolur" : "") +
      `. En yakın mesafe ${fmtNum(p.minRange, 0)} km. Tıkla: o ana git.`;
    btn.innerHTML =
      `<span class="vis-when">${day} ${fmtClock(p.start)}</span>` +
      `<span class="vis-path">${p.fadesIn ? "◐" : ""}${compassTr(p.startAz)} → ` +
      `${compassTr(p.endAz)}${p.fadesOut ? "◐" : ""}</span>` +
      `<span class="vis-meta">${fmtNum(p.maxEl, 0)}° · ${mins} dk · ` +
      `<b class="${q.cls}">${q.label}</b></span>`;
    btn.addEventListener("click", () => {
      showSatellite(iss);
      simTime = p.start - 60000;
      lastTick = Date.now();
      setTimeScale(1);
      buildGroundTracks();
    });
    box.appendChild(btn);
  }
}

function stationInSwath(sat, t) {
  const p0 = satPosition(sat.rec, new Date(t));
  const p1 = satPosition(sat.rec, new Date(t + 3000));
  if (!p0 || !p1) return null;
  const halfAng = sat.eo.swathKm / 2 / EARTH_RADIUS_KM;
  const lat1 = station.lat * DEG;
  const lat2 = p0.lat * DEG;
  const dLng = (station.lng - p0.lng) * DEG;
  const cosC =
    Math.sin(lat1) * Math.sin(lat2) + Math.cos(lat1) * Math.cos(lat2) * Math.cos(dLng);
  const groundAng = Math.acos(Math.min(1, Math.max(-1, cosC)));
  if (groundAng > halfAng * 4) return { inside: false, groundAng, halfAng };
  const brg = initialBearing(p0.lat, p0.lng, p1.lat, p1.lng);
  const brgToStation = initialBearing(p0.lat, p0.lng, station.lat, station.lng);
  const crossTrack = Math.asin(Math.sin(groundAng) * Math.sin(brgToStation - brg));
  return {
    inside: Math.abs(crossTrack) <= halfAng,
    crossTrackKm: Math.abs(crossTrack) * EARTH_RADIUS_KM,
    groundAng,
    halfAng,
  };
}

function renderEoPasses() {
  const box = document.getElementById("sat-passes");
  const sat = selectedSat;
  const stepMs = 20000;
  const horizon = simTime + 5 * 86400000;
  const passes = [];
  let current = null;
  for (let t = simTime; t <= horizon; t += stepMs) {
    const r = stationInSwath(sat, t);
    if (!r) continue;
    if (r.inside && !current) {
      current = { start: t, minCross: r.crossTrackKm, minT: t };
    } else if (r.inside && current) {
      if (r.crossTrackKm < current.minCross) {
        current.minCross = r.crossTrackKm;
        current.minT = t;
      }
    } else if (!r.inside && current) {
      current.end = t;
      passes.push(current);
      current = null;
      if (passes.length >= 5) break;
    }
  }
  if (current) {
    current.end = horizon;
    passes.push(current);
  }
  if (passes.length === 0) {
    box.innerHTML =
      `<p class="pass-hint">5 gün içinde istasyon şeridin içine girmiyor.</p>`;
    return;
  }
  box.innerHTML = `<p class="pass-hint">İstasyon tarama şeridinde:</p>`;
  for (const p of passes) {
    const btn = document.createElement("button");
    btn.className = "pass-item";
    const d = new Date(p.minT);
    btn.innerHTML =
      `<span>${d.toLocaleDateString("tr-TR", { day: "2-digit", month: "2-digit" })} ` +
      `${fmtClock(p.minT)}</span>` +
      `<span>nadirden ${fmtNum(p.minCross, 0)} km · ` +
      `${Math.max(1, Math.round((p.end - p.start) / 60000))} dk</span>`;
    btn.addEventListener("click", () => {
      simTime = p.start - 120000;
      lastTick = Date.now();
      setTimeScale(60);
      buildGroundTracks();
    });
    box.appendChild(btn);
  }
}

function fmtClock(t) {
  return new Date(t).toLocaleTimeString("tr-TR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function renderPasses() {
  const box = document.getElementById("sat-passes");
  const title = document.getElementById("passes-title");
  if (selectedSat && selectedSat.eo && station) {
    title.textContent = "Şerit geçişleri (5 gün)";
    renderEoPasses();
    return;
  }
  title.textContent = "Geçişler (24 sa)";
  if (!station) {
    box.innerHTML =
      `<p class="pass-hint">Geçiş tahmini için haritaya sağ tıklayıp istasyon kur.</p>`;
    return;
  }
  const s = selectedSat;
  const key = `${s.name}|${stationKey()}|${elevationMask}`;
  if (!passCache || passCache.key !== key) {
    passCache = { key, result: computePasses(s) };
  }
  const result = passCache.result;
  if (result === "always") {
    box.innerHTML = `<p class="pass-hint">İstasyondan sürekli görünür (GEO).</p>`;
    return;
  }
  if (result === "none") {
    box.innerHTML =
      `<p class="pass-hint">Önümüzdeki 24 saatte maske üzerinde geçiş yok.</p>`;
    return;
  }
  box.innerHTML = "";
  for (const p of result) {
    const btn = document.createElement("button");
    btn.className = "pass-item";
    const dur = Math.round((p.end - p.start) / 60000);
    btn.innerHTML =
      `<span>${fmtClock(p.start)}–${fmtClock(p.end)}</span>` +
      `<span>maks el ${fmtNum(p.maxEl, 0)}° · ${dur} dk` +
      `${p.visual ? ' · <b class="pass-visual">görsel</b>' : ""}</span>`;
    btn.addEventListener("click", () => {
      simTime = p.start - 60000;
      lastTick = Date.now();
      setTimeScale(60);
      buildGroundTracks();
    });
    box.appendChild(btn);
  }
}

function setStation(lat, lng) {
  station = {
    isStation: true,
    lat,
    lng,
    alt: 0.01,
    observerGd: {
      latitude: lat * DEG,
      longitude: lng * DEG,
      height: 0,
    },
  };
  document.getElementById("station-box").classList.remove("hidden");
  passCache = null;
  issVisCache = null;
  plateInfo = null;
  renderStationBox();
  fetchPlateAt(lat, lng);
  if (selectedSat) renderPasses();
}

function clearStation() {
  station = null;
  passCache = null;
  for (const s of satData) s.look = null;
  if (selectedSat) renderPasses();
  document.getElementById("station-box").classList.add("hidden");
  globe.htmlElementsData(visibleSats());
  refreshPaths();
}

function stationVisibleSats() {
  return satData.filter(
    (s) =>
      s.look &&
      s.look.elevationDeg > elevationMask &&
      (s.group !== "gnss" || !hiddenConstellations.has(s.constellation))
  );
}

function invert4(m) {
  const a = m.map((row, i) => [
    ...row,
    ...[0, 0, 0, 0].map((_, j) => (i === j ? 1 : 0)),
  ]);
  for (let col = 0; col < 4; col++) {
    let pivot = col;
    for (let r = col + 1; r < 4; r++) {
      if (Math.abs(a[r][col]) > Math.abs(a[pivot][col])) pivot = r;
    }
    if (Math.abs(a[pivot][col]) < 1e-12) return null;
    [a[col], a[pivot]] = [a[pivot], a[col]];
    const div = a[col][col];
    for (let j = 0; j < 8; j++) a[col][j] /= div;
    for (let r = 0; r < 4; r++) {
      if (r === col) continue;
      const f = a[r][col];
      for (let j = 0; j < 8; j++) a[r][j] -= f * a[col][j];
    }
  }
  return a.map((row) => row.slice(4));
}

function computeDop(sats) {
  if (sats.length < 4) return null;
  const N = [
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ];
  for (const s of sats) {
    const az = s.look.azimuthDeg * DEG;
    const el = s.look.elevationDeg * DEG;
    const row = [
      Math.cos(el) * Math.sin(az),
      Math.cos(el) * Math.cos(az),
      Math.sin(el),
      1,
    ];
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) N[i][j] += row[i] * row[j];
    }
  }
  const Q = invert4(N);
  if (!Q) return null;
  const q = [Q[0][0], Q[1][1], Q[2][2], Q[3][3]];
  if (q.some((v) => v < 0)) return null;
  return {
    gdop: Math.sqrt(q[0] + q[1] + q[2] + q[3]),
    pdop: Math.sqrt(q[0] + q[1] + q[2]),
    hdop: Math.sqrt(q[0] + q[1]),
    vdop: Math.sqrt(q[2]),
    n: sats.length,
  };
}

function skyPlotSvg(sats) {
  const R = 78;
  const cx = 95;
  const cy = 95;
  const pt = (azDeg, elDeg) => {
    const r = ((90 - elDeg) / 90) * R;
    const az = azDeg * DEG;
    return [cx + r * Math.sin(az), cy - r * Math.cos(az)];
  };
  let svg =
    `<svg viewBox="0 0 190 190" xmlns="http://www.w3.org/2000/svg">` +
    `<circle cx="${cx}" cy="${cy}" r="${R}" class="sky-grid"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${(R * 60) / 90}" class="sky-grid"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${(R * 30) / 90}" class="sky-grid"/>` +
    `<line x1="${cx - R}" y1="${cy}" x2="${cx + R}" y2="${cy}" class="sky-grid"/>` +
    `<line x1="${cx}" y1="${cy - R}" x2="${cx}" y2="${cy + R}" class="sky-grid"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${((90 - elevationMask) / 90) * R}" class="sky-mask"/>` +
    `<text x="${cx}" y="${cy - R - 4}" class="sky-label">K</text>` +
    `<text x="${cx + R + 7}" y="${cy + 3}" class="sky-label">D</text>` +
    `<text x="${cx}" y="${cy + R + 11}" class="sky-label">G</text>` +
    `<text x="${cx - R - 7}" y="${cy + 3}" class="sky-label">B</text>`;
  for (const s of sats) {
    const [x, y] = pt(s.look.azimuthDeg, s.look.elevationDeg);
    const r = s.group === "gnss" ? 2.2 : 3.5;
    const stroke = s.group === "gnss" ? "" : ` stroke="#fff" stroke-width="0.7"`;
    svg +=
      `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" ` +
      `fill="${s.color}"${stroke}><title>${s.name} — el ${s.look.elevationDeg.toFixed(0)}° az ${s.look.azimuthDeg.toFixed(0)}°</title></circle>`;
  }
  return svg + `</svg>`;
}

function renderStationBox() {
  if (!station) return;
  renderIssVisible();
  document.getElementById("station-coords").textContent =
    `${fmtNum(station.lat, 2)}°, ${fmtNum(station.lng, 2)}°`;

  const above = stationVisibleSats().sort(
    (a, b) => b.look.elevationDeg - a.look.elevationDeg
  );
  const gnssAbove = above.filter((s) => s.group === "gnss");
  const featured = above.filter((s) => s.group !== "gnss");

  const dop = computeDop(gnssAbove);
  const dopRow = document.getElementById("dop-row");
  if (dop) {
    dopRow.innerHTML =
      `<span>PDOP <b>${dop.pdop.toFixed(1)}</b></span>` +
      `<span>HDOP <b>${dop.hdop.toFixed(1)}</b></span>` +
      `<span>VDOP <b>${dop.vdop.toFixed(1)}</b></span>` +
      `<span>GDOP <b>${dop.gdop.toFixed(1)}</b></span>`;
  } else {
    dopRow.innerHTML = `<span>DOP: yetersiz uydu (${gnssAbove.length})</span>`;
  }

  const utm = toUtm(station.lat, station.lng);
  const coordBox = document.getElementById("station-coord-detail");
  if (coordBox) {
    coordBox.innerHTML =
      `<p class="station-row">UTM <b>${utm.zone}${utm.band}</b> ` +
      `${fmtNum(utm.easting, 0)} E · ${fmtNum(utm.northing, 0)} N</p>` +
      `<p class="station-row">MGRS <b>${toMgrs(station.lat, station.lng, 4)}</b></p>`;
  }

  const plateBox = document.getElementById("plate-info");
  if (plateBox) {
    if (!plateInfo) {
      plateBox.innerHTML = "";
    } else {
      const code = plateInfo.code;
      let pole = plateInfo.pole;
      let frameLabel = "NNR (mutlak)";
      if (plateFrame !== "NNR" && plateFrame !== code) {
        const rel = relativePole(code, plateFrame);
        if (rel) {
          pole = rel;
          frameLabel = `${plateFrame} levhasına göre`;
        }
      } else if (plateFrame === code) {
        pole = [0, 0, 0];
        frameLabel = "referans levha";
      }
      const opts = ["NNR", ...Object.keys(platePoles).sort()]
        .map(
          (k) =>
            `<option value="${k}"${k === plateFrame ? " selected" : ""}>${k}</option>`
        )
        .join("");
      let line = "hız verisi yok";
      if (pole) {
        const v = eulerVelocity(pole, station.lat, station.lng);
        line =
          v.speed < 0.05
            ? "0 mm/yıl (referans)"
            : `${fmtNum(v.speed, 1)} mm/yıl · azimut ${fmtNum(v.azimuth, 0)}°`;
      }
      plateBox.innerHTML =
        `<p class="plate-title">Levha: <b>${plateInfo.name} (${code})</b></p>` +
        `<p class="station-row">${line}</p>` +
        `<label class="plate-frame">Çerçeve <select id="plate-frame">${opts}</select></label>` +
        `<p class="plate-note">${frameLabel}</p>`;
    }
  }

  document.getElementById("sky-plot").innerHTML = skyPlotSvg(above);

  let listHtml = "";
  for (const s of featured.slice(0, 5)) {
    listHtml +=
      `<p class="station-row"><span style="color:${s.color}">${s.name}</span> ` +
      `el ${fmtNum(s.look.elevationDeg, 0)}° az ${fmtNum(s.look.azimuthDeg, 0)}°</p>`;
  }
  listHtml += `<p class="station-row station-gnss">Görünür GNSS: ${gnssAbove.length} uydu (maske ${elevationMask}°)</p>`;
  document.getElementById("station-list").innerHTML = listHtml;
}

function showError(msg) {
  panelBody.classList.add("hidden");
  panelError.classList.remove("hidden");
  panelError.textContent = msg;
}

document.getElementById("panel-close").addEventListener("click", () => {
  panel.classList.add("hidden");
  selectedSat = null;
  trackSat = false;
  document.getElementById("sat-track").classList.remove("active");
  globe.controls().autoRotate = true;
});

function setTimeScale(scale) {
  timeScale = scale;
  document
    .querySelectorAll(".time-btn[data-scale]")
    .forEach((b) => b.classList.toggle("active", Number(b.dataset.scale) === scale));
}

for (const btn of document.querySelectorAll(".time-btn[data-scale]")) {
  btn.addEventListener("click", () => setTimeScale(Number(btn.dataset.scale)));
}
document.getElementById("time-reset").addEventListener("click", () => {
  simTime = Date.now();
  lastTick = Date.now();
  coverageLastSim = simTime;
  buildGroundTracks();
});

document.getElementById("coverage-toggle").addEventListener("change", (ev) => {
  coverageOn = ev.target.checked;
  coverageLastSim = simTime;
  if (!coverageOn) resetCoverage();
});

document.getElementById("coverage-reset").addEventListener("click", resetCoverage);
document.getElementById("station-clear").addEventListener("click", clearStation);
document.getElementById("mask-slider").addEventListener("input", (ev) => {
  elevationMask = Number(ev.target.value);
  document.getElementById("mask-value").textContent = `${elevationMask}°`;
  passCache = null;
  if (station) renderStationBox();
  if (selectedSat) renderPasses();
  refreshPaths();
});

document.getElementById("sat-track").addEventListener("click", () => {
  trackSat = !trackSat;
  document.getElementById("sat-track").classList.toggle("active", trackSat);
  if (trackSat) globe.controls().autoRotate = false;
});
updateClock();

loadBoundaries();
loadSatellites();
loadCountryList();
setupSearch();

// ---------- Veri penceresi ----------

// scale: harita boyamada kullanilabilir sayisal sutun (log / lin olcek)
// fmt: money | count | pct | (bos: sayi + unit); hidden: varsayilan olarak gizli
const DATA_COLUMNS = {
  countries: [
    { key: "code", label: "ISO", type: "text" },
    { key: "name", label: "Ülke", type: "text" },
    { key: "region", label: "Bölge", type: "text" },
    { key: "capital", label: "Başkent", type: "text", hidden: true },
    { key: "population", label: "Nüfus", type: "int", scale: "log", fmt: "count" },
    { key: "area_km2", label: "Yüzölçümü (km²)", type: "int", scale: "log", fmt: "count", hidden: true },
    { key: "density", label: "Nüfus yoğunluğu (kişi/km²)", type: "num1", scale: "log", unit: "kişi/km²", digits: 0 },
    { key: "gdp", label: "GSYH ($)", type: "int", scale: "log", fmt: "money" },
    { key: "gdp_per_capita", label: "Kişi başı GSYH ($)", type: "int", scale: "log", fmt: "money" },
    { key: "inflation", label: "Enflasyon (%)", type: "num1", scale: "lin", fmt: "pct" },
    { key: "unemployment", label: "İşsizlik (%)", type: "num1", scale: "lin", fmt: "pct", hidden: true },
    { key: "life_expectancy", label: "Yaşam beklentisi (yıl)", type: "num1", scale: "lin", unit: "yıl" },
    { key: "urbanization", label: "Kentleşme (%)", type: "num1", scale: "lin", fmt: "pct", hidden: true },
    { key: "internet", label: "İnternet kullanımı (%)", type: "num1", scale: "lin", fmt: "pct" },
    { key: "literacy", label: "Okuryazarlık (%)", type: "num1", scale: "lin", fmt: "pct", hidden: true },
    { key: "co2_per_capita", label: "CO₂ / kişi (t)", type: "num1", scale: "log", unit: "t", hidden: true },
    { key: "military", label: "Askeri harcama ($)", type: "int", scale: "log", fmt: "money" },
    { key: "military_pct_gdp", label: "Askeri / GSYH (%)", type: "num1", scale: "lin", fmt: "pct", hidden: true },
    { key: "military_per_capita", label: "Kişi başı askeri ($)", type: "int", scale: "log", fmt: "money", hidden: true },
    { key: "armed_forces", label: "Silahlı kuvvet personeli", type: "int", scale: "log", fmt: "count", hidden: true },
    { key: "satellites", label: "Yörüngedeki yük", type: "int", scale: "log", fmt: "count" },
    { key: "satellites_active", label: "Aktif uydu", type: "int", scale: "log", fmt: "count", hidden: true },
  ],
  sites: [
    { key: "name", label: "Fırlatma sahası", type: "text" },
    { key: "code", label: "Kod", type: "text" },
    { key: "count", label: "Fırlatma sayısı", type: "int" },
    { key: "first", label: "İlk", type: "int" },
    { key: "last", label: "Son", type: "int" },
    { key: "lat", label: "Enlem", type: "num2" },
    { key: "lng", label: "Boylam", type: "num2" },
  ],
  satellites: [
    { key: "name", label: "Uydu", type: "text" },
    { key: "kind", label: "Tür", type: "text" },
    { key: "norad", label: "NORAD", type: "int" },
    { key: "inclination", label: "Eğim (°)", type: "num2" },
    { key: "period", label: "Periyot (dk)", type: "num1" },
    { key: "altKm", label: "Yükseklik (km)", type: "int" },
    { key: "speedKmS", label: "Hız (km/s)", type: "num2" },
    { key: "lat", label: "Enlem", type: "num2", hidden: true },
    { key: "lng", label: "Boylam", type: "num2", hidden: true },
    { key: "swathKm", label: "Şerit (km)", type: "int" },
    { key: "elevation", label: "İst. yükseliş (°)", type: "num1" },
    { key: "azimuth", label: "İst. azimut (°)", type: "num1", hidden: true },
    { key: "rangeKm", label: "Menzil (km)", type: "int", hidden: true },
    { key: "sunlit", label: "Aydınlanma", type: "text" },
    { key: "tleAge", label: "TLE yaşı (gün)", type: "num1" },
  ],
  quakes: [
    { key: "time", label: "Zaman", type: "datetime" },
    { key: "mag", label: "Büyüklük", type: "num1" },
    { key: "place", label: "Yer", type: "text" },
    { key: "depthKm", label: "Derinlik (km)", type: "num1" },
    { key: "lat", label: "Enlem", type: "num2" },
    { key: "lng", label: "Boylam", type: "num2" },
    { key: "tsunamiText", label: "Tsunami", type: "text" },
  ],
  // Gelir & yasam grafigi: CSV, gosterilen yilin verisini indirir
  gapminder: [
    { key: "name", label: "Ülke", type: "text" },
    { key: "region", label: "Bölge", type: "text" },
    { key: "year", label: "Yıl", type: "int" },
    { key: "gdp", label: "Kişi başı GSYH (PPP, 2021 $)", type: "int" },
    { key: "life", label: "Yaşam beklentisi (yıl)", type: "num1" },
    { key: "pop", label: "Nüfus", type: "int" },
  ],
};

const DATA_DEFAULT_SORT = {
  countries: { key: "name", dir: 1 },
  satellites: { key: "name", dir: 1 },
  sites: { key: "count", dir: -1 },
  quakes: { key: "time", dir: -1 },
  gapminder: { key: "name", dir: 1 },
};

let spaceStats = null;
let dataView = "countries";
let dataSort = { key: "name", dir: 1 };
let dataFilter = "";
let countryTable = null;

function satTableRows() {
  return satData.map((s) => {
    const p = orbitalParams(s.rec);
    return {
      name: s.name,
      kind:
        s.group === "eo" ? s.eo.mission : s.group === "gnss" ? s.constellation : "Diğer",
      norad: Number(String(p.noradId).trim()),
      inclination: p.inclinationDeg,
      period: p.periodMin,
      altKm: s.altKm ?? null,
      speedKmS: s.speedKmS ?? null,
      lat: s.lat,
      lng: s.lng,
      swathKm: s.eo ? s.eo.swathKm : null,
      elevation: s.look ? s.look.elevationDeg : null,
      azimuth: s.look ? s.look.azimuthDeg : null,
      rangeKm: s.look ? s.look.rangeKm : null,
      sunlit: s.eclipsed == null ? "" : s.eclipsed ? "gölge" : "güneş",
      tleAge: tleAgeDays(s.rec),
      _code: null,
    };
  });
}

function fmtCell(v, type) {
  if (v == null || v === "") return "—";
  if (type === "int") return Math.round(v).toLocaleString("tr-TR");
  if (type === "num1") return fmtNum(v, 1);
  if (type === "num2") return fmtNum(v, 2);
  if (type === "datetime")
    return new Date(v).toLocaleString("tr-TR", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  return String(v);
}

let dataError = "";

async function ensureSpaceStats() {
  if (spaceStats) return;
  try {
    const res = await fetch(`${API_BASE}/space-stats`);
    spaceStats = res.ok ? await res.json() : null;
  } catch {
    spaceStats = null;
  }
}

let countryTableByCode = null;
let countryTablePromise = null;

function ensureCountryTable() {
  if (countryTable) return Promise.resolve();
  // Ayni anda gelen cagrilar tek istegi paylassin
  countryTablePromise ??= (async () => {
    dataError = "";
    try {
      const res = await fetch(`${API_BASE}/table`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const rows = await res.json();
      for (const r of rows) {
        r.region = REGION_TR[r.region] || r.region;
        r.name = TR_NAMES[r.code] || r.name;
      }
      countryTable = rows;
      countryTableByCode = new Map(rows.map((r) => [r.code, r]));
    } catch (err) {
      dataError = `Ülke tablosu alınamadı (${err.message}).`;
      countryTablePromise = null; // sonra tekrar denensin
    }
  })();
  return countryTablePromise;
}

function countryRowByCode(code) {
  return countryTableByCode ? countryTableByCode.get(code) || null : null;
}

// ---- Filtre ve sutun secimi ----
const HIDDEN_COLS_KEY = "data-hidden-cols-v1";
const dataTools = {};
function toolsFor(view) {
  if (!dataTools[view]) {
    let saved = null;
    try {
      saved = JSON.parse(localStorage.getItem(HIDDEN_COLS_KEY) || "{}")[view];
    } catch (_) {
      /* bozuk kayit */
    }
    dataTools[view] = {
      conds: [],
      region: "",
      hidden: new Set(
        saved || DATA_COLUMNS[view].filter((c) => c.hidden).map((c) => c.key)
      ),
    };
  }
  return dataTools[view];
}

function saveHiddenCols() {
  const out = {};
  for (const [view, t] of Object.entries(dataTools)) out[view] = [...t.hidden];
  try {
    localStorage.setItem(HIDDEN_COLS_KEY, JSON.stringify(out));
  } catch (_) {
    /* kota */
  }
}

function visibleColumns() {
  const hidden = toolsFor(dataView).hidden;
  return DATA_COLUMNS[dataView].filter((c) => !hidden.has(c.key));
}

// "10 mn", "1,5 mr", "2500", "%3" gibi girdileri sayiya cevirir
function parseUserNumber(raw) {
  const m = String(raw)
    .trim()
    .toLocaleLowerCase("tr")
    .replace(/^%/, "")
    .match(/^(-?[\d.,]+)\s*(bin|b|k|milyon|mn|m|milyar|mr|trilyon|tn)?$/);
  if (!m) return null;
  let num = m[1];
  // Turkce bicim: 1.234,5 -> 1234.5 ; 2.500 -> 2500 (binlik ayirici) ; 1.5 -> 1.5
  if (num.includes(",")) num = num.replace(/\./g, "").replace(",", ".");
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(num)) num = num.replace(/\./g, "");
  const v = parseFloat(num);
  if (Number.isNaN(v)) return null;
  const mult = {
    bin: 1e3, b: 1e3, k: 1e3, milyon: 1e6, mn: 1e6, m: 1e6,
    milyar: 1e9, mr: 1e9, trilyon: 1e12, tn: 1e12,
  };
  return v * (mult[m[2]] || 1);
}

function renderDataTools() {
  const box = document.getElementById("data-tools");
  if (box.classList.contains("hidden")) return;
  const t = toolsFor(dataView);
  const cols = DATA_COLUMNS[dataView];
  const numCols = cols.filter((c) => c.type !== "text" && c.type !== "datetime");
  box.innerHTML = "";

  const condRow = document.createElement("div");
  condRow.className = "tools-row";
  const condLabel = document.createElement("span");
  condLabel.className = "tools-label";
  condLabel.textContent = "Koşullar";
  condRow.appendChild(condLabel);

  if (dataView === "countries" && countryTable) {
    const regSel = document.createElement("select");
    const regions = [...new Set(countryTable.map((r) => r.region).filter(Boolean))].sort(
      (a, b) => a.localeCompare(b, "tr")
    );
    const all = document.createElement("option");
    all.value = "";
    all.textContent = "Tüm bölgeler";
    regSel.appendChild(all);
    for (const r of regions) {
      const o = document.createElement("option");
      o.value = o.textContent = r;
      regSel.appendChild(o);
    }
    regSel.value = t.region;
    regSel.addEventListener("change", () => {
      t.region = regSel.value;
      renderDataTable();
    });
    condRow.appendChild(regSel);
  }

  t.conds.forEach((cond, i) => {
    const wrap = document.createElement("span");
    wrap.className = "tools-cond";
    const colSel = document.createElement("select");
    for (const c of numCols) {
      const o = document.createElement("option");
      o.value = c.key;
      o.textContent = c.label;
      colSel.appendChild(o);
    }
    colSel.value = cond.key;
    const opSel = document.createElement("select");
    for (const [v, label] of [[">=", "≥"], ["<=", "≤"]]) {
      const o = document.createElement("option");
      o.value = v;
      o.textContent = label;
      opSel.appendChild(o);
    }
    opSel.value = cond.op;
    const inp = document.createElement("input");
    inp.type = "text";
    inp.placeholder = "örn. 10 mn";
    inp.value = cond.raw || "";
    const del = document.createElement("button");
    del.className = "tools-del";
    del.textContent = "×";
    del.title = "Koşulu kaldır";
    colSel.addEventListener("change", () => {
      cond.key = colSel.value;
      renderDataTable();
    });
    opSel.addEventListener("change", () => {
      cond.op = opSel.value;
      renderDataTable();
    });
    inp.addEventListener("input", () => {
      cond.raw = inp.value;
      cond.value = parseUserNumber(inp.value);
      inp.classList.toggle("invalid", inp.value.trim() !== "" && cond.value == null);
      renderDataTable();
    });
    del.addEventListener("click", () => {
      t.conds.splice(i, 1);
      renderDataTools();
      renderDataTable();
    });
    wrap.append(colSel, opSel, inp, del);
    condRow.appendChild(wrap);
  });

  if (numCols.length) {
    const add = document.createElement("button");
    add.className = "data-action";
    add.textContent = "+ koşul";
    add.addEventListener("click", () => {
      t.conds.push({ key: numCols[0].key, op: ">=", raw: "", value: null });
      renderDataTools();
    });
    condRow.appendChild(add);
  }
  box.appendChild(condRow);

  const colRow = document.createElement("div");
  colRow.className = "tools-row";
  const colLabel = document.createElement("span");
  colLabel.className = "tools-label";
  colLabel.textContent = "Sütunlar";
  colRow.appendChild(colLabel);
  for (const c of cols) {
    const lab = document.createElement("label");
    lab.className = "tools-col";
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = !t.hidden.has(c.key);
    cb.addEventListener("change", () => {
      if (cb.checked) t.hidden.delete(c.key);
      else t.hidden.add(c.key);
      saveHiddenCols();
      renderDataTable();
    });
    lab.append(cb, document.createTextNode(c.label));
    colRow.appendChild(lab);
  }
  box.appendChild(colRow);
}

// ---- Ozet kutulari ----
function renderStatsSummary() {
  const box = document.getElementById("data-summary");
  if (!box) return;
  if (dataView === "sites" && spaceStats) {
    renderSpaceSummary(box);
  } else if (dataView === "quakes" && quakes.length) {
    renderQuakeSummary(box);
  } else {
    box.innerHTML = "";
    box.classList.add("hidden");
    return;
  }
  box.classList.remove("hidden");
}

function renderSpaceSummary(box) {
  const r = spaceStats.regimes || {};
  const t = spaceStats.types || {};
  const order = ["LEO", "MEO", "GEO", "HEO", "yüksek", "bilinmiyor"];
  const regimeHtml = order
    .filter((k) => r[k])
    .map((k) => `<span><b>${k}</b> ${r[k].toLocaleString("tr-TR")}</span>`)
    .join("");
  const typeNames = { PAY: "yük", DEB: "enkaz", "R/B": "roket gövdesi", "?": "bilinmeyen" };
  const typeHtml = Object.entries(t)
    .sort((a, b) => b[1] - a[1])
    .map(
      ([k, v]) =>
        `<span><b>${typeNames[k] || k}</b> ${v.toLocaleString("tr-TR")}</span>`
    )
    .join("");
  box.innerHTML =
    `<div class="stat-row"><span class="stat-label">Yörüngedeki nesne</span>` +
    `<span><b>${(spaceStats.in_orbit || 0).toLocaleString("tr-TR")}</b></span>` +
    `<span class="stat-label">Düşmüş</span>` +
    `<span><b>${(spaceStats.decayed || 0).toLocaleString("tr-TR")}</b></span></div>` +
    `<div class="stat-row"><span class="stat-label">Yörünge rejimi</span>${regimeHtml}</div>` +
    `<div class="stat-row"><span class="stat-label">Nesne türü</span>${typeHtml}</div>`;
}

// Gutenberg–Richter: log10 N(>=M) = a - bM. b, Aki (1965) en buyuk olabilirlik
// kestirimiyle. Tamamlilik buyuklugu Mc: maksimum egrilik (en sik 0,1'lik sinif)
// + 0,2 duzeltmesi (Woessner & Wiemer 2005). USGS kuresel katalogu M4.5 altinda
// eksik (M2.5'e kadar yalnizca ABD kayitli), bu yuzden Mc en az 4,5 alinir; aksi
// halde b ~0,5 gibi yapay olarak dusuk cikar.
const GR_GLOBAL_MIN_MC = 4.5;
function gutenbergRichter(mags) {
  const dM = 0.1;
  const bins = new Map();
  for (const m of mags) {
    const k = Math.round(m / dM);
    bins.set(k, (bins.get(k) || 0) + 1);
  }
  let mcBin = null;
  let best = -1;
  for (const [k, n] of bins) {
    if (n > best || (n === best && k < mcBin)) {
      mcBin = k;
      best = n;
    }
  }
  const mc = Math.max(mcBin * dM + 0.2, GR_GLOBAL_MIN_MC);
  const above = mags.filter((m) => m >= mc - 1e-9);
  const mean = above.reduce((a, b) => a + b, 0) / above.length;
  const b = above.length >= 50 ? Math.LOG10E / (mean - (mc - dM / 2)) : null;
  const a = b != null ? Math.log10(above.length) + b * mc : null;
  // Kumulatif egri: her M icin N(>=M)
  const keys = [...bins.keys()].sort((x, y) => x - y);
  let cum = mags.length;
  const curve = [];
  for (const k of keys) {
    curve.push([k * dM, cum]);
    cum -= bins.get(k);
  }
  return { mc, b, a, n: above.length, curve };
}

function grPlotSvg(gr) {
  const W = 260, H = 150, L = 34, R = 8, T = 8, B = 24;
  const xs = gr.curve.map((p) => p[0]);
  const x0 = Math.floor(Math.min(...xs));
  const x1 = Math.ceil(Math.max(...xs));
  const yMax = Math.max(1, Math.ceil(Math.log10(gr.curve[0][1])));
  const px = (m) => L + ((m - x0) / (x1 - x0 || 1)) * (W - L - R);
  const py = (logN) => T + (1 - logN / yMax) * (H - T - B);
  let svg = `<svg viewBox="0 0 ${W} ${H}" class="gr-plot" role="img" aria-label="Gutenberg-Richter grafiği">`;
  for (let y = 0; y <= yMax; y++) {
    svg += `<line x1="${L}" x2="${W - R}" y1="${py(y)}" y2="${py(y)}" class="gr-grid"/>`;
    svg += `<text x="${L - 4}" y="${py(y) + 3}" class="gr-tick" text-anchor="end">${10 ** y}</text>`;
  }
  for (let x = x0; x <= x1; x++) {
    svg += `<text x="${px(x)}" y="${H - 8}" class="gr-tick" text-anchor="middle">${x}</text>`;
  }
  if (gr.b != null) {
    const xe = Math.max(...xs);
    svg +=
      `<line x1="${px(gr.mc)}" y1="${py(gr.a - gr.b * gr.mc)}" x2="${px(xe)}" ` +
      `y2="${py(Math.max(0, gr.a - gr.b * xe))}" class="gr-fit"/>`;
    svg += `<line x1="${px(gr.mc)}" x2="${px(gr.mc)}" y1="${T}" y2="${H - B}" class="gr-mc"/>`;
  }
  for (const [m, n] of gr.curve) {
    svg +=
      `<circle cx="${px(m).toFixed(1)}" cy="${py(Math.log10(n)).toFixed(1)}" r="2" class="gr-pt">` +
      `<title>M≥${m.toFixed(1)}: ${n}</title></circle>`;
  }
  return svg + `</svg>`;
}

function escHtml(s) {
  return String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
}

function renderQuakeSummary(box) {
  const mags = quakes.map((q) => q.mag);
  const buckets = [
    ["<4", (m) => m < 4],
    ["4–5", (m) => m >= 4 && m < 5],
    ["5–6", (m) => m >= 5 && m < 6],
    ["6–7", (m) => m >= 6 && m < 7],
    ["7+", (m) => m >= 7],
  ]
    .map(([label, fn]) => [label, mags.filter(fn).length])
    .filter(([, n]) => n > 0)
    .map(([label, n]) => `<span><b>M${label}</b> ${n}</span>`)
    .join("");
  const depth = [
    ["sığ <70 km", (d) => d < 70],
    ["orta 70–300", (d) => d >= 70 && d < 300],
    ["derin >300", (d) => d >= 300],
  ]
    .map(
      ([label, fn]) =>
        `<span><b>${label}</b> ${quakes.filter((q) => fn(q.depthKm)).length}</span>`
    )
    .join("");
  const biggest = quakes[quakes.length - 1];
  const feedLabel = document.getElementById("quake-feed").selectedOptions[0].textContent;
  const gr = gutenbergRichter(mags);
  const grText =
    gr.b != null
      ? `b = <b>${fmtNum(gr.b, 2)}</b> · Mc = ${fmtNum(gr.mc, 1)} · n = ${gr.n}` +
        `<br><span class="stat-hint">Küresel ortalama b ≈ 1. b &lt; 1 büyük depremlerin görece ` +
        `fazla, b &gt; 1 küçüklerin fazla olduğunu gösterir. Küresel katalog M4,5 altında eksik ` +
        `olduğundan yalnızca Mc üstü (kesikli çizginin sağı) kullanılır.</span>`
      : `<span class="stat-hint">b değeri için yeterli veri yok ` +
        `(Mc = ${fmtNum(gr.mc, 1)} üstünde en az 50 deprem gerekir; ` +
        `"Son 30 gün · M4.5+" seçeneğini dene).</span>`;
  box.innerHTML =
    `<div class="quake-summary"><div>` +
    `<div class="stat-row"><span class="stat-label">Kaynak</span>` +
    `<span>${escHtml(feedLabel)} · <b>${quakes.length}</b> deprem</span></div>` +
    (biggest
      ? `<div class="stat-row"><span class="stat-label">En büyük</span>` +
        `<span><b>M${fmtNum(biggest.mag, 1)}</b> ${escHtml(biggest.place)}</span></div>`
      : "") +
    `<div class="stat-row"><span class="stat-label">Büyüklük</span>${buckets}</div>` +
    `<div class="stat-row"><span class="stat-label">Derinlik</span>${depth}</div>` +
    `<div class="stat-row"><span class="stat-label">Gutenberg–Richter</span><span>${grText}</span></div>` +
    `</div><div class="gr-wrap"><span class="stat-label">log N(≥M) – M</span>${grPlotSvg(gr)}</div></div>`;
}

// ---- Gelir & yasam (Gapminder tarzi balon grafik) ----
// X: kisi basi GSYH (PPP, sabit 2021 $, log), Y: yasam beklentisi, boyut: nufus,
// renk: bolge. Yillar arasi degerler dogrusal (GSYH icin log) enterpolasyonla
// hesaplanir; boylece oynatma akici olur.
const GAP_REGION_COLORS = {
  Afrika: "#3bc9db",
  Amerikalar: "#69db7c",
  Asya: "#ff6b6b",
  Avrupa: "#ffd43b",
  Okyanusya: "#b197fc",
};
const GAP_X_TICKS = [500, 1000, 2000, 5000, 10000, 20000, 50000, 100000];
// Veri uclari: Mozambik 1992 (~510 $), Makao 2013 (~175.000 $), Ruanda 1994 (12 yil)
const GAP_X_RANGE = [400, 200000];
const GAP_Y_RANGE = [10, 90];
const GAP_YEARS_PER_SEC = 2;

const gap = {
  data: null,
  loading: null,
  year: null,
  playing: false,
  raf: null,
  lastFrame: 0,
  pinned: new Set(),
  hiddenRegions: new Set(),
  built: false,
  els: new Map(),
};

function ensureGapminder() {
  if (gap.data) return Promise.resolve();
  gap.loading ??= (async () => {
    try {
      const res = await fetch(`${API_BASE}/gapminder`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const d = await res.json();
      for (const c of d.countries) {
        c.region = REGION_TR[c.region] || c.region;
        c.name = TR_NAMES[c.code] || c.name;
      }
      gap.data = d;
      // Yasam beklentisi GSYH'den bir yil once biter; bos yillara oynatilmasin
      gap.lastYear = gapDefaultYear(d);
      gap.year = gap.lastYear;
    } catch (err) {
      gap.error = err.message;
      gap.loading = null;
    }
  })();
  return gap.loading;
}

// Varsayilan yil: en az 150 ulkenin uc degeri de bulunan en son yil
function gapDefaultYear(d) {
  for (let y = d.max_year; y >= d.min_year; y--) {
    let n = 0;
    for (const c of d.countries) {
      if (gapValue(c.gdp, y, true) != null && gapValue(c.life, y) != null && gapValue(c.pop, y) != null) n++;
    }
    if (n >= 150) return y;
  }
  return d.max_year;
}

// Seri [[yil, deger]...] icinde t (kesirli olabilir) icin enterpolasyon.
// Serinin disinda kalan yillar icin null (balon gizlenir); 8 yildan uzun
// bosluklar uydurulmaz.
function gapValue(series, t, logInterp = false) {
  if (!series || !series.length) return null;
  if (t < series[0][0] || t > series[series.length - 1][0]) return null;
  for (let i = 0; i < series.length; i++) {
    const [y, v] = series[i];
    if (y === t) return v;
    if (y > t) {
      const [y0, v0] = series[i - 1];
      if (y - y0 > 8) return null;
      const f = (t - y0) / (y - y0);
      if (logInterp && v0 > 0 && v > 0) return Math.exp(Math.log(v0) + f * (Math.log(v) - Math.log(v0)));
      return v0 + f * (v - v0);
    }
  }
  return null;
}

function gapRows(t) {
  if (!gap.data) return [];
  const out = [];
  for (const c of gap.data.countries) {
    const gdp = gapValue(c.gdp, t, true);
    const life = gapValue(c.life, t);
    const pop = gapValue(c.pop, t, true);
    if (gdp == null || life == null || pop == null) continue;
    out.push({ code: c.code, name: c.name, region: c.region, year: Math.round(t), gdp, life, pop });
  }
  return out;
}

function gapScales(w, h) {
  const m = { l: 58, r: 16, t: 14, b: 40 };
  const [x0, x1] = GAP_X_RANGE.map(Math.log);
  const [y0, y1] = GAP_Y_RANGE;
  return {
    m,
    x: (v) => m.l + ((Math.log(Math.max(v, GAP_X_RANGE[0])) - x0) / (x1 - x0)) * (w - m.l - m.r),
    y: (v) => m.t + (1 - (v - y0) / (y1 - y0)) * (h - m.t - m.b),
    // Alan nufusla orantili; en buyuk ulke (~1,4 mr) yaklasik 42 px yaricap
    r: (p) => Math.max(2, Math.sqrt(p / 1.45e9) * 42),
  };
}

const SVG_NS = "http://www.w3.org/2000/svg";
function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
}

function buildGapChart() {
  const box = document.getElementById("gap-chart");
  box.innerHTML = "";
  gap.els = new Map();

  const controls = document.createElement("div");
  controls.className = "gap-controls";
  const play = document.createElement("button");
  play.id = "gap-play";
  play.className = "data-action";
  play.addEventListener("click", () => (gap.playing ? gapPause() : gapPlay()));
  const slider = document.createElement("input");
  slider.type = "range";
  slider.id = "gap-slider";
  slider.min = gap.data.min_year;
  slider.max = gap.lastYear;
  slider.step = 1;
  slider.addEventListener("input", () => {
    gapPause();
    gap.year = Number(slider.value);
    renderGapFrame();
  });
  const legend = document.createElement("div");
  legend.className = "gap-legend";
  for (const [region, color] of Object.entries(GAP_REGION_COLORS)) {
    const b = document.createElement("button");
    b.className = "gap-legend-item";
    b.dataset.region = region;
    b.innerHTML = `<i style="background:${color}"></i>`;
    b.appendChild(document.createTextNode(region));
    b.title = "Bölgeyi göster / gizle";
    b.addEventListener("click", () => {
      if (gap.hiddenRegions.has(region)) gap.hiddenRegions.delete(region);
      else gap.hiddenRegions.add(region);
      b.classList.toggle("off", gap.hiddenRegions.has(region));
      renderGapFrame();
    });
    legend.appendChild(b);
  }
  const clear = document.createElement("button");
  clear.className = "data-action";
  clear.textContent = "İzleri temizle";
  clear.addEventListener("click", () => {
    gap.pinned.clear();
    renderGapFrame();
  });
  controls.append(play, slider, legend, clear);

  const svg = svgEl("svg", { id: "gap-svg", class: "gap-svg" });
  const tip = document.createElement("div");
  tip.className = "gap-tip hidden";
  tip.id = "gap-tip";
  const hint = document.createElement("p");
  hint.className = "gap-hint";
  hint.textContent =
    "Tıkla: ülkenin yıllar içindeki izini göster · Çift tıkla: ülke paneli · " +
    "Kişi başı GSYH satın alma gücü paritesine göre, sabit 2021 doları (World Bank). Balon alanı nüfusla orantılı.";
  box.append(controls, svg, tip, hint);
  gap.built = true;
  new ResizeObserver(() => gap.built && layoutGapAxes()).observe(svg);
  layoutGapAxes();
}

// Eksenler ve sabit katmanlar (boyut degisince yeniden kurulur)
function layoutGapAxes() {
  const svg = document.getElementById("gap-svg");
  if (!svg) return;
  const w = svg.clientWidth || 800;
  const h = svg.clientHeight || 450;
  svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
  svg.innerHTML = "";
  gap.els = new Map();
  const sc = gapScales(w, h);
  gap.size = { w, h, sc };

  const axes = svgEl("g", { class: "gap-axes" });
  for (const v of GAP_X_TICKS) {
    const x = sc.x(v);
    axes.appendChild(svgEl("line", { x1: x, x2: x, y1: sc.m.t, y2: h - sc.m.b, class: "gap-grid" }));
    const t = svgEl("text", { x, y: h - sc.m.b + 14, class: "gap-tick", "text-anchor": "middle" });
    t.textContent = `${v.toLocaleString("tr-TR")} $`;
    axes.appendChild(t);
  }
  for (let v = 10; v <= 90; v += 10) {
    const y = sc.y(v);
    axes.appendChild(svgEl("line", { x1: sc.m.l, x2: w - sc.m.r, y1: y, y2: y, class: "gap-grid" }));
    const t = svgEl("text", { x: sc.m.l - 6, y: y + 3, class: "gap-tick", "text-anchor": "end" });
    t.textContent = v;
    axes.appendChild(t);
  }
  const xl = svgEl("text", { x: (sc.m.l + w - sc.m.r) / 2, y: h - 6, class: "gap-axis-label", "text-anchor": "middle" });
  xl.textContent = "Kişi başı GSYH (PPP, sabit 2021 $, logaritmik)";
  const yl = svgEl("text", {
    x: -(sc.m.t + h - sc.m.b) / 2, y: 14, class: "gap-axis-label",
    "text-anchor": "middle", transform: "rotate(-90)",
  });
  yl.textContent = "Yaşam beklentisi (yıl)";
  const yearBg = svgEl("text", {
    id: "gap-year-bg", x: w - sc.m.r - 10, y: h - sc.m.b - 14,
    class: "gap-year-bg", "text-anchor": "end",
  });
  axes.append(xl, yl, yearBg);
  svg.appendChild(axes);
  svg.appendChild(svgEl("g", { id: "gap-trails" }));
  svg.appendChild(svgEl("g", { id: "gap-bubbles" }));
  svg.appendChild(svgEl("g", { id: "gap-labels" }));
  renderGapFrame();
}

function gapBubble(c) {
  let el = gap.els.get(c.code);
  if (el) return el;
  el = svgEl("circle", { class: "gap-bubble" });
  el.style.fill = GAP_REGION_COLORS[c.region] || "#adb5bd";
  el.addEventListener("mouseenter", (ev) => showGapTip(c.code, ev));
  el.addEventListener("mousemove", (ev) => moveGapTip(ev));
  el.addEventListener("mouseleave", () => document.getElementById("gap-tip").classList.add("hidden"));
  el.addEventListener("click", () => {
    if (gap.pinned.has(c.code)) gap.pinned.delete(c.code);
    else gap.pinned.add(c.code);
    renderGapFrame();
  });
  el.addEventListener("dblclick", () => {
    closeDataWindow();
    showCountry(c.code);
  });
  document.getElementById("gap-bubbles").appendChild(el);
  gap.els.set(c.code, el);
  return el;
}

function gapHighlightQuery() {
  return dataFilter.trim().toLocaleLowerCase("tr");
}

function renderGapFrame() {
  if (!gap.size || !gap.data) return;
  const { sc } = gap.size;
  const t = gap.year;
  const rows = gapRows(t).filter((r) => !gap.hiddenRegions.has(r.region));
  const visible = new Set(rows.map((r) => r.code));
  const q = gapHighlightQuery();
  const matches = (r) => q && r.name.toLocaleLowerCase("tr").includes(q);

  // Buyuk balonlar arkada kalsin
  rows.sort((a, b) => b.pop - a.pop);
  const bubbles = document.getElementById("gap-bubbles");
  for (const r of rows) {
    const el = gapBubble(r);
    el.setAttribute("cx", sc.x(r.gdp).toFixed(1));
    el.setAttribute("cy", sc.y(r.life).toFixed(1));
    el.setAttribute("r", sc.r(r.pop).toFixed(1));
    el.style.display = "";
    const focus = gap.pinned.has(r.code) || matches(r);
    el.classList.toggle("focus", focus);
    el.classList.toggle("dim", (q || gap.pinned.size > 0) && !focus);
    bubbles.appendChild(el); // siralamayi uygula
  }
  for (const [code, el] of gap.els) if (!visible.has(code)) el.style.display = "none";

  // Etiketler: sabitlenenler + aramayla eslesenler + en kalabalik 8 ulke
  const labels = document.getElementById("gap-labels");
  labels.innerHTML = "";
  const labeled = new Set(rows.slice(0, 8).map((r) => r.code));
  for (const r of rows) {
    if (!labeled.has(r.code) && !gap.pinned.has(r.code) && !matches(r)) continue;
    const tx = svgEl("text", {
      x: (sc.x(r.gdp) + sc.r(r.pop) + 3).toFixed(1),
      y: (sc.y(r.life) + 3).toFixed(1),
      class: "gap-label" + (gap.pinned.has(r.code) || matches(r) ? " strong" : ""),
    });
    tx.textContent = r.name;
    labels.appendChild(tx);
  }

  // Izler: sabitlenen ulkelerin baslangictan bu yila kadar yolu
  const trails = document.getElementById("gap-trails");
  trails.innerHTML = "";
  for (const code of gap.pinned) {
    const c = gap.data.countries.find((x) => x.code === code);
    if (!c || gap.hiddenRegions.has(c.region)) continue;
    const pts = [];
    for (let y = gap.data.min_year; y <= Math.floor(t); y++) {
      const g = gapValue(c.gdp, y, true);
      const l = gapValue(c.life, y);
      if (g != null && l != null) pts.push(`${sc.x(g).toFixed(1)},${sc.y(l).toFixed(1)}`);
    }
    if (pts.length < 2) continue;
    trails.appendChild(
      svgEl("polyline", {
        points: pts.join(" "),
        class: "gap-trail",
        stroke: GAP_REGION_COLORS[c.region] || "#adb5bd",
      })
    );
  }

  const yr = Math.floor(t);
  document.getElementById("gap-year-bg").textContent = yr;
  const slider = document.getElementById("gap-slider");
  if (slider && Number(slider.value) !== yr) slider.value = yr;
  const play = document.getElementById("gap-play");
  if (play) play.textContent = gap.playing ? "❚❚ Durdur" : "▶ Oynat";
  document.getElementById("data-count").textContent =
    `${yr} · ${rows.length} ülke · ${gap.data.min_year}–${gap.lastYear}`;
}

function showGapTip(code, ev) {
  const r = gapRows(gap.year).find((x) => x.code === code);
  if (!r) return;
  const tip = document.getElementById("gap-tip");
  tip.innerHTML = "";
  const title = document.createElement("b");
  title.textContent = `${r.name} · ${Math.floor(gap.year)}`;
  const body = document.createElement("div");
  body.textContent =
    `Kişi başı GSYH ${fmtNum(r.gdp, 0)} $ · Yaşam ${fmtNum(r.life, 1)} yıl · Nüfus ${fmtCompactCount(r.pop)}`;
  tip.append(title, body);
  tip.classList.remove("hidden");
  moveGapTip(ev);
}

function moveGapTip(ev) {
  const tip = document.getElementById("gap-tip");
  const box = document.getElementById("gap-chart").getBoundingClientRect();
  tip.style.left = `${ev.clientX - box.left + 14}px`;
  tip.style.top = `${ev.clientY - box.top + 10}px`;
}

function gapPlay() {
  if (!gap.data) return;
  if (gap.year >= gap.lastYear) gap.year = gap.data.min_year;
  gap.playing = true;
  gap.lastFrame = performance.now();
  const step = (now) => {
    if (!gap.playing) return;
    gap.year = Math.min(gap.lastYear, gap.year + ((now - gap.lastFrame) / 1000) * GAP_YEARS_PER_SEC);
    gap.lastFrame = now;
    if (gap.year >= gap.lastYear) gap.playing = false;
    renderGapFrame();
    if (gap.playing) gap.raf = requestAnimationFrame(step);
  };
  gap.raf = requestAnimationFrame(step);
  renderGapFrame();
}

function gapPause() {
  gap.playing = false;
  if (gap.raf) cancelAnimationFrame(gap.raf);
  gap.raf = null;
  if (gap.data) gap.year = Math.round(gap.year);
}

async function renderGapminderView() {
  await ensureGapminder();
  const box = document.getElementById("gap-chart");
  if (!gap.data) {
    box.textContent = `Grafik verisi alınamadı (${gap.error || "bilinmeyen hata"}).`;
    return;
  }
  if (!gap.built) buildGapChart();
  else renderGapFrame();
}

// ---- Tablo ----
function quakeTableRows() {
  return quakes.map((q) => ({ ...q, tsunamiText: q.tsunami ? "uyarı" : "" }));
}

function baseRows() {
  if (dataView === "countries") return countryTable || [];
  if (dataView === "sites") return (spaceStats && spaceStats.sites) || [];
  if (dataView === "quakes") return quakeTableRows();
  if (dataView === "gapminder") return gap.data ? gapRows(Math.round(gap.year)) : [];
  return satTableRows();
}

function currentRows() {
  const all = baseRows();
  const t = toolsFor(dataView);
  const q = dataFilter.trim().toLocaleLowerCase("tr");
  const conds = t.conds.filter((c) => c.value != null);
  const filtered = all.filter((r) => {
    if (t.region && r.region !== t.region) return false;
    for (const c of conds) {
      const v = r[c.key];
      if (v == null) return false;
      if (c.op === ">=" ? v < c.value : v > c.value) return false;
    }
    if (!q) return true;
    return Object.entries(r).some(
      ([k, v]) =>
        k !== "years" &&
        v != null &&
        typeof v !== "object" &&
        String(v).toLocaleLowerCase("tr").includes(q)
    );
  });
  const col = DATA_COLUMNS[dataView].find((c) => c.key === dataSort.key);
  filtered.sort((a, b) => {
    const x = a[dataSort.key];
    const y = b[dataSort.key];
    if (x == null && y == null) return 0;
    if (x == null) return 1;
    if (y == null) return -1;
    if (col && col.type !== "text") return (x - y) * dataSort.dir;
    return String(x).localeCompare(String(y), "tr") * dataSort.dir;
  });
  return { rows: filtered, total: all.length };
}

function renderDataTable() {
  const isGap = dataView === "gapminder";
  document.getElementById("data-table").classList.toggle("hidden", isGap);
  document.getElementById("gap-chart").classList.toggle("hidden", !isGap);
  document.getElementById("data-tools-btn").classList.toggle("hidden", isGap);
  if (isGap) {
    document.getElementById("data-tools").classList.add("hidden");
    document.getElementById("data-summary").classList.add("hidden");
    renderGapminderView();
    return;
  }
  gapPause();
  const cols = visibleColumns();
  let rows, total;
  try {
    ({ rows, total } = currentRows());
  } catch (err) {
    document.getElementById("data-count").textContent = `Hata: ${err.message}`;
    console.error("Veri tablosu hatasi:", err);
    return;
  }
  const table = document.getElementById("data-table");
  const thead = table.querySelector("thead");
  const tbody = table.querySelector("tbody");

  thead.innerHTML = "";
  const tr = document.createElement("tr");
  for (const c of cols) {
    const th = document.createElement("th");
    th.textContent =
      c.label + (dataSort.key === c.key ? (dataSort.dir === 1 ? " ▲" : " ▼") : "");
    th.addEventListener("click", () => {
      if (dataSort.key === c.key) dataSort.dir *= -1;
      else dataSort = { key: c.key, dir: c.type === "text" ? 1 : -1 };
      renderDataTable();
    });
    if (dataView === "countries" && c.scale) {
      const mapBtn = document.createElement("button");
      mapBtn.className = "th-map" + (choroplethMode === c.key ? " active" : "");
      mapBtn.textContent = "◐";
      mapBtn.title = "Haritada göster";
      mapBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        closeDataWindow();
        applyChoropleth(c.key);
      });
      th.appendChild(mapBtn);
    }
    tr.appendChild(th);
  }
  thead.appendChild(tr);

  tbody.innerHTML = "";
  // Her sutunun en guncel yili: bundan 3+ yil eski degerler soluk gosterilir,
  // farkli yillarin degerleri yan yana karsilastirmayi yaniltmasin.
  const newestYear = {};
  if (dataView === "countries") {
    for (const r of rows)
      for (const [k, y] of Object.entries(r.years || {}))
        newestYear[k] = Math.max(newestYear[k] || 0, y);
  }
  for (const r of rows.slice(0, 400)) {
    const rowEl = document.createElement("tr");
    for (const c of cols) {
      const td = document.createElement("td");
      td.textContent = fmtCell(r[c.key], c.type);
      if (c.type !== "text") td.className = "num";
      const year = r.years && r.years[c.key];
      if (year && r[c.key] != null) {
        td.title = `${year} verisi`;
        if (newestYear[c.key] - year >= 3) td.classList.add("stale");
      }
      rowEl.appendChild(td);
    }
    rowEl.classList.add("clickable");
    if (dataView === "sites") {
      rowEl.addEventListener("click", () => {
        closeDataWindow();
        setStation(r.lat, r.lng);
        globe.pointOfView({ lat: r.lat, lng: r.lng, altitude: 1.4 }, 900);
      });
    } else if (dataView === "countries") {
      rowEl.addEventListener("click", () => {
        closeDataWindow();
        showCountry(r.code);
      });
    } else if (dataView === "quakes") {
      rowEl.addEventListener("click", () => {
        closeDataWindow();
        const cb = document.getElementById("quakes-toggle");
        if (!cb.checked) {
          cb.checked = true;
          showQuakes = true;
          document.getElementById("quake-options").classList.remove("hidden");
          renderQuakes();
        }
        globe.controls().autoRotate = false;
        globe.pointOfView({ lat: r.lat, lng: r.lng, altitude: 1.2 }, 900);
      });
    } else {
      const sat = satData.find((s) => s.name === r.name);
      if (sat) {
        rowEl.addEventListener("click", () => {
          closeDataWindow();
          showSatellite(sat);
        });
      } else {
        rowEl.classList.remove("clickable");
      }
    }
    tbody.appendChild(rowEl);
  }

  renderStatsSummary();
  const note = dataView === "countries" && dataError ? ` · ${dataError}` : "";
  const shown = rows.length === total ? `${total}` : `${rows.length} / ${total}`;
  document.getElementById("data-count").textContent =
    `${shown} satır${rows.length > 400 ? " (ilk 400 gösteriliyor)" : ""}${note}`;
  const t = toolsFor(dataView);
  const nActive = t.conds.filter((c) => c.value != null).length + (t.region ? 1 : 0);
  document.getElementById("data-tools-btn").textContent =
    `⚙ Filtre & sütunlar${nActive ? ` (${nActive})` : ""}`;
}

function downloadCsv() {
  const cols = visibleColumns();
  const { rows } = currentRows();
  const esc = (v) => {
    if (v == null) return "";
    const s = String(v).replace(/"/g, '""');
    return /[";\n]/.test(s) ? `"${s}"` : s;
  };
  const cell = (r, c) =>
    c.type === "datetime" && r[c.key] != null ? new Date(r[c.key]).toISOString() : r[c.key];
  const lines = [cols.map((c) => esc(c.label)).join(";")];
  for (const r of rows) lines.push(cols.map((c) => esc(cell(r, c))).join(";"));
  // Basa BOM: Excel Turkce karakterleri dogru acsin
  const blob = new Blob(["﻿" + lines.join("\r\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const names = {
    countries: "ulkeler",
    satellites: "uydular",
    sites: "firlatma-sahalari",
    quakes: "depremler",
    gapminder: `gelir-yasam-${Math.round(gap.year || 0)}`,
  };
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${names[dataView]}-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

async function ensureViewData() {
  if (dataView === "countries") await ensureCountryTable();
  if (dataView === "sites") await ensureSpaceStats();
  if (dataView === "quakes" && !quakeFeedLoaded)
    await loadQuakes(document.getElementById("quake-feed").value);
  if (dataView === "gapminder") await ensureGapminder();
}

async function openDataWindow() {
  document.getElementById("data-window").classList.remove("hidden");
  document.getElementById("data-count").textContent = "yükleniyor…";
  try {
    await ensureViewData();
  } catch (err) {
    console.error("Veri penceresi:", err);
  }
  renderDataTools();
  renderDataTable();
}

function closeDataWindow() {
  gapPause();
  document.getElementById("data-window").classList.add("hidden");
}

// Olay baglama: delegasyon kullanilir, boylece yukleme sirasindan bagimsiz calisir.
document.addEventListener("click", async (ev) => {
  const el = ev.target.closest(
    "#data-btn, #data-close, #data-csv, #data-tools-btn, .data-tab"
  );
  if (!el) return;
  try {
    if (el.id === "data-btn") return openDataWindow();
    if (el.id === "data-close") return closeDataWindow();
    if (el.id === "data-csv") return downloadCsv();
    if (el.id === "data-tools-btn") {
      const box = document.getElementById("data-tools");
      const open = !box.classList.toggle("hidden");
      el.setAttribute("aria-expanded", String(open));
      renderDataTools();
      return;
    }
    if (el.classList.contains("data-tab")) {
      dataView = el.dataset.view;
      dataSort = { ...DATA_DEFAULT_SORT[dataView] };
      document
        .querySelectorAll(".data-tab")
        .forEach((b) => b.classList.toggle("active", b === el));
      document.getElementById("data-count").textContent = "yükleniyor…";
      await ensureViewData();
      renderDataTools();
      renderDataTable();
    }
  } catch (err) {
    console.error("Veri penceresi hatasi:", err);
    const c = document.getElementById("data-count");
    if (c) c.textContent = `Hata: ${err.message}`;
  }
});

document.addEventListener("click", (ev) => {
  const el = ev.target.closest("#measure-clear, #measure-undo, #station-set");
  if (!el) return;
  if (el.id === "measure-clear") clearMeasure();
  if (el.id === "measure-undo") {
    measurePoints.pop();
    renderMeasure();
    refreshPaths();
  }
  if (el.id === "station-set") {
    const raw = document.getElementById("station-input").value.trim();
    const m = raw.match(/(-?\d+(?:[.,]\d+)?)[\s,;]+(-?\d+(?:[.,]\d+)?)/);
    if (!m) {
      document.getElementById("station-input").value = "";
      document.getElementById("station-input").placeholder = "örn: 39.93, 32.86";
      return;
    }
    const lat = parseFloat(m[1].replace(",", "."));
    const lng = parseFloat(m[2].replace(",", "."));
    if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return;
    setStation(lat, lng);
    globe.pointOfView({ lat, lng, altitude: 1.5 }, 800);
  }
});

document.addEventListener("change", async (ev) => {
  const id = ev.target.id;
  if (id === "measure-toggle") {
    measureMode = ev.target.checked;
    document.getElementById("measure-box").classList.toggle("hidden", !measureMode);
    if (measureMode) renderMeasure();
    else clearMeasure();
    return;
  }
  if (id === "plates-toggle") {
    showPlates = ev.target.checked;
    if (showPlates) await loadPlateBoundaries();
    refreshPaths();
  } else if (id === "sites-toggle") {
    showSites = ev.target.checked;
    if (showSites) await loadLaunchSites();
    globe.htmlElementsData(visibleSats());
  } else if (id === "quakes-toggle" || id === "quake-feed") {
    showQuakes = document.getElementById("quakes-toggle").checked;
    document.getElementById("quake-options").classList.toggle("hidden", !showQuakes);
    if (showQuakes) await loadQuakes(document.getElementById("quake-feed").value);
    renderQuakes();
  } else if (id === "plate-frame") {
    plateFrame = ev.target.value;
    renderStationBox();
  }
});

// USGS feed'i dakikada bir guncellenir; katman aciksa 5 dk'da bir tazele
setInterval(async () => {
  if (!showQuakes) return;
  quakeFeedLoaded = null;
  await loadQuakes(document.getElementById("quake-feed").value);
  renderQuakes();
}, 5 * 60000);

document.addEventListener("input", (ev) => {
  if (ev.target.id !== "data-filter") return;
  dataFilter = ev.target.value;
  renderDataTable();
});

document.addEventListener("keydown", (ev) => {
  if (ev.target.tagName === "INPUT") return;
  const win = document.getElementById("data-window");
  if (!win) return;
  if (ev.key === "d" || ev.key === "D") {
    win.classList.contains("hidden") ? openDataWindow() : closeDataWindow();
  }
  if (ev.key === "Escape") closeDataWindow();
});

// DATA_COLUMNS tanimlandiktan sonra calismali
setupChoroplethSelect();
