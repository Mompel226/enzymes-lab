/* ============================================================
   mol-stage.js — how this lab puts a moving picture on the page.

   A picture is a canvas (the particles, the membranes and the cells: hundreds of moving things) under an svg (the names,
   on ruled level lines that end ON their parts: CircLearn.labels). Two users:

   MolFilm(cfg)   a step animation in its own card (WKit: shell, timeline, stepper, mount). While a step waits for the
                  reader the particles go on moving: particles never stop, at equilibrium either (0610 3.1.1). With Reduce
                  motion nothing moves and each step shows one still with every name.
   MolView(o)     a station's left picture, with its own buttons and read-outs, running while it is on the screen.

   A scene is { W, H, seek(t), to(t), idle(dt), draw(c, t, lay), labels(t), read?(t, pill) }: every frame is worked out from
   the scene's own time, so any moment can be drawn on demand (window.__molFreeze stops the idle motion for the tools).
   ============================================================ */
(function (global) {
  'use strict';
  var L = global.CircLearn, K = global.WKit;
  if (!L || !K) return;
  var h = L.h;

  /* The picture takes the whole width of its column, and its names stand in a band above it and a band below it, each
     joined to its part by one upright line that ends ON the part (Daniel, 5 Nov 2026: "put it at the top if you need it").
     Upright lines at different places cannot cross. On a phone each name is a numbered pin, with the words in a key. */
  /* `sides` names the bands a picture ever uses ('TB', 'T', 'B' or ''): a band no name of the picture uses is not kept
     empty (Daniel, 27 Nov 2026: "most of the space is taken by the display"). `ext`: the picture's frame reaches this many
     model units above and below the scene, into the spare height of its column (MolDraw.outset) */
  /* EDGE: how far every name stands inside its picture's edge, as a share of the names' font (10 px at 14 px). The names of a
     band had stood 3 px from the picture's top edge and 6 px from its foot, and a third line ran past it, cut (Daniel, 9 Dec 2026,
     of the Excretion Lab: "make sure that no labels are close to the edges ... in many, many diagrams"; tools/edge-names.mjs). A band
     holds two lines of names: from where their lines end to the top of their words, 2.74 fonts; a phone's pin, 1.44 fonts */
  var EDGE = 10 / 14;
  function frame(svg, bg, W, H, D, narrow, px, sides, ext) {
    sides = sides == null ? 'TB' : sides; ext = ext || 0;
    var f = px * (W + 4) / D, band = narrow ? f * (1.44 + EDGE) + 3 : f * (2.74 + EDGE) + 3;
    var bT = sides.indexOf('T') >= 0 ? band : 2, bB = sides.indexOf('B') >= 0 ? band : 2;
    var vb = { x: -2, y: -bT - ext, w: W + 4, h: H + 2 * ext + bT + bB, bw: W, bh: H, ext: ext, bT: bT, bB: bB };
    svg.setAttribute('viewBox', K.n1(vb.x) + ' ' + K.n1(vb.y) + ' ' + K.n1(vb.w) + ' ' + K.n1(vb.h));
    bg.setAttribute('x', vb.x); bg.setAttribute('y', vb.y); bg.setAttribute('width', vb.w); bg.setAttribute('height', vb.h);
    return { f: f, vb: vb, narrow: narrow, to: function (x, y) { return [x, y]; } };
  }
  /* a long name in a band breaks at its meaning ("partially permeable" over "membrane"), never in the middle of either part.
     Only the drawing is tied: the scene's words stay plain, so the reading time still counts every word */
  var FIRST_LINES = ['food sample', 'water with', 'hot water', 'fatty acid', 'amino acid', 'amylase as a'];
  function tied(text) {
    var t = String(text), keep = function (x) { return x.replace(/ /g, '\u00A0'); };
    for (var i = 0; i < FIRST_LINES.length; i++) {
      var a = FIRST_LINES[i];
      if (t.indexOf(a + ' ') === 0) return keep(a) + ' ' + keep(t.slice(a.length + 1));
    }
    return t;
  }
  /* a name's real width in its own font, measured once at 100 px (a letter counted as .58 of the font is a third too wide for
     most words, and .52 too narrow for some): read from a name drawn for a moment off the page; a width is kept only once the
     page's own font has loaded, and the pictures place their names again when it has (the Variation Lab's measure, 9 Dec 2026) */
  var MC = null, MW = {}, MF = null, AGAIN = [];
  function whenFonts(fn) { AGAIN.push(fn); }
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', function () {
    MW = {}; MF = null;
    AGAIN = AGAIN.filter(function (fn) { return fn() !== false; });
  });
  function fontOf() {
    if (MF) return MF;
    var sv = document.createElementNS(K.NS, 'svg'), g = document.createElementNS(K.NS, 'g'), t = document.createElementNS(K.NS, 'text');
    sv.setAttribute('aria-hidden', 'true'); sv.style.cssText = 'position:absolute;left:-9999px;width:10px;height:10px';
    g.setAttribute('class', 'lb'); t.setAttribute('class', 'lb__txt'); t.textContent = 'x';
    g.appendChild(t); sv.appendChild(g); document.body.appendChild(sv);
    var cs = global.getComputedStyle(t), fnt = (cs.fontWeight || 500) + ' 100px ' + (cs.fontFamily || 'sans-serif');
    document.body.removeChild(sv);
    return (MF = fnt);
  }
  function measure(t, font) {
    var k = String(t), v = MW[k];
    if (v == null) {
      if (!MC) MC = document.createElement('canvas').getContext('2d');
      var fnt = fontOf(); MC.font = fnt;
      v = MC.measureText(k).width / 100;
      if (!document.fonts || !document.fonts.check || document.fonts.check(fnt.replace('100px', '16px'))) MW[k] = v;
    }
    return v * font;
  }
  function putNames(lay, items, narrow, key) {
    /* every name at least E inside the picture: a side name's words reach .13 of a font above its row and to its row's foot */
    var vb = lay.vb, e = vb.ext || 0, E = lay.f * EDGE, o = { items: items, left: -2, right: vb.bw + 2, font: lay.f, top: vb.y + E + lay.f * .13, bottom: vb.y + vb.h - E, bandT: -3 - e, bandB: vb.bh + e + 3, bandL: vb.x + E, bandR: vb.x + vb.w - E };
    if (narrow) {
      /* on a phone a side name is a numbered pin inside the picture's edge, E from it (a pin stands 1.44 fonts and 8 units out from its margin) */
      var pr = lay.f * .72; o.left = Math.max(o.left, 2 * pr + 10 + E); o.right = Math.min(o.right, vb.bw - 2 * pr - 10 - E);
      var P = L.pinLabels(Object.assign({}, o, { items: items.filter(function (q) { return q.op == null || q.op > .02; }), gap: 4 }));   /* a name not yet faded in has no pin */
      if (key) { key.hidden = !P.order.length; key.innerHTML = P.order.map(function (q) { return '<li><b>' + q.n + '</b> ' + L.esc(q.text) + '</li>'; }).join(''); }
      return P.svg;
    }
    if (key) key.hidden = true;
    o.items = items.map(function (q) { return Object.assign({}, q, { text: tied(q.text) }); });
    /* a band whose names cannot all stand clear of each other in two lines has them a little smaller, down to .875 of their
       size, before any is wrapped into a third line past the picture's edge (the Variation Lab's rule) */
    var f0 = o.font, f = f0;
    function fits(ff) {
      return ['T', 'B'].every(function (sd) {
        var it = o.items.filter(function (q) { return q.side === sd && !q.hidden; });
        return !it.length || L.labelBand(it, { font: ff, bandL: o.bandL, bandR: o.bandR, left: o.left, right: o.right, lines: 2, measure: measure }).fits;
      });
    }
    if (!fits(f0)) for (var k = 1; k <= 5; k++) if (fits(f0 * (1 - .025 * k))) { f = f0 * (1 - .025 * k); break; }
    return L.labels(Object.assign({}, o, { font: f, gap: 6, width: 150, lines: 2, measure: measure }));
  }

  /* the canvas under an svg: both show the same model units */
  function attach(svg) {
    var screen = h('div', 'mm__screen');
    svg.parentNode.insertBefore(screen, svg);
    var cv = document.createElement('canvas'); cv.className = 'mm__cv'; cv.setAttribute('aria-hidden', 'true');
    screen.appendChild(cv); screen.appendChild(svg);
    var g = cv.getContext('2d');
    function begin() {
      var m = svg.getScreenCTM(); if (!m) return null;
      var r = cv.getBoundingClientRect(); if (!r.width || !r.height) return null;
      var dpr = Math.min(2, global.devicePixelRatio || 1), w = Math.round(r.width * dpr), hh = Math.round(r.height * dpr);
      if (cv.width !== w || cv.height !== hh) { cv.width = w; cv.height = hh; }
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, hh);
      g.setTransform(m.a * dpr, 0, 0, m.d * dpr, (m.e - r.left) * dpr, (m.f - r.top) * dpr);
      return g;
    }
    return { screen: screen, canvas: cv, begin: begin };
  }

  /* ---------- a step animation in a card ---------- */
  function MolFilm(cfg) {
    return function (spec) {
      var title = spec.title || cfg.title;
      var S = K.shell(spec, 'mf', title, cfg.aria, cfg.pills || []);
      if (/\(IB\b/.test(title)) S.box.classList.add('mf--ib');   /* an IB animation's heading in the one extension violet */
      var svg = S.svg, NSV = K.NS;
      var bg = document.createElementNS(NSV, 'rect'); bg.setAttribute('class', 'mf__bg'); svg.appendChild(bg);
      var model = document.createElementNS(NSV, 'g'); svg.appendChild(model);
      var gLab = document.createElementNS(NSV, 'g'); svg.appendChild(gLab);
      var lay = null, narrow = false, key = K.pinKey(S);
      var stage = attach(svg), scene = cfg.make();
      /* the film runs in real seconds: the step bar's bands are the seconds each step lasts, then its names' reading time */
      /* a sentence card that only repeated a step is merged into it (Daniel, 27 Nov 2026: "you're not removing information
         necessarily, you're just kind of merging everything within the animation button"; app.js `inFilm`). spec.cards[i] =
         { html: [its sentences, marked], head? }: they stand where the step's own line marked 'card' (the words the card
         said) stood, or first; the step's other lines stay, because they add to the card; with `head` the step takes the
         card's heading. Without cards the film keeps every line of its own */
      var steps = !spec.cards ? cfg.steps : cfg.steps.map(function (st, i) {
        var c = spec.cards[i]; if (!c) return st;
        var o = {}, k, mine = c.html.map(function (x) { return ['ig', x, 'html']; }), out = [], put = false;
        for (k in st) o[k] = st[k];
        (st.p || []).forEach(function (q) { if (q[2] === 'card') { if (!put) { out = out.concat(mine); put = true; } } else out.push(q); });
        o.p = put ? out : mine.concat(out);
        if (c.head) o.h = c.head;
        return o;
      });
      var TL = K.timeline(cfg.M, 1, null, title, function (m) { return scene.labels(m).map(function (q) { return q.text; }); }, K.readAt(steps)), clock = TL.clock;
      var itemsAt = K.itemsOf(function () { return lay; }, function (tt) { return scene.labels(clock(tt)); }, true), memo = {};
      var exact = false, raf = null, tsLast = null, sp, clockWas = -1, namesT = 0;

      function canvasOnly(t) { var c = stage.begin(); if (c && lay) scene.draw(c, t, lay); }
      function draw(tt, still) {
        var t = clock(tt);
        if (still || exact) { scene.seek(t); exact = false; } else scene.to(t);
        canvasOnly(t);
        var items = L.stillItems(still, itemsAt, itemsAt(tt), tt, memo, narrow + '|' + lay.f);
        gLab.innerHTML = putNames(lay, items, narrow, key);
        if (scene.read) scene.read(t, S.pill);
        if (!raf && !still && !L.still() && !global.__molFreeze) raf = requestAnimationFrame(amble);
      }
      /* the particles go on moving while the step waits for the reader */
      function amble(ts) {
        raf = null;
        if (!S.box.isConnected || global.__molFreeze || L.still()) { tsLast = null; return; }
        var card = S.box.closest ? S.box.closest('.xcard') : null;
        if ((card && !card.classList.contains('is-open')) || S.box.hidden) { tsLast = null; return; }
        /* a step that waits for the reader, or Play all's reading time at the end of a step: the story stands still */
        var now = sp ? clock(sp.time()) : 0, waiting = sp && sp.time() > 0 && (!sp.playing() || Math.abs(now - clockWas) < 1e-6);
        clockWas = now;
        if (waiting) {
          var dt = tsLast == null ? 0 : Math.min(.05, (ts - tsLast) / 1000);
          if (dt > 0) {
            scene.idle(dt); canvasOnly(now); if (scene.read) scene.read(now, S.pill);
            /* a name on a moving molecule moves with it while the reader reads (as the station pictures' names do) */
            if ((namesT += dt) > .22 && lay) { namesT = 0; gLab.innerHTML = putNames(lay, itemsAt(sp.time()), narrow, key); }
          }
        }
        tsLast = ts;
        raf = requestAnimationFrame(amble);
      }
      sp = L.stepper({ steps: K.readerSteps(steps, TL.R), end: TL.end, render: draw, flow: TL.flow, stills: K.stillsOf(steps, TL) });
      /* a scene whose picture comes later (the map of metabolism, fetched at its first frame) is drawn again the moment it comes,
         also with Reduce motion, where no frame follows by itself (5 Dec 2026) */
      scene.repaint = function () { if (S.box.isConnected && sp) sp.paint(sp.time()); };
      var box = K.mount(S, sp, 'mf', cfg.key ? [{ key: cfg.key }].concat(cfg.notes || []) : (cfg.notes || []), function (Dw, nar) {
        narrow = nar;
        lay = frame(svg, bg, scene.W, scene.H, Dw, nar, 14.5);
      });
      /* a link to a page where the reader does it themselves, under the steps (Daniel, 29 Nov 2026: the Protein & Enzyme Sim beside
         temperature and pH, for IB): [level, words, address, the page's name]. An IB line, so the IB-and-beyond switch hides it */
      if (cfg.more) {
        var mr = h('p', 'mf__more sp__lv sp__lv--' + cfg.more[0]);
        mr.innerHTML = '<b class="sp__lvt">IB</b> ' + L.esc(cfg.more[1]) + ' <a class="later__out" href="' + cfg.more[2] + '" target="_blank" rel="noopener">' + L.esc(cfg.more[3]) + ' \u2197</a>';
        box.appendChild(mr);
      }
      if (S.box.classList.contains('mf--ib')) { var st = box.querySelector('.stg__title'); if (st) st.classList.add('stg__title--ib'); }   /* it travels to the picture's column */
      var seek0 = box.__seek;
      box.__seek = function (t) { exact = true; return seek0(t); };
      return box;
    };
  }

  /* ---------- a station's left picture ----------
     o = { scene, cls?, buttons?: [[id, label]], say(state)?, read?: [[key, label, icon?, words behind the icon?]], cL, cR,
         bands?: the name bands the picture ever uses, 'TB' (the default), 'T', 'B' or '' (scene.ext: how far its frame grows),
         key?: { all: [[kind, name], …], sets: [[name, …], …] (what each state shows), now() (the names shown now) } }
     returns { el, setButtons(id), repaint(), labels(), stage: ... } for a view to wrap in Views.add */
  function MolView(o) {
    var root = h('div', 'memv ' + (o.cls || ''));
    var bar = h('div', 'vbar memv__bar');
    bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', o.barLabel || 'What to show');
    var btn = {};
    (o.buttons || []).forEach(function (b) {
      var x = h('button', 'memv__btn' + (b[2] ? ' ' + b[2] : ''), b[1]); x.type = 'button'; x.setAttribute('data-b', b[0]);
      x.addEventListener('click', function () { if (o.onButton) o.onButton(b[0]); });
      btn[b[0]] = x; bar.appendChild(x);
    });
    if (!(o.buttons || []).length) bar.hidden = true;
    /* the picture's buttons, clearly buttons, the same in every lab (labs-shared/picbuttons; Daniel, 28 Nov 2026, his choice B) */
    else if (global.PicButtons) global.PicButtons.mark(bar);
    var fig = h('figure', 'memv__fig');
    var svg = document.createElementNS(K.NS, 'svg');
    svg.setAttribute('class', 'memv__svg'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', o.aria || '');
    var bg = document.createElementNS(K.NS, 'rect'); bg.setAttribute('class', 'mf__bg'); svg.appendChild(bg);
    var model = document.createElementNS(K.NS, 'g'); svg.appendChild(model);
    var gLab = document.createElementNS(K.NS, 'g'); svg.appendChild(gLab);
    fig.appendChild(svg);
    var read = h('div', 'memv__read' + ((o.read || []).length < 3 ? ' memv__read--short' : ''));   /* two counters need one row on a laptop: the picture keeps that height */
    /* the key: a drawn sample of each thing in the picture beside its name, only what the picture shows now
       (Daniel, 22 Nov 2026: "add a key, okay, with the icons. It's more clear, and avoid repetition") */
    var keyEl = o.key ? K.keyOf(o.key.all) : null, keyWas = null, keyW = 0;
    if (keyEl) keyEl.classList.add('memv__key');
    root.appendChild(bar); root.appendChild(fig);
    if (keyEl) root.appendChild(keyEl);
    if (o.read) root.appendChild(read);
    var pillEl = {};
    (o.read || []).forEach(function (p) {
      var el = h('span', 'memv__pill', '<b>' + p[1] + '</b> ' + (p[2] ? K.swatch(p[2]) + ' ' : '') + '<i></i>' + (p[3] ? '<span class="memv__vh"> ' + p[3] + '</span>' : '')); el.setAttribute('data-k', p[0]); pillEl[p[0]] = el; read.appendChild(el);
    });
    function pill(k, text, tone, label) {
      var el = pillEl[k]; if (!el) return;
      var i = el.querySelector('i'); if (i.textContent !== text) i.textContent = text;
      if (label) { var bb = el.querySelector('b'); if (bb.textContent !== label) bb.textContent = label; }
      el.className = 'memv__pill' + (tone ? ' is-' + tone : '');
    }
    var pk = h('ol', 'pinkey'); pk.hidden = true; root.appendChild(pk);
    var stage = attach(svg), lay = null, narrow = false, lastKey = '', running = false, raf = null, tsLast = null, scene = o.scene, sides = o.bands == null ? 'TB' : o.bands;
    scene.ext = 0;
    var namesT = 0, pinW = 0, pinMax = 0;

    function showKey(names) {
      if (!keyEl) return;
      var id = names.join('|'); if (id === keyWas) return; keyWas = id;
      Array.prototype.forEach.call(keyEl.children, function (li) { li.hidden = names.indexOf(li.lastChild.textContent) < 0;   /* the name itself: a swatch of letters (A T C G) is not part of it */ });
    }
    /* the key keeps the height of its fullest state, so the picture never jumps when an arrow appears */
    function sizeKey() {
      keyEl.style.minHeight = '';
      var mx = 0;
      o.key.sets.forEach(function (s) { showKey(s); mx = Math.max(mx, keyEl.offsetHeight); });
      keyEl.style.minHeight = mx + 'px';
      showKey(o.key.now());
    }
    function layout() {
      var rw = fig.getBoundingClientRect().width, H0 = root.clientHeight; if (!rw || !H0) return false;
      if (keyEl && Math.round(rw) !== keyW) { keyW = Math.round(rw); sizeKey(); }
      /* the counters and the key can take another row when the words change: the picture then makes room for them */
      var key = Math.round(rw) + 'x' + Math.round(H0) + 'x' + (o.read ? read.offsetHeight : 0) + 'x' + (pk.hidden ? 0 : pk.offsetHeight) + 'x' + (keyEl ? keyEl.offsetHeight : 0);
      if (key === lastKey && lay) return true;
      lastKey = key; narrow = rw < 440;
      var cs = global.getComputedStyle(root), pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom), gap = parseFloat(cs.rowGap) || 6;
      /* every row of buttons counts: the Elements picture has two */
      var rows = 0; Array.prototype.forEach.call(root.children, function (x) { if (x.classList.contains('memv__bar') && !x.hidden) rows += x.offsetHeight + gap; });
      var room = H0 - pad - rows - (keyEl ? keyEl.offsetHeight + gap : 0) - (o.read ? read.offsetHeight + gap : 0) - (pk.hidden ? 0 : pk.offsetHeight + gap);
      lay = frame(svg, bg, scene.W, scene.H, rw, narrow, 14, sides, 0);
      var want = rw * lay.vb.h / lay.vb.w;
      /* on a phone the picture scrolls with the page, whatever its height; in a column it fits the room there is */
      var phone = (global.matchMedia && global.matchMedia('(max-width: 1000px)').matches) || room < 120;
      /* a column taller than the picture: the picture's frame grows above and below into that height, never past a square
         (Daniel, 27 Nov 2026: "most of the space is taken by the display") */
      if (!phone && room > want + 1) {
        var ext = Math.min((room - want) * lay.vb.w / rw / 2, Math.max(0, (scene.W - scene.H) / 2));
        if (ext > 1) { lay = frame(svg, bg, scene.W, scene.H, rw, narrow, 14, sides, ext); want = rw * lay.vb.h / lay.vb.w; }
      }
      var fits = phone ? want : Math.min(room, want);
      fig.style.height = Math.round(fits) + 'px';
      /* a picture limited by the height of its column: the names keep their size on the screen all the same */
      if (fits < want - 1) lay = frame(svg, bg, scene.W, scene.H, fits * lay.vb.w / lay.vb.h, narrow, 14, sides, lay.vb.ext);
      scene.ext = lay.vb.ext;
      return true;
    }
    /* where the frame's corners are on the screen, for what stands inside them (the "Drag to turn" chip, the i) */
    var cornersWas = '';
    function corners() {
      var fw = fig.clientWidth, fh = fig.clientHeight; if (!fw || !fh || !lay) return;
      var vb = lay.vb, s = Math.min(fw / vb.w, fh / vb.h), sx = (fw - vb.w * s) / 2, sy = (fh - vb.h * s) / 2;
      var v = [Math.round(sx + 2 * s), Math.round(sy + vb.bB * s)].join(' ');
      if (v === cornersWas) return; cornersWas = v; v = v.split(' ');
      fig.style.setProperty('--fl', v[0] + 'px'); fig.style.setProperty('--fr', v[0] + 'px');
      fig.style.setProperty('--fb', v[1] + 'px');
    }
    function names() {
      if (!lay) return;
      var items = scene.labels().map(function (q) {
        var p = lay.to(q.x, q.y), it = { id: q.id, text: q.text, x: p[0], y: p[1], side: q.side, pri: q.pri, cls: q.cls };
        if (q.alts) it.alts = q.alts.map(function (a) { return lay.to(a[0], a[1]); });
        return it;
      });
      gLab.innerHTML = putNames(lay, items, narrow, pk);
      /* the numbered names keep the height of their fullest state at this width, so the picture does not jump between buttons */
      if (!pk.hidden) {
        var w = Math.round(fig.getBoundingClientRect().width);
        if (w !== pinW) { pinW = w; pinMax = 0; pk.style.minHeight = ''; }
        pinMax = Math.max(pinMax, pk.offsetHeight); pk.style.minHeight = pinMax + 'px';
      }
    }
    function paint() {
      var was = lastKey;
      if (keyEl) showKey(o.key.now());
      if (!layout()) return;
      corners();
      var c = stage.begin(), Dw = global.MolDraw;
      if (c) { if (Dw) Dw.outset(scene.W, scene.H, lay.vb.ext); try { scene.draw(c, lay); } finally { if (Dw) Dw.outset(); } }
      if (scene.read) scene.read(pill);
      if (was && lastKey !== was) names();   /* the picture changed size: its names follow it */
    }
    function full() { lastKey = ''; if (layout()) { paint(); names(); } }
    function loop(ts) {
      raf = null;
      if (!running) return;
      if (!root.isConnected || root.closest('[hidden]')) { tsLast = null; raf = requestAnimationFrame(loop); return; }
      var dt = tsLast == null ? 1 / 60 : Math.min(.05, (ts - tsLast) / 1000); tsLast = ts;
      if (!L.still() && !global.__molFreeze) {
        scene.tick(dt); paint();
        if (o.liveNames && (namesT += dt) > .22) { namesT = 0; names(); }   /* a name on a moving part moves with it */
      }
      raf = requestAnimationFrame(loop);
    }
    var ro = global.ResizeObserver ? new ResizeObserver(function () { if (root.isConnected) full(); }) : null;
    /* the button row too: it settles to one row after the first drawing (labs-shared/picbuttons fits its words), and the
       picture must then take the room it gives back (29 Nov 2026: the anaerobic picture stayed 35 px short) */
    if (ro) { ro.observe(root); ro.observe(bar); }
    whenFonts(function () { if (root.isConnected && lay) names(); });   /* the names, measured again in the page's own font */
    return {
      el: root, pill: pill, names: names, paint: paint, full: full,
      press: function (id) { Object.keys(btn).forEach(function (k) { if (!/--act\b/.test(btn[k].className)) btn[k].setAttribute('aria-pressed', k === id ? 'true' : 'false'); }); },
      button: function (id) { return btn[id]; },
      start: function () { running = true; tsLast = null; if (!raf) raf = requestAnimationFrame(loop); full(); },
      stop: function () { running = false; if (raf) cancelAnimationFrame(raf); raf = null; },
      isStill: function () { return L.still(); }
    };
  }

  global.MolStage = { attach: attach };
  global.MolFilm = MolFilm;
  global.MolView = MolView;
})(window);
