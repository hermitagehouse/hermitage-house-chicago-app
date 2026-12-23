// Chicago street-grid geography shared by the places page and the manage page: where an address sits on the grid (800 address
// numbers = 1 mile; x counts west of State St, y counts north of Madison St), neighborhood centers, and a rough latitude and
// longitude from that grid (good to about a block). The corner of Ainslie and Hermitage is the home point; it is never shown.
window.HHGeo = (function () {
// "Closest to the apartments": real distance from the corner of Ainslie and Hermitage, worked out from each place's address
// on Chicago's street grid (800 address numbers = 1 mile; x counts west of State St, y counts north of Madison St).
// The corner is only used to sort; it is never shown.
var HOME = [1734, 4900];
var NS = { state: 0, wabash: -45, michigan: -100, dearborn: 36, lasalle: 140, wells: 200, franklin: 300, orleans: 340, halsted: 800, sheffield: 1000, racine: 1200,
  ashland: 1600, paulina: 1700, hermitage: 1734, ravenswood: 1800, wolcott: 1900, damen: 2000, leavitt: 2200, western: 2400, campbell: 2500, california: 2800, kedzie: 3200,
  'kedzie blvd': 3200, pulaski: 4000, rush: -50, 'st clair': -200, fairbanks: -400, prairie: -300, ellis: -1000, greenwood: -1100, harper: -1500, 'stony island': -1600,
  wacker: 350, canal: 500, clinton: 540, jefferson: 600, desplaines: 700, green: 832, peoria: 900, sangamon: 932, morgan: 1000, carpenter: 1032, aberdeen: 1100, southport: 1400,
  wood: 1800, albany: 3100, kingsbury: 600, dayton: 700, federal: 50, field: -400, 'riverside': 450, 'riverside plaza': 450, 'central park': 3600, central: 5600, cannon: 250, 'lincoln park w': 400, stockton: 200, kenmore: 1040, winthrop: 1100, magnolia: 1240, glenwood: 1400 };
var EW = { madison: 0, washington: 100, randolph: 150, lake: 200, wacker: 300, kinzie: 400, hubbard: 430, illinois: 500, grand: 530, ohio: 600, huron: 700, superior: 730,
  chicago: 800, institute: 830, oak: 1000, division: 1200, blackhawk: 1500, north: 1600, willow: 1700, armitage: 2000, palmer: 2200, webster: 2200, fullerton: 2400,
  diversey: 2800, nelson: 3000, belmont: 3200, addison: 3600, 'irving park': 4000, montrose: 4400, sunnyside: 4500, wilson: 4600, lawrence: 4800, ainslie: 4900,
  winnemac: 5000, argyle: 5000, foster: 5200, balmoral: 5400, catalpa: 5500, 'bryn mawr': 5600, devon: 6400, jackson: -300, roosevelt: -1200,
  monroe: -100, adams: -200, taylor: -1000, fulton: 300, 'fulton market': 300, erie: 660, ontario: 630, chestnut: 860, delaware: 900, walton: 932, maple: 1000, elm: 1100,
  cortland: 1900, wrightwood: 2600, 'logan': 2600, roscoe: 3400, cornelia: 3500, summerdale: 5300, berwyn: 5300, thorndale: 5900, jarvis: 7400, howard: 7600, cermak: -2200 };
// Streets that run on a slant: where they sit (x) at a given point north (y).
var DIAG = {
  // Nov 30, 2026: Clark, Broadway and Milwaukee re-drawn from the map positions of our own cards on them (ShallWe's coordinate reference). Milwaukee used to stop at
  // 2600 North, which pinned every address beyond it at Kedzie (QA, Nov 29: a 53-minute walk read as 6). It now runs to Jefferson Park and beyond.
  clark: [[0, 108], [1600, 106], [1816, 215], [2440, 483], [3312, 920], [3540, 1070], [3800, 1216], [4416, 1467], [4659, 1494], [4882, 1527], [5250, 1543], [5550, 1541], [5740, 1571], [6157, 1592], [6500, 1636], [7600, 1750]],
  broadway: [[2800, 590], [3330, 595], [3463, 646], [3726, 771], [3906, 803], [4753, 1174], [4802, 1196], [6400, 1195]],
  lincoln: [[1800, 400], [2400, 800], [3200, 1600], [4000, 2000], [4400, 2200], [4800, 2400], [5600, 2800]],
  milwaukee: [[400, 655], [700, 985], [1070, 1415], [1270, 1650], [1560, 1960], [1910, 2360], [2140, 2620], [2430, 2960], [2600, 3185], [2940, 3575], [4040, 4870], [4360, 5080], [4915, 5445], [5600, 5900]],
  // Lake Shore Drive follows the shore, so it is not one line on the grid. North of North Avenue it swings west; south of the river it swings east. Good to a few blocks.
  'lake shore': [[-5000, -1750], [-2400, -750], [-800, -480], [0, -350], [1000, -170], [1524, -113], [2401, 89], [3200, 400], [4000, 640], [4400, 700], [5200, 790], [5800, 1000]],
  sheridan: [[3900, 1000], [6300, 1000], [6500, 1200], [7300, 1320], [7600, 1350]],
  ogden: [[0, 1650], [800, 1150]]
};
function along(pts, y) {
  if (y <= pts[0][0]) return pts[0][1];
  for (var i = 1; i < pts.length; i++) if (y <= pts[i][0]) { var a = pts[i - 1], b = pts[i]; return a[1] + (b[1] - a[1]) * (y - a[0]) / (b[0] - a[0]); }
  return pts[pts.length - 1][1];
}
// Nov 5, 2026 (for Plan an evening, where a 10-minute walk has to be measured from the real address): number ranges ("1478-80"),
// half numbers ("5409 1/2"), numbered streets ("E 53rd St") and unit or floor endings ("#1", "Suite B", "3rd Floor") are read too.
// South of Madison the first three miles are not 800 numbers long: Roosevelt (1200 S) is one mile, Cermak (2200 S) two, 31st Street three; after that
// it is 800 to the mile again. Nov 30, 2026: without this the whole South Side read about half a mile too far south (measured against the map).
function southY(n) { return n <= 1200 ? n * 800 / 1200 : n <= 2200 ? 800 + (n - 1200) * 0.8 : n <= 3100 ? 1600 + (n - 2200) * 800 / 900 : n - 700; }
function cleanAddress(address) {
  var a = String(address || '').split(',')[0];
  a = a.replace(/^(\s*\d+)\s*[-\u2013]\s*\d+/, '$1').replace(/^(\s*\d+)\s+1\/2\b/, '$1').replace(/^(\s*\d+)\s*\u00bd/, '$1');
  for (var i = 0; i < 3; i++) a = a.replace(/\s+(?:#\s*\S+|(?:suite|ste\.?|unit|level)\s+\S+|\d+(?:st|nd|rd|th)\s+floor|ground\s+floor|\([^)]*\)|[a-z]\d+)\s*$/i, '');
  return a.trim();
}
function gridPoint(address) {
  var m = /^\s*(\d+)\s+([NSEW])\.?\s+([A-Za-z0-9' .]+?)(?:\s+(?:St|Ave|Rd|Blvd|Dr|Pl|Pkwy|Ter|Ct|Ln|Way)\b\.?)?\s*$/i.exec(cleanAddress(address)) || /^\s*(\d+)\s+([NSEW])\.?\s+([A-Za-z' .]+?)(?:\s+(?:St|Ave|Rd|Blvd|Dr|Pl|Pkwy|Ter|Ct|Ln|Way)\b\.?)?\s*(?=[,;(/]|$)/i.exec(String(address || ''));
  if (!m) {   // "Corner of W Sunnyside and N Ravenswood"
    var c = /corner of\s+(?:[NSEW]\.?\s+)?([A-Za-z' ]+?)(?:\s+(?:St|Ave|Rd|Blvd|Dr)s?)?\s+and\s+(?:[NSEW]\.?\s+)?([A-Za-z' ]+?)(?:\s+(?:St|Ave|Rd|Blvd|Dr)s?)?\b/i.exec(String(address || ''));
    if (!c) return null;
    var a1 = c[1].toLowerCase(), a2 = c[2].toLowerCase();
    var ewY = function (v) { return v < 0 ? -southY(-v) : v; };
    if (NS[a1] !== undefined && EW[a2] !== undefined) return [NS[a1], ewY(EW[a2])];
    if (NS[a2] !== undefined && EW[a1] !== undefined) return [NS[a2], ewY(EW[a1])];
    return null;
  }
  var n = +m[1], dir = m[2].toUpperCase(), name = m[3].toLowerCase().replace(/^dusable /, '').replace(/\./g, '').trim();
  if (dir === 'N' || dir === 'S') {
    var y = dir === 'N' ? n : -southY(n);
    if (DIAG[name]) return [along(DIAG[name], y), y];
    if (NS[name] !== undefined) return [NS[name], y];
    return null;
  }
  var x = dir === 'W' ? n : -n, num = /^(\d+)(?:st|nd|rd|th)$/.exec(name);
  if (num) return [x, -southY(num[1] * 100)];   // "53rd" sits at 5300 S
  if (EW[name] !== undefined && EW[name] < 0) return [x, -southY(-EW[name])];
  return EW[name] !== undefined ? [x, EW[name]] : null;
}
// When a place has no address we can place, fall back to the middle of its neighborhood.
var HOOD = { 'Andersonville': [1550, 5300], 'Andersonville/Uptown border': [1300, 5000], 'Ravenswood': [1900, 4600], 'Uptown': [1000, 4600], 'Lincoln Square': [2300, 4700],
  'Lakeview': [1000, 3300], 'Northalsted': [800, 3400], 'North Center': [2000, 4000], 'Albany Park': [3600, 4800], 'North Park': [3400, 5600], 'Lincoln Park': [700, 2300],
  'Logan Square': [3000, 2500], 'Old Town': [300, 1500], 'Wicker Park': [1700, 1500], 'Gold Coast': [50, 1100], 'River North': [250, 500], 'Streeterville': [-300, 700],
  'Magnificent Mile': [-100, 600], 'Loop': [0, 0], 'West Loop': [1000, 50], 'Hyde Park': [-1300, -5400],
  'Edgewater': [1300, 5700], 'South Loop': [0, -1600], 'Museum Campus': [-600, -1300], 'Pilsen': [1800, -1800], 'Irving Park': [4000, 4000], 'Humboldt Park': [3200, 1400],
  'Wrigleyville': [1060, 3600], 'Near West Side': [1400, -200], 'East Garfield Park': [3600, 100], 'Washington Park': [-700, -5600], 'Jackson Park': [-1600, -6000], 'Pullman': [-700, -11200],
  'Northwest side': [4000, 4300], 'Evanston and suburbs': [800, 9400], 'West Town': [1800, 900], 'Bucktown': [2000, 2000], 'Goose Island': [1000, 1400], 'Rogers Park': [1300, 7000], 'Bridgeport': [900, -2700], 'Chinatown': [200, -1700], 'Little Village': [3700, -2070], 'Bronzeville': [-350, -3200] };   // Oct 19: the areas decided Oct 18

  // Nov 30, 2026 (Hannah, via ShallWe: "if we're referencing a map, we need to go ahead and just go with that map's figures for measurement"): a card may
  // carry a real latitude and longitude (looked up once by ShallWe, US Census geocoder). They are turned into the same grid units as everything else, at
  // the true scale, so the arithmetic downstream does not change: Plan an evening still ADDS the east-west and north-south legs, the way you walk a grid.
  // Chicago's streets sit about 1.2 degrees off true north (they follow the survey meridian), so the turn is part of the conversion; the numbers were
  // fitted to 391 of our own cards on straight streets (middle difference between the two methods: about half a short block).
  var LAT0 = 41.8819, LNG0 = -87.6278, MLAT = 69.05, MLNG = 51.46, ROT = 0.02116, AX = -17.4, AY = -27.5;
  function fromLatLng(lat, lng) { var E = -(lng - LNG0) * MLNG * 800, N = (lat - LAT0) * MLAT * 800; return [AX + E - ROT * N, AY + N + ROT * E]; }
  function toLatLng(pt) {
    if (!pt) return null;
    var u = pt[0] - AX, v = pt[1] - AY, k = 1 + ROT * ROT, E = (u + ROT * v) / k, N = (v - ROT * u) / k;
    return [Math.round((LAT0 + N / 800 / MLAT) * 1e5) / 1e5, Math.round((LNG0 - E / 800 / MLNG) * 1e5) / 1e5];
  }
  // Where a card is. The stored coordinate counts only while the address it was looked up from (geoFrom) is still the card's address: change the address
  // and the card falls back to the street grid until ShallWe looks it up again, so a stale position can never be shown as fact.
  function pointOf(p) {
    if (!p) return null;
    if (typeof p.lat === 'number' && typeof p.lng === 'number' && p.geoFrom && String(p.geoFrom).trim() === String(p.address || '').trim()) return fromLatLng(p.lat, p.lng);
    return gridPoint(p.address);
  }
  function pointFor(address, hood) { return gridPoint(address) || HOOD[hood] || null; }
  function miles(a, b) { return Math.sqrt(Math.pow(a[0] - b[0], 2) + Math.pow(a[1] - b[1], 2)) / 800; }
  return { gridPoint: gridPoint, HOOD: HOOD, HOME: HOME, toLatLng: toLatLng, fromLatLng: fromLatLng, pointOf: pointOf, pointFor: pointFor, miles: miles };
})();
