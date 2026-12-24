// Places we love: filters over the places we picked. Stays on "Coming soon" until the list is turned on in the manage page.
(function () {
  var live = document.getElementById('g-live');
  if (!live) return;
  var $ = function (id) { return document.getElementById(id); };
  var places = [], on = { v: false, vg: false, gf: false, dog: false, open: false, happy: false }, mine = null, likeOn = {}, kindOn = {};
  // MOODS (Hannah, Nov 3, 8:58pm): the page opens on one question and nine mood tiles; one tap shows that mood's places, closest to the
  // apartments first, each with Hannah's note. No dropdowns, no filters on the landing; "Search" at the bottom opens the old search and filters.
  // Rules from ShallWe (handoffs/shallwe-moods-nov3.md): every rule reads card fields, so new cards join on their own. Names are Hannah's.
  var mode = 'moods', mood = null;
  // SECOND VERSION (Hannah, Nov 4, 1:25pm to 1:49pm): after the mood, two short steps ("Who's coming?", "Any considerations?"), then the list with the
  // picks as pills to change in place, drop-downs for When / Where / Price, a Happy hour toggle and "Group by neighborhood" squares. Considerations are AND.
  var ans = { whos: [], cons: [], when: 'any', day: '', where: '', price: '', happy: false, group: false }, drop = '', hoodOpen = '';
  var WHO = [['me', '🙂', 'Just me', ''], ['two', '💑', 'Two of us', ''], ['few', '👯', 'A few of us', '3 to 5'], ['group', '🎉', 'A group', '6 or more'], ['kids', '👨‍👩‍👧', 'With kids', ''], ['dog', '🐕', 'With the dog', '']];
  // Who's coming is AND (Hannah, Nov 5, 8:21am): one size (Just me, Two of us, A few of us, A group) plus With kids and With the dog as they apply.
  var SIZES = ['me', 'two', 'few', 'group'];
  function whoHas(k) { return ans.whos.indexOf(k) >= 0; }
  function whoTap(k) { if (whoHas(k)) ans.whos.splice(ans.whos.indexOf(k), 1); else { if (SIZES.indexOf(k) >= 0) ans.whos = ans.whos.filter(function (x) { return SIZES.indexOf(x) < 0; }); ans.whos.push(k); } ans.whoSet = ans.whos.length > 0; }
  var CONS = [['v', '🥦', 'Vegetarian'], ['vg', '🌱', 'Vegan'], ['gf', '🌾', 'Gluten-free'], ['out', '🪑', 'Outdoor seating'], ['cards', '💳', 'Takes cards'], ['family', '🧒', 'Not 21+']];
  var WHEN = [['any', 'Any time'], ['tonight', 'Tonight'], ['weekend', 'This weekend'], ['day', 'Pick a day']];
  var PRICES = [['', 'Any price'], ['$', '$'], ['$$', '$$'], ['$$$', '$$$ and up']];
  var WALK = ['Andersonville', 'Edgewater', 'Uptown', 'Ravenswood', 'Lincoln Square'];
  var MOODS = [
    { key: 'date-night', name: 'Date night', blurb: 'Dim rooms, close tables, a good cocktail', e: '🕯️', rule: function (p) { return vibe(p, 'date night') && kindIn(p, ['Food', 'Bars', 'Culture']); } },
    { key: 'slow-brunch', name: 'Slow brunch', blurb: 'Eggs, coffee and no rush', e: '🥞', rule: function (p) { return kindIn(p, ['Food', 'Coffee and bakeries']) && (brunch(p) || time(p, 'breakfast') || time(p, 'morning coffee') || vibe(p, 'morning coffee')); } },
    { key: 'rainy-day', name: 'Rainy day', blurb: 'Warm, dry and worth the walk', e: '☔', rule: function (p) { if (p.kind === 'Parks and outdoors' || /beach/i.test(p.type || '')) return false; return vibe(p, 'rainy day') || /all year, indoors/i.test(p.season || '') || (p.kind === 'Culture' && /museum|theat/i.test(p.type || '')); } },
    { key: 'with-the-dog', name: 'With the dog', blurb: 'Patios and places that say yes', e: '🐕', rule: function (p) { return p.dog === 'yes'; } },
    { key: 'late-bite', name: 'Late bite', blurb: 'Kitchens and bars open late', e: '🌙', rule: function (p) { return kindIn(p, ['Food', 'Bars']) && (time(p, 'late night') || closesAfter(p, 22 * 60)); } },
    { key: 'somethings-on', name: "Something's on", blurb: 'Markets, shows and events this week', e: '🎟️', rule: function (p) { return p.kind === 'Festivals and events' && !!p.from && p.from <= plusDays(7) && lastDay(p) >= today; } },
    { key: 'out-with-friends', name: 'Out with friends', blurb: 'Big tables, loud and happy', e: '🍻', rule: function (p) { return vibe(p, 'out with friends') && kindIn(p, ['Food', 'Bars']); } },
    { key: 'be-a-tourist', name: 'Be a tourist', blurb: 'The big Chicago sights', e: '🏙️', rule: function (p) { var t = p.type || ''; return kindIn(p, ['Culture', 'Parks and outdoors']) && /museum|boat|zoo|conservator|botanic|landmark|park|beach|library|historic|observ|tower|architect/i.test(t) && !/dog park|golf|comedy|theat|improv/i.test(t); } },
    { key: 'just-wander', name: 'Just wander', blurb: 'Everything, closest first', e: '🚶', rule: function (p) { return !kindIn(p, ['Essentials', 'Fitness and self-care']) && (p.kind !== 'Festivals and events' || (!!p.from && p.from <= plusDays(7) && lastDay(p) >= today)); } }
  ];
  function vibe(p, v) { return (p.vibes || []).indexOf(v) >= 0; }
  // MEAL TIMES ARE WORKED OUT FROM THE HOURS (Hannah, Nov 30, 2026, via ShallWe). A food or drink card whose hours read cleanly gets its times from them:
  // morning coffee = opens by 8am; breakfast = the card says breakfast, or it is open by 10am (Hannah: "there needs to be a menu that says breakfast, or it
  // has to open early enough"); lunch = open between 11:30am and 2pm; dinner = open between 5:30pm and 9pm; late night = open after 10:30pm.
  // THE DAY RULE is the one the seasons use: any day the guest's stay touches, or today when there are no stay dates.
  // A card whose hours do NOT read cleanly, or with no hours, or of another kind (a theatre, a museum), KEEPS the times typed on it. Nothing is blanked.
  // "5pm-close" has no closing time, so it never earns late night. Brunch is a menu, not a time: it is its own field (p.brunch).
  var DAYW = '(?:sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat)[a-z]*';
  function readHours(text) {
    var rules = [], clean = true, any = false;
    String(text || '').replace(/[–—]/g, '-').split(/\n|;|\s\/\s/).forEach(function (seg) {
      seg = seg.trim(); if (!seg) return; any = true;
      if (/^[a-z' ]+:$/i.test(seg)) return;   // a label line such as "Bar hours:"
      // Nov 30, 2026 (ShallWe's check): a side note is not the room's hours. A bracket with no time range in it ("(patio seasonal)", "(kitchen until 9:30pm)")
      // is left out, and a clause that starts Kitchen, Patio or Brunch and gives no clean range ("Kitchen until 12am Sun-Wed") is passed over, not held against the card.
      seg = seg.replace(/\([^)]*\)/g, function (b) { return /\d\s*(?:am|pm)?\s*(?:-|to)\s*\d/i.test(b) && !/members|private|staff/i.test(b) ? b : ' '; }).trim(); if (!seg) return;   // "(members only 8-10am)" is not when the public can come
      var side = /^(kitchen|patio|brunch)\b/i.test(seg);
      var re = new RegExp('(daily|every day|' + DAYW + '(?:\\s*(?:-|to|through)\\s*' + DAYW + ')?(?:\\s*(?:,|and|&)\\s*' + DAYW + '(?:\\s*(?:-|to|through)\\s*' + DAYW + ')?)*)|(\\d{1,2})(?::(\\d{2}))?\\s*(am|pm)?\\s*(?:-|to)\\s*(\\d{1,2})(?::(\\d{2}))?\\s*(am|pm)|(closed)', 'ig');
      var days = null, m, got = 0, closed = false;
      while ((m = re.exec(seg))) {
        if (m[1]) {
          days = {}; var ds = m[1].toLowerCase();
          if (ds === 'daily' || ds === 'every day') { for (var i = 0; i < 7; i++) days[i] = 1; }
          else ds.split(/\s*(?:,|and|&)\s*/).forEach(function (part) {
            var r = part.trim().split(/\s*(?:-|to|through)\s*/), a = DN[r[0].slice(0, 3)], b = r[1] ? DN[r[1].slice(0, 3)] : a;
            if (a === undefined || b === undefined) return;
            for (var d = a, n = 0; n < 8; n++, d = (d + 1) % 7) { days[d] = 1; if (d === b) break; }
          });
        } else if (m[2]) {
          // "7-11am" leaves the am or pm off the first time: take the reading that makes the range run forward
          var ap1 = m[4] || (clock(m[2], m[3], m[7]) < clock(m[5], m[6], m[7]) ? m[7] : (m[7].toLowerCase() === 'pm' ? 'am' : 'pm'));
          var o = clock(m[2], m[3], ap1), c = clock(m[5], m[6], m[7]); if (c <= o) c += 1440;
          var dd = days; if (!dd) { dd = {}; for (var j = 0; j < 7; j++) dd[j] = 1; }
          rules.push({ days: dd, o: o, c: c }); got++;
        } else if (m[8]) closed = true;
      }
      if (side && (!got || /until|close\b|seasonal|varies|vary|from \d|opens/i.test(seg))) { if (got) rules.splice(rules.length - got, got); return; }
      if (!got && !closed) clean = false;
      if (/by show|by tour|by appointment|check |varies|vary|seasonal|see the|call |custom|sunrise|sunset|dawn|dusk|show nights|event|close\b|from \d|until|opens/i.test(seg)) clean = false;
    });
    return { rules: rules, clean: any && clean && rules.length > 0 };
  }
  var TIME_KINDS = { 'Food': 1, 'Bars': 1, 'Coffee and bakeries': 1 };
  function guestDays() {   // the weekdays that count: every day the stay touches, or today
    if (guestDays.v) return guestDays.v;
    var out = [], seen = {};
    if (stay) { var a = new Date(stay.a + 'T12:00:00Z'), b = new Date(stay.b + 'T12:00:00Z'); for (var n = 0; a <= b && n < 7; n++, a = new Date(a.getTime() + 864e5)) { var w = a.getUTCDay(); if (!seen[w]) { seen[w] = 1; out.push(w); } } }
    else out.push(new Date(today + 'T12:00:00Z').getUTCDay());
    return (guestDays.v = out);
  }
  // Morning coffee (Hannah, via ShallWe, Nov 30, 2026: "it's open early morning and maybe even closes early, like a coffee shop, but they serve coffee"; and
  // "Kopi's definitely good for coffee", which opens at 10am). So: open by 10:00am AND a coffee kind of place. Open-by-8am alone was handing it to 7am bars
  // and hotel restaurants. Three cards match a word and are NOT coffee places (ShallWe, Nov 30): 398 Cafe Ba-Ba-Reeba! (tapas), 10 Middle East Bakery & Grocery (market and grill), 646 D4 (a pub).
  var COFFEE_WORDS = /coffee|espresso|roaster|caf[eé]|bakery|baker|breakfast|diner|brunch|teahouse|patisserie|donut|doughnut|bagel/i, COFFEE_NOT = { 398: 1, 10: 1, 646: 1 };
  function coffeeish(p) { return !COFFEE_NOT[p.id] && (p.kind === 'Coffee and bakeries' || COFFEE_WORDS.test((p.name || '') + ' ' + (p.type || ''))); }
  function timesOf(p, onDays) {   // onDays: a list of weekdays to judge by (Plan an evening passes the evening's own day); without it, the guest's days, remembered per card
    if (!onDays && p._times) return p._times;
    var stored = (p.times || []).map(function (t) { return t === 'breakfast/brunch' ? 'breakfast' : t; }).filter(function (t) { return t !== 'brunch'; });
    var h = TIME_KINDS[p.kind] ? readHours(p.hours) : null;
    if (!h || !h.clean) return onDays ? stored : (p._times = stored);
    var days = onDays || guestDays(), on = function (f) { return h.rules.some(function (r) { return days.some(function (d) { return r.days[d]; }) && f(r); }); };
    var says = /breakfast/i.test([p.hours, p.type, p.note].join(' ')), out = [];
    if (coffeeish(p) && on(function (r) { return r.o <= 600 && r.c > 300; })) out.push('morning coffee');
    if (on(function (r) { return r.o <= 600 && r.c > 480; }) || (says && on(function (r) { return r.o < 690 && r.c > 480; }))) out.push('breakfast');
    if (on(function (r) { return r.o < 840 && r.c > 690; })) out.push('lunch');
    if (on(function (r) { return r.o < 1260 && r.c > 1050; })) out.push('dinner');
    if (on(function (r) { return r.c > 1350; })) out.push('late night');
    return onDays ? out : (p._times = out);
  }
  // The fuller reader's rules when the hours read cleanly, else the old line-by-line reader's (shared with Plan an evening).
  function hoursRules(text) { var h = readHours(text); return h.clean ? h.rules : parseHours(text); }
  function time(p, t) { return timesOf(p).indexOf(t) >= 0; }
  // Brunch: the card's own brunch line, or (until ShallWe has filled the field) the old combined "breakfast/brunch" mark on a card that does not serve breakfast.
  function brunch(p) { return !!p.brunch || ((p.times || []).indexOf('breakfast/brunch') >= 0 && !time(p, 'breakfast')) || (p.times || []).indexOf('brunch') >= 0; }
  function kindIn(p, ks) { return ks.indexOf(p.kind) >= 0; }
  function plusDays(n) { var d = new Date(today + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function nowChicago() { var parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date()), g = {}; parts.forEach(function (x) { g[x.type] = x.value; }); return { d: DN[g.weekday.slice(0, 3).toLowerCase()], t: (+g.hour) * 60 + (+g.minute) }; }
  function todayRules(p) { var n = nowChicago(); return parseHours(p.hours).filter(function (r) { return r.days[n.d]; }); }
  function closesAfter(p, mins) { return todayRules(p).some(function (r) { return r.c > mins; }); }
  function openLaterToday(p) { if (p.from) return p.from <= today && lastDay(p) >= today; var n = nowChicago(); return todayRules(p).some(function (r) { return r.c > n.t; }); }
  function moodMatch(p) {
    if (!mood) return true;
    if (p.temp) return false;   // temporarily closed stays out of every mood (ShallWe)
    if (isPast(p)) return false;
    if (!mood.rule(p)) return false;
    if (whoHas('dog') && p.dog !== 'yes') return false;   // who's coming is AND now (Hannah, Nov 5, 8:21am: "two people and a kid ... and dogs. So that should be and, not or")
    if (whoHas('kids') && is21(p)) return false;
    if (whoHas('group') && !(p.groups || vibe(p, 'out with friends'))) return false;
    for (var i = 0; i < ans.cons.length; i++) if (!consOk(p, ans.cons[i])) return false;   // every tick must hold (Hannah: "and")
    if (ans.when === 'tonight' && !openLaterToday(p)) return false;
    if (ans.when === 'weekend' && !openWeekend(p)) return false;
    if (ans.when === 'day' && ans.day && !openOnDay(p, ans.day)) return false;
    if (ans.where && hoodOf(p) !== ans.where) return false;
    if (ans.price && PRICED_KINDS[p.kind] && !priceOk(p, ans.price)) return false;   // Nov 29 (Hannah, via ShallWe): the price pick covers food and drink only; an event or a museum keeps its written admission price and is not price-filtered
    if (ans.happy && !p.happy) return false;
    return true;
  }
  function is21(p) { return /\b21\+/.test((p.type || '') + ' ' + (p.note || '')); }
  function consOk(p, k) {
    if (k === 'out') return (p.tags || []).some(function (x) { return /patio|rooftop|outdoor/i.test(x); });
    if (k === 'cards') return !p.cash;
    if (k === 'family') return !is21(p);
    return has(p, k);
  }
  // Nov 29, 2026 (Hannah): a price may be a range of two neighbouring bands ("$$$-$$$$"). A range matches a price pick when the pick falls inside it, and sorts by its lower end.
  function priceSpan(p) { var m = /^(\$+)-(\$+)$/.exec(p.price || ''); if (m) return [m[1].length, m[2].length]; var v = PRICE[p.price]; return v === undefined ? null : [v, v]; }
  function priceOk(p, want) { var s = priceSpan(p); if (!s) return false; if (want === '$$$') return s[1] >= 3; var w = PRICE[want]; return s[0] <= w && w <= s[1]; }
  function dayIdx(k) { return new Date(k + 'T12:00:00Z').getUTCDay(); }
  function openOnDay(p, k) { if (shutOn(p, k)) return false; if (p.from) return p.from <= k && lastDay(p) >= k; var rules = parseHours(p.hours); if (!rules.length) return true; var d = dayIdx(k); return rules.some(function (r) { return r.days[d]; }); }
  function weekendDays() { var out = [], n = nowChicago(), i = 0; for (; i < 7; i++) { var k = plusDays(i), d = dayIdx(k); if (d === 5 || d === 6 || d === 0) out.push(k); if (d === 0 && out.length) break; } return out; }
  function openWeekend(p) { return weekendDays().some(function (k) { return openOnDay(p, k); }); }
  var seasonal = function (p) { return Boolean(p.from || p.season || p.kind === 'Festivals and events'); };
  // What guests ticked under "a more curated stay" turns into filters. Diet and dogs must match; times, vibes and interests match any of them.
  var LIKE_DIET = { 'Vegetarian friendly': 'v', 'Vegan friendly': 'vg', 'Gluten free': 'gf', 'Dog friendly': 'dog' };
  var LIKE_TIME = { 'Coffee': 'morning coffee', 'Breakfast': 'breakfast', 'Brunch': 'brunch', 'Dinner': 'dinner', 'Late night': 'late night' };
  var LIKE_VIBE = { 'Date night': 'date night' };
  var LIKE_TAG = { 'LGBTQ+ friendly': 'LGBTQ+' };   // a tag the place carries (Oct 13)
  var LIKE_KIND = { 'Wine': /wine/, 'Cocktails': /cocktail/, 'Beer': /beer|pub|tavern|brew/, 'Live music': /jazz|music/, 'Theater': /theat|comedy|improv|magic/, 'Museums': /museum/,
    'Parks and outdoors': /park|beach|zoo|garden/, 'Shopping': /shop|grocery|bookstore|market/, 'Quiet and relaxing': /cafe|coffee|bakery|park|museum|bookstore/ };
  function readPicks() {
    var raw = new URLSearchParams(location.search).get('likes'); if (!raw) return null;
    var list = raw.split(',').map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 25), m = { names: list, diet: [], times: [], vibes: [], kinds: [], tags: [] };
    list.forEach(function (x) {
      if (LIKE_DIET[x]) m.diet.push(LIKE_DIET[x]); if (LIKE_TIME[x]) m.times.push(LIKE_TIME[x]); if (LIKE_VIBE[x]) m.vibes.push(LIKE_VIBE[x]); if (LIKE_KIND[x]) m.kinds.push(LIKE_KIND[x]); if (LIKE_TAG[x]) m.tags.push(LIKE_TAG[x]);
    });
    return m.diet.length + m.times.length + m.vibes.length + m.kinds.length + m.tags.length ? m : null;
  }
  function matchesMine(p) {
    if (!mine) return true;
    for (var i = 0; i < mine.diet.length; i++) if (!has(p, mine.diet[i])) return false;
    var any = mine.times.length + mine.vibes.length + mine.kinds.length + mine.tags.length;
    if (any) {   // everything else is "any of these", so picks widen the list instead of emptying it
      var hay = (p.type + ' ' + p.name).toLowerCase();
      var ok = mine.times.some(function (t) { return t === 'brunch' ? brunch(p) : time(p, t); }) || mine.vibes.some(function (v) { return p.vibes.indexOf(v) >= 0; }) || mine.kinds.some(function (re) { return re.test(hay); }) || mine.tags.some(function (t) { return (p.tags || []).indexOf(t) >= 0; });
      if (!ok) return false;
    }
    return true;
  }
  var TIMES = ['morning coffee', 'breakfast', 'brunch', 'lunch', 'dinner', 'late night'];
  var enc = encodeURIComponent;
  function fill(sel, vals) { vals.forEach(function (v) { var o = document.createElement('option'); o.value = v; o.textContent = v.charAt(0).toUpperCase() + v.slice(1); sel.appendChild(o); }); }
  var today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago' }).format(new Date());
  function hoodOf(p) { return p.exp || p.hood === 'Citywide' ? 'Around the city' : p.hood; }   // Nov 29: a card with no neighbourhood of its own carries hood "Citywide" and sits in the same area as the around-the-city cards
  function lastDay(p) { return p.to || p.from || ''; }
  function isPast(p) { return !!lastDay(p) && lastDay(p) < today; }
  function has(p, k) { return p[k] === 'yes' || p[k] === 'all' || p[k] === 'some'; }
  // "Good for": the same choices as "a more curated stay" on the request form.
  var GOOD = ['Wine', 'Cocktails', 'Beer', 'Coffee', 'Live music', 'Theater', 'Museums', 'Parks and outdoors', 'Shopping', 'Date night', 'LGBTQ+', 'Drag', 'With kids', 'Fitness', 'Quiet and relaxing'];   // LGBTQ+ added Oct 13, Drag Oct 14 (Hannah)
  function goodFor(p, g) {
    var text = (p.name + ' ' + p.type + ' ' + p.kind + ' ' + (p.tags || []).join(' ') + ' ' + (p.vibes || []).join(' ')).toLowerCase();
    if (g === 'Coffee') return p.kind === 'Coffee and bakeries' || /coffee|cafe/.test(text);
    if (g === 'Fitness') return p.kind === 'Fitness and self-care';
    if (g === 'Shopping') return p.kind === 'Shopping' || LIKE_KIND.Shopping.test(text);
    if (g === 'Museums') return /museum/.test(text);
    if (g === 'Parks and outdoors') return p.kind === 'Parks and outdoors' || LIKE_KIND['Parks and outdoors'].test(text);
    if (g === 'Date night') return (p.vibes || []).indexOf('date night') >= 0;
    if (g === 'LGBTQ+') return (p.tags || []).indexOf('LGBTQ+') >= 0;
    if (g === 'Drag') return (p.tags || []).indexOf('Drag') >= 0;
    if (g === 'With kids') return (p.tags || []).indexOf('Family friendly') >= 0 || /zoo|museum|park|beach|ice cream|children/.test(text);
    if (g === 'Live music') return (p.tags || []).indexOf('Music') >= 0 || LIKE_KIND['Live music'].test(text);
    return LIKE_KIND[g] ? LIKE_KIND[g].test(text) : false;
  }
  // The search box (Dec 21, 2026; Hannah's yes to reading descriptions too, so "croissant" or "pastry" finds a place). First the way it always worked: the
  // letters anywhere in the name, type, neighborhood or kind (1). Then the write-up, Hannah's note and the tags (2), where every word typed must be there as a
  // word of its own, singular or plural ("pastry" finds "pastries"; "park" does not find "parking"); five letters or more also match while still being typed.
  // Places found the first way are listed ahead of the ones found only in the write-up. 0 means not found.
  function plain(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[\u2018\u2019']/g, ''); }
  // Dec 23, 2026 (Hannah: "we do want people to be able to find what they're looking for"): different spellings of one word count as the same word,
  // on the cards and in the search box, and a place whose name, type or area holds the whole word comes before one that only holds the letters.
  var SAME = [[/\b(szech[a-z]*|sichuanese)\b/g, 'sichuan'], [/\b(barbecue[sd]?|barbeque[sd]?|bar b q)\b/g, 'bbq'], [/\bchina town\b/g, 'chinatown'], [/\bhotpot\b/g, 'hot pot'], [/\bdimsum\b/g, 'dim sum'], [/\bhotdog(s?)\b/g, 'hot dog$1'], [/\bicecream\b/g, 'ice cream'], [/\bdoughnut(s?)\b/g, 'donut$1'], [/\bshwarma\b/g, 'shawarma'], [/\bfalafels?\b/g, 'falafel'],
    [/\b(west|south)loop\b/g, '$1 loop'], [/\b(lincoln|wicker|hyde|rogers)park\b/g, '$1 park'], [/\b(logan|lincoln)square\b/g, '$1 square'], [/\b(old|west)town\b/g, '$1 town'], [/\brivernorth\b/g, 'river north'], [/\bnorthcenter\b/g, 'north center'], [/\bgoldcoast\b/g, 'gold coast'], [/\bgooseisland\b/g, 'goose island'], [/\blittlevillage\b/g, 'little village'],   // areas typed as one word
    [/\bdeepdish\b/g, 'deep dish'], [/\bbagle(s?)\b/g, 'bagel$1'], [/\bsandwhich(es)?\b/g, 'sandwich$1'], [/\bcocktial(s?)\b/g, 'cocktail$1']];   // food words often typed this way
  function asWords(s) { s = ' ' + plain(s).replace(/[^a-z0-9]+/g, ' ').trim() + ' '; SAME.forEach(function (x) { s = s.replace(x[0], x[1]); }); return s; }
  function wordsOf(p) { if (p._words === undefined) { p._head = asWords([p.name, p.type, hoodOf(p), p.kind].join(' ')); p._words = asWords([p.name, p.type, hoodOf(p), p.kind, p.note, p.hnote].concat(p.tags || []).join(' ')); } return p._words; }
  function searchRank(p, q) {
    if (!q) return 1;
    wordsOf(p); var qw = asWords(q);
    if (q.length > 2 && /\w\.\w/.test(p.name) && plain(p.name).replace(/[^a-z0-9]/g, '') === plain(q).replace(/[^a-z0-9]/g, '')) return 1;   // "sky" finds S.K.Y.
    if (qw.trim() && (p._head.indexOf(qw) >= 0 || p._head.indexOf(qw.replace(/ $/, 's ')) >= 0)) return 1;
    if ((p.name + ' ' + p.type + ' ' + hoodOf(p) + ' ' + p.kind).toLowerCase().indexOf(q) >= 0) return 1.5;
    var tight = q.length > 5 && plain(q).replace(/[^a-z0-9]/g, ''); if (tight && tight.length > 5 && plain(p.name).replace(/[^a-z0-9]/g, '').indexOf(tight) >= 0) return 1.5;   // "jp graziano" finds J.P. Graziano
    var ws = qw.split(' ').filter(Boolean); if (!ws.length) return 0;
    return ws.every(function (w) {
      var m = /^(.{2,})(y|ies)$/.exec(w), pat = w.length > 3 && m ? m[1] + '(y|ie|ies) ' : w.length > 3 && /[^s]s$/.test(w) ? w.slice(0, -1) + '(s|es)? ' : w.length >= 5 ? w : w + '(s|es)? ';
      return new RegExp(' ' + pat).test(p._words);
    }) ? 2 : 0;
  }
  // A misspelled word ("pizzza") that finds nothing at all is read as the closest word the cards use, and the count line says so.
  // Only words from names, types and areas are offered, never everyday words from a write-up, and a diet word is never changed (guardian, Dec 23). "Soul" is left alone too, so soul food is not read as sour (QA, Dec 23).
  var fixFor = null, fixTo = '', DIET = /^(halal|kosher|vegan|vegetarian|veggie|celiac|coeliac|gluten|dairy|lactose|keto|paleo|nuts?|peanuts?|allerg\w*|pescatarian|soy|sugar|soul)$/;
  function near(a, b, most) {   // letters added, missing, changed or swapped, up to "most"
    if (Math.abs(a.length - b.length) > most) return 9;
    var d = [], i, j; for (i = 0; i <= a.length; i++) { d[i] = [i]; } for (j = 1; j <= b.length; j++) d[0][j] = j;
    for (i = 1; i <= a.length; i++) for (j = 1; j <= b.length; j++) { d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1); }
    return d[a.length][b.length];
  }
  function spelled(q) {
    if (fixFor === q) return fixTo;
    fixFor = q; fixTo = q;
    if (q.length < 4 || places.some(function (p) { return searchRank(p, q) > 0; })) return q;
    var count = {}; places.forEach(function (p) { var seen = {}; wordsOf(p); p._head.split(' ').forEach(function (w) { if (w.length > 3 && !seen[w]) { seen[w] = 1; count[w] = (count[w] || 0) + 1; } }); });
    var t = asWords(q).trim().split(' ').map(function (w) {
      if (w.length < 4 || count[w] || DIET.test(w)) return w;
      var most = w.length >= 10 ? 2 : 1, best = w, bd = 9;
      Object.keys(count).forEach(function (v) { if (v[0] !== w[0] && !(v[0] === w[1] && v[1] === w[0])) return; var x = near(w, v, most); if (x <= most && (x < bd || (x === bd && count[v] > count[best]))) { bd = x; best = v; } });
      return best;
    }).join(' ');
    if (places.some(function (p) { return searchRank(p, t) > 0; })) fixTo = t;
    return fixTo;
  }
  function searchText() { return spelled($('g-q').value.trim().toLowerCase().replace(/\s+near(by| me| by)$/, '')); }
  // Kind of food (Dec 23, 2026): most food cards say only "Restaurant", so this reads the name, the type and the write-up. A bar or coffee shop counts by its name and type only.
  var CUISINES = [
    ['American and comfort food', 'american|gastropub|comfort food|diner|supper club'],
    ['Barbecue and Southern', 'bbq|smokehouse|southern|soul food|cajun|creole|fried chicken|hot chicken|ribs|new orleans|brisket'],
    ['Burgers, hot dogs and beef', 'burgers?|hot dogs?|italian beef'],
    ['African and Caribbean', 'ethiopian|african|jamaican|caribbean|nigerian|senegalese|eritrean|haitian|belizean'],
    ['Chinese', 'chinese|dim sum|sichuan|cantonese|hunan|taiwanese|hot pot|xinjiang|fujianese'],
    ['European', 'french|spanish|tapas|german|polish|swedish|scandinavian|georgian|british|french bistro|brasserie|pierogi|belgian|portuguese|ukrainian'],
    ['Indian', 'indian|pakistani|tandoori|biryani|nepali|nepalese'],
    ['Italian', 'italian(?! beef)|pasta|trattoria|sicilian|ristorante|osteria'],
    ['Japanese and sushi', 'japanese|sushi|ramen|izakaya|omakase|udon'],
    ['Korean', 'korean|kimchi|bibimbap'],
    ['Latin American', 'peruvian|venezuelan|cuban|puerto rican|argentine|argentinian|brazilian|colombian|ecuadorian|arepas?|empanadas?|jibaritos?|latin american|south american'],
    ['Mediterranean and Middle Eastern', 'mediterranean|greek|lebanese|turkish|persian|levantine|middle eastern|israeli|falafel|hummus|syrian|palestinian|shawarma'],
    ['Mexican', 'mexican|tex mex|tacos?|taqueria|oaxacan|birria|burritos?|enchiladas|carnitas'],
    ['Pizza', 'pizzas?|pizzeria|deep dish'],
    ['Seafood', 'seafood|oysters?|lobster|crab|mariscos'],
    ['Steak', 'steaks?|steakhouse|chophouse'],
    ['Tasting menus', '(?!)'],   // read from the card's "Coursed or chef's menu" line, not from its words
    ['Thai and Vietnamese', 'thai|vietnamese|pho|banh mi|laotian']
  ].map(function (x) { return [x[0], new RegExp(' (?:' + x[1] + ') ')]; });
  // Cards whose write-up reads the wrong way, or that are filed under Bars but are restaurants, by name (guardian's list, Dec 23, 2026). These win over the words above.
  var FOODS = { 'La Licor Panamericana': ['Latin American'], 'Amaru': ['Latin American'], 'Brasero': ['Latin American'], 'Carnivale': ['Latin American'], 'Hawksmoor': ['Steak', 'Seafood'], 'Somerset': ['Mediterranean and Middle Eastern'], 'Kama': ['Indian'], "Flub A Dub Chub's": ['Burgers, hot dogs and beef'], 'Jin Ju': ['Korean'], 'Kayao': ['Latin American'], 'Kizami Sushi': ['Japanese and sushi'], 'Crying Tiger': ['Thai and Vietnamese'], 'Perilla Korean Fare': ['Korean', 'Barbecue and Southern'],
    "Moe's Cantina, Wrigleyville": ['Mexican'], "Moe's Cantina (River North)": ['Mexican'], 'El Mariachi Tequila Bar & Grill': ['Mexican'], 'Old Pueblo Cantina': ['Mexican'], 'Siena Tavern': ['Italian'], 'Figo Wine Bar': ['Italian'], 'Bar Sotto': ['Italian'], 'ROOP Restaurant & Bar': ['Indian'], 'Bar Goa': ['Indian'], 'Andros Taverna': ['Mediterranean and Middle Eastern'], 'Ina Mae Tavern': ['Barbecue and Southern', 'Seafood'], "Sheffield's Wine & Beer Garden": ['Barbecue and Southern'], "Hugo's Frog Bar": ['Seafood', 'Steak'], 'Tavern On Rush': ['Steak', 'Seafood'], 'BITES Asian Kitchen + Bar': ['Japanese and sushi'], 'Gaijin': ['Japanese and sushi'], "Table, Donkey and Stick": ['European'],
    'Go 4 Food': ['Chinese', 'Seafood'], 'Happy Cafe': ['Chinese'], 'Cariño': ['Latin American'], 'The Alston': ['Steak'], 'RPM Steak': ['Steak', 'Seafood'],
    'Alulu Brewery and Pub': ['American and comfort food', 'Burgers, hot dogs and beef', 'Pizza'], "Simone's": ['American and comfort food', 'Mexican', 'Burgers, hot dogs and beef', 'Pizza'], "Stussy's Diner": ['American and comfort food'], "Norman's Bistro": ['Barbecue and Southern', 'Latin American'], 'Off Hours at the Ramova': ['American and comfort food', 'Burgers, hot dogs and beef'], "Ricobene's": ['Italian', 'Pizza', 'Burgers, hot dogs and beef'],
    'Momotaro': ['Japanese and sushi'], 'Taqueria Chingón': ['Mexican'], 'Publican Quality Meats': ['American and comfort food'], 'Rose Mary': ['Italian', 'European'], 'Miles Tavern': ['Seafood', 'Steak'], 'Creepies': ['European'], 'Urbanbelly, Fulton Market': ['Korean', 'Japanese and sushi'], 'Dawn A.M. Eatery': ['Barbecue and Southern', 'American and comfort food'], 'Mahari': ['African and Caribbean', 'Barbecue and Southern'], 'Truth Be Told': ['European', 'American and comfort food'], 'Valois': ['American and comfort food'] };
  function cuisineOk(p, name) {
    if (FOODS[p.name] && name !== 'Tasting menus') return FOODS[p.name].indexOf(name) >= 0;
    if (!kindIn(p, ['Food', 'Bars', 'Coffee and bakeries'])) return false;
    if (name === 'Tasting menus') return !!p.coursed;
    var c = CUISINES.filter(function (x) { return x[0] === name; })[0]; wordsOf(p);
    return !!c && c[1].test(p.kind === 'Food' ? p._words : p._head);
  }
  function matches(p) {
    if (mode === 'mood') return moodMatch(p);
    if (!matchesMine(p)) return false;
    for (var k in on) if (on[k]) {
      if (k === 'open') { if (p.exp || openNow(p) !== true) return false; }
      else if (k === 'happy') { if (!p.happy) return false; }
      else if (!has(p, k)) return false;
    }
    var kindsOn = Object.keys(kindOn).filter(function (k) { return kindOn[k]; });   // the kind choices: every chosen one must fit, like all the other filters (Hannah, Oct 11)
    if (kindsOn.length && !kindsOn.every(function (k) { return k === 'Seasonal' ? seasonal(p) : p.kind === k; })) return false;
    if ($('g-time').value && !($('g-time').value === 'brunch' ? brunch(p) : time(p, $('g-time').value))) return false;
    if ($('g-vibe').value && p.vibes.indexOf($('g-vibe').value) < 0) return false;
    for (var gk in likeOn) if (likeOn[gk] && !goodFor(p, gk)) return false;   // the clickable bubbles: every chosen one must fit
    if ($('g-food').value && !cuisineOk(p, $('g-food').value)) return false;
    if ($('g-hood').value && hoodOf(p) !== $('g-hood').value) return false;
    return searchRank(p, searchText()) > 0;
  }
  // Hours: lines like "Mon-Thu 11am-10pm" or "Fri, Sat 6pm-2am" or "Daily 9-5". Anything it can't read is ignored.
  var DN = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
  function clock(h, m, ap) { h = +h; if (ap) { ap = ap.toLowerCase(); if (ap === 'pm' && h < 12) h += 12; if (ap === 'am' && h === 12) h = 0; } return h * 60 + (+m || 0); }
  function parseHours(text) {
    var rules = [];
    String(text || '').split('\n').forEach(function (ln) {
      var m = /^\s*(daily|every day|[a-z]{3}[a-z]*(?:\s*-\s*[a-z]{3}[a-z]*)?(?:\s*,\s*[a-z]{3}[a-z]*(?:\s*-\s*[a-z]{3}[a-z]*)?)*)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:-|to)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*$/i.exec(ln);
      if (!m) return;
      var days = {}, ds = m[1].toLowerCase();
      if (ds === 'daily' || ds === 'every day') { for (var i = 0; i < 7; i++) days[i] = 1; }
      else ds.split(',').forEach(function (part) {
        var r = part.trim().split(/\s*-\s*/), a = DN[r[0].slice(0, 3)], b = r[1] ? DN[r[1].slice(0, 3)] : a;
        if (a === undefined || b === undefined) return;
        for (var d = a, n = 0; n < 8; n++, d = (d + 1) % 7) { days[d] = 1; if (d === b) break; }
      });
      var ap1 = m[4] || (m[7] && clock(m[2], 0, m[7]) < clock(m[5], 0, m[7]) ? m[7] : (m[7] === 'pm' ? 'am' : ''));
      var o = clock(m[2], m[3], ap1), c = clock(m[5], m[6], m[7]);
      if (c <= o) c += 1440;
      rules.push({ days: days, o: o, c: c });
    });
    return rules;
  }
  // Short closings with set dates (Dec 21, 2026: "Open now" reads only the weekly hours, so a shop closed for the holidays would still have shown it).
  // From the first day to the last, Chicago time, the card shows the line and leaves the moods and "Open now", exactly like a "closed for now" card; before
  // and after, the card is as usual, so nothing has to be taken off by hand. Matched by exact name. A card already marked closed keeps its own line.
  var SHORT_CLOSINGS = [
    { name: 'Bad Butter', from: '2026-12-25', to: '2027-01-01', line: 'Closed for the holidays, Dec 25, 2026 to Jan 1, 2027.' }   // badbutterchicago.com, read Dec 21
  ];
  function shutOn(p, k) { return SHORT_CLOSINGS.some(function (c) { return c.name === p.name && c.from <= k && k <= c.to; }); }
  function markClosings(list) { list.forEach(function (p) { if (!p.temp) SHORT_CLOSINGS.forEach(function (c) { if (c.name === p.name && c.from <= today && today <= c.to) p.temp = c.line; }); }); }
  // Holiday hours (Hannah, Dec 22, 2026): on these days only, Chicago time, one line at the top of the guide and one by the hours in a place's window,
  // because most cards hold weekly hours and a holiday can change them. It comes and goes by itself.
  var HOLIDAY_DAYS = ['2026-12-24', '2026-12-25', '2026-12-31', '2027-01-01'], HOLIDAY_LINE = 'Holiday hours may differ. Check before you go.';
  function holidayLine() { var h = document.createElement('p'); h.className = 'gholiday'; h.textContent = HOLIDAY_LINE; return h; }
  function isHoliday() { return HOLIDAY_DAYS.indexOf(today) >= 0; }
  function openNow(p) {
    if (p.temp) return false;   // Dec 11, 2026: a temporarily closed place never shows "Open now" or passes the Open now filter (seen on Del Sur)
    var rules = parseHours(p.hours); if (!rules.length) return null;
    var parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date()), g = {};
    parts.forEach(function (x) { g[x.type] = x.value; });
    var d = DN[g.weekday.slice(0, 3).toLowerCase()], t = (+g.hour) * 60 + (+g.minute);
    return rules.some(function (r) { return (r.days[d] && t >= r.o && t < Math.min(r.c, 1440)) || (r.c > 1440 && r.days[(d + 6) % 7] && t < r.c - 1440); });
  }
  // Each fact once (QA, Dec 22, 2026): no Date line when "When" already gives the first day, the last day and the year.
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function whenHasDates(p) {
    var w = String(p.when || ''), a = p.from, b = lastDay(p);
    var md = function (k) { return MON[+k.slice(5, 7) - 1] + '[a-z]*\\.? ' + (+k.slice(8)); }, has = function (x) { return new RegExp('\\b' + x + '(?!\\d)').test(w); };
    return has(a.slice(0, 4)) && has(b.slice(0, 4)) && has(md(a)) && (has(md(b)) || (a.slice(0, 7) === b.slice(0, 7) && has(md(a) + ' ?(-|\u2013|to|and|through) ?' + (+b.slice(8)))));
  }
  function tag(t) { var s = document.createElement('span'); s.className = 'gtag'; s.textContent = t; return s; }
  function card(p) {
    var el = document.createElement('article'); el.className = 'gcard';
    var h = document.createElement('h3'); h.textContent = p.name; el.appendChild(h);
    var meta = document.createElement('p'); meta.className = 'gmeta';
    meta.textContent = [p.type, hoodOf(p), String(p.price || '').replace(/^(\$+)-(\$+)$/, '$1 to $2')].filter(Boolean).join(' · '); el.appendChild(meta);
    if (p.from && !whenHasDates(p)) {   // festival and show dates
      var fd = function (d, yr) { return new Date(d + 'T12:00:00').toLocaleDateString('en-US', { weekday: p.from === lastDay(p) ? 'short' : undefined, month: 'short', day: 'numeric', year: yr ? 'numeric' : undefined }); };
      var dl = document.createElement('p'); dl.className = 'gdetail'; var db = document.createElement('b'); db.textContent = 'Date: '; dl.appendChild(db);
      dl.appendChild(document.createTextNode(p.from === lastDay(p) ? fd(p.from, true) : fd(p.from, p.from.slice(0, 4) !== lastDay(p).slice(0, 4)) + ' to ' + fd(lastDay(p), true)));
      el.appendChild(dl);
    }
    if (p.when) { var wn = document.createElement('p'); wn.className = 'gdetail'; var wb = document.createElement('b'); wb.textContent = 'When: '; wn.appendChild(wb); wn.appendChild(document.createTextNode(p.when)); el.appendChild(wn); }
    var tags = document.createElement('p'); tags.className = 'gtags';
    // Nov 29, 2026 (Hannah, via ShallWe): the diet labels read as words, and vegetarian and vegan join into one label when both are a full offering.
    // Gluten says "options" on purpose: our source is a menu marking, not the kitchen, so the label never promises safety.
    var yes = function (k) { return p[k] === 'yes' || p[k] === 'all'; };
    if (yes('v') && yes('vg')) tags.appendChild(tag('Vegetarian and vegan friendly'));
    else { if (yes('v')) tags.appendChild(tag('Vegetarian friendly')); else if (p.v === 'some') tags.appendChild(tag('Some vegetarian options'));
      if (yes('vg')) tags.appendChild(tag('Vegan friendly')); else if (p.vg === 'some') tags.appendChild(tag('Some vegan options')); }
    if (yes('gf')) tags.appendChild(tag('Gluten-free options')); else if (p.gf === 'some') tags.appendChild(tag('Some gluten-free options'));
    if (p.dog === 'yes') tags.appendChild(tag(p.dogNote === 'patio' ? 'Dogs on the patio' : (p.dogNote === 'inside' ? 'Dogs inside' : 'Dog friendly')));
    else if (p.dog === 'some') tags.appendChild(tag('Dogs, some areas'));
    if (p.cash) tags.appendChild(tag('Cash only'));
    if (!p.exp && openNow(p) === true) tags.appendChild(tag('Open now'));
    if (p.happy) tags.appendChild(tag('Happy hour'));
    if (p.brunch) tags.appendChild(tag('Brunch'));   // Nov 30, 2026 (Hannah): brunch is a menu with its own days, like a happy hour
    if (p.coursed) tags.appendChild(tag('Tasting menu'));   // Nov 28 (Hannah via ShallWe): a coursed, tasting, prix-fixe or chef's menu; the detail shows in the list below   // a label, like Vegetarian; "yes" means there is one and the times are not known (Hannah, Oct 16, 10:37pm)
    (p.tags || []).forEach(function (t) { tags.appendChild(tag(t)); });
    if (isPast(p)) { var bt = tag('Back next year'); bt.className += ' past'; tags.appendChild(bt); }
    if (tags.children.length) el.appendChild(tags);
    if (p.temp) { var t = document.createElement('p'); t.className = 'gtemp'; t.textContent = p.temp; el.appendChild(t); }
    if (p.hnote) {   // Hannah's own note on her picks (ShallWe batches 1 to 6, Nov 3; style B, her words); it stands in for the write-up on the card
      var hn = document.createElement('p'); hn.className = 'ghnote'; var hm = /^(Hannah:)\s*([\s\S]*)$/.exec(p.hnote);
      if (hm) { var hl = document.createElement('b'); hl.textContent = hm[1]; hn.appendChild(hl); hn.appendChild(document.createTextNode(' ' + hm[2])); } else hn.textContent = p.hnote;
      el.appendChild(hn);
    }
    var same = function (a, b) { var t = function (x) { return String(x || '').replace(/^Hannah:\s*/, '').replace(/[^a-z0-9]+/gi, ' ').trim().toLowerCase(); }; return t(a) === t(b); };
    if (p.note && !(p.hnote && same(p.note, p.hnote))) {   // long write-ups show two lines, then "Read more" (Hannah, Oct 15, 5:43am); a write-up that only repeats Hannah's note is not shown twice (Nov 5)
      var n = document.createElement('p'); n.className = 'gnote' + (p.hnote ? ' hid' : ''); n.textContent = p.note; el.appendChild(n);
      var more = document.createElement('button'); more.type = 'button'; more.className = 'gmore'; more.textContent = 'Read more'; more.hidden = true; el.appendChild(more);
      // Read more opens a small window over the page with the whole write-up, so the card never grows and never pushes its neighbors (Hannah, Nov 3, 1:00pm).
      more.addEventListener('click', function () { openCard(p, false); });
      more.hidden = true;   // rows: the row itself opens the full write-up; the two-line cut shows an ellipsis instead
    }
    [['Crowds', p.crowds], ['Season', p.season], ['Good for groups', p.groups], ['Happy hour', p.happy === 'yes' ? '' : p.happy], ['Brunch', p.brunch === 'yes' ? '' : p.brunch], ['Coursed or chef\u2019s menu', p.coursed === 'yes' ? '' : p.coursed]].forEach(function (d) {
      if (!d[1]) return; var dn = document.createElement('p'); dn.className = 'gdetail'; var db = document.createElement('b'); db.textContent = d[0] + ': '; dn.appendChild(db); dn.appendChild(document.createTextNode(d[1])); el.appendChild(dn);
    });
    var links = document.createElement('p'); links.className = 'glinks';
    // Two links only (Hannah, Oct 10, 2026): the place's own site (or Facebook page), where the menu and booking live, and the map.
    var nu = function (x) { return String(x || '').toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/\/+$/, ''); };
    // Outside services (OpenTable, Time Out, Toast and so on) do not count as the place's site: until the real one is found, Website goes
    // to a Google search of the place, which has their site, menu, hours and booking in one spot (Hannah, Oct 10, 2026).
    var outside = /opentable|timeout|theinfatuation|wanderlog|allmenus|michelin|wikipedia|cardapio|slicelife|singleplatform|atmosfy|toasttab|menupages|yelp|restaurantji|tripadvisor|doordash|grubhub|ubereats/i;
    var own = [p.website, p.menu, p.book].filter(function (u) { return u && !outside.test(u); })[0];
    var site = own || 'https://www.google.com/search?q=' + enc(p.name + ' ' + (p.address || p.hood || 'Chicago'));
    if (site) { var a = document.createElement('a'); a.href = site; a.target = '_blank'; a.rel = 'noopener'; a.textContent = (p.datesUrl && p.linkLabel && p.linkLabel !== 'Hint' && nu(p.datesUrl) === nu(site)) ? p.linkLabel : 'Website'; links.appendChild(a); }   // one link that is both the site and the dates (Sofar) takes the dates label
    if (p.datesUrl && (nu(p.datesUrl) !== nu(site) || p.linkLabel === 'Hint')) { var du = document.createElement('a'); du.href = p.datesUrl; du.target = '_blank'; du.rel = 'noopener'; du.textContent = p.linkLabel || (p.exp ? 'Current dates' : 'Dates and details'); links.appendChild(du); }   // a Hint link may point at the place's own page (Nov 25), so it shows beside Website
    if (p.address || (!p.exp && p.kind !== 'Festivals and events')) { var m = document.createElement('a'); m.href = 'https://www.google.com/maps/search/?api=1&query=' + enc(p.name + ' ' + (p.address || 'Chicago, IL')); m.target = '_blank'; m.rel = 'noopener'; m.textContent = 'Map and busy times'; links.appendChild(m); }
    if (p.hours) { var hb = document.createElement('button'); hb.type = 'button'; hb.className = 'ghours'; hb.textContent = 'Hours'; hb.addEventListener('click', function () { openCard(p, true); }); links.appendChild(hb); }   // in the links row (rows layout, Hannah, Nov 3, 11:23pm); opens the window with the hours in view
    el.appendChild(links);
    // ROWS (Hannah, Nov 3, 11:20pm to 11:23pm): the list is one row per place; tapping the row (anywhere but a link) opens the full card.
    el.addEventListener('click', function (e) { if (e.target.closest('a, button') || el.classList.contains('inpop')) return; openCard(p, false); });
    el.setAttribute('role', 'button'); el.tabIndex = 0;
    el.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target === el) { e.preventDefault(); openCard(p, false); } });
    return el;
  }
  // The pop-up window for a place: name, type, the whole write-up, details, hours and the two links. Stays on our site; Close, Esc or a tap outside closes it.
  var pop = null, popFrom = null;
  function openCard(p, hours) {
    if (!pop) {
      pop = document.createElement('div'); pop.className = 'gpop glist'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-modal', 'true');
      pop.innerHTML = '<div class="gpop-box"><button type="button" class="gpop-x" aria-label="Close">×</button><div class="gpop-body"></div></div>';
      pop.addEventListener('click', function (e) { if (e.target === pop || e.target.classList.contains('gpop-x')) closeCard(); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && pop.classList.contains('on')) closeCard(); });
      document.body.appendChild(pop);
      if (window.hhBack) hhBack.watch(pop, function () { return pop.classList.contains('on'); }, closeCard);   // Back closes the pop-up and leaves the list where it was (QA, Nov 5)
    }
    popFrom = document.activeElement;
    var b = pop.querySelector('.gpop-body'); b.textContent = '';
    var c = card(p); c.classList.add('inpop');
    var n = c.querySelector('.gnote'); if (n) { n.classList.add('open'); n.classList.remove('hid'); }
    var m = c.querySelector('.gmore'); if (m) m.remove();
    var hb = c.querySelector('.ghours'); if (hb) { var hp = document.createElement('p'); hp.className = 'ghours-text'; hp.textContent = p.hours; var hh = document.createElement('p'); hh.className = 'gdetail'; var hbb = document.createElement('b'); hbb.textContent = 'Hours'; hh.appendChild(hbb); hb.remove(); c.appendChild(hh); if (isHoliday() && !p.temp) c.appendChild(holidayLine()); c.appendChild(hp); if (hours) hp.id = 'gpop-hours'; }   // the hours go under the links in the window (the button lives in the links row since the rows layout)
    b.appendChild(c);
    pop.classList.add('on'); document.body.style.overflow = 'hidden';
    var x = pop.querySelector('.gpop-x'); x.focus();
    if (hours && document.getElementById('gpop-hours')) document.getElementById('gpop-hours').scrollIntoView({ block: 'center' });
  }
  function closeCard() { if (!pop || !pop.classList.contains('on')) return; pop.classList.remove('on'); document.body.style.overflow = ''; if (popFrom && popFrom.focus && popFrom.isConnected) try { popFrom.focus({ preventScroll: true }); } catch (e) {} }   // back to the row it was opened from
  // A guest who opens this page from their email carries their stay dates: festivals inside those dates, and seasonal things for that time of year, show first.
  var stay = (function () { var m = /[?&]stay=(\d{4}-\d{2}-\d{2}),(\d{4}-\d{2}-\d{2})/.exec(location.search); return m && m[1] <= m[2] ? { a: m[1], b: m[2] } : null; })();
  var SEASON = ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'fall', 'fall', 'fall', 'winter'];
  function staySeasons() {
    var o = {}, d = new Date(stay.a + 'T12:00:00Z'), e = new Date(stay.b + 'T12:00:00Z');
    for (var n = 0; d <= e && n < 400; n++, d.setUTCDate(d.getUTCDate() + 1)) o[SEASON[d.getUTCMonth()]] = 1;
    return o;
  }
  function duringStay(p) {
    if (!stay) return false;
    if (p.from) return p.from <= stay.b && lastDay(p) >= stay.a;   // Dec 17 checker: a dated card is in the stay by its dates only, never by its season tag (a Dec 20 market is not in a January stay)
    var ss = staySeasons();
    return (p.tags || []).some(function (t) { var m = /^Seasonal \((\w+)\)$/.exec(t); return m && ss[m[1]]; }) && !isPast(p);
  }
  // 24 places at a time, then "Show more places" adds the next 24 right below (Hannah, Oct 15, 5:55am: the page was too long). Any filter,
  // search or sort change starts again at 24; search and filters always look through every place, not just the ones showing.
  // The group size rounds up to full rows (24 on 1, 2, 3 or 4 across; 25 on 5 across), so the last row is never half empty.
  var pageSize = function () { return 10; };   // 10 rows per page, in every list (Hannah, Nov 3, 11:30pm and 11:42pm); the old column counting read the retired grid and gave 14 (QA, 11:58pm)
  var showCount = 10, stayShow = 10, stayOpen = null;   // stayOpen: which week drop-downs are open (Dec 17)
  function hoodCount(list) { var o = {}; list.forEach(function (p) { o[hoodOf(p)] = 1; }); return Object.keys(o).length; }
