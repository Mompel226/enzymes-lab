/* ============================================================
   views/enz-views.js — each station's own left picture (Daniel, 7 Oct 2026: "a thing the pupil learns FROM").

   catv    Catalysts: a real catalase molecule (1DGB) you can turn
   lifev   Enzymes: a real amylase molecule (1SMD): its chain of amino acids, and its folded shape
   sitev   The active site: amylase with its active site lit, empty or with its substrate in it (the place 3DHP measures)
   specv   Specific enzymes: starch, cellulose or a protein at amylase's active site
   tempv   Temperature: enzyme and substrate molecules moving at a temperature the pupil chooses (EnzDraw.temp)
   phv     pH: three enzymes on the pH scale, each in its place in the gut (EnzDraw.ph)
   Every picture keeps its state when a card opens or shuts, and with Reduce motion shows the same state as a still
   (memory animations-wait-for-the-reader). No picture turns by itself: the pupil turns it.
   ============================================================ */
(function (global) {
  'use strict';
  var Views = global.Views, D = global.MolDraw, MV = global.MolView, E = global.EnzDraw, L = global.CircLearn;
  var C = D.C, ease = D.ease, lerp = D.lerp, clamp = D.clamp, seg = D.seg, TAU = D.TAU;

  /* drag sideways to turn; on a phone a finger that moves up or down still scrolls the page (touch-action: pan-y).
     The drag never selects the names on the picture (Daniel, 27 Nov 2026: turning amylase, "the word amylase gets
     highlighted partially at times"). The chip that says so stands inside the picture's lower left corner, light on the
     dark ground, and its arrows move each time the picture can be turned, until the pupil has turned a model once
     (Daniel, 27 Nov 2026: "the drag to turn is not very visible, so the students will miss it") */
  var turnedOnce = false;
  var TURN_ICON = '<svg class="memv__hint-i" viewBox="0 0 26 16" aria-hidden="true"><path d="M3.5 6.2C6 3.6 9.3 2.6 13 2.6s7 1 9.5 3.6"/><path d="M22.5 9.8C20 12.4 16.7 13.4 13 13.4S6 12.4 3.5 9.8"/><path class="memv__hint-h" d="M19.8 3.8l2.9 2.5-3.6 1.3M6.2 12.2L3.3 9.7l3.6-1.3"/></svg>';
  function dragTurn(V, on) {
    var el = V.el.querySelector('.mm__screen'); if (!el) return { enable: function () {} };
    var last = null, live = true;
    el.addEventListener('pointerdown', function (e) {
      if (!live) return;
      if (e.pointerType === 'mouse') e.preventDefault();   /* a mouse drag would otherwise start a text selection */
      last = [e.clientX, e.clientY]; try { el.setPointerCapture(e.pointerId); } catch (x) {}
    });
    el.addEventListener('pointermove', function (e) {
      if (!last || !live) return;
      var dx = e.clientX - last[0], dy = e.clientY - last[1];
      if (!turnedOnce && Math.abs(dx) + Math.abs(dy) > 2) { turnedOnce = true; document.documentElement.classList.add('mol-turned'); }
      on(dx * .012, dy * .012); last = [e.clientX, e.clientY]; V.paint();
    });
    ['pointerup', 'pointercancel'].forEach(function (n) { el.addEventListener(n, function () { last = null; }); });
    var hint = document.createElement('span'); hint.className = 'memv__hint'; hint.innerHTML = TURN_ICON + '<span>Drag to turn</span>'; hint.setAttribute('aria-hidden', 'true');
    el.parentNode.appendChild(hint);
    el.addEventListener('keydown', function (e) {
      if (live && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { on(e.key === 'ArrowLeft' ? -.2 : .2, 0); V.paint(); e.preventDefault(); }
    });
    /* a picture that cannot turn at this moment does not promise a drag */
    function enable(yes) {
      var was = live;
      live = !!yes; last = null; hint.hidden = !live; el.classList.toggle('is-turnable', live);
      /* the arrows move again each time the picture becomes one that turns */
      if (live && !was) { hint.classList.remove('is-nudge'); void hint.offsetWidth; }
      if (live) hint.classList.add('is-nudge');
      if (live) { el.setAttribute('tabindex', '0'); el.setAttribute('role', 'slider'); el.setAttribute('aria-label', 'Turn the model: use the left and right arrow keys'); }
      else { el.removeAttribute('tabindex'); el.removeAttribute('role'); el.removeAttribute('aria-label'); }
    }
    enable(true);
    return { enable: enable };
  }


  /* a title for a whole molecule: a heading, never a line to one part */
  function title(c, text, W, e) {
    c.fillStyle = '#EAF2F8'; c.font = '600 15px Inter, system-ui, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(text, 18, 20 - (e || 0));
  }
  /* the sugar chain in amylase's active site, atom by atom (C slate, O coral, N blue), each atom drawn only where it is in
     front of the enzyme's surface; off: how far it is moved out of the site (nm, along the view's z), for a molecule arriving */
  function drawSugar(c, A, cx, cy, s, view, Z, off, alpha) {
    var P = E.project(A.sug.p.map(function (p) { return [p[0], p[1], p[2]]; }), view, cx, cy, s), o = off || [0, 0, 0];
    P = P.map(function (q) { return { x: q.x + o[0] * s, y: q.y - o[1] * s, z: q.z + o[2] }; });
    var items = [];
    A.sug.bonds.forEach(function (b) {
      var p = P[b[0]], q = P[b[1]];
      items.push({ z: (p.z + q.z) / 2 - .01, f: function () {
        if (E.behind(Z, (p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2)) return;
        c.strokeStyle = '#AEBBCB'; c.lineWidth = Math.max(1.2, .045 * s); c.lineCap = 'round';
        c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(q.x, q.y); c.stroke();
      } });
    });
    P.forEach(function (p, i) {
      var el = A.sug.el[i];
      items.push({ z: p.z, f: function () { if (!E.behind(Z, p.x, p.y, p.z)) D.ball(c, p.x, p.y, (el === 'C' ? .085 : .08) * s, C[el]); } });
    });
    c.globalAlpha = alpha == null ? 1 : alpha;
    items.sort(function (a, b) { return a.z - b.z; }).forEach(function (it) { it.f(); });
    c.globalAlpha = 1;
    return E.boxOf(P.map(function (q) { return [q.x, q.y]; }), 4);
  }
  E.drawSugar = drawSugar;

  /* ======================================================================= Catalysts: catalase, an enzyme; platinum, a metal
     Daniel, 28 Nov 2026: "there are biological catalysts, but there are also non-biological catalysts. So when you open the
     catalyst, you could show a metal". Platinum's surface breaks down hydrogen peroxide too (2 H2O2 -> 2 H2O + O2), and is
     not changed. Its atoms are drawn at their true spacing (0.28 nm), the molecules at their true sizes, one scale. */
  Views.add('catv', function (spec, ctx) {
    var W = 560, H = 400, yaw = .5, pitch = .25, s = 30, mode = 'cat', amb = 0;
    var PS = 62, R = D.rng(5), surf = 292, a = .277 * PS, rad = .139 * PS, mols = [], prods = [];
    /* the top of the picture is open water: a molecule that leaves by it is followed by another that comes in from beyond it
       (5 Dec 2026: new molecules had appeared inside the picture, and the top had been a wall for them though not for the products) */
    function fresh(top) { var th = top ? .35 + R() * 2.45 : R() * 6.3; return { x: 30 + R() * (W - 60), y: top ? -16 : 40 + R() * 200, vx: Math.cos(th), vy: Math.sin(th), ang: R() * 6.3, spin: (R() - .5) * 1.4, stuck: -1 }; }
    for (var i = 0; i < 9; i++) mols.push(fresh(false));
    function tickPt(dt) {
      var sp = 46, stuck = [];
      mols.forEach(function (m) {
        if (m.stuck >= 0) { m.stuck += dt; stuck.push(m); return; }
        /* a straight path at one speed, until it hits the edge, another molecule or the platinum (29 Nov 2026: no turn with nothing there) */
        var n = Math.hypot(m.vx, m.vy) || 1; m.vx /= n; m.vy /= n;
        m.x += m.vx * sp * dt; m.y += m.vy * sp * dt; m.ang += m.spin * dt;
        if (m.x < 16 || m.x > W - 16) { m.vx = -m.vx; m.x = Math.max(16, Math.min(W - 16, m.x)); }
        if (m.y < -20 && m.vy < 0) { var nf = fresh(true); for (var k0 in nf) m[k0] = nf[k0]; }
        mols.forEach(function (o) {
          if (o === m || o.stuck >= 0) return;
          var ox = o.x - m.x, oy = o.y - m.y, od = Math.hypot(ox, oy);
          if (od >= 26 || !od) return;
          var nx1 = ox / od, ny1 = oy / od, pd = (26 - od) / 2, va = m.vx * nx1 + m.vy * ny1, vb = o.vx * nx1 + o.vy * ny1;
          m.x -= nx1 * pd; m.y -= ny1 * pd; o.x += nx1 * pd; o.y += ny1 * pd;
          if (va > 0) { m.vx -= 2 * va * nx1; m.vy -= 2 * va * ny1; }
          if (vb < 0) { o.vx -= 2 * vb * nx1; o.vy -= 2 * vb * ny1; }
        });
        if (m.y > surf - 14) { m.y = surf - 12; m.stuck = 0; }   /* it meets the platinum and stays on its surface */
      });
      /* two on the surface react: two water molecules and one oxygen molecule leave; the platinum is as it was */
      if (stuck.length >= 2) {
        stuck.sort(function (p, q) { return q.stuck - p.stuck; });
        var p = stuck[0], q = stuck[1];
        if (q.stuck > .5) {
          var mx = (p.x + q.x) / 2;
          [['water', -14], ['water', 14], ['o2', 0]].forEach(function (k) { prods.push({ kind: k[0], x: mx + k[1], y: surf - 14, vx: k[1] * .02 + (R() - .5) * .4, age: 0, ang: R() * 6.3 }); });
          mols.splice(mols.indexOf(p), 1); mols.splice(mols.indexOf(q), 1);
          mols.push(fresh(true)); mols.push(fresh(true));
        }
      }
      prods.forEach(function (o) { o.age += dt; o.y -= 38 * dt; o.x += o.vx * 30 * dt; o.ang += .02; });
      prods = prods.filter(function (o) { return o.y > -10; });
    }
    function drawPt(c) {
      D.frame(c, 0, 0, W, H, 16, function () {
        D.ground(c, 0, 0, W, H);
        /* the metal: rows of platinum atoms, each row set half an atom along, as atoms pack in a metal */
        for (var j = 3; j >= 0; j--) {
          var y = surf + rad + j * .226 * PS, off = (j % 2) * a / 2;
          for (var x = -a + off; x < W + a; x += a) D.ball(c, x, y, rad, ['#F2F5F8', '#B9C2CC', '#6E7A86']);
        }
        mols.forEach(function (m) { E.small(c, 'h2o2', m.x, m.y, m.ang, PS, 1); });
        prods.forEach(function (o) { E.small(c, o.kind, o.x, o.y, o.ang, PS, Math.min(1, o.age * 4)); });
        title(c, 'platinum, a metal: a catalyst that is not made by living things', W, 0);
      });
    }
    var scene = {
      W: W, H: H, tick: function (dt) { amb += dt; if (mode === 'pt' && !(L.still && L.still())) tickPt(Math.min(.05, dt)); },
      draw: function (c) {
        if (mode === 'pt') return drawPt(c);
        D.frame(c, 0, 0, W, H, 16, function () {
          D.ground(c, 0, 0, W, H);
          var CA = E.catalase(), e = scene.ext || 0;
          if (CA) E.paintSurf(c, CA.M, W / 2, H / 2 + 14, s * (1 + Math.min(.25, e / 300)), { yaw: yaw, pitch: pitch }, function (i) { return E.CAT_COLS[CA.M.tag ? CA.M.tag[i] % 4 : 0]; });
          title(c, 'catalase, a real enzyme from human red blood cells', W, e);
        });
      },
      labels: function () { return mode === 'pt' ? [{ id: 'pt', text: 'platinum atoms, unchanged', x: W / 2 + a / 4, y: surf + rad, side: 'B' }] : []; }
    };
    var KC = 'catalase, an enzyme', KP = 'platinum, a metal', KH = 'hydrogen peroxide (H₂O₂)', KWt = 'water (H₂O)', KO = 'oxygen (O₂)';
    var V = MV({ scene: scene, aria: 'Two catalysts that break down hydrogen peroxide. Catalase, a real enzyme, measured by X-ray crystallography: drag to turn it. Platinum, a metal: hydrogen peroxide molecules meet its surface and leave as water and oxygen, and its atoms do not change.',
                 barLabel: 'The catalyst', buttons: [['cat', 'Catalase, an enzyme'], ['pt', 'Platinum, a metal']], bands: 'B', liveNames: true,
                 key: { all: [['catSurf', KC], ['ptAtom', KP], ['h2o2', KH], ['water', KWt], ['oxygen', KO]], sets: [[KC], [KP, KH, KWt, KO]], now: function () { return mode === 'pt' ? [KP, KH, KWt, KO] : [KC]; } },
                 onButton: function (id) { show(id); } });
    var turn = dragTurn(V, function (dx, dy) { if (mode !== 'cat') return; yaw += dx; pitch = Math.max(-1.5, Math.min(1.5, pitch + dy)); });
    function show(id) {
      mode = id; V.press(id);
      var hint = V.el.querySelector('.memv__hint'); if (hint) hint.hidden = id !== 'cat';   /* only catalase turns */
      if (turn && turn.enable) turn.enable(id === 'cat');
      V.paint(); V.names();
    }
    return {
      el: V.el, tight: V.el.querySelector('.memv__fig'), start: function () { V.start(); show(mode); }, stop: V.stop,
      say: 'Two catalysts: an enzyme and a metal',
      credit: 'Human catalase, measured by X-ray crystallography: PDB 1DGB (Putnam et al. 2000), wwPDB, CC0; its four chains are four shades of blue. Platinum is drawn, its atoms at their true spacing (0.28 nm); the molecules are at their true sizes.',
      focus: function (part) { show(part === 'metal' ? 'pt' : 'cat'); }
    };
  });

  /* ======================================================================= Enzymes: amylase, its chain and its shape */
  Views.add('lifev', function (spec, ctx) {
    var W = 560, H = 400, yaw = -.35, pitch = .12, mode = 'shape', s = 52;
    var scene = {
      W: W, H: H, tick: function () {},
      draw: function (c) {
        D.frame(c, 0, 0, W, H, 16, function () {
          D.ground(c, 0, 0, W, H);
          var A = E.amy(), e = scene.ext || 0, view = { yaw: yaw, pitch: pitch }, sz = s * (1 + Math.min(.25, e / 300));
          if (!A) return;
          if (mode === 'shape') E.paintSurf(c, A.M, W / 2, H / 2 + 12, sz, view, function () { return E.AMY_COL; });
          else {
            var Q = E.project(A.ca, view, W / 2, H / 2 + 12, sz), zl = 1e9, zh = -1e9, items = [];
            Q.forEach(function (q) { zl = Math.min(zl, q.z); zh = Math.max(zh, q.z); });
            Q.forEach(function (q, i) {
              var fog = .36 * (zh - q.z) / Math.max(.1, zh - zl), col = D.AA[A.kind[i] % D.AA.length];
              items.push({ z: q.z, f: function () { D.bead(c, q.x, q.y, .13 * sz, col, null, fog); } });   /* small beads, so the chain between them shows */
              if (i) items.push({ z: (q.z + Q[i - 1].z) / 2, f: function () { c.strokeStyle = D.mixHex('#D6E2EE', '#132A40', fog); c.lineWidth = 3.2; c.lineCap = 'round'; c.beginPath(); c.moveTo(Q[i - 1].x, Q[i - 1].y); c.lineTo(q.x, q.y); c.stroke(); } });
            });
            items.sort(function (a, b) { return a.z - b.z; }).forEach(function (it) { it.f(); });
          }
          title(c, mode === 'shape' ? 'amylase: its folded 3D shape' : 'amylase: one chain of 496 amino acids', W, e);
        });
      },
      labels: function () { return []; }
    };
    var KA = 'an amino acid: each colour is one of the 20 kinds', KS = 'amylase: its folded shape';
    var V = MV({ scene: scene, aria: 'A real amylase molecule. Press its chain to see its 496 amino acids, or its shape to see the same chain as one smooth shape. Drag to turn it.',
                 barLabel: 'Show amylase as', buttons: [['chain', 'Its chain of amino acids'], ['shape', 'Its folded shape']], bands: '',
                 key: { all: [['amino', KA], ['amySurf', KS]], sets: [[KA], [KS]], now: function () { return mode === 'chain' ? [KA] : [KS]; } },
                 onButton: function (id) { mode = id; V.press(id); V.paint(); } });
    dragTurn(V, function (dx, dy) { yaw += dx; pitch = Math.max(-1.5, Math.min(1.5, pitch + dy)); });
    return {
      el: V.el, tight: V.el.querySelector('.memv__fig'), start: function () { V.start(); V.press(mode); V.paint(); }, stop: V.stop,
      say: 'Drag to turn the model',
      credit: 'Human salivary amylase: PDB 1SMD (Ramasubbu et al. 1996), wwPDB, CC0. The same molecule as in the Molecules Lab and the Year 7 cell game.',
      focus: function (part) { if (part === 'protein') { mode = 'chain'; V.press(mode); } V.paint(); }
    };
  });

  /* ======================================================================= The active site: amylase, empty or with starch */
  Views.add('sitev', function (spec, ctx) {
    var W = 560, H = 400, yaw = -.25, pitch = .2, mode = 'with', s = 42, sugBox = null, pin = null, CX = 372;   /* the real amylase on the right; the simple model's box at the lower left */
    var scene = {
      W: W, H: H, tick: function () {},
      draw: function (c) {
        D.frame(c, 0, 0, W, H, 16, function () {
          D.ground(c, 0, 0, W, H);
          var A = E.amy(), e = scene.ext || 0, view = { yaw: yaw, pitch: pitch }, sz = s * (1 + Math.min(.2, e / 300));
          if (!A) return;
          var Z = E.paintSurf(c, A.M, CX, H / 2 + 14, sz, view, E.amyBase(A, 1));
          var rs = mode === 'with' ? E.drawRings(c, CX, H / 2 + 14, sz, view, Z) : null;
          sugBox = rs ? E.boxOf(rs.map(function (r) { return [r.x, r.y]; }), 4) : null;
          /* the pin of "active site": a point of the site the reader can see, far from the rings, so its line never ends on the substrate */
          pin = E.sitePin(A, Z, CX, H / 2 + 14, sz, view, rs || []);
          title(c, 'amylase, an enzyme', W, e);
          E.simpleFit(c, 10, 140, mode === 'with' ? 12 : 0, false);   /* above the Drag to turn chip */
        });
      },
      labels: function () {
        var it = [];
        if (pin) it.push({ id: 'site', text: 'active site', x: pin.x, y: pin.y, side: 'B' });
        if (sugBox) it.push({ id: 'sub', text: 'substrate: part of a starch chain', x: sugBox.cx, y: sugBox.y + 4, side: 'T' });
        return it;
      }
    };
    var V = MV({ scene: scene, aria: 'A real amylase molecule with its active site lit. Press With its substrate to see part of a starch chain bound in the active site. Drag to turn it.',
                 barLabel: 'The active site', buttons: [['empty', 'Empty'], ['with', 'With its substrate']], bands: 'TB',
                 onButton: function (id) { mode = id; V.press(id); V.paint(); V.names(); } });
    dragTurn(V, function (dx, dy) { yaw += dx; pitch = Math.max(-1.5, Math.min(1.5, pitch + dy)); V.names(); });
    return {
      el: V.el, tight: V.el.querySelector('.memv__fig'), start: function () { V.start(); V.press(mode); V.paint(); V.names(); }, stop: V.stop,
      say: 'Drag to turn the model',
      credit: 'Human salivary amylase: PDB 1SMD. The rings stand where a sugar chain stands in its active site, measured in PDB 3DHP (Ragunath et al.; the chain measured there is acarbose, a medicine that looks like starch). wwPDB, CC0.',
      focus: function (part) { if (part === 'site') { mode = 'empty'; } else if (part) { mode = 'with'; } V.press(mode); V.paint(); V.names(); }
    };
  });

  /* ======================================================================= Temperature: the pupil chooses it */
  Views.add('tempv', function (spec, ctx) {
    var T = 37, t = 0, sc = null, sched = [];
    function Tof(tt) { var v = 37; sched.forEach(function (q) { if (tt >= q[0]) v = q[1]; }); return v; }
    function fresh() { sched = [[0, T]]; t = 0; sc = E.tempScene(Tof, 23 + Math.floor(Math.random() * 1000)); scene.sc = sc; }
    var scene = {
      W: 560, H: 400, tick: function (d) { t += d; },
      draw: function (c) { sc.draw(c, t); },
      labels: function () { return []; },
      read: function (pill) { var sim = sc.sim(); if (!sim) return; var den = sim.en.every(function (q) { return q.den > .9; }); pill('r', E.tempWords(Tof(t), den)); }
    };
    fresh();
    var V = MV({
      scene: scene, aria: 'Enzyme and substrate molecules in water. Choose a temperature: cold, about 37 °C or hot. Start again gives new enzymes.',
      barLabel: 'The temperature', buttons: [['cold', 'Cold'], ['opt', 'About 37 °C'], ['hot', 'Hot'], ['new', 'Start again', 'memv__btn--again memv__btn--act']], bands: '',
      key: { all: [['amyBeads', 'an enzyme (amylase): its chain of amino acids'], ['siteBeads', 'its active site'], ['glcRing', 'a glucose unit (starch; two joined: maltose)']],
             sets: [['an enzyme (amylase): its chain of amino acids', 'its active site', 'a glucose unit (starch; two joined: maltose)']],
             now: function () { return ['an enzyme (amylase): its chain of amino acids', 'its active site', 'a glucose unit (starch; two joined: maltose)']; } },
      read: [['r', 'Enzyme activity:']],
      onButton: function (id) {
        if (id === 'new') { fresh(); V.press(T === 5 ? 'cold' : T === 37 ? 'opt' : 'hot'); V.paint(); return; }
        T = id === 'cold' ? 5 : id === 'opt' ? 37 : 62; sched.push([t, T]); V.press(id); V.paint();
      }
    });
    return {
      el: V.el, tight: V.el.querySelector('.memv__fig'), start: function () { V.start(); V.press('opt'); V.paint(); }, stop: V.stop,
      credit: 'Each enzyme is the real amylase chain (PDB 1SMD), seen from the front; its active-site amino acids are measured (3DHP). The loosened chains of a denatured enzyme are drawn by the computer. The speeds are drawn larger than the real change.',
      focus: function (part) {
        var want = part === 'cold' ? 'cold' : part === 'hot' || part === 'cooled' ? 'hot' : part ? 'opt' : null;
        if (want) { T = want === 'cold' ? 5 : want === 'opt' ? 37 : 62; sched.push([t, T]); V.press(want); }
        V.paint();
      }
    };
  });

  /* ======================================================================= Specific enzymes: what fits amylase's active site */
  Views.add('specv', function (spec, ctx) {
    var W = 560, H = 400, yaw = -.25, pitch = .2, mode = 'starch', s = 56, amb = 0, t0 = -9, lab = {};
    var scene = {
      W: W, H: H, tick: function (d) { amb += d; },
      draw: function (c) {
        D.frame(c, 0, 0, W, H, 16, function () {
          D.ground(c, 0, 0, W, H);
          var A = E.amy(); if (!A) return;
          var view = { yaw: yaw, pitch: pitch }, cx = 286, cy = 212, Z = E.paintSurf(c, A.M, cx, cy, s, view, E.amyBase(A, 1));
          var R0 = E.rings(), m = R0.cen.reduce(function (a, p) { return [a[0] + p[0] / R0.cen.length, a[1] + p[1] / R0.cen.length, a[2] + p[2] / R0.cen.length]; }, [0, 0, 0]);
          var site = E.project([m], view, cx, cy, s)[0]; lab.site = site;
          /* after a press the molecule comes to the active site: starch slides in and stays; cellulose or a protein meets it,
             bounces back and rests outside, the place it touched marked (Daniel, 28 Nov 2026: show clearly that it does not fit) */
          var u = (L.still && L.still()) || global.__molFreeze ? 9 : amb - t0, D2 = E.cut;   /* with Reduce motion (or frozen for a photograph): the end at once */
          if (mode === 'starch') {
            var k = 1 - D.ease(Math.min(1, Math.max(0, u / 1.6)));
            var rs = E.drawRings(c, cx, cy, s, view, Z, function () { return [4.4 * k, 2.4 * k, 1.6 * k]; });
            lab.w = { pts: rs.map(function (r) { return [r.x, r.y]; }), text: k < .02 ? 'starch: fits' : 'starch' };
          } else {
            var tx = mode === 'cellulose' ? site.x + 14 : site.x - 10, ty = mode === 'cellulose' ? site.y - 34 : site.y - 36;
            var fx = tx + (mode === 'cellulose' ? 230 : -230), fy = ty - 150, dx = (tx - fx) / 274, dy = (ty - fy) / 274;
            var back = u < 1.4 ? 0 : u < 1.7 ? 22 * Math.sin((u - 1.4) / .3 * Math.PI / 2) : u < 2.1 ? 22 - 10 * D.ease((u - 1.7) / .4) : 12;
            var a = D.ease(Math.min(1, Math.max(0, u / 1.4))), x = D.lerp(fx, tx, a) - dx * back, y = D.lerp(fy, ty, a) - dy * back;
            var pts = mode === 'cellulose' ? E.cellulose(c, x, y, -.35, s, 1) : E.protein(c, x, y, .2, s, 1, amb * .8);
            if (u >= 1.4) {   /* where it met the active site: the point of the molecule nearest the site */
              var near = pts.reduce(function (m, p) { return !m || Math.hypot(p[0] - site.x, p[1] - site.y) < Math.hypot(m[0] - site.x, m[1] - site.y) ? p : m; }, null);
              D2.marks(c, [[near[0] + dx * 10, near[1] + dy * 10]], 1);
            }
            lab.w = { pts: pts, text: u >= 2.1 ? (mode === 'cellulose' ? 'cellulose: does\u00A0not\u00A0fit' : 'protein: does\u00A0not\u00A0fit') : mode === 'cellulose' ? 'cellulose' : 'a protein' };
          }
          lab.pin = E.sitePin(A, Z, cx, cy, s, view, lab.w.pts.map(function (p) { return { x: p[0], y: p[1] }; }));
        });
      },
      labels: function () {
        var it = [];
        if (lab.w) { var b = E.boxOf(lab.w.pts, 6); it.push({ id: 'w', text: lab.w.text, x: b.cx, y: b.y, side: 'T' }); }
        if (lab.pin) it.push({ id: 's', text: 'active site of amylase', x: lab.pin.x, y: lab.pin.y, side: 'B' });
        return it;
      }
    };
    var V = MV({ scene: scene, aria: 'A real amylase molecule with its active site lit. Choose starch, cellulose or a protein to see whether it fits the active site. Drag to turn it.',
                 barLabel: 'At the active site', buttons: [['starch', 'Starch'], ['cellulose', 'Cellulose'], ['protein', 'Protein']], bands: 'TB', liveNames: true,
                 onButton: function (id) { mode = id; t0 = amb; V.press(id); V.paint(); V.names(); } });
    dragTurn(V, function (dx, dy) { yaw += dx; pitch = Math.max(-1.5, Math.min(1.5, pitch + dy)); V.names(); });
    return {
      el: V.el, tight: V.el.querySelector('.memv__fig'), start: function () { V.start(); V.press(mode); V.paint(); V.names(); }, stop: V.stop,
      say: 'Drag to turn the model',
      credit: 'Human salivary amylase (PDB 1SMD) and the place of a sugar chain in its active site (PDB 3DHP); wwPDB, CC0. Cellulose and the protein are drawn.',
      focus: function (part) { if (part === 'starch' || part === 'cellulose') mode = part; else if (part === 'each') mode = 'protein'; V.press(mode); V.paint(); V.names(); }
    };
  });

  /* ======================================================================= pH: three enzymes, three optimum pH values */
  Views.add('phv', function (spec, ctx) {
    var W = 560, H = 400, pick = null;
    var scene = {
      W: W, H: H, tick: function () {},
      draw: function (c) {
        D.frame(c, 0, 0, W, H, 16, function () {
          D.ground(c, 0, 0, W, H);
          /* on Practise the three marks are numbered, not named: they are a question (30 Nov 2026) */
          var prac = document.documentElement.getAttribute('data-lab-tab') === 'do';
          E.phScale(c, 40, 500, 290, prac ? E.ENZ_PH.map(function (m, i) { return { id: m.id, ph: m.ph, row: m.row, align: 'center', name: String(i + 1), where: '' }; }) : E.ENZ_PH, prac ? null : pick);
          c.fillStyle = '#EAF2F8'; c.font = '600 15px Inter, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText('Where each enzyme works best: its optimum pH', W / 2, 30);
          c.fillStyle = '#9FB3C6'; c.font = '500 12px Inter, system-ui, sans-serif';
          c.fillText('acidic', 70, 350); c.fillText('neutral', 270, 350); c.fillText('alkaline', 470, 350);
        });
      },
      labels: function () { return []; }
    };
    var V = MV({ scene: scene, aria: 'The pH scale from 1 to 14. Pepsin works best at about pH 2 in the stomach, salivary amylase at about pH 6.8 in the mouth, trypsin at about pH 8 in the small intestine.',
                 barLabel: 'The enzyme', buttons: [['pepsin', 'Pepsin'], ['amylase', 'Salivary amylase'], ['trypsin', 'Trypsin']], bands: '',
                 onButton: function (id) { pick = pick === id ? null : id; V.press(pick); V.paint(); } });
    V.press(null);   /* each enzyme's button is a switch: a screen reader hears "not pressed" before the first press */
    document.addEventListener('lab:tab', function () { V.paint(); });
    return {
      el: V.el, tight: V.el.querySelector('.memv__fig'), start: function () { V.start(); V.paint(); }, stop: V.stop,
      credit: 'Optimum pH values: pepsin about 2, salivary amylase about 6.8 (as in the Digestion Lab), trypsin about 8.',
      focus: function () { V.paint(); }
    };
  });

  /* ======================================================================= station 7: your evaluation, a page of parts to press
     Each part is drawn empty (lines, no words of the investigation), so that the work stays the pupil's (memory never-do-the-assessment) */
  var SK = {
    weak: '<path d="M2 10H106M2 24H106M2 38H80"/>',
    improve: '<path d="M2 10H106M2 24H92"/><path d="M2 38H60"/>',
    words: '<rect x="2" y="8" width="24" height="14" rx="3"/><rect x="30" y="8" width="24" height="14" rx="3"/><rect x="58" y="8" width="24" height="14" rx="3"/><rect x="86" y="8" width="20" height="14" rx="3"/><path d="M2 36H90"/>'
  };
  var PARTS = [['weak', 'Weaknesses and limitations', 'and how each one affects your results'], ['improve', 'Improvements', 'one for each weakness'], ['words', 'The words of an evaluation', 'accuracy, precision, reliability, validity']];
  Views.add('evalview', function (spec, ctx) {
    var h = L.h, root = h('div', 'rpv'), page = h('div', 'rpv__page'), btns = {};
    PARTS.forEach(function (p, i) {
      var b = h('button', 'rpv__b', '<span class="rpv__n">' + (i + 1) + '</span><span class="rpv__t"><b>' + p[1] + '</b><i>' + p[2] + '</i></span><svg class="rpv__sk" viewBox="0 0 110 48" aria-hidden="true">' + SK[p[0]] + '</svg>');
      b.type = 'button'; b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', function () { ctx.pick(p[0]); });
      btns[p[0]] = b; page.appendChild(b);
    });
    root.appendChild(h('p', 'rpv__h', 'Your evaluation'));
    root.appendChild(page);
    return {
      el: root, say: 'The parts of your evaluation. Press a part to open its card', credit: '',
      labels: { weak: 'Weaknesses and limitations', improve: 'Improvements', words: 'The words of an evaluation' },
      focus: function (part) { Object.keys(btns).forEach(function (k) { btns[k].setAttribute('aria-pressed', k === part ? 'true' : 'false'); }); },
      stop: function () {}
    };
  });
})(window);
