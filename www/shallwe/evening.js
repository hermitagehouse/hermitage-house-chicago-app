// Plan an evening (Hannah, Nov 5, 2026, 9:45pm to 9:48pm, in ShallWe's chat; asks/build--shallwe--plan-an-evening-multi-stop-nov5.md
// and asks/build--shallwe--plan-an-evening-answers-nov5.md). Inside ShallWe a guest picks "Find a place" or "Plan an evening".
// The evening is two or three stops that fit together: each stop is open when the guest gets there (from the card's own hours,
// the one place hours are kept), and each stop is close to the one before for how they are getting around: walking 15 minutes
// at most, train or bus, car or bike 20 minutes at most. The evening starts wherever the guest picks: the apartment, where they
// are now, or a neighborhood; the first stop is near that point. Hannah's picks go first. Same squares, pills and cards as the
// rest of the page. The apartment is only a starting point for the math: no time or distance from it is ever shown.
(function () {
  var live = document.getElementById('g-live');
  if (!live) return;
  var G = null, box = null, pts = {}, plans = [], at = 0, swapSeen = {}, tries = 0;
  var EVENINGS = [
    { key: 'dd', e: '🍝', name: 'Dinner and drinks', blurb: 'Two stops', stops: ['dinner', 'drinks'], start: 19 * 60 },
    { key: 'ddl', e: '🌙', name: 'Dinner, drinks and a late one', blurb: 'Three stops', stops: ['dinner', 'drinks', 'late'], start: 19 * 60 },
    { key: 'hd', e: '🍹', name: 'Happy hour, then dinner', blurb: 'Two stops, starts early', stops: ['happy', 'dinner'], start: 17 * 60 },
    { key: 'ds', e: '🎭', name: 'Dinner and a show', blurb: 'Music, comedy or theater', stops: ['dinner', 'show'], start: 18 * 60 }
  ];
  var ROLE = {
    dinner: { label: 'Dinner', dur: 90 },
    drinks: { label: 'Drinks', dur: 60 },
    late: { label: 'A late one', dur: 75 },
    happy: { label: 'Happy hour', dur: 75 },
    show: { label: 'A show', dur: 120 }
  };
  var TRAVEL = [['walk', '🚶', 'Walking', 'Up to 15 minutes between stops'], ['transit', '🚇', 'Train or bus', 'Up to 20 minutes'], ['car', '🚗', 'Car or rideshare', 'Up to 20 minutes'], ['bike', '🚲', 'Bike', 'Up to 20 minutes']];
  var CAP = { walk: 15, transit: 20, car: 20, bike: 20 };
  var TIMES = [17 * 60, 18 * 60, 19 * 60, 20 * 60, 21 * 60];
  var a = fresh();
  function fresh() { return { ev: null, whos: [], cons: [], day: '', time: 0, travel: '', from: '', hood: '', here: null, hereLL: null }; }
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; }

  // ---- where things are, and how long it takes to get between them ----
  function pointOf(p) { if (pts[p.id] === undefined) pts[p.id] = window.HHGeo.pointOf(p) || null; return pts[p.id]; }
  function startPoint() {
    if (a.from === 'home') return window.HHGeo.HOME;
    if (a.from === 'here') return a.here;
    if (a.from === 'hood') return window.HHGeo.HOOD[a.hood] || null;
    return null;
  }
  function minutes(p, q, how) {
    var man = (Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1])) / 800;
    // Nov 30, 2026: walking is 23 minutes a mile, the pace Google Maps walks at on these streets (QA measured 102 legs; the page used 20 and ran short)
    var m = how === 'walk' ? man * 23 : how === 'bike' ? man * 6 + 2 : how === 'car' ? man * 3.5 + 5 : man * 4.5 + 8;
    return Math.max(2, Math.round(m));
  }
  // ---- Google's own walking minutes for the evening on screen (Hannah, Nov 30, 2026: "Why can't we just use their estimated time? ... Why should we guess?") ----
  // The page still picks the stops with its own arithmetic. Then, for the one evening about to be shown, it asks our server for Google's walking minutes
  // (one request for the whole evening). If Google puts a leg over the 15-minute limit, or the later arrival finds a stop shut, that evening is passed over
  // for the next one, up to WALK_TRIES times; after that the evening is shown with Google's true minutes. No answer in 5 seconds, no key, or the daily cap
  // reached: the page's own estimate is shown, worded as an estimate. Nothing from Google is kept.
  var WALK_TRIES = 3;
  function askGoogle(pl, done) {
    var body = { ids: pl.stops.map(function (s) { return s.p.id; }) }, ended = false;
    if (a.from === 'here' && a.hereLL) body.here = { lat: a.hereLL[0], lng: a.hereLL[1] };
    function finish(legs) { if (ended) return; ended = true; clearTimeout(timer); done(legs); }
    var timer = setTimeout(function () { finish(null); }, 5000);
    try {
      fetch('/api/walk', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
        .then(function (r) { return r.json(); }).then(function (d) { finish(d && d.ok && Array.isArray(d.legs) ? d.legs : null); }).catch(function () { finish(null); });
    } catch (e) { finish(null); }
  }
  function withGoogle(pl, legs) {
    var off = a.from === 'here' ? 0 : 1, over = false, shut = false, prev = null;
    var stops = pl.stops.map(function (s, i) {
      var n = { role: s.role, p: s.p, t: s.t, m: s.m }, leg = legs[i - off];
      if (leg) { n.m = leg.min; n.mi = leg.mi; n.g = true; if (leg.min > CAP.walk) over = true; }
      if (prev) { n.t = round5(prev.t + ROLE[prev.role].dur + n.m); if (!fitsRole(n.p, n.role, n.t)) shut = true; }
      prev = n; return n;
    });
    return { stops: stops, bad: over || shut };
  }
  function checkWalk(pl) {
    pl.g = 'wait';
    askGoogle(pl, function (legs) {
      if (!legs) pl.g = 'none';
      else {
        var r = withGoogle(pl, legs), i = plans.indexOf(pl);
        if (r.bad && !pl.swapped && tries < WALK_TRIES && plans.length > 1 && i >= 0) { tries++; plans.splice(i, 1); if (at >= plans.length) at = 0; }
        else { pl.stops = r.stops; pl.g = 'ok'; }
      }
      if (current() === 'plan') redraw();
    });
  }
  function milesBetween(p, q) { return (Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1])) / 800; }
  function legWords(m, how) { return how === 'walk' ? m + ' min walk' : how === 'bike' ? m + ' min bike ride' : how === 'car' ? 'About ' + m + ' min by car' : 'About ' + m + ' min by train or bus'; }
  function legIcon(how) { return { walk: '🚶', transit: '🚇', car: '🚗', bike: '🚲' }[how]; }

  // ---- open hours ----
  function dayOf() { return G.dayIdx(a.day); }
  function openFor(p, from, to) {
    var d = dayOf();
    return G.hoursRules(p.hours).some(function (r) { return r.days[d] && r.o <= from && r.c >= to; });   // Nov 30, 2026: the fuller hours reader, so a card with labelled lines ("Sat brunch 11am-3pm, dinner 4pm-3am") can be a stop
  }
  function kitchenClose(p) {
    var m = /kitchen\s+(?:open\s+)?(?:until|till|to)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)/i.exec(p.hours || '');
    if (!m) return 0;
    var h = +m[1] % 12 + (m[3].toLowerCase() === 'pm' ? 12 : 0), t = h * 60 + (+m[2] || 0);
    return t < 6 * 60 ? t + 1440 : t;
  }
  // Happy hours are written many ways ("Tue-Sun 4-6pm", "Mon-Thu: drinks 2-6pm", "Sun all day", "Half-price: Mon-Thu 4-6pm and Fri 3-6pm"):
  // every day-and-time pair in the text is read; a happy hour with no days or times written ("yes") cannot be planned around.
  var HH = /\b(daily|every day|(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*(?:\s*-\s*(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*)?)\b[^0-9;]{0,20}?(\d{1,2}(?::\d{2})?\s*(?:am|pm)?\s*(?:-|to)\s*\d{1,2}(?::\d{2})?\s*(?:am|pm))/gi;
  var HHALL = /\b(daily|every day|(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*(?:\s*-\s*(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*)?)\s+all day/gi;
  function happyAt(p, t) {
    var text = String(p.happy || ''), d = dayOf(), m, hit = false;
    HH.lastIndex = 0; while ((m = HH.exec(text))) { if (G.parseHours(m[1] + ' ' + m[2]).some(function (r) { return r.days[d] && r.o <= t && r.c >= t + 30; })) hit = true; }
    HHALL.lastIndex = 0; while ((m = HHALL.exec(text))) { if (G.parseHours(m[1] + ' 12am-11:59pm').some(function (r) { return r.days[d]; })) hit = true; }
    return hit;
  }
  // ---- which places can be which stop ----
  var NOT_DINNER = /bakery|coffee|cafe|café|breakfast|brunch|ice cream|donut|doughnut|dessert|juice|deli|bagel|gelato|creamery/i;
  var SHOW = /music|jazz|blues|comedy|improv|theat|magic|cabaret|drag|concert|opera|symphony|dance/i;
  function fitsRole(p, role, t) {
    var dur = ROLE[role].dur;
    if (role === 'dinner') {
      if (p.kind === 'Food') { var dinnerish = G.mealTimes(p, dayOf()).indexOf('dinner') >= 0 || !NOT_DINNER.test((p.type || '') + ' ' + p.name); return dinnerish && openFor(p, t, t + 60); }
      if (p.kind === 'Bars') { var k = kitchenClose(p); return k >= t + 60 && openFor(p, t, t + 60); }
      return false;
    }
    if (role === 'drinks') return p.kind === 'Bars' && openFor(p, t, t + dur);
    if (role === 'late') return p.kind === 'Bars' && openFor(p, t, t + 90);
    if (role === 'happy') return (p.kind === 'Bars' || p.kind === 'Food') && openFor(p, t, t + 60) && happyAt(p, t);
    if (role === 'show') {   // theaters and clubs post shows, not hours ("By show; see the calendar"): those are planned with a line to check the calendar
      if (p.kind !== 'Culture' || !SHOW.test((p.type || '') + ' ' + (p.tags || []).join(' '))) return false;
      return G.hoursRules(p.hours).length ? openFor(p, t, t + 60) : /by show/i.test(p.hours || '');
    }
    return false;
  }
  function eligible(p, role) {
    if (p.exp || p.temp || p.kind === 'Festivals and events' || !p.hours || !pointOf(p)) return false;
    if (a.whos.indexOf('dog') >= 0 && p.dog !== 'yes') return false;
    if (a.whos.indexOf('kids') >= 0 && G.is21(p)) return false;
    for (var i = 0; i < a.cons.length; i++) {
      var c = a.cons[i];
      if ((c === 'v' || c === 'vg' || c === 'gf') && role !== 'dinner' && !(role === 'happy' && p.kind === 'Food')) continue;   // a diet is for the food stops
      if (!G.consOk(p, c)) return false;
    }
    return true;
  }
  var jit = {};
  function score(p, role, mins) {
    var s = (p.pick ? 30 : 0) + (p.hnote ? 12 : 0) - mins * 1.5;
    var want = a.whos.indexOf('two') >= 0 ? 'date night' : (a.whos.indexOf('few') >= 0 || a.whos.indexOf('group') >= 0 ? 'out with friends' : '');
    if (want && (p.vibes || []).indexOf(want) >= 0) s += 15;
    if (role === 'late' && G.mealTimes(p, dayOf()).indexOf('late night') >= 0) s += 10;   // Nov 30, 2026 (Hannah): meal times come from the hours on the evening's own day
    if (role === 'dinner' && G.mealTimes(p, dayOf()).indexOf('dinner') >= 0) s += 5;
    if (jit[p.id] === undefined) jit[p.id] = Math.random() * 8;
    return s + jit[p.id];
  }
  function round5(t) { return Math.ceil(t / 5) * 5; }
  // Candidates for one stop: near the point before it, open when the guest gets there.
  function options(role, from, t0, used, isFirst) {
    var out = [];
    G.places.forEach(function (p) {
      if (used.indexOf(p) >= 0 || !eligible(p, role)) return;
      var q = pointOf(p), m = minutes(from, q, a.travel);
      if (m > CAP[a.travel]) return;
      var t = isFirst ? t0 : round5(t0 + m);
      if (!fitsRole(p, role, t)) return;
      out.push({ p: p, m: m, t: t, s: score(p, role, m) });
    });
    return out.sort(function (x, y) { return y.s - x.s; });
  }
  function build() {
    var ev = EVENINGS.filter(function (e) { return e.key === a.ev; })[0], start = startPoint(), found = [];
    if (!ev || !start) return [];
    (function walk(i, from, t, used, chosen, total) {
      if (found.length >= 60) return;
      if (i === ev.stops.length) { found.push({ stops: chosen, s: total }); return; }
      var role = ev.stops[i], list = options(role, from, t, used, i === 0).slice(0, i === 0 ? 10 : 5);
      list.forEach(function (o) {
        var stop = { role: role, p: o.p, t: o.t, m: o.m };
        walk(i + 1, pointOf(o.p), o.t + ROLE[role].dur, used.concat([o.p]), chosen.concat([stop]), total + o.s);
      });
    })(0, start, a.time, [], [], 0);
    found.sort(function (x, y) { return y.s - x.s; });
    // "Show me another" should really be another: no two evenings in a row with the same first stop when there is a choice.
    var out = [], seen = {};
    found.forEach(function (pl) { var k = pl.stops.map(function (s) { return s.p.id; }).join('-'); if (seen[k]) return; seen[k] = 1; out.push(pl); });
    var spread = [], firsts = {};
    out.forEach(function (pl) { if (!firsts[pl.stops[0].p.id]) { firsts[pl.stops[0].p.id] = 1; spread.push(pl); } });
    out.forEach(function (pl) { if (spread.indexOf(pl) < 0) spread.push(pl); });
    return spread;
  }
  // Swap one stop: the next best place for that stop that still lets the rest of the evening work.
  function swap(i) {
    var pl = plans[at], ev = EVENINGS.filter(function (e) { return e.key === a.ev; })[0];
    var from = i === 0 ? startPoint() : pointOf(pl.stops[i - 1].p), t = i === 0 ? a.time : pl.stops[i - 1].t + ROLE[pl.stops[i - 1].role].dur;
    var used = pl.stops.map(function (s) { return s.p; });
    var key = at + ':' + i; swapSeen[key] = swapSeen[key] || [pl.stops[i].p.id];
    var list = options(ev.stops[i], from, t, used, i === 0);
    for (var k = 0; k < list.length; k++) {
      var o = list[k]; if (swapSeen[key].indexOf(o.p.id) >= 0) continue;
      var next = [{ role: ev.stops[i], p: o.p, t: o.t, m: o.m }], ok = true, prev = o;
      for (var j = i + 1; j < pl.stops.length; j++) {   // the later stops stay if they still fit after the change
        var s = pl.stops[j], q = pointOf(s.p), m = minutes(pointOf(prev.p), q, a.travel), tt = round5(prev.t + ROLE[next[next.length - 1].role].dur + m);
        if (m > CAP[a.travel] || !fitsRole(s.p, s.role, tt)) { ok = false; break; }
        next.push({ role: s.role, p: s.p, t: tt, m: m }); prev = { p: s.p, t: tt };
      }
      if (!ok) continue;
      swapSeen[key].push(o.p.id);
      pl.stops = pl.stops.slice(0, i).concat(next); pl.g = undefined; pl.swapped = true;   // a changed evening is checked with Google again, and is not passed over (the guest chose it)
      return true;
    }
    return false;
  }

  // ---- words ----
  function clockWords(t) { t = t % 1440; var h = Math.floor(t / 60), m = t % 60, ap = h >= 12 ? 'pm' : 'am', hh = h % 12 || 12; return hh + (m ? ':' + (m < 10 ? '0' : '') + m : '') + ap; }
  function dayWords(k) { if (k === G.today) return 'Tonight'; if (k === G.plusDays(1)) return 'Tomorrow'; return new Date(k + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }); }
  function evOf() { return EVENINGS.filter(function (e) { return e.key === a.ev; })[0]; }
  function whoWords() { var size = G.WHO.filter(function (w) { return G.SIZES.indexOf(w[0]) >= 0 && a.whos.indexOf(w[0]) >= 0; })[0], x = []; if (a.whos.indexOf('kids') >= 0) x.push('kids'); if (a.whos.indexOf('dog') >= 0) x.push('the dog'); return (size ? size[2] : 'Us') + (x.length ? ' + ' + x.join(' + ') : ''); }
  function fromWords() { return a.from === 'home' ? 'From the apartment' : a.from === 'here' ? 'From where you are' : 'From ' + a.hood; }

  // ---- screens ----
  var STEPS = ['ev', 'who', 'cons', 'when', 'go'];
  function stepHash(s) { return '#evening' + (s && s !== 'ev' ? '/' + s : ''); }
  function go(h, replace) {
    try { if (replace) history.replaceState(null, '', location.pathname + location.search + h); else history.pushState(null, '', location.pathname + location.search + h); } catch (e) { location.hash = h; }
    show();
  }
  function current() { var raw = (location.hash || '').slice(1); if (raw.split('/')[0] !== 'evening') return null; return raw.split('/')[1] || 'ev'; }
  function sw(on) {
    var d = el('div', 'gswitch'); d.setAttribute('role', 'group'); d.setAttribute('aria-label', 'Find a place or plan an evening');
    [['find', 'Find a place'], ['eve', 'Plan an evening']].forEach(function (o) {
      var b = el('button', '', o[1]); b.type = 'button'; b.setAttribute('aria-pressed', o[0] === on ? 'true' : 'false');
      b.addEventListener('click', function () {
        if (o[0] === on) return;
        if (o[0] === 'eve') { a = fresh(); go(stepHash('ev')); }
        else { go(''); }
      });
      d.appendChild(b);
    });
    return d;
  }
  function tile(e, t, s, on, click) {
    var b = el('button', 'gmood' + (on ? ' on' : '')); b.type = 'button'; b.setAttribute('aria-pressed', on ? 'true' : 'false');
    var ee = el('span', 'e', e); ee.setAttribute('aria-hidden', 'true'); b.appendChild(ee); b.appendChild(el('span', 't', t)); if (s) b.appendChild(el('span', 's', s));
    b.addEventListener('click', click); return b;
  }
  function chip(t, on, click) { var b = el('button', 'eve-chip', t); b.type = 'button'; b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.addEventListener('click', click); return b; }
  function stepFrame(n, q, l, backText, backTo) {
    var f = el('div', 'gstep');
    var bp = el('p', 'gbackp'), bb = el('button', 'gback', backText); bb.type = 'button'; bb.addEventListener('click', function () { if (backTo === null) go(''); else go(stepHash(backTo)); }); bp.appendChild(bb); f.appendChild(bp);
    var pr = el('div', 'gprog'); pr.setAttribute('aria-hidden', 'true'); var pi = el('i'); pi.style.width = (n / STEPS.length * 100) + '%'; pr.appendChild(pi); f.appendChild(pr);
    f.appendChild(el('p', 'gstep-n', 'Plan an evening · ' + n + ' of ' + STEPS.length));
    f.appendChild(el('h2', 'gmood-q', q)); if (l) f.appendChild(el('p', 'gmood-l', l));
    return f;
  }
  function acts(f, nextText, ok, next, skipText, skip) {
    var p = el('p', 'gstep-acts'), b = el('button', 'gnext', nextText); b.type = 'button'; b.disabled = !ok; b.addEventListener('click', next); p.appendChild(b);
    if (skipText) { var s = el('button', 'gback', skipText); s.type = 'button'; s.addEventListener('click', skip); p.appendChild(s); }
    f.appendChild(p);
  }
  function days() { var out = [], n = G.nowChicago(); for (var i = 0; i < 7; i++) { var k = G.plusDays(i); if (i === 0 && n.t > 21 * 60 + 30) continue; out.push(k); } return out; }
  function timesFor(k) { var n = G.nowChicago(); return TIMES.filter(function (t) { return k !== G.today || t > n.t + 15; }); }

  function drawEv() {
    var f = stepFrame(1, 'What kind of evening?', 'Tap one. Hannah’s picks go first, and every stop is close to the one before.', '‹ Back', null);
    var g = el('div', 'gmood-grid'); g.setAttribute('role', 'group');
    EVENINGS.forEach(function (e) { g.appendChild(tile(e.e, e.name, e.blurb, a.ev === e.key, function () { var keep = a.ev === e.key; a.ev = e.key; if (!keep) a.time = 0; go(stepHash('who')); })); });
    f.appendChild(g); return f;
  }
  function drawWho() {
    var f = stepFrame(2, "Who's coming?", 'Tap all that apply: how many, and kids or the dog.', '‹ Kind of evening', 'ev');
    var g = el('div', 'gmood-grid'); g.setAttribute('role', 'group');
    G.WHO.forEach(function (o) {
      g.appendChild(tile(o[1], o[2], o[3], a.whos.indexOf(o[0]) >= 0, function () {
        var i = a.whos.indexOf(o[0]);
        if (i >= 0) a.whos.splice(i, 1); else { if (G.SIZES.indexOf(o[0]) >= 0) a.whos = a.whos.filter(function (x) { return G.SIZES.indexOf(x) < 0; }); a.whos.push(o[0]); }
        redraw();
      }));
    });
    f.appendChild(g); acts(f, 'Next', a.whos.length > 0, function () { go(stepHash('cons')); }, 'Skip this one', function () { a.whos = []; go(stepHash('cons')); }); return f;
  }
  function drawCons() {
    var f = stepFrame(3, 'Any considerations?', 'Tap all that apply, or skip. A diet is matched at the food stops.', "‹ Who's coming?", 'who');
    var g = el('div', 'gmood-grid'); g.setAttribute('role', 'group');
    G.CONS.forEach(function (o) { g.appendChild(tile(o[1], o[2], '', a.cons.indexOf(o[0]) >= 0, function () { var i = a.cons.indexOf(o[0]); if (i >= 0) a.cons.splice(i, 1); else a.cons.push(o[0]); redraw(); })); });
    f.appendChild(g); acts(f, 'Next', true, function () { go(stepHash('when')); }, 'Skip this one', function () { a.cons = []; go(stepHash('when')); }); return f;
  }
  function drawWhen() {
    var f = stepFrame(4, 'When?', 'Pick a day and a time to start.', '‹ Considerations', 'cons');
    var ds = days(); if (ds.indexOf(a.day) < 0) a.day = ds[0];
    var ts = timesFor(a.day), ev = evOf();
    if (ts.indexOf(a.time) < 0) a.time = ts.indexOf(ev.start) >= 0 ? ev.start : (ts[0] || 0);
    f.appendChild(el('p', 'eve-sub', 'Day'));
    var c1 = el('div', 'eve-chips'); ds.forEach(function (k) { c1.appendChild(chip(dayWords(k), a.day === k, function () { a.day = k; redraw(); })); }); f.appendChild(c1);
    f.appendChild(el('p', 'eve-sub', 'Start at'));
    var c2 = el('div', 'eve-chips'); ts.forEach(function (t) { c2.appendChild(chip(clockWords(t), a.time === t, function () { a.time = t; redraw(); })); }); f.appendChild(c2);
    if (!ts.length) f.appendChild(el('p', 'note', 'It is too late to start tonight. Pick another day.'));
    acts(f, 'Next', !!(a.day && a.time), function () { go(stepHash('go')); }); return f;
  }
  function drawGo() {
    var f = stepFrame(5, 'Getting around', 'How are you getting from stop to stop, and where are you starting?', '‹ When', 'when');
    var g = el('div', 'gmood-grid'); g.setAttribute('role', 'group');
    TRAVEL.forEach(function (o) { g.appendChild(tile(o[1], o[2], o[3], a.travel === o[0], function () { a.travel = o[0]; redraw(); })); });
    f.appendChild(g);
    f.appendChild(el('p', 'eve-sub', 'Starting from'));
    var c = el('div', 'eve-chips');
    c.appendChild(chip('🏠 The apartment', a.from === 'home', function () { a.from = 'home'; redraw(); }));
    c.appendChild(chip('📍 Where I am now', a.from === 'here' && !!a.here, function () { locate(); }));
    c.appendChild(chip('🗺️ A neighborhood', a.from === 'hood', function () { a.from = 'hood'; redraw(); }));
    f.appendChild(c);
    // Legal, Nov 30, 2026 (Google Maps Platform Terms, 4.4(c)(iii)): the guest is told BEFORE the tap that their location goes to Google. The tap is the consent; this sentence is the notice. Legal's words; do not remove while "Where I am now" exists.
    f.appendChild(el('p', 'note eve-locnote', 'To use your location, we send it to Google Maps to work out walking times from where you are. Choose this only if you want that.'));
    var msg = el('p', 'note eve-msg'); msg.id = 'eve-msg'; msg.setAttribute('aria-live', 'polite'); f.appendChild(msg);
    if (a.from === 'hood') {
      var lab = el('label', 'eve-hood'); lab.appendChild(document.createTextNode('Neighborhood'));
      var sel = el('select'); var o0 = el('option', '', 'Pick one'); o0.value = ''; sel.appendChild(o0);
      hoods().forEach(function (h) { var o = el('option', '', h); o.value = h; if (h === a.hood) o.selected = true; sel.appendChild(o); });
      sel.addEventListener('change', function () { a.hood = sel.value; redraw(); });
      lab.appendChild(sel); f.appendChild(lab);
    }
    var ready = a.travel && (a.from === 'home' || (a.from === 'here' && a.here) || (a.from === 'hood' && a.hood));
    acts(f, 'Plan my evening', !!ready, function () { plans = build(); at = 0; swapSeen = {}; tries = 0; go(stepHash('plan')); });
    return f;
  }
  function hoods() {
    var have = {}; G.places.forEach(function (p) { if (!p.exp && p.hood && window.HHGeo.HOOD[p.hood] && pointOf(p)) have[p.hood] = 1; });
    return Object.keys(have).sort();
  }
  function locate() {
    var msg = $('eve-msg');
    if (!navigator.geolocation) { if (msg) msg.textContent = 'This browser cannot share where you are. Pick a neighborhood instead.'; return; }
    if (msg) msg.textContent = 'Finding where you are…';
    navigator.geolocation.getCurrentPosition(function (pos) {
      var c = pos.coords, here = window.HHGeo.fromLatLng(c.latitude, c.longitude), x = here[0], y = here[1];
      if (Math.abs(x) > 12000 || Math.abs(y) > 16000) { a.from = ''; a.here = null; redraw(); var m2 = $('eve-msg'); if (m2) m2.textContent = 'You look a long way from Chicago right now. Start from the apartment or pick a neighborhood.'; return; }
      a.from = 'here'; a.here = [x, y]; a.hereLL = [c.latitude, c.longitude]; redraw();
    }, function () { a.from = ''; a.here = null; redraw(); var m3 = $('eve-msg'); if (m3) m3.textContent = 'We could not get your location. Start from the apartment or pick a neighborhood.'; }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 });
  }
  function drawPlan() {
    var ev = evOf(), f = el('div', 'eve-result');
    var bp = el('p', 'gbackp'), bb = el('button', 'gback', '‹ Start over'); bb.type = 'button'; bb.addEventListener('click', function () { a = fresh(); go(stepHash('ev')); }); bp.appendChild(bb); f.appendChild(bp);
    var ttl = el('p', 'gmood-title'); var te = el('span', 'e', ev.e); te.setAttribute('aria-hidden', 'true'); ttl.appendChild(te); ttl.appendChild(el('span', 't', ev.name)); f.appendChild(ttl);
    var pills = el('div', 'gpills'); pills.setAttribute('role', 'group'); pills.setAttribute('aria-label', 'Your answers, tap one to change it');
    [[dayWords(a.day) + ' · ' + clockWords(a.time), 'when'], [whoWords(), 'who'], [a.cons.length ? a.cons.map(function (k) { return G.CONS.filter(function (c) { return c[0] === k; })[0][2]; }).join(', ') : 'No considerations', 'cons'],
      [TRAVEL.filter(function (t) { return t[0] === a.travel; })[0][2], 'go'], [fromWords(), 'go']].forEach(function (x) {
      var b = el('button', 'gpill set'); b.type = 'button'; var bb2 = el('b', '', x[0]); b.appendChild(bb2); b.addEventListener('click', function () { go(stepHash(x[1])); }); pills.appendChild(b);
    });
    f.appendChild(pills);
    var pl = plans[at];
    if (!pl) {
      var e = el('div', 'gempty'); e.appendChild(el('p', '', 'Nothing fits all of that yet: every stop has to be open at its time and close to the one before. Try a different start time or way of getting around (tap one above), or…'));
      var ask = el('a', 'gask', 'Shall we have Hannah plan it for you?'); ask.href = 'shallwe.html'; e.appendChild(ask); f.appendChild(e); return f;
    }
    if (a.travel === 'walk' && pl.g === undefined) checkWalk(pl);
    if (pl.g === 'wait') { var wt = el('p', 'note eve-wait', 'Checking the walking times with Google Maps…'); wt.setAttribute('aria-live', 'polite'); f.appendChild(wt); return f; }
    var ol = el('ol', 'eve-plan');
    pl.stops.forEach(function (s, i) {
      if (i > 0 || a.from === 'here') {
        var prev = i === 0 ? startPoint() : pointOf(pl.stops[i - 1].p), mi = s.g ? s.mi : milesBetween(prev, pointOf(s.p));
        var leg = el('li', 'eve-leg'); var li = el('span', 'i', legIcon(a.travel)); li.setAttribute('aria-hidden', 'true'); leg.appendChild(li);
        leg.appendChild(el('span', '', (a.travel === 'walk' && !s.g ? 'About ' : '') + legWords(s.m, a.travel) + (i === 0 ? ' from you' : '') + ' · ' + (mi < 0.1 ? 'next door' : (Math.round(mi * 10) / 10) + ' mi')));
        ol.appendChild(leg);
      }
      var li2 = el('li', 'eve-stop');
      var w = el('p', 'eve-when'); w.appendChild(el('span', 'n', String(i + 1))); w.appendChild(el('b', '', clockWords(s.t))); w.appendChild(document.createTextNode(' · ' + ROLE[s.role].label)); li2.appendChild(w);
      var cd = G.card(s.p); [].forEach.call(cd.querySelectorAll('.gtag'), function (t) { if (t.textContent === 'Open now') t.remove(); });   // "now" is not the planned time
      var holder = el('div', 'glist'); holder.appendChild(cd); li2.appendChild(holder);
      if (s.role === 'show') li2.appendChild(el('p', 'note eve-tip', 'Shows have their own times. Check the calendar on their site for a show around ' + clockWords(s.t) + ', and book ahead.'));
      if (s.role === 'happy' && s.p.happy) li2.appendChild(el('p', 'note eve-tip', 'Happy hour: ' + s.p.happy));
      var sb = el('button', 'eve-swap', 'Swap this stop'); sb.type = 'button';
      sb.addEventListener('click', function () { var y = sb.getBoundingClientRect().top; if (swap(i)) { redraw(); var nb = box.querySelectorAll('.eve-swap')[i]; if (nb) { window.scrollBy({ top: nb.getBoundingClientRect().top - y, behavior: 'instant' }); try { nb.focus({ preventScroll: true }); } catch (e2) {} } } else { sb.textContent = 'No other place fits here'; sb.disabled = true; } });
      li2.appendChild(sb);
      ol.appendChild(li2);
    });
    f.appendChild(ol);
    if (pl.g === 'ok') {   // Google's credit, by Google's own rules for text credit (Routes API policies, read Nov 30, 2026): its own line beside the content it covers, not mixed with other sources, the words "Google Maps" unchanged, on one line and never translated
      var cr = el('p', 'eve-gattr', 'Walking times and distances are from '), gm = el('span', 'gmaps', 'Google Maps'); gm.setAttribute('translate', 'no'); cr.appendChild(gm); cr.appendChild(document.createTextNode('.')); f.appendChild(cr);
    }
    var ac = el('div', 'eve-acts');
    var another = el('button', 'gnext', 'Show me another evening'); another.type = 'button'; another.disabled = plans.length < 2;
    another.addEventListener('click', function () { at = (at + 1) % plans.length; redraw(); var r = box.querySelector('.eve-result'); if (r && r.getBoundingClientRect().top < 0) r.scrollIntoView(); });
    ac.appendChild(another);
    var mode = { walk: 'walking', transit: 'transit', car: 'driving', bike: 'bicycling' }[a.travel];
    var stops = pl.stops.map(function (s) { return s.p.name + ', ' + s.p.address; });
    var u = 'https://www.google.com/maps/dir/?api=1&travelmode=' + mode + '&destination=' + encodeURIComponent(stops[stops.length - 1]) + (stops.length > 1 ? '&waypoints=' + encodeURIComponent(stops.slice(0, -1).join('|')) : '') + (a.from === 'hood' ? '&origin=' + encodeURIComponent(a.hood + ', Chicago, IL') : '');
    var map = el('a', 'eve-map', 'Open the route in Google Maps'); map.href = u; map.target = '_blank'; map.rel = 'noopener'; ac.appendChild(map);
    var hp = el('a', 'eve-hannah', 'Rather have Hannah plan it? Ask her here.'); hp.href = 'shallwe.html'; ac.appendChild(hp);
    f.appendChild(ac);
    f.appendChild(el('p', 'note gcheck', pl.g === 'ok' ? 'Times come from each place’s posted hours. Please check with each place before you go.' : 'Times come from each place’s posted hours, and travel times are estimates. Please check with each place before you go.'));
    return f;
  }
  function redraw() {
    var s = current(); box.textContent = ''; box.appendChild(sw('eve'));
    var f = s === 'who' ? drawWho() : s === 'cons' ? drawCons() : s === 'when' ? drawWhen() : s === 'go' ? drawGo() : s === 'plan' ? drawPlan() : drawEv();
    box.appendChild(f);
  }
  function show() {
    var s = current();
    if (s && s !== 'ev' && !a.ev) { go(stepHash('ev'), true); return; }   // a step link without the first answer starts at the first question
    if (s === 'plan' && !plans.length && a.travel) { plans = build(); at = 0; tries = 0; }
    if (s === 'plan' && !a.travel) { go(stepHash(a.ev ? 'go' : 'ev'), true); return; }
    live.classList.toggle('eve-on', !!s);
    box.hidden = !s;
    if (s) { redraw(); var top = box.getBoundingClientRect().top; if (top < 0) box.scrollIntoView(); }
  }
  function init() {
    if (box || !window.HHGuide) return;
    G = window.HHGuide;
    box = el('div', 'eve'); box.id = 'g-eve'; box.hidden = true;
    var moods = $('g-moods'); live.insertBefore(box, $('g-stay') || moods);
    moods.insertBefore(sw('find'), moods.firstChild);
    window.addEventListener('popstate', show);
    window.addEventListener('hashchange', show);
    show();
  }
  if (window.HHGuide) init(); else document.addEventListener('hh-guide-ready', init);
})();
