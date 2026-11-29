/* ============================================================
   labs-shared/picbuttons/picbuttons.js — the picture's buttons, clearly buttons, the same in every lab (28 Nov 2026).

   Daniel, 28 Nov 2026, on the buttons above each picture: "later you add similar figures below that are not clickable, you
   no longer know what is clickable, is not clickable ... make it more obvious that the students can change between images."
   Of two designs on the Membrane Lab he chose B, then "Yes, every lab": the buttons stay round, spaced and centred, and
   look like keys you press (a thick edge and a strip under them in the lab's colour, bold words); the chosen one is solid
   with a tick; "Change the picture:" stands in front of a row of choices; what cannot be pressed under a picture is plain
   words, never the same round shape. Never taller than before ("Don't add more height above the picture"): when the row
   cannot hold the words, the buttons get a little narrower, and only then do the words step aside.
   (A tabbed switch on the picture's top edge was tried first and cancelled: Archive/2026-11-28/picture-switch-cancelled.)

   Copied into each lab by its build (labs-shared/picbuttons/copy.mjs); never edit a lab's copy. Use, in a view, once the
   bar holds its buttons:
       PicButtons.mark(bar)                 a row of choices of picture: the key look and "Change the picture:"
       PicButtons.mark(bar, { ask: false }) a second row under it (the key look, no words)
       PicButtons.mark(bar, { tick: false }) a row whose words already carry a mark: no tick
   A button that does something rather than choose (Run again, Start again) carries data-act, or a class ending in --act:
   it looks pressable too but never gets the tick, and a row of only such buttons gets no words. The chosen button is the
   one with aria-pressed="true" (or the class is-on). The colours are the lab's own: --accent, --accent-tint, --on-ink,
   --col-card, --col-ink (the newer labs) or --lab, --lab-tint, --card, --ink (the older ones).
   ============================================================ */
