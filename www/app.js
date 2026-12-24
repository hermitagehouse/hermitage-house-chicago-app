// Shared helpers. No address, door code or Wi-Fi is ever stored here; the stay link stays on this phone.
// Storage that still works if the browser blocks localStorage (some preview windows do): falls back to window.name, which survives moving between screens
var LS = (function () {
  try { localStorage.setItem('_t', '1'); localStorage.removeItem('_t'); return localStorage; } catch (e) {}
  function rd() { try { return JSON.parse(window.name || '{}') || {}; } catch (e) { return {}; } }
  function wr(o) { window.name = JSON.stringify(o); }
  return { getItem: function (k) { var o = rd(); return k in o ? o[k] : null; }, setItem: function (k, v) { var o = rd(); o[k] = String(v); wr(o); }, removeItem: function (k) { var o = rd(); delete o[k]; wr(o); } };
})();
var SITE = 'https://hermitagehousechicago.com';
// The host side (host.html) ships switched OFF until its demo account for the stores exists and Legal's review-notes clause is in (Legal, Nov 11 and 12, 2026). One word turns it on.
var HOST_ON = false;
// Push for host messages ships switched OFF. It stays off until Legal's wording, the Privacy line, the Apple push capability and the site route are all in place (Legal, Nov 23, 2026). One word turns it on.
var PUSH_ON = true;
// Asks the guest's phone for permission and registers its push token with the site. Does nothing while PUSH_ON is false, or off iPhone.
var PUSH_LISTENING = false;
function pushSetup() {
  if (!PUSH_ON || !P.PushNotifications || !window.Capacitor || Capacitor.getPlatform() !== 'ios' || DEMO) return Promise.resolve(false);
  var N = P.PushNotifications;
  if (!PUSH_LISTENING) {
    PUSH_LISTENING = true;
    N.addListener('registration', function (t) { kvSet('pushtoken', t.value).then(function () { return acctCall('/api/account/push', { token: t.value, platform: 'ios' }); }).catch(function () {}); });
    N.addListener('registrationError', function () {});
  }
  return N.checkPermissions().then(function (s) { return s.receive === 'granted' ? s : N.requestPermissions(); })
    .then(function (r) { if (!r || r.receive !== 'granted') return false; return N.register().then(function () { return true; }); })
    .catch(function () { return false; });
}
// Called on sign-out: tells the site this phone no longer gets pushes for the account.
function pushRemoveToken() {
  return kv('pushtoken').then(function (t) { if (!t || !PUSH_ON) return null; return acctCall('/api/account/push-remove', { token: t }); }).catch(function () {});
}
var P = (window.Capacitor && window.Capacitor.Plugins) || {};
function el(tag, text, cls) { var e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; }
function kv(k) { return P.Preferences ? P.Preferences.get({ key: k }).then(function (r) { return r.value; }) : Promise.resolve(LS.getItem(k)); }
function kvSet(k, v) { return P.Preferences ? P.Preferences.set({ key: k, value: v }) : Promise.resolve(LS.setItem(k, v)); }
function kvDel(k) { return P.Preferences ? P.Preferences.remove({ key: k }) : Promise.resolve(LS.removeItem(k)); }
function openSite(path) { var u = SITE + path; if (P.Browser) P.Browser.open({ url: u }); else window.open(u, '_blank'); }
function api(path, body) {
  var o = body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {};
  return fetch(SITE + path, o).then(function (r) { return r.json().catch(function () { return { ok: false, message: 'Something went wrong. Try again.' }; }); })
    .catch(function () { return { ok: false, message: 'No connection right now. Try again when you are online.' }; });
}
var MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function us(d) { var p = d.split('-'); return MO[+p[1] - 1] + ' ' + (+p[2]) + ', ' + p[0]; }
function stamp() { return new Date().toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }); }


