// Events during a stay, grouped by week (Hannah, Dec 17, 2026, 11:17am: "Thats better. Publish", on the four-week drop-down picture).
// Used by My Stay (account.html, guest page and host preview) and the guide's "Happening during your stay" block (guide.js).
// The phone app draws My Stay with its own code and does not use this file.
//
// The rules:
// - "Seasonal favorites" leads: an event that runs two weeks or longer (to minus from is 14 days or more), or a guide card in the stay by a
//   season tag only (no dates). Ordered by the one that runs latest first, so a run that ends the day after arrival sits at the bottom.
// - Then one drop-down per week of the stay, counted from arrival in 7-day blocks (Jan 2 to 8, Jan 9 to 15, ...). The first block reads
//   "Your first week, Jan 2 to 8"; the others are plain dates.
// - Once the guest is staying, the weeks count from the current week: past weeks drop off.
// - Four weeks show; the rest of the stay sits in one last drop-down, "Later in your stay".
// - The current week (the first week, before arrival) opens by itself. Everything else starts closed.
// - When two weeks or less of the stay are left (14 days or fewer from arrival, or from today once staying), there are no drop-downs:
//   the plain list (rule 40 order) shows instead.
// - An event that is already over is never listed. An event that runs across two weeks shows in both.
(function () {
  function D(k) { var p = String(k).split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]); }
  function K(t) { return new Date(t).toISOString().slice(0, 10); }
  function days(a, b) { return Math.round((D(b) - D(a)) / 864e5); }
  function plus(k, n) { return K(D(k) + n * 864e5); }
  var SM = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function sd(k) { var p = String(k).split('-'); return SM[+p[1] - 1] + ' ' + (+p[2]); }
  function span(a, b) { return a === b ? sd(a) : (a.slice(5, 7) === b.slice(5, 7) ? sd(a) + ' to ' + (+b.slice(8)) : sd(a) + ' to ' + sd(b)); }
  function last(p) { return p.to || p.from || ''; }
  function seasonal(p) { return !p.from || days(p.from, last(p)) >= 14; }

  // list: cards already chosen for the stay (dated cards touching it; on the guide also season-tag cards). a, b: the stay's first and last day.
  // Returns null when the plain list should show; otherwise { groups: [{ label, items, open }] }.
  function group(list, a, b, today) {
    var ref = a > today ? a : today;
    if (days(ref, b) <= 14) return null;
    var live = list.filter(function (p) { return !p.from || last(p) >= ref; });   // over before arrival (or before today, once staying): never listed
    var sea = live.filter(seasonal).sort(function (x, y) {
      if (!x.from !== !y.from) return x.from ? -1 : 1;   // dated runs first, season-tag-only cards after
      var lx = last(x), ly = last(y); return lx > ly ? -1 : lx < ly ? 1 : (x.from < y.from ? -1 : x.from > y.from ? 1 : 0);
    });
    var rest = live.filter(function (p) { return !seasonal(p); });
    var c = Math.floor(days(a, ref) / 7), n = Math.max(0, Math.floor((days(a, b) - 1) / 7)), groups = [];   // b is check-out day: a one-day last block folds into the week before
    if (sea.length) groups.push({ label: 'Seasonal favorites', items: sea, open: false });
    function within(s, e) {
      return rest.filter(function (p) { return p.from <= e && last(p) >= s; })
        .sort(function (x, y) { return x.from < y.from ? -1 : x.from > y.from ? 1 : (last(x) < last(y) ? -1 : last(x) > last(y) ? 1 : 0); });
    }
    for (var i = c; i <= n && i < c + 4; i++) {
      var s = plus(a, 7 * i), e = i === n ? b : plus(a, 7 * i + 6); if (e > b) e = b;
      groups.push({ label: (i === 0 ? 'Your first week, ' : '') + span(s, e), items: within(s, e), open: i === c });
    }
    if (n >= c + 4) groups.push({ label: 'Later in your stay', items: within(plus(a, 7 * (c + 4)), b), open: false });
    return { groups: groups };
  }
  function count(n) { return n ? n + (n === 1 ? ' event' : ' events') : 'none yet'; }
  window.HHStayWeeks = { group: group, count: count, sd: sd };
})();