(function (global) {
  'use strict';
  var AC = 'var(--accent,var(--lab,#0F6B57))', TINT = 'var(--accent-tint,var(--lab-tint,#E3F2EC))',
      CARD = 'var(--col-card,var(--card,#FFFFFF))', INK = 'var(--col-ink,var(--ink,#1A1A1A))', ON = 'var(--on-ink,#FFFFFF)';
  var ON_ = '.pb .pb__btn[aria-pressed="true"],.pb .pb__btn.is-on,.pb .pb__btn[aria-current="step"],.pb .pb__btn[aria-current="true"]';
  var CSS = [
    '.pb{align-items:center}',
    '.pb .pb__btn{padding-top:3px;padding-bottom:3px;padding-left:12px;padding-right:12px;border:2px solid ' + AC + ';border-radius:999px;',
    '  background:' + CARD + ';color:' + AC + ';font-weight:700;box-shadow:0 3px 0 ' + AC + ';cursor:pointer}',
    /* a mouse over a key shows: a stronger tint than --accent-tint (1.07 : 1 on the card in the dark version, the dark-mode
       session measured, 29 Nov 2026) */
    '.pb .pb__btn:hover{background:color-mix(in srgb, ' + AC + ' 22%, ' + CARD + ')}',
    '.pb .pb__btn:active{box-shadow:0 1px 0 ' + AC + ';transform:translateY(2px)}',
    ON_ + '{background:' + AC + ';color:' + ON + ';border-color:' + AC + ';box-shadow:0 1px 0 ' + AC + ';transform:translateY(2px)}',
    /* the tick: an element of its own, so a button that draws its own mark in front (the Immunity Lab's colour squares) keeps it */
    '.pb .pb__tick{display:none;margin-right:4px}',
    '.pb .pb__btn[aria-pressed="true"] .pb__tick,.pb .pb__btn.is-on .pb__tick,.pb .pb__btn[aria-current="step"] .pb__tick,.pb .pb__btn[aria-current="true"] .pb__tick{display:inline}',
    '.pb .pb__btn[disabled]{opacity:.5;box-shadow:none;cursor:default}',
    '.pb .pb__btn:focus-visible{outline:3px solid ' + AC + ';outline-offset:3px}',
    '.pb__ask{font-size:12.5px;font-weight:700;color:' + INK + ';white-space:nowrap}',
    '.pb__ask[hidden]{display:none}',
    '.pb.pb--tight{column-gap:6px} .pb.pb--tight .pb__btn{padding-left:8px;padding-right:8px}',   /* the rows keep the lab's own gap */
    '.pb.pb--tighter .pb__btn{padding-left:6px;padding-right:6px;font-size:12px}',
    /* last, on a narrow phone: the tick steps aside (the solid key still shows the chosen one) and the keys hug their words */
    '.pb.pb--tightest .pb__btn{padding-left:4px;padding-right:4px} .pb.pb--tightest .pb__tick{display:none!important}',
    /* a phone: the keys a little lower, so a row of them is no taller than the old buttons' */
    '@media (max-width:540px){ .pb .pb__btn{padding-top:2px;padding-bottom:2px} }',
    /* what cannot be pressed under a picture: plain words, not the buttons' round shape */
    /* (their own light background stays, so their coloured words keep their contrast: on the bare panel the green
       "Oxygen: 6 in · 1 out" fell to 4.48 : 1, the dark-mode session found, 29 Nov 2026) */
    '.memv__pill,.mf__pill{border:0;border-radius:4px}',
    '@media (prefers-reduced-motion:reduce){ .pb .pb__btn{transform:none!important} }'
  ].join('\n');

  function style() {
    if (document.getElementById('pb-style')) return;
    var s = document.createElement('style'); s.id = 'pb-style'; s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }

  var isAct = function (b) { return b.hasAttribute('data-act') || /--act(\s|$)/.test(b.className); };

  /* the words on the row if it can hold them; else the buttons a little narrower; else the words step aside; else (a phone)
     the buttons' words a little smaller: the picture never starts lower than it did */
  function fit(bar, ask) {
    if (!bar.getClientRects().length) return;
    /* one row: every part of the bar on one line, and none of them two lines inside itself (the Cells Lab's levels sit in a
       list of their own inside the bar) */
    var oneRow = function () {
      var kids = Array.prototype.filter.call(bar.children, function (e) { return !e.hidden && e.getClientRects().length; });
      var mids = kids.map(function (e) { var r = e.getBoundingClientRect(); return Math.round(r.top + r.height / 2); });
      var key = Math.max.apply(null, [0].concat([].map.call(bar.querySelectorAll('.pb__btn'), function (b) { return b.getBoundingClientRect().height; })));
      var tall = kids.some(function (e) { return e.querySelector && e.querySelector('.pb__btn') && e.getBoundingClientRect().height > key * 1.6; });
      return !tall && (!mids.length || Math.max.apply(null, mids) - Math.min.apply(null, mids) < 8);
    };
    if (ask) ask.hidden = false;
    bar.classList.remove('pb--tight', 'pb--tighter', 'pb--tightest');
    if (oneRow()) return;
    bar.classList.add('pb--tight'); if (oneRow()) return;
    if (ask) { ask.hidden = true; if (oneRow()) return; }
    bar.classList.add('pb--tighter'); if (oneRow()) return;
    bar.classList.add('pb--tightest');
  }

  /* every button of the row the key look; a choice its tick (a button added later, or one whose words a view rewrites,
     gets them when the row changes) */
  function scan(bar) {
    [].slice.call(bar.querySelectorAll('button')).forEach(function (b) {
      b.classList.add('pb__btn');
      if (isAct(b)) { b.classList.add('pb__act'); return; }
      if (bar.__noTick) return;   /* a row whose words already carry a mark (the Cells Lab's "D ✓") */
      if (!b.querySelector(':scope > .pb__tick')) { var t = document.createElement('span'); t.className = 'pb__tick'; t.setAttribute('aria-hidden', 'true'); t.textContent = '\u2713'; b.insertBefore(t, b.firstChild); }
    });
  }

  function mark(bar, opts) {
    if (!bar) return null;
    if (bar.__pb) { bar.__pb.fit(); return bar.__pb; }
    opts = opts || {};
    style();
    bar.classList.add('pb');
    if (opts.tick === false) bar.__noTick = true;
    scan(bar);
    /* the words, once the row holds two or more choices (a row drawn later, the Cells Lab's levels, gets them then) */
    var ask = null, wantAsk = function () {
      if (ask || opts.ask === false) return;
      var picks = [].filter.call(bar.querySelectorAll('button'), function (b) { return !isAct(b); });
      if (picks.length < 2) return;
      ask = document.createElement('span'); ask.className = 'pb__ask'; ask.textContent = opts.words || 'Change the picture:';
      bar.insertBefore(ask, bar.firstChild);
    };
    wantAsk();
    /* fit again whenever the bar or its words change size, once the fonts are in, and once the page has settled (a timer,
       not an animation frame: a frame can be skipped while the page is busy, and the row would stay broken) */
    var queued = false, refit = function () { if (queued) return; queued = true; setTimeout(function () { queued = false; scan(bar); wantAsk(); fit(bar, ask); }, 0); };
    if (global.ResizeObserver) new ResizeObserver(refit).observe(bar);
    if (global.MutationObserver) new MutationObserver(refit).observe(bar, { subtree: true, childList: true, characterData: true });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(refit);
    refit(); setTimeout(refit, 1200); global.addEventListener('load', refit);
    bar.__pb = { el: bar, ask: ask, fit: refit };
    return bar.__pb;
  }

  style();   /* the look is there from the start */
  global.PicButtons = { mark: mark, css: CSS };
})(window);
