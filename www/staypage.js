var box0 = document.getElementById('box'), box2 = document.getElementById('box2'), box = box0, S = null;
var CHECK = [];
function checkItems(d) {
  var a = [];
  a.push('Dishwasher loaded with all remaining dirty dishes');
  a.push(String(d && d.apt) === '2' ? 'All trash and recycling left in their bins by the back door. We will take them out for you!' : 'All trash and recycling left in their bins in the apartment. We will take them out for you!');
  a.push('Please leave all used bedding on the beds. All dirty towels can go in the bathroom.');
  a.push('Check to make sure you have collected all your belongings. If we find anything left behind we will let you know.');
  if (d && d.garage) a.push('Garage door opener left with the remotes in the living room.');
  return a;
}
function firstTime(t) { var m = /\b(\d{1,2}(?::\d{2})?)\s?([ap])\.?m\b/i.exec(String(t || '')); return m ? m[1] + m[2].toLowerCase() + 'm' : ''; }
function drop(title) { var d = document.createElement('details'); d.className = 'dd'; var sm = document.createElement('summary'); sm.textContent = title; d.appendChild(sm); return d; }
function clear() { box = box0; box.textContent = ''; if (box2) box2.textContent = ''; }
function parseLink(txt) { try { var u = new URL(txt.trim()); var id = u.searchParams.get('id'), t = u.searchParams.get('t'); return id && t ? { id: id, t: t } : null; } catch (e) { return null; } }
function entry(msg) {
  clear();
  box.appendChild(el('h2', 'Sign in to see your stay')); box.appendChild(el('p', 'Your stay, check-in details and messages show here after you sign in with the email you booked with.')); var si = el('a', 'Sign in', 'btn'); si.href = 'signin.html'; box.appendChild(si); box.appendChild(el('p', 'Have a private stay link instead? Paste it here.', 'note'));
  var i = el('input'); i.type = 'url'; i.placeholder = 'Paste your stay link'; box.appendChild(i);
  var b = el('button', 'Open my stay'); b.style.marginTop = '12px'; box.appendChild(b);
  var m = el('p', msg || '', 'err'); box.appendChild(m);
  b.onclick = function () {
    var l = parseLink(i.value); if (!l) { m.textContent = 'That does not look like your stay link.'; return; }
    api('/api/stay-update?id=' + encodeURIComponent(l.id) + '&t=' + encodeURIComponent(l.t)).then(function (d) {
      if (!d.ok) { m.textContent = d.message || 'This link is not valid anymore.'; return; }
      kvSet('stay', JSON.stringify(l)).then(function () { show(l, d); });
    });
  };
}
function post(extra) { return api('/api/stay-update', Object.assign({ id: S.id, t: S.t }, extra)); }
function sent(where, label) { where.textContent = ''; where.appendChild(el('p', 'Sent. Hannah received your ' + label + ' on ' + stamp() + '. Nothing changes until we confirm it in writing.', 'ok')); }
function quick(label, note, d) {
  var b = el('button', label, 'alt'), m = el('p', '', 'note');
  b.onclick = function () { b.disabled = true; post({ note: note }).then(function (r) { if (r.ok) { b.textContent = label + ' - sent ' + stamp(); } else { b.disabled = false; m.textContent = r.message || 'Try again.'; } }); };
  box.appendChild(b); box.appendChild(m);
}
function request(kind, d, into) {
  var wrap = el('div'), isCancel = kind === 'cancel';
  var b = el('button', isCancel ? 'Request to cancel' : 'Request a change', 'alt');
  var form = el('div'); form.hidden = true;
  form.appendChild(el('p', isCancel ? 'This sends your request to Hannah. Your stay is not cancelled until we confirm it in writing. The day we receive your request is the day used for your cancellation terms, and any refund follows the terms you agreed to when you booked.' : 'This sends your request to Hannah. Nothing changes until we confirm it in writing. New dates can change the price, and every stay stays 32 nights or longer.', 'card'));
  var s, e, g;
  if (!isCancel) { form.appendChild(el('label', 'New check-in')); s = el('input'); s.type = 'date'; form.appendChild(s); form.appendChild(el('label', 'New check-out')); e = el('input'); e.type = 'date'; form.appendChild(e); form.appendChild(el('label', 'Number of guests')); g = el('input'); g.type = 'number'; g.min = 1; g.max = 20; form.appendChild(g); }
  form.appendChild(el('label', 'Anything else Hannah should know')); var n = el('textarea'); n.rows = 3; n.maxLength = 900; form.appendChild(n);
  var go = el('button', 'Send request'); go.style.marginTop = '12px'; form.appendChild(go); var m = el('p', '', 'err'); form.appendChild(m);
  b.onclick = function () { form.hidden = !form.hidden; };
  go.onclick = function () {
    var body = {};
    if (isCancel) body.note = 'REQUEST TO CANCEL (sent from the app). ' + n.value;
    else { var c = {}; if (s.value && e.value) { c.start = s.value; c.end = e.value; } if (g.value) c.guests = +g.value; if (!Object.keys(c).length && !n.value.trim()) { m.textContent = 'Add the change you need.'; return; } if (Object.keys(c).length) body.change = c; body.note = n.value; }
    go.disabled = true;
    post(body).then(function (r) { if (r.ok) sent(wrap, isCancel ? 'cancel request' : 'change request'); else { go.disabled = false; m.textContent = r.message || 'Try again.'; } });
  };
  wrap.appendChild(b); wrap.appendChild(form); (into || box).appendChild(wrap);
}
function remind(d) {
  var N = P.LocalNotifications; if (!N) return;
  var b = el('button', 'Remind me about my stay', 'alt'), m = el('p', '', 'note');
  b.onclick = function () {
    N.requestPermissions().then(function (p) {
      if (p.display !== 'granted') { m.textContent = 'Notifications are off for this app. You can turn them on in your phone settings.'; return; }
      function at(day, h, id, title, body) { var t = new Date(day + 'T' + h + ':00'); if (t > new Date()) return { id: id, title: title, body: body, schedule: { at: t } }; }
      function before(day, k) { var t = new Date(day + 'T12:00:00'); t.setDate(t.getDate() - k); return t.toISOString().slice(0, 10); }
      var list = [at(before(d.start, 1), '09:00', 101, 'Arriving tomorrow', 'Open My Stay for your check-in details.'), at(before(d.end, 1), '18:00', 102, 'Checkout tomorrow', 'Open My Stay for the checkout list.')].filter(Boolean);
      N.schedule({ notifications: list }).then(function () { m.textContent = list.length ? 'Reminders set on this phone.' : 'Your dates have already passed.'; });
    });
  };
  box.appendChild(b); box.appendChild(m);
}
function checklist(d, cards) {
  CHECK = checkItems(d);
  kv('checks').then(function (v) {
    var done = v ? JSON.parse(v) : [];
    function draw() {
      cards.textContent = '';
      CHECK.forEach(function (c, i) { var l = el('label', '', 'ck'); var x = el('input'); x.type = 'checkbox';  x.checked = done.indexOf(i) > -1; x.onchange = function () { done = x.checked ? done.concat(i) : done.filter(function (k) { return k !== i; }); kvSet('checks', JSON.stringify(done)); }; l.appendChild(x); l.appendChild(document.createTextNode(c)); cards.appendChild(l); });
      var all = el('button', 'All done', 'alt'); all.onclick = function () { done = CHECK.map(function (_, i) { return i; }); kvSet('checks', JSON.stringify(done)); draw(); }; cards.appendChild(all);
    }
    draw();
  });
}
function row(k, v) { if (!v) return null; var p = el('p', '', 'kv'); p.appendChild(el('strong', k)); p.appendChild(el('span', v)); return p; }
function party(wrap, l, d) {
  if (!wrap) return; var c = el('div'); wrap.appendChild(c);
  function draw(dd) {
    c.textContent = '';
    var P2 = dd.party || [], rmBox = el('div');
    if (!P2.length) c.appendChild(el('p', dd.isBooker ? 'No one added yet. You can add people who are staying with you on this trip.' : 'The person who booked can add people to this stay.', 'note'));
    P2.forEach(function (p) {
      var r = el('div', '', 'row gst'); r.style.flexWrap = 'wrap'; var av = avatar(p.name); av.style.flex = '0 0 auto'; r.appendChild(av); var t = el('div'); t.style.cssText = 'min-width:0;flex:1 1 150px'; var nb = el('b', p.name); nb.style.display = 'block'; t.appendChild(nb); [p.email, p.phone].filter(Boolean).forEach(function (v) { var sp = el('span', v, 'note'); sp.style.cssText = 'display:block;overflow-wrap:anywhere;margin:0'; t.appendChild(sp); }); if (!p.email && !p.phone) { var ne = el('span', 'no email or phone yet', 'note'); ne.style.cssText = 'display:block;margin:0'; t.appendChild(ne); } r.appendChild(t);
      if (dd.isBooker) { var rm = el('a', 'Remove ' + (String(p.name || '').split(' ')[0] || 'this person')); rm.href = '#'; rm.style.cssText = 'display:block;font-size:14px;padding:8px 0 0'; rm.onclick = function (ev) { ev.preventDefault(); if (rm.dataset.busy) return; if (!confirm('Remove ' + p.name + ' from this stay? They lose access at once.')) return; rm.dataset.busy = '1'; acctCall('/api/account/guests', { id: l.id, action: 'remove', guestId: p.id }).then(function (r2) { if (r2.ok === false) { delete rm.dataset.busy; alert(r2.message || 'Could not remove. Try again.'); return; } dd.party = r2.party || []; draw(dd); }); }; rmBox.appendChild(rm); }
      c.appendChild(r);
    });
    if (dd.isBooker && dd.canAddGuests) { var ab = el('button', 'Add a person', 'alt'); ab.style.marginTop = '10px'; ab.onclick = function () { addPerson(l, dd, draw); }; c.appendChild(ab); }
    c.appendChild(rmBox);
    c.appendChild(el('p', 'Only people staying on this trip, 18 or older. Everyone on the stay sees its dates, address, entry codes, Wi-Fi and messages.', 'note'));
  }
  draw(d);
}
function addPerson(l, dd, redraw) {
  openSheet('Add a person to this stay', function (b) {
    function f(id, label, type) { var lb = el('label', label); lb.htmlFor = id; b.appendChild(lb); var i = document.createElement('input'); i.id = id; if (type) i.type = type; b.appendChild(i); return i; }
    var n = f('gn', 'First and last name'), em = f('ge', 'Email (optional)', 'email'), ph = f('gp', 'Phone (optional)', 'tel');
    // Legal's words: what the email or phone is used for (shown beside the two fields)
    b.appendChild(el('p', 'We use this email or phone only to send this guest a sign-in and emails about this stay. We do not use it for marketing, and we do not send texts.', 'note'));
    var lab = el('label', '', 'ck'); lab.style.cssText = 'display:flex;gap:10px;align-items:flex-start;margin:12px 0'; var cb = document.createElement('input'); cb.type = 'checkbox'; cb.style.cssText = 'width:auto;margin-top:4px'; lab.appendChild(cb); var tx = el('span'); lab.appendChild(tx); b.appendChild(lab);
    function words() { var fn = (n.value.trim().split(' ')[0]) || 'This person'; tx.textContent = fn + ' is staying with me on this trip, is 18 or older, and is OK with me giving you their email or phone number. They\u2019ll see this stay\u2019s dates, address, entry codes and Wi-Fi, and its messages.'; }
    words(); n.oninput = words;
    var m = el('p', '', 'err'), s = el('button', 'Add person'); s.onclick = function () {
      if (!n.value.trim()) { m.textContent = 'Add a name.'; return; }
      var hasContact = !!(em.value.trim() || ph.value.trim());
      // the tick is needed only when an email or phone number is given; a name alone needs no tick
      if (hasContact && !cb.checked) { m.textContent = 'Please tick the box to continue.'; return; }
      s.disabled = true; var body = { id: l.id, name: n.value.trim(), confirm: true }; if (em.value.trim()) body.email = em.value.trim(); if (ph.value.trim()) body.phone = ph.value.trim();
      acctCall('/api/account/guests', body).then(function (r) { if (r.ok === false) { s.disabled = false; m.textContent = r.message || 'Could not add. Try again.'; return; } dd.party = r.party || dd.party; dd.canAddGuests = r.canAddGuests !== undefined ? r.canAddGuests : dd.canAddGuests; closeSheet(); redraw(dd); });
    };
    b.appendChild(s); b.appendChild(m);
  });
}
function coOpen(d, st) {
  if (d && typeof d.checkoutOpen === 'boolean') return d.checkoutOpen;
  if (DEMO || !st || !st.end) return false;
  var e = new Date(st.end.replace(/-/g, '/') + ' 11:00:00'); var from = new Date(e.getTime() - 48 * 3600e3); var last = new Date(st.end.replace(/-/g, '/') + ' 23:59:59');
  var n = new Date(); return n >= from && n <= last;
}
function details(l, st) {
  var wrap = el('div'); box.appendChild(wrap);
  api('/api/stay-details?id=' + encodeURIComponent(l.id) + '&t=' + encodeURIComponent(l.t)).then(function (d) {
    if (window.onDetails) window.onDetails(d);
    if (!d || !d.ok) return;   // routes not live yet, or the stay is not accepted: show nothing
    // Dec 22, 2026 (site check of PR 3): the Payments card is drawn from THIS reply (/api/account/stay or /api/stay-details), the same figures the website's My Stay uses;
    // the stay summary passed to show0 never carries payments, so the card never showed in the app before.
    if (PAY && !DEMO) payCard(d.isBooker ? d.payments : null, PAY);
    var out = coOpen(d, st);
    wrap.appendChild(el('h2', out ? 'Checkout details' : 'Check-in details'));
    var c = el('div', '', 'card');
    var ci = firstTime(d.checkInSteps) || '3:00pm', co = firstTime(d.checkOutSteps) || '11:00am';
    function timeBox(a, b2) { var h = el('div'); h.style.cssText = 'flex:1;background:#fff;border-radius:14px;padding:10px;text-align:center'; var lb = el('span', a); lb.style.cssText = 'display:block;font-size:13px'; var bb = el('b', b2); bb.style.cssText = 'display:block;font-size:18px'; h.appendChild(lb); h.appendChild(bb); return h; }
    var tr = el('div', '', 'times'); tr.style.cssText = 'display:flex;gap:10px;margin-bottom:10px';
    if (out) { tr.appendChild(timeBox('Checkout', co + (st && st.end ? ', ' + us(st.end).replace(/, \d{4}$/, '') : ''))); }
    else { tr.appendChild(timeBox('Check-in', ci)); tr.appendChild(timeBox('Checkout', co)); }
    c.appendChild(tr);
    if (out) { var bl = el('p', 'Before you go', 'note'); bl.style.cssText = 'margin:12px 0 2px;font-weight:600'; c.appendChild(bl); var ck = el('div'); c.appendChild(ck); checklist(st, ck); }
    var ar = row('Address', d.address); if (ar) c.appendChild(ar);
    var isOpen = d.detailsOpen || d.doorCode || d.wifiName || d.wifiPassword;
    var pHome;
    if (isOpen) {
      var dd = drop(out ? 'Check-in details' : 'More check-in details'); c.appendChild(dd);
      if (d.doorCode || d.wifiName || d.wifiPassword) {
        [['Door code', d.doorCode], ['Wi-Fi', d.wifiName], ['Wi-Fi password', d.wifiPassword]].forEach(function (x) { var r = row(x[0], x[1]); if (r) dd.appendChild(r); });
        dd.appendChild(el('p', "These are for your stay only. Please don't share the door code or the Wi-Fi password.", 'note'));
      }
      var HOUSE = d.houseNotes || [['Trash and recycling', 'Pickup is on Thursdays. The bins are to the left of the garage when you walk out the gate to the alley.'], ['Laundry', 'The laundry room is on the first floor, with two washers and two dryers.'], ['Extra paper products', 'To the left of the dryers, by the door leading to the backyard.']];
      // the times and the door code are shown above; keep only what else the check-in text says (for example the floor)
      var rest = String(d.checkInSteps || '').replace(/Check-in is at [^.]*\.\s*/i, '').replace(/Your door code is [^().]*(\([^)]*\))?\.?\s*/i, '').trim();
      [['Check-in', rest], ['Parking', d.parkingNote], ['Fire extinguisher', d.extinguisher]].forEach(function (x) { var r = row(x[0], x[1]); if (r) dd.appendChild(r); });
      if (ACCT) {
        // "I'm bringing a car" (site route POST /api/account/car): shows the parking details for this stay
        var cb = el('input'); cb.type = 'checkbox'; cb.checked = !!d.car; cb.style.cssText = 'margin-right:8px;transform:scale(1.2)';
        var cl = el('label', '', 'kv'); cl.style.cssText = 'display:flex;align-items:center;padding:8px 0;font-size:15px'; cl.appendChild(cb); cl.appendChild(document.createTextNode("I'm bringing a car"));
        var cmsg = el('p', '', 'note'); cmsg.style.cssText = 'margin:0 0 6px';
        cb.onchange = function () { cb.disabled = true; acctCall('/api/account/car', { id: l.id, car: cb.checked }).then(function (r3) { cb.disabled = false; if (!r3 || r3.ok === false) { cb.checked = !cb.checked; cmsg.textContent = (r3 && r3.message) || 'Could not save. Try again.'; return; } cmsg.textContent = 'Saved.'; }); };
        dd.appendChild(cl); dd.appendChild(cmsg);
      }
      HOUSE.forEach(function (x) { if (x && !Array.isArray(x)) x = [x.title, x.text]; if (!x || !x[1]) return; var hd = drop(x[0]); hd.style.marginTop = '4px'; var hv = el('p', x[1], 'note'); hv.style.cssText = 'margin:6px 0 0;text-align:left;font-size:15px;color:inherit'; hd.appendChild(hv); dd.appendChild(hd); });
      if (ACCT) { var pl2 = el('p', 'People staying with you', 'note'); pl2.style.cssText = 'margin:14px 0 2px;font-weight:600'; dd.appendChild(pl2); pHome = el('div'); dd.appendChild(pHome); }
    } else {
      var when = ''; if (st && st.start) { var o = new Date(st.start.replace(/-/g, '/')); o.setDate(o.getDate() - 1); when = us(o.getFullYear() + '-' + ('0' + (o.getMonth() + 1)).slice(-2) + '-' + ('0' + o.getDate()).slice(-2)); }
      var over = st && st.end && st.end < new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
      var lk = el('p', 'More check-in details open ' + (when ? when + ' at 3:00pm, ' : 'at 3:00pm ') + 'the day before you arrive: your door code, Wi-Fi, parking and house notes.', 'note'); lk.style.cssText = 'margin:12px 0 0'; if (!over) c.appendChild(lk);
      if (ACCT) { var pd = drop('People staying with you'); pd.style.marginTop = '12px'; c.appendChild(pd); pHome = el('div'); pd.appendChild(pHome); }
    }
    wrap.appendChild(c);
    if (ACCT) {
      if (d.isBooker && RQ && !RQ.firstChild) { request('change', RQD, RQ); request('cancel', RQD, RQ); }
      if (!d.isBooker && RQ) RQ.appendChild(el('p', 'Only the person who booked can change or cancel this stay.', 'note'));
      party(pHome, l, d);
    }
    kvSet('safety', JSON.stringify({ address: d.address || '', extinguisher: d.extinguisher || '' }));
    var t = d.terms && d.terms.words;
    if (DEMO && CAN) {
      CAN.appendChild(el('h2', 'Cancellation terms for this stay'));
      var dc = el('div', '', 'card'); dc.appendChild(el('p', 'Our cancellation terms are on our website.'));
      var dl = el('a', 'Read the full cancellation policy'); dl.href = '#'; dl.onclick = function (ev) { ev.preventDefault(); openSite('/cancellation.html'); }; dc.appendChild(dl); CAN.appendChild(dc);
    } else if (t && CAN) {
      CAN.appendChild(el('h2', 'Cancellation terms for this stay'));
      var cc = el('div', '', 'card'); cc.appendChild(el('p', t.charAt(0).toUpperCase() + t.slice(1) + (/[.!?]$/.test(t.trim()) ? '' : '.')));
      if (!d.terms.offsite) cc.appendChild(el('p', 'This is a short version. The full cancellation policy is the one that applies.', 'note'));
      var pl = el('a', 'Read the full cancellation policy'); pl.href = '#'; pl.onclick = function (ev) { ev.preventDefault(); openSite('/cancellation.html'); }; cc.appendChild(pl); CAN.appendChild(cc);
    }
  });
}
// PAYMENTS card (Build - website's final words, Thu Nov 12; Legal's 2:52pm and 3:22pm answers). Shown only to the booker, and only when the site sends `payments`.
function payCard(p, at) {
  if (!at || !p || typeof p !== 'object') return;
  at.innerHTML = '';
  var today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Chicago' });
  function usd(n) { n = +n || 0; return '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }   // always with cents (Hannah, Dec 20, 2026: "$2,821.00")
  function leftOf(r) { return r.left != null ? r.left : r.amount; }   // what is left on a part-paid payment (website, Dec 21, 2026)
  function partOf(r) { return r.part > 0.004 ? usd(r.part) + ' of ' + usd(r.amount) + ' paid' : ''; }
  function rowWords(r) {
    if (r.paid) { var pd = String(r.paidOn || ''); if (pd.length === 10) return 'Paid ' + us(pd); if (pd.length === 7) return 'Paid ' + MO[+pd.slice(5, 7) - 1] + ' ' + pd.slice(0, 4); return 'Paid'; }
    var d = String(r.date || '');
    if (!d) return 'Date not set yet';
    if (d.length === 7) return d >= today.slice(0, 7) ? 'In ' + MO[+d.slice(5, 7) - 1] + ' ' + d.slice(0, 4) : 'Due now';
    return d > today ? 'By ' + us(d) : 'Due now';
  }
  // Label (with its date line under it) on the left, the amount on the right, as on the website's My Stay card (Dec 22, 2026: the date line had become a third column)
  function kvRow(label, value, big) { var r = el('div'); r.style.cssText = 'display:flex;justify-content:space-between;align-items:baseline;gap:16px;padding:10px 0;border-bottom:1px solid rgba(58,42,32,.1)'; var l = el('span', label); l.style.cssText = 'flex:1;min-width:0'; r.appendChild(l); var b = el('b', value); b.style.cssText = 'flex:none;white-space:nowrap' + (big ? ';font-size:20px' : ''); r.appendChild(b); return r; }
  function small(text) { var sm = el('small', text); sm.style.cssText = 'display:block;color:var(--soft)'; return sm; }
  at.appendChild(el('h2', 'Payments'));
  var c = el('div', '', 'card');
  if (p.split && p.split.stays) c.appendChild(el('p', 'This stay is part of one booking of ' + p.split.stays + ' stays. The booking comes to ' + usd(p.split.total) + '.'));
  if (p.free) {
    c.appendChild(el('p', 'There is nothing to pay for this stay.'));
  } else {
    var tr = kvRow('Total', usd(p.total), true); c.appendChild(tr);
    c.appendChild(kvRow('Paid so far', usd(p.paid)));
    c.appendChild(kvRow('Still to pay', +p.owed > 0 ? usd(p.owed) : 'Nothing. Paid in full.'));
    var rows = p.rows || [];
    if (p.next && rows.length > 1) { var nx = kvRow('Next payment (Payment ' + p.next.n + ' of ' + rows.length + ')', usd(leftOf(p.next))); var nxs = null; rows.forEach(function (r) { if (r.n === p.next.n) nxs = [rowWords(r), partOf(p.next)].filter(Boolean).join(' \u00b7 '); }); if (nxs) nx.firstChild.appendChild(small(nxs)); c.appendChild(nx); }
    if (rows.length) {
      // Hannah, Dec 21, 2026: the whole list sits in a closed "View all payments" drop-down; a stay of one payment shows it plainly
      var lst = c; if (rows.length > 1) { var dd = el('details', '', 'dd'); dd.style.cssText = 'border-top:0;margin-top:0'; dd.appendChild(el('summary', 'View all payments')); c.appendChild(dd); lst = dd; }
      rows.forEach(function (r) { var cov = !r.paid && r.left != null && r.left <= 0.004; var rr = kvRow('Payment ' + r.n + ' of ' + r.of, usd(r.paid || cov ? r.amount : leftOf(r))); rr.firstChild.appendChild(small(cov ? 'Paid' : r.paid ? rowWords(r) : [rowWords(r), partOf(r)].filter(Boolean).join(' \u00b7 '))); lst.appendChild(rr); });
    }
  }
  if (!p.free) c.appendChild(el('p', 'These are the payments we have recorded. If you have just paid, give us a day to show it. Tell us if anything does not look right.', 'note'));
  if (p.note) { var nh = el('p', 'A note from your hosts'); nh.style.cssText = 'margin:14px 0 2px;font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:var(--soft)'; c.appendChild(nh); c.appendChild(el('p', String(p.note))); }
  at.appendChild(c);
}
var ACCT = false, RQ = null, RQD = null, CAN = null, PAY = null;
function show(l, d) { kv('token').then(function (t) { ACCT = !!t && !DEMO; show0(l, d); }); }
function show0(l, d) {
  S = l; clear(); if (window.onStay) window.onStay(d); kvSet('trip', JSON.stringify({ first: String(d.name || '').split(' ')[0], apt: d.apt, start: d.start, end: d.end }));
  var hero = el('div', '', 'tile tall'); var him = document.createElement('img'); him.src = d.apt == '2' ? 'img/apt2.jpg' : 'img/apt1.jpg'; him.alt = ''; hero.appendChild(him);
  var ht = el('div', '', 't'); ht.appendChild(el('b', 'Apartment ' + d.apt)); ht.appendChild(el('span', us(d.start) + ' - ' + us(d.end) + (d.guests ? ' \u00b7 ' + d.guests + (d.guests == 1 ? ' guest' : ' guests') : '') + (d.pets ? ', pets' : '') + (d.garage ? ', garage' : ''))); if (d.confCode) ht.appendChild(el('span', 'Confirmation number: ' + d.confCode));
  hero.appendChild(ht); box.appendChild(hero);
  var days = Math.ceil((new Date(d.start.replace(/-/g, '/')) - new Date()) / 864e5); var out = Math.ceil((new Date(d.end.replace(/-/g, '/')) - new Date()) / 864e5); var cd = el('p', days > 1 ? days + ' days until check-in.' : days === 1 ? 'Check-in is tomorrow.' : days === 0 ? 'Check-in is today.' : out > 1 ? out + ' days until checkout.' : out === 1 ? 'Checkout is tomorrow.' : out === 0 ? 'Checkout is today.' : 'Welcome home.', 'note'); cd.style.cssText = 'text-align:center;margin:10px 0 0;font-family:var(--display);font-size:18px'; box.appendChild(cd);
  details(l, d);
  if (box2) box = box2;
  box.appendChild(el('h2', 'Change or cancel'));
  var rq = el('div'); box.appendChild(rq); RQ = rq; RQD = d; if (!ACCT) { request('change', d, rq); request('cancel', d, rq); }
  PAY = el('div'); box.appendChild(PAY); payCard(d.isBooker && !DEMO ? d.payments : null, PAY);
  CAN = el('div'); box.appendChild(CAN);
  remind(d);
  var a = el('a', 'Open my full stay page', 'btn alt'); a.href = '#'; a.onclick = function (ev) { ev.preventDefault(); openSite(ACCT ? '/account' : '/update.html?id=' + encodeURIComponent(l.id) + '&t=' + encodeURIComponent(l.t)); }; if (!DEMO) box.appendChild(a);
  var f = el('button', 'Forget this stay on this phone', 'alt'); f.style.marginTop = '24px';
  f.onclick = function () { if (DEMO) { leaveDemo(); location.href = 'index.html'; return; } kvDel('stay'); kvDel('checks'); kvDel('safety'); kvDel('trip'); if (P.LocalNotifications) P.LocalNotifications.cancel({ notifications: [{ id: 101 }, { id: 102 }] }); S = null; entry('This stay has been removed from this phone.'); };
  if (!ACCT) box.appendChild(f);
  var em = el('a', 'Emergency help', 'btn'); em.href = 'emergency.html'; em.style.cssText = 'background:var(--sw-red);color:#fff;margin-top:24px'; box.appendChild(em);
}
kv('stay').then(function (v) {
  if (!v) return entry();
  var l = JSON.parse(v);
  api('/api/stay-update?id=' + encodeURIComponent(l.id) + '&t=' + encodeURIComponent(l.t)).then(function (d) { if (d.ok) show(l, d); else { kvDel('stay'); entry(d.message); } });
});