// SAMPLE-STAY MODE (test version): sample data on this phone only; nothing real is read or sent for the stay screens
var DEMO = LS.getItem('demo') === '1';
var _api = api;
api = function (path, body) {
  if (DEMO && path.indexOf('/api/stay') === 0) {
    if (body) return Promise.resolve({ ok: true });
    if (path.indexOf('/api/stay-details') === 0) return Promise.resolve({ ok: true, detailsOpen: true, garageCode: '0000', address: '1234 Sample Street, Chicago (sample only)', doorCode: '0000', wifiName: 'SampleWiFi', wifiPassword: 'sample-password', checkInSteps: 'Check-in is at 3:00pm. Your door code is 0000 (sample only).', checkOutSteps: 'Checkout is at 11:00am. Please review check out instructions prior to departure.', parkingNote: 'Sample parking note.', extinguisher: 'By the front door or in the front closet.' });
    return Promise.resolve({ ok: true, name: 'Sample Guest', apt: '1', start: '2027-01-10', end: '2027-02-12', guests: 2, pets: false, garage: false });
  }
  return _api(path, body);
};
// REAL ACCOUNT MODE: after sign-in the app holds a token (secure storage) and talks to /api/account/*
function acctCall(path, body) {
  return kv('token').then(function (t) {
    var h = { 'Content-Type': 'application/json' }; if (t) h.Authorization = 'Bearer ' + t;
    var o = body ? { method: 'POST', headers: h, body: JSON.stringify(body) } : { headers: h };
    return fetch(SITE + path, o).then(function (r) {
      return r.json().catch(function () { return { ok: false, message: 'Something went wrong. Try again.' }; }).then(function (j) {
        if (r.status === 401 && t && path.indexOf('/api/account/signin') !== 0 && path.indexOf('/api/account/password') !== 0 && path.indexOf('/api/account/delete') !== 0) { leaveDemo(); location.replace('signin.html'); j.signedOut = true; }
        if (r.status === 403 && !j.message) j.message = 'The site did not accept this request yet. Please try again later.';
        if (r.status >= 400 && j.ok === undefined) j.ok = false;
        return j;
      });
    }).catch(function () { return { ok: false, message: 'No connection right now. Try again when you are online.' }; });
  });
}
var _api3 = api;
api = function (path, body) {
  return kv('token').then(function (t) {
    if (!t || DEMO) return _api3(path, body);
    var m = !body && path.match(/^\/api\/stay-(update|details)\?id=([^&]*)/);
    if (m) {
      var id = decodeURIComponent(m[2]);
      if (m[1] === 'details') return acctCall('/api/account/stay?id=' + encodeURIComponent(id));
      return acctCall('/api/account/me').then(function (d) {
        if (d.signedOut || !d.me) return d.signedOut ? d : { ok: false, message: d.message || 'Something went wrong. Try again.' };
        var s = (d.stays || []).filter(function (x) { return String(x.id) === id; })[0];
        if (!s) return { ok: false, message: 'We could not find that stay on your account.' };
        return { ok: true, id: s.id, name: d.me.name || s.name, apt: s.apt, start: s.start, end: s.end, status: s.status, guests: s.guests, pets: s.pets, garage: s.garage };
      });
    }
    if (body && (path === '/api/stay-update' || path === '/api/stay-problem')) { var b2 = Object.assign({}, body); delete b2.t; return acctCall(path, b2); }
    return _api3(path, body);
  });
};
// pick the stay the app opens on: the one happening now or next, else the newest
function pickStay(stays) {
  var n = new Date(), td = n.getFullYear() + '-' + ('0' + (n.getMonth() + 1)).slice(-2) + '-' + ('0' + n.getDate()).slice(-2);
  var up = (stays || []).filter(function (x) { return x.end >= td; }).sort(function (a, b) { return a.start < b.start ? -1 : 1; });
  return up[0] || (stays || [])[0] || null;
}
function profileFrom(me, old) {
  var o = old || {}; var oth = (me.others || []).map(function (x) { return x.name || x.email || x.phone || ''; }).filter(Boolean).join(', ');
  var pets = me.pets; if (Array.isArray(pets)) pets = pets.map(function (x) { return typeof x === 'string' ? x : (x.name || ''); }).join(', '); else if (pets && typeof pets === 'object') pets = pets.name || ''; else if (pets === true) pets = 'Yes'; else if (!pets) pets = '';
  return { name: me.name || '', email: me.email || '', phone: me.phone || '', others: oth, pets: String(pets), nEmail: !(me.notify && me.notify.email === false), nPush: !(me.notify && me.notify.push === false) };
}
// iOS 27 sometimes opens a page without telling it how much room the clock needs (0 instead of about 60), so the page slides under the clock.
// When that happens, ask the phone for the height of its status bar and keep that much room; app.css and shallwe-app.css use the larger of the two.
(function () {
  if (!window.Capacitor || !Capacitor.getPlatform || Capacitor.getPlatform() !== 'ios' || !P.StatusBar || !P.StatusBar.getInfo) return;
  var root = document.documentElement, probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;top:0;left:0;width:0;height:env(safe-area-inset-top);visibility:hidden;pointer-events:none';
  function clear() { root.style.removeProperty('--safe-top'); root.style.removeProperty('--safe-bottom'); }
  function look() {
    if (!probe.parentNode) root.appendChild(probe);
    if (probe.offsetHeight) return clear();
    P.StatusBar.getInfo().then(function (i) {
      var h = i && i.visible !== false ? Math.round(i.height || 0) : 0;
      if (probe.offsetHeight || !h) return clear();
      root.style.setProperty('--safe-top', h + 'px');
      root.style.setProperty('--safe-bottom', h > 40 ? '34px' : '20px');   // a phone with a home bar, or an iPad
    }).catch(function () {});
  }
  [0, 250, 800, 2000, 5000].forEach(function (ms) { setTimeout(look, ms); });
  window.addEventListener('resize', function () { setTimeout(look, 300); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) setTimeout(look, 300); });
})();
function leaveDemo() { LS.removeItem('demo'); ['stay', 'trip', 'safety', 'checks', 'profile', 'chat', 'token', 'rv_door', 'rv_wifi', 'rv_garage'].forEach(kvDel); }
function signedIn() { return kv('stay').then(function (v) { return !!v; }); }
(function () {
  if (!DEMO) return;
  var d = document.createElement('div'); d.style.cssText = 'background:#3A2A20;color:#F5EFE3;font:600 12px sans-serif;text-align:center;padding:calc(6px + max(env(safe-area-inset-top),var(--safe-top,0px))) 6px 6px;margin-top:calc(-1 * max(env(safe-area-inset-top),var(--safe-top,0px)));position:sticky;top:0;z-index:20';
  d.textContent = 'Sample stay for testing. Nothing here is real or sent. ';
  var x = document.createElement('a'); x.textContent = 'Leave sample'; x.href = 'index.html'; x.style.color = '#EBD3CB'; x.onclick = leaveDemo; d.appendChild(x);
  document.addEventListener('DOMContentLoaded', function () { document.body.insertBefore(d, document.body.firstChild); });
})();

