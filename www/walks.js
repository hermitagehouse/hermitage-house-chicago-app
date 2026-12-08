// WALK TIMES (Dec 8, 2026, held, not released). The app no longer keeps its own figures: it reads the website's one list,
// GET /api/walks (src/walks.js in the website repo), so the app and the site cannot drift apart again.
// The minutes are Google's walking time from the house (Hannah, Dec 8); the direction links start at the corner, like the site's.
// WALKS_FALLBACK is only for a phone that has never reached the site; it is a copy of the site's list on Dec 8 and is replaced by the site's
// answer (kept on the phone) as soon as one arrives. Never put the address here.
var WALKS_FALLBACK = [
  { key: 'clark', group: 'food', name: 'Restaurants and shops on N Clark', mins: null, words: 'A short walk', link: 'https://www.google.com/maps/dir/?api=1&origin=N+Ravenswood+Ave+%26+W+Ainslie+St,+Chicago,+IL&destination=N+Clark+St+%26+W+Ainslie+St,+Chicago,+IL&travelmode=walking' },
  { key: 'marianos', group: 'food', name: 'Mariano’s', mins: 7, to: "Mariano's, 1800 W Lawrence Ave, Chicago, IL", link: "https://www.google.com/maps/dir/?api=1&origin=N+Ravenswood+Ave+%26+W+Ainslie+St,+Chicago,+IL&destination=Mariano's,+1800+W+Lawrence+Ave,+Chicago,+IL&travelmode=walking" },
  { key: 'metra', group: 'train', name: 'Metra UP-N, Ravenswood station', mins: 5, to: 'Ravenswood Metra Station, Chicago, IL', link: 'https://www.google.com/maps/dir/?api=1&origin=N+Ravenswood+Ave+%26+W+Ainslie+St,+Chicago,+IL&destination=Ravenswood+Metra+Station,+Chicago,+IL&travelmode=walking' },
  { key: 'red', group: 'train', name: 'Red Line, Lawrence', mins: 22, to: 'Lawrence CTA Red Line Station, 1120 W Lawrence Ave, Chicago, IL', link: 'https://www.google.com/maps/dir/?api=1&origin=N+Ravenswood+Ave+%26+W+Ainslie+St,+Chicago,+IL&destination=Lawrence+CTA+Red+Line+Station,+1120+W+Lawrence+Ave,+Chicago,+IL&travelmode=walking' },
  { key: 'brown', group: 'train', name: 'Brown Line, Damen', mins: 16, to: 'Damen CTA Brown Line Station, 4643 N Damen Ave, Chicago, IL', link: 'https://www.google.com/maps/dir/?api=1&origin=N+Ravenswood+Ave+%26+W+Ainslie+St,+Chicago,+IL&destination=Damen+CTA+Brown+Line+Station,+4643+N+Damen+Ave,+Chicago,+IL&travelmode=walking' },
  { key: 'wrigley', group: 'near', name: 'Wrigley Field', mins: null, words: 'A short drive, bike ride or scooter ride', link: 'https://www.google.com/maps/dir/?api=1&origin=N+Ravenswood+Ave+%26+W+Ainslie+St,+Chicago,+IL&destination=Wrigley+Field,+Chicago,+IL&travelmode=bicycling' },
  { key: 'beach', group: 'near', name: 'Montrose Beach and MonDOG Beach', mins: null, words: 'A short drive, bike ride or scooter ride', link: 'https://www.google.com/maps/dir/?api=1&origin=N+Ravenswood+Ave+%26+W+Ainslie+St,+Chicago,+IL&destination=Montrose+Beach,+Chicago,+IL&travelmode=driving' }
];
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
