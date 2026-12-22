// One way to close every pop-up, sheet, menu and window, on the site and the manage page (QA and Hannah, Nov 5, 2026: the place pop-up on the Fold could not be closed).
// Each one closes with its X or Close button, with Escape, with a tap on the dark area outside it, and with the phone's or browser's Back.
// Back closes only the top pop-up and nothing else: opening one adds one step to the history, and closing it any way takes that step back out, so the page behind never moves.
// Where something has been typed into a window, one Back or one outside tap does not throw it away: a line asks to do it once more to close without saving.
(function () {
  if (window.hhBack) return;
  var stack = [], skip = 0, n = 0, after = [], waiting = false;
  try { if (history.state && history.state.hhModal) history.replaceState(null, ''); } catch (e) {}   // a reload with a pop-up step on top: drop the step, the pop-up is gone
  function top() { return stack[stack.length - 1]; }
  function ours(l) { return history.state && history.state.hhModal === l.id; }
  function push(l) {
    if (waiting) { after.push(function () { if (stack.indexOf(l) >= 0) push(l); }); return; }
    try { history.pushState({ hhModal: l.id }, ''); l.pushed = true; } catch (e) {}
  }
  function goBack() { skip++; waiting = true; try { history.back(); } catch (e) { skip--; waiting = false; } }
  function open(close, opts) {
    var l = { id: ++n, close: close, el: opts && opts.el, pushed: false };
    stack.push(l); push(l); return l;
  }
  function closed(l) {
    var i = stack.indexOf(l); if (i < 0) return; stack.splice(i, 1);
    if (l.pushed && ours(l)) goBack();
  }
  window.addEventListener('popstate', function (e) {
    if (skip > 0) {
      skip--; e.stopImmediatePropagation();
      if (!skip) { waiting = false; var a = after; after = []; setTimeout(function () { a.forEach(function (f) { f(); }); }, 0); }   // after the browser has put the page back where it was
      return;
    }
    var l = top(); if (!l) return;
    e.stopImmediatePropagation();   // Back was for the pop-up: the page behind (lists, steps, sections) stays exactly where it was
    l.pushed = false;
    if (l.el && l.el.hhDirty && !l.el.hhAsked) { l.el.hhAsked = true; note(l.el); push(l); return; }
    stack.pop(); l.close();
  }, true);
  // A link inside an open menu or pop-up: take the pop-up step out first, then go, so one Back later returns to this page.
  document.addEventListener('click', function (e) {
    var l = top(); if (!l || !l.el || !l.pushed || !ours(l) || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href]'); if (!a || !l.el.contains(a) || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
    var href = a.href; if (!/^https?:/.test(href)) return;
    e.preventDefault(); stack.pop(); l.close(); l.pushed = false;
    after.push(function () { location.href = href; }); goBack();
  }, true);
  function note(el) {
    var p = el.querySelector('.hh-keep');
    if (!p) { p = document.createElement('p'); p.className = 'hh-keep'; p.setAttribute('role', 'status'); p.style.cssText = 'margin:10px 0 0;padding:8px 10px;border-radius:4px;background:#FBE9D8;color:#3A2A20;font-size:14px;line-height:1.4'; el.appendChild(p); }
    p.textContent = 'You have typed something here. Do that once more to close without saving it.';
  }
  // Every window the pages make with <dialog> joins in, so nothing has to be wired one by one.
  var D = window.HTMLDialogElement && HTMLDialogElement.prototype;
  if (D && D.showModal && !D.showModal.hh) {
    var show = D.showModal;
    var wrap = function () {
      show.apply(this, arguments);
      var d = this; if (d.hhLayer && stack.indexOf(d.hhLayer) >= 0) return;
      d.hhDirty = false; d.hhAsked = false;
      var shut = function () { var ev = new Event('cancel', { cancelable: true }); if (d.dispatchEvent(ev) && d.open) d.close(); };
      d.hhLayer = open(shut, { el: d });
      if (!d.hhWired) {
        d.hhWired = true;
        d.addEventListener('input', function () { d.hhDirty = true; d.hhAsked = false; var p = d.querySelector('.hh-keep'); if (p) p.remove(); });
        d.addEventListener('close', function () { if (d.hhLayer) closed(d.hhLayer); });
        var down = null;
        d.addEventListener('pointerdown', function (e) { down = e.target === d && outside(d, e) ? e : null; });
        d.addEventListener('click', function (e) {
          if (!down || e.target !== d || !outside(d, e) || !d.open) { down = null; return; }
          down = null;
          if (d.hhDirty && !d.hhAsked) { d.hhAsked = true; note(d); return; }
          shut();
        });
      }
    };
    wrap.hh = true; D.showModal = wrap;
  }
  function outside(d, e) { var r = d.getBoundingClientRect(); return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom; }
  // A window taken off the page without being closed still gives its step back.
  if (window.MutationObserver) new MutationObserver(function () {
    stack.slice().forEach(function (l) { if (l.el && l.el.tagName === 'DIALOG' && (!l.el.isConnected || !l.el.open)) closed(l); });
  }).observe(document.documentElement, { childList: true, subtree: true });
  // For pop-ups and menus that are not <dialog>: watch(el, isOpen, close) joins them in when they open and lets go when they close, however that happens.
  function watch(el, isOpen, close) {
    if (!el) return; var l = null;
    var sync = function () { var o = isOpen(); if (o && !l) l = open(function () { l = null; close(); }, { el: el }); else if (!o && l) { var x = l; l = null; closed(x); } };
    new MutationObserver(sync).observe(el, { attributes: true, attributeFilter: ['open', 'hidden', 'class'] });
    sync();
  }
  window.hhBack = { open: open, closed: closed, watch: watch };
})();