function hoodDist(h) { var pt = HOOD[h]; if (!pt) return 999; return milesAway({ hood: h }); }
  // Group by neighborhood: the neighborhoods as squares side by side with counts, the closest open, a tapped square's places popping out under its row.
  // Tap a closed neighborhood to open it, tap the open one again to close it (ShallWe, Nov 5: asks/build--shallwe--neighborhood-tap-again-closes-nov5.md).
  // The square you tapped stays exactly where it was on the screen, whether a list above it closes or its own list opens or closes.
  var HOOD_SHUT = '\u0000shut';
  function tapHood(h, b) {
    var y = b.getBoundingClientRect().top;
    hoodOpen = hoodOpen === h ? HOOD_SHUT : h; draw(true);
    var nb = null; [].forEach.call($('g-hoods').querySelectorAll('button.gmood'), function (x) { if (x.getAttribute('data-hood') === h) nb = x; });
    if (!nb) return;
    var d = nb.getBoundingClientRect().top - y; if (Math.abs(d) > 0.5) window.scrollBy({ top: d, behavior: 'instant' });
    try { nb.focus({ preventScroll: true }); } catch (e) { nb.focus(); }
  }
  function drawHoods(list) {
    var box = $('g-hoods'); box.textContent = ''; if (!list.length) return;
    var order = [], by = {}; list.forEach(function (p) { var h = hoodOf(p); if (!by[h]) { by[h] = []; order.push(h); } by[h].push(p); });
    if (hoodOpen !== HOOD_SHUT && (!hoodOpen || !by[hoodOpen])) hoodOpen = order[0];
    var cols = window.innerWidth >= 700 ? 3 : 2, tiles = [];
    order.forEach(function (h, i) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'gmood' + (h === hoodOpen ? ' on' : ''); b.setAttribute('aria-expanded', h === hoodOpen ? 'true' : 'false');
      var tt = document.createElement('span'); tt.className = 't'; tt.textContent = h; var s = document.createElement('span'); s.className = 's'; s.textContent = by[h].length + (by[h].length === 1 ? ' place' : ' places');
      b.appendChild(tt); b.appendChild(s); b.setAttribute('data-hood', h); b.addEventListener('click', function () { tapHood(h, b); }); box.appendChild(b); tiles.push(b);
      var endOfRow = (i + 1) % cols === 0 || i === order.length - 1, openIdx = order.indexOf(hoodOpen);
      if (endOfRow && Math.floor(openIdx / cols) === Math.floor(i / cols)) { var pop = document.createElement('div'); pop.className = 'ghpop'; var inner = document.createElement('div'); inner.className = 'glist'; pop.appendChild(inner); by[hoodOpen].slice(0, 10).forEach(function (p) { inner.appendChild(card(p)); }); if (by[hoodOpen].length > 10) { var mo = document.createElement('button'); mo.type = 'button'; mo.className = 'gshowmore'; mo.textContent = 'Show all ' + by[hoodOpen].length; mo.addEventListener('click', function () { inner.textContent = ''; by[hoodOpen].forEach(function (p) { inner.appendChild(card(p)); }); mo.remove(); }); pop.appendChild(mo); } box.appendChild(pop); }
    });
  }
  function draw(more) {
    if (more !== true) showCount = pageSize();
    var list = places.filter(matches), box = $('g-list'); box.textContent = '';
    var feat = [];
    if (stay) { feat = places.filter(duringStay); list = list.filter(function (p) { return feat.indexOf(p) < 0; });
      // The same order as My Stay's "Events during your stay" (Hannah, Dec 2, 11:06am: "starting the soonest ... so they dont miss out on something"; rule 40):
      // what has not started yet first, by its first day; what is already running after, soonest to end; cards with no dates (season tags) last.
      var ref = stay.a > today ? stay.a : today;
      var rank = function (p) { return !p.from ? 2 : p.from >= ref ? 0 : 1; };
      feat = feat.map(function (p, i) { return { p: p, i: i }; }).sort(function (x, y) { var rx = rank(x.p), ry = rank(y.p), lx = lastDay(x.p), ly = lastDay(y.p); if (rx !== ry) return rx - ry; if (rx === 0 && x.p.from !== y.p.from) return x.p.from < y.p.from ? -1 : 1; if (rx < 2 && lx !== ly) return lx < ly ? -1 : 1; return x.i - y.i; }).map(function (o) { return o.p; }); }
    var sb = $('g-stay'); sb.hidden = !feat.length;
    if (feat.length) {
      var nice = function (k) { return new Date(k + 'T12:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric' }); };
      $('g-stay-dates').textContent = 'Festivals, shows and seasonal favorites, ' + nice(stay.a) + ' to ' + nice(stay.b) + '.';
      var sl = $('g-stay-list'); sl.textContent = ''; if (more !== true) stayShow = 10;
      // Dec 17 (Hannah, "Thats better. Publish"): with more than two weeks of the stay left, "Seasonal favorites" and one drop-down per week,
      // the same groups as My Stay (public/stay-weeks.js). A drop-down a guest opened stays open while they filter or search.
      var wk = window.HHStayWeeks && HHStayWeeks.group(feat, stay.a, stay.b, today), wb = $('g-stay-weeks');
      if (!wb) { wb = document.createElement('div'); wb.id = 'g-stay-weeks'; wb.className = 'gweeks'; sl.insertAdjacentElement('beforebegin', wb); }
      wb.textContent = ''; wb.hidden = !wk; sl.hidden = !!wk;
      if (wk) {
        if (!stayOpen) { stayOpen = {}; wk.groups.forEach(function (g) { if (g.open) stayOpen[g.label] = 1; }); }
        wk.groups.forEach(function (g) {
          var dd = document.createElement('details'); dd.className = 'gweek'; if (stayOpen[g.label]) dd.open = true;
          var su = document.createElement('summary'), t = document.createElement('span'), n = document.createElement('span');
          t.className = 't'; t.textContent = g.label; n.className = 'n'; n.textContent = HHStayWeeks.count(g.items.length); su.appendChild(t); su.appendChild(n); dd.appendChild(su);
          var gl = document.createElement('div'); gl.className = 'glist'; dd.appendChild(gl);
          var fill = function () { if (gl.childNodes.length) return; if (!g.items.length) { var e = document.createElement('p'); e.className = 'note'; e.textContent = 'Nothing listed yet.'; gl.appendChild(e); } g.items.forEach(function (p) { gl.appendChild(card(p)); }); };
          if (dd.open) fill();
          dd.addEventListener('toggle', function () { if (dd.open) { stayOpen[g.label] = 1; fill(); } else delete stayOpen[g.label]; });
          wb.appendChild(dd);
        });
        var sm0 = $('g-stay-more'); if (sm0) sm0.hidden = true;
      } else
      feat.slice(0, stayShow).forEach(function (p) { sl.appendChild(card(p)); });   // 10 at a time here too (Hannah, Nov 4, 6:52am: "I want it to stay at 10 so it's not overwhelming")
      if (!wk) { var sm = $('g-stay-more'); if (!sm) { sm = document.createElement('button'); sm.type = 'button'; sm.id = 'g-stay-more'; sm.className = 'gshowmore'; sm.addEventListener('click', function () { stayShow += 10; draw(true); }); sl.insertAdjacentElement('afterend', sm); }
      var sLeft = Math.max(0, feat.length - stayShow); sm.hidden = sLeft <= 0; sm.textContent = 'Show more (' + Math.min(10, sLeft) + ' more, ' + sLeft + ' left)'; }
    }
    var how = mode === 'mood' ? (mood.key === 'somethings-on' ? 'events' : 'near') : ($('g-sort') || {}).value;
    if (how === 'near') list = list.filter(function (p) { return !p.exp; });   // experiences aren't a place you can be near
    var rank = function (p) { return how === 'near' ? milesAway(p) : (priceSpan(p) ? priceSpan(p)[0] : 50); };
    // upcoming festivals first (soonest first), then everything else, then past festivals marked "back next year"
    // "Our picks first" (Hannah, Oct 14, 12:57pm): upcoming festivals and events first (soonest first), then her own places (from her guides,
    // and the ones she asked for), then everything else, then past events. Sorting only changes the order; search and filters see every place.
    // Default is "Any" (Hannah, Oct 15, 1:34pm: no sort unless chosen, like the other choices): the list's own order, only past events last. "Seasonal and events first" is the old default, now a choice.
    var ev = how === 'events', sq = mode === 'mood' ? '' : searchText(), food = mode === 'mood' ? 0 : $('g-food').selectedIndex && CUISINES.map(function (c) { return c[0]; }).indexOf($('g-food').value) + 1;
    var grp = function (p) { return isPast(p) ? 3 : (p.from && ev ? 0 : (ev && p.pick ? 1 : 2)); };
    list = list.map(function (p, i) { return { p: p, i: i }; }).sort(function (x, y) {
      var gx = grp(x.p), gy = grp(y.p); if (gx !== gy) return gx - gy;
      if (sq) { var sx = searchRank(x.p, sq), sy = searchRank(y.p, sq); if (sx !== sy) return sx - sy; }   // a name or type match comes before a write-up match
      if (food) { var fx = FOODS[x.p.name] || CUISINES[food - 1][1].test(x.p._head) ? 0 : 1, fy = FOODS[y.p.name] || CUISINES[food - 1][1].test(y.p._head) ? 0 : 1; if (fx !== fy) return fx - fy; }   // a place that says the food in its name or type comes before one that only mentions it
      if (gx === 0) return (x.p.from < y.p.from ? -1 : (x.p.from > y.p.from ? 1 : x.i - y.i));
      if (how === 'az') return x.p.name.localeCompare(y.p.name);
      if (mode === 'mood' && how === 'near') return rank(x.p) - rank(y.p) || (y.p.pick ? 1 : 0) - (x.p.pick ? 1 : 0) || x.p.name.localeCompare(y.p.name);   // closest first, Hannah's picks ahead at the same distance
      if (how && !ev) return rank(x.p) - rank(y.p) || x.p.name.localeCompare(y.p.name);
      return x.i - y.i;
    }).map(function (z) { return z.p; });
    if (mode === 'mood' && ans.group) { drawHoods(list); $('g-list').hidden = true; } else { $('g-list').hidden = false; list.slice(0, showCount).forEach(function (p) { box.appendChild(card(p)); }); }
    $('g-empty').hidden = !(mode === 'mood' && !list.length);   // Hannah, Nov 4, 1:50pm: when nothing is left, offer to have her find it
    evenRows(); setTimeout(evenRows, 120);
    if (showCount > list.length) showCount = list.length;   // fast repeated clicks could push the count past the list (QA, Nov 3, 11:05pm)
    var mb = $('g-more'), left = Math.max(0, list.length - showCount);
    if (mb) { mb.hidden = left <= 0 || (mode === 'mood' && ans.group); mb.textContent = 'Show more places (' + Math.min(pageSize(), left) + ' more, ' + left + ' left)'; }
    var hoursSoon = on.open && !places.some(function (p) { return parseHours(p.hours).length; });
    var typed = $('g-q').value.trim().toLowerCase(), read = sq && sq !== typed ? 'Showing results for "' + sq + '". ' : '';
    $('g-count').textContent = list.length ? read + list.length + (list.length === 1 ? ' place' : ' places') + (list.length > showCount ? ', showing the first ' + showCount : '') : (hoursSoon ? 'We are still adding opening hours, so Open now will fill in soon.' : (feat.length ? '' : 'Nothing matches those filters yet. Try taking one off.'));
    if (mode === 'mood') $('g-mood-sub').textContent = list.length ? list.length + (list.length === 1 ? ' place' : ' places') + (ans.group ? ' in ' + hoodCount(list) + (hoodCount(list) === 1 ? ' neighborhood' : ' neighborhoods') : (mood.key === 'somethings-on' ? ', soonest first' : ', closest first') + (list.length > showCount ? ', showing the first ' + showCount : '')) : '';
  }
  // Cards in a row are the same height, closed (Hannah, Oct 19, 7:54am: "the boxes be consistent, as opposed to like dead space in between"). Opening
  // Hours or Read more grows only that card; its neighbors keep their size instead of stretching with empty space. Measured again on resize.
  function evenRows() {
    return;   // Nov 3: the grid stretches each row itself (site.css .glist align-items: stretch); the script measuring is no longer needed
    requestAnimationFrame(function () {
      ['g-list', 'g-stay-list'].forEach(function (id) {
        var box = $(id); if (!box) return;
        var cs = [].slice.call(box.children).filter(function (c) { return c.classList.contains('gcard'); }), rows = {};
        cs.forEach(function (c) { c.style.minHeight = ''; });
        cs.forEach(function (c) {
          var open = false;   // nothing on a card grows any more (Read more and Hours open a window), so every card counts toward its row's height
          var k = Math.round(c.offsetTop); (rows[k] = rows[k] || { h: 0, cs: [] }).cs.push(c);
          if (!open) rows[k].h = Math.max(rows[k].h, c.offsetHeight);
        });
        Object.keys(rows).forEach(function (k) { var r = rows[k]; if (r.cs.length > 1 && r.h) r.cs.forEach(function (c) { c.style.minHeight = r.h + 'px'; }); });
      });
    });
  }
  var evenTimer; window.addEventListener('resize', function () { clearTimeout(evenTimer); evenTimer = setTimeout(evenRows, 150); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(evenRows);
  var HOME = window.HHGeo.HOME, HOOD = window.HHGeo.HOOD, gridPoint = window.HHGeo.gridPoint;
  function milesAway(p) {
    if (p._mi === undefined) {
      var pt = window.HHGeo.pointOf(p) || HOOD[p.hood];
      p._mi = pt ? Math.sqrt(Math.pow(pt[0] - HOME[0], 2) + Math.pow(pt[1] - HOME[1], 2)) / 800 : 99;
    }
    return p._mi;
  }

  var PRICE = { 'Free': 0, '$': 1, '$$': 2, '$$$': 3, '$$$$': 4 };
  var PRICED_KINDS = { 'Food': 1, 'Bars': 1, 'Coffee and bakeries': 1 };
  fetch('/api/guide').then(function (r) { return r.json(); }).then(function (d) {
    if (!d || (!d.live && !d.preview) || !d.places || !d.places.length) return;
    // A place with a season set (summer, winter, spring, fall) shows only while that season is on: this month, or the months of the guest's stay when the page was opened from their email.
    // A season field holding anything but a plain season word never hides the place (Hannah, Nov 25, 2026, 9:19pm: hide out-of-season cards).
    var nowSeasons = stay ? staySeasons() : (function () { var o = {}; o[SEASON[new Date().getMonth()]] = 1; return o; })();
    function inSeason(p) {
      var t = String(p.season || '').toLowerCase().trim(), W = '(winter|spring|summer|fall|autumn)';
      if (!new RegExp('^' + W + '([\\s,/&+-]+(and\\s+)?' + W + ')*$').test(t)) return true;   // only a plain season word or a list of them; a sentence in the field ("All year, indoors.") never hides a place
      return t.split(/[^a-z]+/).some(function (w) { return nowSeasons[w === 'autumn' ? 'fall' : w]; });
    }
    // Nov 28, 2026 (Hannah, 1:23pm: "hide events that will show up again"): an event whose last day has passed is hidden, not shown under "Back next year". Its card is kept; it shows again when its dates are set for the next time.
    markClosings(d.places);
    places = d.places.filter(inSeason).filter(function (p) { return !isPast(p); });
    $('g-soon').hidden = true; live.hidden = false; if (isHoliday() && !live.querySelector('.gholiday')) live.insertBefore(holidayLine(), live.firstChild); $('g-preview').hidden = !d.preview;
    // The three looks of the page: the mood tiles (landing), one mood's places, or the old search and filters (the "Search" line).
    function paint() {
      var m = mode, step = m === 'who' || m === 'cons';
      $('g-moods').hidden = m !== 'moods'; if ($('g-plan')) $('g-plan').hidden = m !== 'moods'; $('g-step').hidden = !step; $('g-mood-head').hidden = m !== 'mood'; $('g-filters').hidden = m !== 'search';   // the plan-it-for-you button only on the first screen (Dec 21, 2026)
      $('g-list').hidden = m === 'moods' || step || (m === 'mood' && ans.group); $('g-notes').hidden = m === 'moods' || step; if ($('g-more')) $('g-more').hidden = true;
      $('g-hoods').hidden = !(m === 'mood' && ans.group); $('g-empty').hidden = true;
      if (m === 'mood') { $('g-mood-e').textContent = mood.e; $('g-mood-t').textContent = mood.name; drawPills(); }
      if (step) drawStep();
    }
    function setMode(m, md) {
      mode = m; if (md) mood = md; if (m === 'moods' || m === 'search') mood = null;
      paint();
      var h = m === 'mood' ? '#' + mood.key : (m === 'who' || m === 'cons' ? '#' + mood.key + '/' + m : (m === 'search' ? '#search' : ''));
      if (location.hash !== h && (h || location.hash)) { try { history.pushState(null, '', location.pathname + location.search + h); } catch (e) { try { location.hash = h; } catch (e2) {} } }   // a frame that cannot write history still gets the hash (QA, Nov 4)
      if (m === 'mood' || m === 'search') draw();
      if (m !== 'moods') { var top = m === 'mood' ? $('g-mood-head') : (m === 'search' ? $('g-filters') : $('g-step')); if (top.getBoundingClientRect().top < 0) top.scrollIntoView(); }
    }
    // The two steps after the mood, in the same squares as the moods. Who's coming is one tile; considerations are any number (or none).
    function drawStep() {
      var who = mode === 'who', grid = $('g-step-grid'); grid.textContent = '';
      $('g-prog').style.width = who ? '50%' : '90%'; $('g-step-n').textContent = mood.name + ' · ' + (who ? '1 of 2' : '2 of 2');
      $('g-step-q').textContent = who ? "Who's coming?" : 'Any considerations?'; $('g-step-l').textContent = who ? 'Tap all that apply: how many, and kids or the dog.' : 'Tap all that apply, or skip.';
      $('g-step-back').textContent = who ? '‹ All moods' : "‹ Who's coming?"; $('g-step-next').textContent = who ? 'Next' : 'Show me'; $('g-step-skip').textContent = who ? 'Skip this one' : 'Skip, show me everything';
      (who ? WHO : CONS).forEach(function (o) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'gmood'; b.setAttribute('aria-pressed', 'false');
        var e = document.createElement('span'); e.className = 'e'; e.textContent = o[1]; e.setAttribute('aria-hidden', 'true');
        var tt = document.createElement('span'); tt.className = 't'; tt.textContent = o[2]; b.appendChild(e); b.appendChild(tt);
        if (o[3]) { var s = document.createElement('span'); s.className = 's'; s.textContent = o[3]; b.appendChild(s); }
        var on = who ? whoHas(o[0]) : ans.cons.indexOf(o[0]) >= 0;
        b.classList.toggle('on', !!on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
        b.addEventListener('click', function () {
          if (who) whoTap(o[0]);
          else { var i = ans.cons.indexOf(o[0]); if (i >= 0) ans.cons.splice(i, 1); else ans.cons.push(o[0]); }
          drawStep();
        });
        grid.appendChild(b);
      });
      $('g-step-next').disabled = who ? !ans.whos.length : false;
    }
    $('g-step-back').addEventListener('click', function () { if (mode === 'who') setMode('moods'); else setMode('who'); });
    $('g-step-next').addEventListener('click', function () { if (mode === 'who') setMode('cons'); else setMode('mood'); });
    $('g-step-skip').addEventListener('click', function () { if (mode === 'who') { ans.whos = []; ans.whoSet = false; setMode('cons'); } else { ans.cons = []; setMode('mood'); } });
    function fromHash() {
      var raw = (location.hash || '').slice(1), k = raw.split('/')[0], step = raw.split('/')[1], md = MOODS.filter(function (x) { return x.key === k; })[0];
      if (md) { mood = md; mode = step === 'who' || step === 'cons' ? step : 'mood'; } else if (k === 'search') { mode = 'search'; mood = null; } else { mode = 'moods'; mood = null; }
      paint();
      if (mode === 'mood' || mode === 'search') draw();
    }
    var grid = $('g-mood-grid');
    MOODS.forEach(function (md) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'gmood';
      var e = document.createElement('span'); e.className = 'e'; e.textContent = md.e; e.setAttribute('aria-hidden', 'true');
      var t = document.createElement('span'); t.className = 't'; t.textContent = md.name;
      var sb = document.createElement('span'); sb.className = 's'; sb.textContent = md.blurb;
      b.appendChild(e); b.appendChild(t); b.appendChild(sb);
      b.addEventListener('click', function () { ans = { whos: [], cons: [], when: 'any', day: '', where: '', price: '', happy: false, group: false }; drop = ''; hoodOpen = ''; setMode('who', md); });
      grid.appendChild(b);
    });
    // The pills on the list: the picks (tap to change in place), the drop-downs for what we did not ask, Happy hour, Group by neighborhood.
    function whoName() { if (!ans.whos.length) return "Who's coming"; var size = WHO.filter(function (w) { return SIZES.indexOf(w[0]) >= 0 && whoHas(w[0]); })[0], x = []; if (whoHas('kids')) x.push('kids'); if (whoHas('dog')) x.push('the dog'); return size ? size[2] + (x.length ? ', with ' + x.join(' and ') : '') : 'With ' + x.join(' and '); }
    function consName() { if (!ans.cons.length) return 'Considerations'; return ans.cons.map(function (k) { return CONS.filter(function (c) { return c[0] === k; })[0][2]; }).join(', '); }
    function whenName() { if (ans.when === 'day' && ans.day) return new Date(ans.day + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }); return WHEN.filter(function (w) { return w[0] === ans.when; })[0][1]; }
    function pill(label, val, key, set) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'gpill' + (set ? ' set' : '') + (drop === key ? ' open' : '');
      if (label) { b.appendChild(document.createTextNode(label + ' · ')); } var bb = document.createElement('b'); bb.textContent = val; b.appendChild(bb);
      var c = document.createElement('span'); c.className = 'car'; c.textContent = drop === key ? '▲' : '▼'; b.appendChild(c);
      b.addEventListener('click', function () { drop = drop === key ? '' : key; drawPills(); }); return b;
    }
    function drawPills() {
      var box = $('g-pills'); box.textContent = '';
      box.appendChild(pill('', whoName(), 'who', ans.whos.length > 0));
      box.appendChild(pill('', consName(), 'cons', ans.cons.length > 0));
      box.appendChild(pill(ans.when === 'any' ? 'When' : '', whenName(), 'when', ans.when !== 'any'));
      box.appendChild(pill(ans.where ? '' : 'Where', ans.where || 'Anywhere', 'where', !!ans.where));
      box.appendChild(pill(ans.price ? '' : 'Price', ans.price ? PRICES.filter(function (x) { return x[0] === ans.price; })[0][1] : 'Any', 'price', !!ans.price));
      var hp = document.createElement('button'); hp.type = 'button'; hp.className = 'gpill tog'; hp.textContent = 'Happy hour'; hp.setAttribute('aria-pressed', ans.happy ? 'true' : 'false'); hp.addEventListener('click', function () { ans.happy = !ans.happy; drawPills(); draw(); }); box.appendChild(hp);
      var sw = document.createElement('button'); sw.type = 'button'; sw.className = 'gpill gsw'; sw.setAttribute('aria-pressed', ans.group ? 'true' : 'false'); var ii = document.createElement('i'); sw.appendChild(ii); sw.appendChild(document.createTextNode('Group by neighborhood')); sw.addEventListener('click', function () { ans.group = !ans.group; hoodOpen = ''; paint(); draw(); }); box.appendChild(sw);
      drawDrop();
    }
    function drawDrop() {
      var box = $('g-drop'); box.textContent = ''; box.hidden = !drop; if (!drop) return;
      var row = function (label, on, small, fn) { var b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-pressed', on ? 'true' : 'false'); var ck = document.createElement('span'); ck.className = 'ck'; b.appendChild(ck); b.appendChild(document.createTextNode(label)); if (small) { var sm = document.createElement('small'); sm.textContent = small; b.appendChild(sm); } b.addEventListener('click', function () { fn(); drawPills(); draw(); }); box.appendChild(b); };
      if (drop === 'who') WHO.forEach(function (w) { row(w[2], whoHas(w[0]), w[3], function () { whoTap(w[0]); }); });
      if (drop === 'cons') CONS.forEach(function (c) { row(c[2], ans.cons.indexOf(c[0]) >= 0, '', function () { var i = ans.cons.indexOf(c[0]); if (i >= 0) ans.cons.splice(i, 1); else ans.cons.push(c[0]); }); });
      if (drop === 'when') {
        WHEN.forEach(function (w) { if (w[0] === 'day') return; row(w[1], ans.when === w[0], '', function () { ans.when = w[0]; ans.day = ''; drop = ''; }); });
        for (var i = 0; i < 14; i++) (function (k) { var d = new Date(k + 'T12:00:00'); row(d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }), ans.when === 'day' && ans.day === k, i === 0 ? 'today' : '', function () { ans.when = 'day'; ans.day = k; drop = ''; }); })(plusDays(i));
      }
      if (drop === 'where') {
        var save = ans.where; ans.where = ''; var counts = {}; places.filter(matches).forEach(function (p) { var h = hoodOf(p); counts[h] = (counts[h] || 0) + 1; }); ans.where = save;
        var hoods = Object.keys(counts).sort(function (a, b) { return hoodDist(a) - hoodDist(b); });
        row('Anywhere', !ans.where, '', function () { ans.where = ''; drop = ''; });
        hoods.forEach(function (h) { row(h, ans.where === h, counts[h] + (counts[h] === 1 ? ' place' : ' places'), function () { ans.where = h; drop = ''; }); });
      }
      if (drop === 'price') PRICES.forEach(function (x) { row(x[1], ans.price === x[0], '', function () { ans.price = x[0]; drop = ''; }); });
    }
    $('g-back').addEventListener('click', function () { setMode('moods'); window.scrollTo({ top: $('g-moods').getBoundingClientRect().top + window.scrollY - 20 }); });
    $('g-back2').addEventListener('click', function () { setMode('moods'); });
    $('g-search-link').addEventListener('click', function () { setMode('search'); $('g-q').focus(); });
    window.addEventListener('popstate', fromHash);
    var uniq = function (f) { var o = {}; places.forEach(function (p) { [].concat(p[f]).forEach(function (x) { if (x) o[x] = 1; }); }); return Object.keys(o).sort(); };
    fill($('g-time'), TIMES);
    fill($('g-vibe'), uniq('vibes'));
    fill($('g-food'), CUISINES.map(function (x) { return x[0]; }).filter(function (k) { return places.some(function (p) { return cuisineOk(p, k); }); }));
    // The filters are drop-down checkbox lists (Hannah, Oct 10, 2026: 'the bubble filters are pretty messy... a drop down checkbox filter with all those options instead').
    // One list per group: needs (diet, dogs, open now, happy hour), kind of place, good for. Ticked boxes show as small tags under the row.
    var KINDS = ['Food', 'Coffee and bakeries', 'Bars', 'Parks and outdoors', 'Culture', 'Festivals and events', 'Shopping', 'Fitness and self-care', 'Essentials'], ks = uniq('kind');   // Nov 30, 2026 (Hannah): Practical is folded into Essentials
    ks.forEach(function (k) { if (KINDS.indexOf(k) < 0) KINDS.push(k); });
    // Good-for choices that repeat a kind are left out (Hannah, Oct 10: no redundant filters): Parks and outdoors, Shopping, Coffee, Fitness.
    var DUP = ['Parks and outdoors', 'Shopping', 'Coffee', 'Fitness'];
    var NEEDS = [['v', 'Vegetarian'], ['vg', 'Vegan'], ['gf', 'Gluten free'], ['dog', 'Dog friendly'], ['open', 'Open now'], ['happy', 'Has happy hour']];
    var groups = [
      { id: 'needs', label: 'Needs', items: NEEDS.map(function (x) { return { key: x[0], text: x[1], get: function () { return !!on[x[0]]; }, set: function (v) { on[x[0]] = v; } }; }) },
      // 'Festivals and events' is covered by Seasonal (festivals, dated shows and season notes), so it is not listed twice.
      { id: 'kind', label: 'Kind of place', items: KINDS.filter(function (k) { return k !== 'Festivals and events' && ks.indexOf(k) >= 0; }).concat(places.some(seasonal) ? ['Seasonal'] : []).map(function (k) { return { key: k, text: k === 'Seasonal' ? 'Seasonal and events' : k, get: function () { return !!kindOn[k]; }, set: function (v) { kindOn[k] = v; } }; }) },
      { id: 'likes', label: 'Good for', items: GOOD.filter(function (g) { return DUP.indexOf(g) < 0 && KINDS.indexOf(g) < 0 && places.some(function (p) { return goodFor(p, g); }); }).map(function (g) { return { key: g, text: g, get: function () { return !!likeOn[g]; }, set: function (v) { likeOn[g] = v; } }; }) }
    ];
    var dropBox = $('g-drops'), pickedBox = $('g-picked'), allItems = [];
    function closeAll(except) { [].slice.call(dropBox.querySelectorAll('.gdrop.open')).forEach(function (d) { if (d !== except) { d.classList.remove('open'); d.querySelector('button').setAttribute('aria-expanded', 'false'); } }); }
    function refresh() {
      if (ONE_MENU) { var all = allItems.filter(function (i) { return i.get(); }).length, fb = shown[0] && shown[0].btn; if (fb) { fb.textContent = 'Filters' + (all ? ' · ' + all : ''); fb.classList.toggle('has', all > 0); } }
      else groups.forEach(function (g) { if (!g.btn) return; var n = g.items.filter(function (i) { return i.get(); }).length; g.btn.textContent = g.label + (n ? ' · ' + n : ''); g.btn.classList.toggle('has', n > 0); });
      pickedBox.textContent = ''; var picked = allItems.filter(function (i) { return i.get(); });
      pickedBox.hidden = !picked.length;
      picked.forEach(function (i) {
        var t = document.createElement('button'); t.type = 'button'; t.className = 'gpick'; t.textContent = i.text + ' ×'; t.setAttribute('aria-label', 'Remove ' + i.text);
        t.addEventListener('click', function () { i.set(false); i.box.checked = false; refresh(); draw(); }); pickedBox.appendChild(t);
      });
      if (picked.length > 1) { var c = document.createElement('button'); c.type = 'button'; c.className = 'gpick clear'; c.textContent = 'Clear all'; c.addEventListener('click', function () { allItems.forEach(function (i) { i.set(false); i.box.checked = false; }); refresh(); draw(); }); pickedBox.appendChild(c); }
    }
    // ONE_MENU: a single "Filters" button whose panel holds all three groups; otherwise one drop-down per group.
    var ONE_MENU = dropBox.dataset.one === 'yes';
    function makeDrop(label, gs) {
      var d = document.createElement('div'), b = document.createElement('button'), panel = document.createElement('div'); d.className = 'gdrop' + (gs.length > 1 ? ' wide' : ''); b.type = 'button'; b.className = 'gdrop-b'; b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-haspopup', 'true'); panel.className = 'gdrop-p'; panel.setAttribute('role', 'group'); panel.setAttribute('aria-label', label);
      gs.forEach(function (g) {
        var col = document.createElement('div'); col.className = 'gdrop-g';
        if (gs.length > 1) { var h = document.createElement('p'); h.className = 'gdrop-h'; h.textContent = g.label; col.appendChild(h); }
        g.items.forEach(function (i) {
          var l = document.createElement('label'), c = document.createElement('input'); c.type = 'checkbox'; c.checked = i.get(); i.box = c; allItems.push(i);
          c.addEventListener('change', function () { i.set(c.checked); refresh(); draw(); });
          l.appendChild(c); l.appendChild(document.createTextNode(' ' + i.text)); col.appendChild(l);
        });
        panel.appendChild(col); g.btn = b; g.base = label;
      });
      b.addEventListener('click', function () { var open = !d.classList.contains('open'); closeAll(d); d.classList.toggle('open', open); b.setAttribute('aria-expanded', open ? 'true' : 'false'); });
      d.appendChild(b); d.appendChild(panel); dropBox.appendChild(d);
    }
    var shown = groups.filter(function (g) { return g.items.length; });
    if (ONE_MENU) makeDrop('Filters', shown); else shown.forEach(function (g) { makeDrop(g.label, [g]); });
    document.addEventListener('click', function (e) { if (!dropBox.contains(e.target)) closeAll(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeAll(); });
    refresh();
    var hs = uniq('hood').filter(function (h) { return h !== 'Around the city'; }); if (places.some(function (p) { return p.exp; })) hs.push('Around the city'); hs.forEach(function (v) { var o = document.createElement('option'); o.value = v; o.textContent = v; $('g-hood').appendChild(o); });
    ['g-time', 'g-vibe', 'g-hood', 'g-food', 'g-sort'].forEach(function (id) { $(id).addEventListener('change', draw); });
    $('g-q').addEventListener('input', draw);
    if ($('g-more')) $('g-more').addEventListener('click', function () { showCount += pageSize(); draw(true); });
    mine = readPicks();
    if (mine) { $('g-picks').hidden = false; $('g-picks-t').textContent = 'Picked for what you like: ' + mine.names.join(', ') + '.'; $('g-picks-x').addEventListener('click', function () { mine = null; $('g-picks').hidden = true; draw(); }); }
    // Plan an evening (evening.js, Nov 5) reads the same places, hours and cards as the rest of the page, so one fix shows everywhere.
    window.HHGuide = { places: places, parseHours: parseHours, hoursRules: hoursRules, mealTimes: function (p, d) { return timesOf(p, [d]); }, card: card, consOk: consOk, is21: is21, has: has, today: today, plusDays: plusDays, dayIdx: dayIdx, nowChicago: nowChicago, WHO: WHO, CONS: CONS, SIZES: SIZES, hoodOf: hoodOf };
    try { document.dispatchEvent(new Event('hh-guide-ready')); } catch (e) {}
    if ((mine || stay) && !location.hash) location.hash = '#search';   // a guest arriving with their likes from the request form, or with their stay dates from a stay email, lands on the list (with "Happening during your stay" on top), not the tiles (QA note, Nov 4, 7:25am)
    fromHash();
  }).catch(function (e) { console.error('GUIDE', e && e.stack); });
})();