// A HOST'S PHONE: a host who is signed in lands on the host side. "Switch to traveling" (host Menu) shows the guest side with a bar to switch back.
(function () {
  var page = location.pathname.split('/').pop() || 'index.html';
  if (page === 'host.html' || page === 'offline.html') return;
  kv('htoken').then(function (t) {
    if (!t) return;
    if (LS.getItem('travel') !== '1') { location.replace('host.html'); return; }
    var d = document.createElement('div'); d.style.cssText = 'background:#3A2A20;color:#F5EFE3;font:600 12px sans-serif;text-align:center;padding:calc(6px + max(env(safe-area-inset-top),var(--safe-top,0px))) 6px 6px;margin-top:calc(-1 * max(env(safe-area-inset-top),var(--safe-top,0px)));position:sticky;top:0;z-index:20';
    d.textContent = 'You are in traveling mode. ';
    var x = document.createElement('a'); x.textContent = 'Switch to hosting'; x.href = 'host.html'; x.style.color = '#EBD3CB'; x.onclick = function () { LS.removeItem('travel'); }; d.appendChild(x);
    if (document.body) document.body.insertBefore(d, document.body.firstChild); else document.addEventListener('DOMContentLoaded', function () { document.body.insertBefore(d, document.body.firstChild); });
  });
})();

