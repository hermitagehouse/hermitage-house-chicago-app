// WALK TIMES. The app keeps no figures of its own: it reads the website's one list, GET /api/walks (src/walks.js in the website's code),
// so the app and the site cannot drift apart. The minutes are Google's walking time from the house (Hannah, Dec 8, 2026);
// the direction links start at the corner, like the site's. Never put the address here.
// walks-saved.js (WALKS_FALLBACK) is only for a phone that has never reached the site. tools/sync-shallwe.mjs writes it from the site's list;
// the site's own answer, kept on the phone, replaces it as soon as one arrives.
// What the phone has now: the site's last answer if it has one, otherwise the fallback.
function walkList() {
  try { var j = JSON.parse(LS.getItem('walks') || 'null'); if (j && j.length) return j; } catch (e) {}
  return WALKS_FALLBACK;
}
function walkStop(key) { var l = walkList(); for (var i = 0; i < l.length; i++) if (l[i].key === key) return l[i]; return null; }
// "7 min walk", or the site's words when it gives no minutes ("A short walk").
function walkWords(s, short) { return !s ? '' : s.mins ? s.mins + (short ? ' min' : ' min walk') : (s.words || ''); }
// Asks the site for its list; calls back with it (and keeps it on the phone) when it differs from what is shown. Quiet on failure.
function loadWalks(cb) {
  var before = JSON.stringify(walkList());
  fetch(SITE + '/api/walks', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
    if (!j || !j.ok || !j.stops || !j.stops.length) return;
    var now = JSON.stringify(j.stops);
    try { LS.setItem('walks', now); } catch (e) {}
    if (now !== before && cb) cb(j.stops);
  }).catch(function () {});
}
