/* ============================================================
   labs-shared/switch/switch.js — the picture switch, the same in every lab (28 Nov 2026).

   A row of buttons that changes what the left picture shows becomes the picture switch: its name in words, then one joined
   row of tabs standing on the picture's top edge, in a band of the lab's own tint; the chosen tab filled with the lab's
   colour. A button that does something rather than choose (Run again, Lift the divider, Play) is not a tab: it stands
   apart at the end of the row. When a card, not the switch, changes the picture, the chosen tab flashes once (never with
   Reduce motion; a press on a tab itself never flashes).

   Daniel, 28 Nov 2026, one design for every lab, the Membrane Lab first; then, on the first version live there: "it is also
   very easy to miss ... easier to miss than the previous ones. The idea was not to make it easy to miss. Can you improve
   that? ... you are applying it everywhere, okay? It needs to be standard." Then: "Don't add more height above the picture ... make
   it more visible, but not to add more height." So: the same height as the buttons were; the row in the lab's tint, the
   name in the lab's colour, the tabs drawn in the lab's colour, the chosen one solid.

   Copied into each lab by its build (labs-shared/switch/copy.mjs); never edit a lab's copy. Use, in a view, once the bar
   holds its buttons:
       PicSwitch.upgrade(bar, 'Which factor')
   Its buttons that carry aria-pressed become the tabs; a button with data-act stands apart. The flash needs nothing more:
   the switch watches which tab is pressed, and a change that no press on the bar made in the last 0.6 s flashes the tab.
   The colours are the lab's own: --accent, --accent-tint, --on-ink, --col-card (the newer labs) or --lab, --lab-tint,
   --card (the older ones).
   ============================================================ */
(function (global) {
  'use strict';
  var AC = 'var(--accent,var(--lab,#0F6B57))', TINT = 'var(--accent-tint,var(--lab-tint,#E3F2EC))',
      CARD = 'var(--col-card,var(--card,#FFFFFF))', ON = 'var(--on-ink,#FFFFFF)';
  var CSS = [
    /* no taller than the buttons were (Daniel: "Don't add more height above the picture ... make it more visible, but not
       to add more height"): its colour makes it seen, not its size */
    '.psw{display:flex;flex-wrap:wrap;align-items:stretch;justify-content:flex-start;gap:0 10px;padding:0;margin:0 0 2px;',
    '  background:' + TINT + ';border-radius:9px 9px 0 0;border-bottom:2px solid ' + AC + ';box-sizing:border-box}',
    '.psw[hidden]{display:none}',
    '.psw__name{flex:none;align-self:center;padding:0 2px 0 9px;font-size:12.5px;font-weight:800;line-height:1.2;color:' + AC + ';white-space:nowrap}',
    '.psw__tabs{display:flex;flex:0 1 auto;min-width:0;align-items:stretch}',
    '.psw .psw__tab{position:relative;flex:0 1 auto;min-width:0;min-height:0;margin:0 0 0 -2px;padding:3.5px 11px;cursor:pointer;',
    '  font:inherit;font-size:12.5px;font-weight:700;line-height:1.2;text-align:center;white-space:normal;letter-spacing:0;',
    '  border:2px solid ' + AC + ';border-bottom:0;border-radius:0;background:' + CARD + ';color:' + AC + ';box-shadow:none;transform:none}',
    '.psw .psw__tab:first-child{margin-left:0;border-top-left-radius:9px}',
    '.psw .psw__tab:last-child{border-top-right-radius:9px}',
    '.psw .psw__tab:hover{background:' + TINT + '}',
    '.psw .psw__tab[aria-pressed="true"]{background:' + AC + ';color:' + ON + ';z-index:1}',
    '.psw .psw__tab:focus-visible{outline:3px solid ' + AC + ';outline-offset:2px;z-index:2}',
    '.psw__acts{display:flex;gap:6px;margin-left:auto;align-self:center;padding:1px 2px}',
    /* a phone: smaller tabs, so four of them fit side by side with no word cut */
    '@media (max-width:540px){ .psw{gap:0 8px} .psw .psw__tab{padding:4px 8px;font-size:12.5px} .psw__name{font-size:12.5px;padding-left:7px} }',
    '@media (prefers-reduced-motion:no-preference){ .psw .psw__tab--flash{animation:pswFlash 1.1s ease-out} }',
    '@keyframes pswFlash{0%{box-shadow:0 0 0 0 ' + AC + '}30%{box-shadow:0 0 0 5px ' + AC + '}100%{box-shadow:0 0 0 0 transparent}}',
    /* a narrow column (a small laptop, a phone): a bar with a button that does something keeps it beside the name, and its
       tabs on the line below, standing on the picture's edge (needs container-type on a box around the picture) */
    '@container (max-width:600px){ .psw:has(.psw__acts) .psw__acts{order:1} .psw:has(.psw__acts) .psw__tabs{order:2;flex-basis:100%} }'
  ].join('\n');

  function style() {
    if (document.getElementById('psw-style')) return;
    var s = document.createElement('style'); s.id = 'psw-style'; s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }

  function flash(x) { x.classList.remove('psw__tab--flash'); void x.offsetWidth; x.classList.add('psw__tab--flash'); }

  function upgrade(bar, name) {
    if (!bar) return null;
    if (bar.__psw) return bar.__psw;
    var all = [].slice.call(bar.querySelectorAll('button'));
    var isAct = function (b) { return b.hasAttribute('data-act'); };
    var picks = all.filter(function (b) { return !isAct(b); }), acts = all.filter(isAct);
    if (picks.length < 2) return null;   /* a bar of only buttons that do something keeps its pills */
    style();
    bar.classList.add('psw');
    var nm = document.createElement('span'); nm.className = 'psw__name';
    nm.textContent = name || bar.getAttribute('aria-label') || 'Show';
    nm.id = 'psw' + Math.random().toString(36).slice(2, 8);
    var tabs = document.createElement('div'); tabs.className = 'psw__tabs';
    tabs.setAttribute('role', 'group'); tabs.setAttribute('aria-labelledby', nm.id);
    bar.removeAttribute('role'); bar.removeAttribute('aria-label');
    picks.forEach(function (b) { b.classList.add('psw__tab'); tabs.appendChild(b); });
    bar.insertBefore(tabs, bar.firstChild); bar.insertBefore(nm, tabs);
    if (acts.length) { var box = document.createElement('div'); box.className = 'psw__acts'; acts.forEach(function (b) { box.appendChild(b); }); bar.appendChild(box); }
    /* the flash: a tab that becomes the chosen one without a press on the bar (a card changed the picture) */
    var pressed = function () { return picks.filter(function (b) { return b.getAttribute('aria-pressed') === 'true'; })[0] || null; };
    var last = pressed(), barAt = 0, madeAt = Date.now();
    bar.addEventListener('click', function () { barAt = Date.now(); }, true);
    bar.addEventListener('keydown', function () { barAt = Date.now(); }, true);
    if (global.MutationObserver) new MutationObserver(function () {
      var now = pressed();
      if (now && now !== last && Date.now() - barAt > 600 && Date.now() - madeAt > 1000 && bar.getClientRects().length) flash(now);
      last = now;
    }).observe(tabs, { subtree: true, attributes: true, attributeFilter: ['aria-pressed'] });
    bar.__psw = { el: bar, name: nm, tabs: tabs };
    return bar.__psw;
  }

  style();   /* the look is there from the start, so no bar shows its old pills for a moment */
  global.PicSwitch = { upgrade: upgrade, flash: flash, css: CSS };
})(window);