// bottom tab bar on every screen: My Stay, ShallWe, Messages, Profile
(function () {
  var I = {
    home: '<path d="M3 11l9-8 9 8M5 10v10h14V10"/>',
    stay: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
    places: '<path d="M12 21s-7-6.2-7-11a7 7 0 0114 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
    msg: '<path d="M4 5h16v11H9l-5 4z"/>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    me: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>'
  };
  var T = [['index.html', 'My Stay', 'home'], ['availability.html', 'Availability', 'cal'], ['messages.html', 'Messages', 'msg'], ['shallwe.html', 'ShallWe', 'places'], ['profile.html', 'Profile', 'me']];
  var alias = { 'stay.html': 'index.html', 'emergency.html': 'index.html', 'getting-around.html': 'index.html', 'contact.html': 'messages.html', 'signin.html': 'profile.html' };
  var here = (location.pathname.split('/').pop() || 'index.html'); here = alias[here] || here;
  var page = location.pathname.split('/').pop() || 'index.html';
  if (page === 'signin.html' || page === 'offline.html' || page === 'host.html') return;
  kv('stay').then(function (v) {
    var visitor = !v && LS.getItem('visitor') === '1';
    if (!v && !(visitor && (page === 'availability.html' || page === 'contact.html' || page === 'profile.html'))) { location.replace('signin.html'); return; }
    if (visitor) { T = [['availability.html', 'Availability', 'cal'], ['contact.html', 'Message us', 'msg'], ['profile.html', 'Profile', 'me']]; here = page; }
    buildNav(v);
  });
  function buildNav(hasStay) {
  var nav = document.createElement('nav'); nav.className = 'tabs';
  T.forEach(function (t) {
    var a = document.createElement('a'); a.href = t[0];
    if (t[0] === here) a.className = 'on';
    a.innerHTML = '<svg viewBox="0 0 24 24">' + I[t[2]] + '</svg>' + t[1]; nav.appendChild(a);
  });
  document.body.appendChild(nav);
  if (!hasStay) return;
  // The unread number on Messages: looked up when a screen opens and once a minute while it is showing
  kv('token').then(function (t) { if (!t || DEMO) return;
    function count() { acctCall('/api/account/me').then(function (m) {
      if (!m || !m.stays) return;
      var n = 0; m.stays.forEach(function (x) { n += (+x.unread || 0); });
      var a = nav.querySelectorAll('a')[2]; if (!a) return; var b = a.querySelector('.badge');
      if (n > 0) { if (!b) { b = document.createElement('i'); b.className = 'badge'; a.appendChild(b); } b.textContent = n > 9 ? '9+' : n; } else if (b) b.remove(); }); }
    count(); setInterval(function () { if (!document.hidden) count(); }, 60000); });
  }
})();


// Small stacked logo at the top of every screen except Home, Sign in and ShallWe (ShallWe carries only ShallWe)
(function () {
  var page = location.pathname.split('/').pop() || 'index.html';
  if (page === 'index.html' || page === 'signin.html' || page === 'shallwe.html' || page === 'offline.html' || page === 'host.html') return;
  function put() {
    var m = document.querySelector('main'); if (!m || m.querySelector('.mark')) return;
    var a = document.createElement('a'); a.className = 'mark'; a.href = 'index.html'; a.setAttribute('aria-label', 'Hermitage House Chicago, home');
    a.innerHTML = '<img src="img/wash.webp" alt=""><b>Hermitage</b><i>House</i><span>Chicago</span>';
    m.insertBefore(a, m.firstChild);
    if (page === 'stay.html' || page === 'emergency.html' || page === 'getting-around.html') {
      var b = document.createElement('a'); b.className = 'backlink'; b.href = 'index.html'; b.textContent = '\u2039 Back to My Stay'; m.insertBefore(b, m.firstChild);
    }
  }
  put(); document.addEventListener('DOMContentLoaded', put);
})();

