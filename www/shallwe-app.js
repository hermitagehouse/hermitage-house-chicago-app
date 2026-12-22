// The phone's side of the ShallWe tab. The page, its look and every rule are the website's own files (www/shallwe/); this only fits them to the app.
(function () {
  // 1. The website's files ask for /api/...; in the app that means the live site. The list is kept on the phone, so the tab opens with no connection too.
  // The rules (ended events, seasons, closings) run on the saved copy as well, by today's Chicago date.
  var net = window.fetch.bind(window), KEY = 'guide2';
  try { LS.removeItem('guide'); } catch (e) {}   // the old screen's copy, in another shape
  function saved() { try { return JSON.parse(LS.getItem(KEY)); } catch (e) { return null; } }
  function asJson(d) { return { ok: true, json: function () { return Promise.resolve(d); } }; }
  window.fetch = function (u, o) {
    if (typeof u !== 'string' || u.indexOf('/api/') !== 0) return net(u, o);
    if (u !== '/api/guide') return net(SITE + u, o);
    return net(SITE + u, o).then(function (r) { return r.json(); }).then(function (d) {
      if (d && d.live === false) { try { LS.removeItem(KEY); } catch (e) {} return asJson(d); }   // the list was turned off on the site
      if (!d || !d.places || !d.places.length) throw new Error('no list');
      try { LS.setItem(KEY, JSON.stringify(d)); } catch (e) {}
      return asJson(d);
    }).catch(function (e) {
      var d = saved(); if (d) return asJson(d);
      var n = document.getElementById('g-soon'); if (n) n.textContent = 'Could not load places. Check your connection.';
      throw e;
    });
  };
  var soon = document.getElementById('g-soon'); if (soon) soon.textContent = 'Loading.';   // not "coming soon" while the list is on its way

  // 2. Links open the way the rest of the app opens them. "Ask Hannah" goes to the request page on the site.
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]'); if (!a || a.closest('.tabs')) return;
    var h = a.getAttribute('href');
    if (/^https?:/i.test(h)) { e.preventDefault(); if (P.Browser) P.Browser.open({ url: h }); else window.open(h, '_blank'); }
    else if (h === 'shallwe.html') { e.preventDefault(); openSite('/shallwe.html'); }
  }, true);

  var bc = document.getElementById('g-blockclub'); if (bc && bc.lastChild.nodeType === 3) bc.lastChild.nodeValue = '.';   // no "opens in a new tab" in an app

  // 3. Save and Share in a place's window (the app has always had these two).
  var fav = {};
  kv('fav').then(function (v) { try { fav = JSON.parse(v) || {}; } catch (e) { fav = {}; } });
  function acts(card) {
    var h = card.querySelector('h3'); if (!h || card.querySelector('.sw-acts')) return;
    var name = h.textContent, box = el('div', '', 'sw-acts'), s = el('button'), t = el('button', 'Share');
    s.type = t.type = 'button';
    function show() { s.textContent = fav[name] ? 'Saved' : 'Save'; s.setAttribute('aria-pressed', fav[name] ? 'true' : 'false'); }
    s.onclick = function () { if (fav[name]) delete fav[name]; else fav[name] = true; kvSet('fav', JSON.stringify(fav)); show(); }; show();
    t.onclick = function () { var x = name + ' - from Hermitage House Chicago'; if (P.Share) P.Share.share({ text: x }); else if (navigator.share) navigator.share({ text: x }); };
    box.appendChild(s); box.appendChild(t); card.appendChild(box);
  }
  // 4. "Where I am now" (Plan an evening) is left out: the app does not ask for the phone's location.
  new MutationObserver(function () {
    var c = document.querySelector('.gpop.on .gcard.inpop'); if (c) acts(c);
    [].forEach.call(document.querySelectorAll('.eve-chip'), function (b) { if (/Where I am now/.test(b.textContent)) b.remove(); });
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });

  // 5. The app can sit open overnight: when it comes back on a new Chicago day, the page is worked out again.
  function day() { return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Chicago' }); }
  var opened = day();
  document.addEventListener('visibilitychange', function () { if (!document.hidden && day() !== opened) location.reload(); });
})();