// One window (sheet) for everything: X, tap outside, Escape and the phone's Back all close it; the page behind stays put
var _sheet = null;
function closeSheet(fromPop) { if (!_sheet) return; var s = _sheet; _sheet = null; s.o.remove(); document.removeEventListener('keydown', s.k); document.body.style.overflow = s.ov; if (s.back) s.back.focus && s.back.focus(); if (!fromPop && history.state && history.state.sheet) history.back(); }
window.addEventListener('popstate', function () { closeSheet(true); });
function openSheet(title, fill) {
  // a window opened from a window (a next step) takes its place: same Back entry, same place to return to
  var prev = _sheet, keepBack = null; if (prev) { _sheet = null; prev.o.remove(); document.removeEventListener('keydown', prev.k); document.body.style.overflow = prev.ov; keepBack = prev.back; }
  var o = el('div', '', 'sheet'), b = el('div'); o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true');
  var x = el('button', '×', 'x'); x.setAttribute('aria-label', 'Close'); x.onclick = function () { closeSheet(); };
  o.onclick = function (e) { if (e.target === o) closeSheet(); };
  b.appendChild(el('h2', title)); fill(b); b.appendChild(x); o.appendChild(b);
  var k = function (e) { if (e.key === 'Escape') closeSheet(); };
  document.addEventListener('keydown', k);
  _sheet = { o: o, k: k, ov: document.body.style.overflow, back: prev ? keepBack : document.activeElement };
  document.body.style.overflow = 'hidden'; document.body.appendChild(o);
  if (!prev) { try { history.pushState({ sheet: 1 }, ''); } catch (e) {} }
  x.focus();
}

// eye on every password box: plain icon inside the right end, no round or filled button
(function () {
  var EYE = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  var EYEX = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/><path d="M4 4l16 16"/></svg>';
  function add(i) {
    if (i.dataset.eye) return; i.dataset.eye = '1';
    var w = document.createElement('div'); w.style.cssText = 'position:relative'; i.parentNode.insertBefore(w, i); w.appendChild(i); i.style.paddingRight = '48px';
    var b = document.createElement('button'); b.type = 'button'; b.className = 'eye'; b.setAttribute('aria-label', 'Show password'); b.innerHTML = EYE;
    b.style.cssText = 'position:absolute;right:2px;top:50%;transform:translateY(-50%);width:44px;height:44px;border:0;background:none;box-shadow:none;border-radius:0;padding:0;margin:0;color:var(--soft);display:flex;align-items:center;justify-content:center';
    b.onclick = function () { var show = i.type === 'password'; i.type = show ? 'text' : 'password'; b.innerHTML = show ? EYEX : EYE; b.setAttribute('aria-label', show ? 'Hide password' : 'Show password'); };
    w.appendChild(b);
  }
  function scan(r) { (r.querySelectorAll ? r.querySelectorAll('input[type=password]') : []).forEach(add); }
  document.addEventListener('DOMContentLoaded', function () { scan(document); new MutationObserver(function (ms) { ms.forEach(function (m) { m.addedNodes.forEach(function (n) { if (n.nodeType === 1) { if (n.matches && n.matches('input[type=password]')) add(n); else scan(n); } }); }); }).observe(document.body, { childList: true, subtree: true }); });
})();

// Logo built the same way as the website's home page
(function(){function go(){var m=document.querySelectorAll('.mast');if(!m.length)return;
if(!document.getElementById('mastdefs')){var d=document.createElement('div');d.id='mastdefs';d.setAttribute('aria-hidden','true');d.style.cssText='position:absolute;width:0;height:0;overflow:hidden';d.innerHTML='<svg width="0" height="0"><defs><filter id="tx" x="-10%" y="-20%" width="120%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="3" seed="8" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="4" xChannelSelector="R" yChannelSelector="G" result="d"/><feTurbulence type="fractalNoise" baseFrequency="0.03 0.5" numOctaves="2" seed="3" result="b"/><feColorMatrix in="b" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -1.8 0 0 0 2.0" result="ba"/><feComposite in="d" in2="ba" operator="in"/></filter><filter id="brush" x="-10%" y="-60%" width="120%" height="220%"><feTurbulence type="fractalNoise" baseFrequency="0.011 0.6" numOctaves="2" seed="11" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="16" xChannelSelector="R" yChannelSelector="G" result="d"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -3.4 0 0 0 2.5" result="gaps"/><feComposite in="d" in2="gaps" operator="in"/></filter></defs></svg>';document.body.appendChild(d)}
m.forEach(function(e){if(e.getAttribute('data-built'))return;e.setAttribute('data-built','1');e.innerHTML='<span class="painted" aria-label="Hermitage House Chicago"><img class="wash" src="img/wash-home.webp" alt=""><span class="h" aria-hidden="true">Hermitage</span><svg class="house" viewBox="0 0 420 150" aria-hidden="true"><text x="210" y="112" text-anchor="middle" font-family="Allura, cursive" font-size="132" fill="#3A2A20" stroke="#3A2A20" stroke-width="2.2" opacity=".88" filter="url(#tx)">House</text></svg><span class="c" aria-hidden="true">Chicago</span></span>'})}
go();document.addEventListener('DOMContentLoaded',go)})();

// Visitor (not booked yet): details kept on this phone only, used to fill the request and message forms
function vGet(){return kv('vprofile').then(function(v){try{return v?JSON.parse(v):{}}catch(e){return {}}})}
function vSet(o){return kvSet('vprofile',JSON.stringify(o))}

function avatar(n){var e=document.createElement('div');e.className='av';e.textContent=((n||'?').trim()[0]||'?').toUpperCase();return e}

// shrink and re-save the photo as a plain JPEG so the place it was taken (GPS) is not sent
function clean(file) {
  return new Promise(function (res, rej) {
    var img = new Image(), u = URL.createObjectURL(file);
    img.onload = function () {
      var k = Math.min(1, 1600 / Math.max(img.width, img.height)), cv = document.createElement('canvas');
      cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(u);
      res(cv.toDataURL('image/jpeg', 0.8).split(',')[1]);
    };
    img.onerror = function () { rej(); }; img.src = u;
  });
}
function problemForm(box, S) {
  var wrap = el('div'), b = el('button', 'Request service or report a problem', 'alt'), form = el('div'); form.hidden = true;
  form.appendChild(el('label', 'What do you need, or what is the problem?')); var n = el('textarea'); n.rows = 4; n.maxLength = 900; form.appendChild(n);
  form.appendChild(el('label', 'Add one photo (optional)')); var f = el('input'); f.type = 'file'; f.accept = 'image/*'; form.appendChild(f);
  form.appendChild(el('p', 'Your note and the one photo you choose are emailed to Hannah. The photo is re-saved without its location.', 'note'));
  var go = el('button', 'Send report'); form.appendChild(go); var m = el('p', '', 'err'); form.appendChild(m);
  b.onclick = function () { form.hidden = !form.hidden; };
  go.onclick = function () {
    if (!n.value.trim()) { m.textContent = 'Tell Hannah what is wrong.'; return; }
    go.disabled = true;
    var done = function (photo) {
      var body = { id: S.id, t: S.t, note: n.value }; if (photo) body.photo = { type: 'image/jpeg', data: photo };
      api('/api/stay-problem', body).then(function (r) { if (r.ok) { wrap.textContent = ''; wrap.appendChild(el('p', 'Sent. Hannah received your report on ' + stamp() + '.', 'ok')); } else { go.disabled = false; m.textContent = r.message || 'Try again.'; } });
    };
    if (f.files && f.files[0]) clean(f.files[0]).then(done, function () { go.disabled = false; m.textContent = 'That photo could not be read. Try another, or send without it.'; }); else done(null);
  };
  wrap.appendChild(b); wrap.appendChild(form); box.appendChild(wrap);
}
