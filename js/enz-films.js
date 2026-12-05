/* ============================================================
   enz-films.js — the Enzymes Lab's step animations.

   Each step's words are in parts with their level: IGCSE lines first; IB lines name their statement of the IB Biology
   guide (2025) in a comment and in the line; Beyond lines are in neither syllabus. Every frame is a pure function of the
   time t (idle motion of free molecules only while a step waits for the reader).

   REAL ENZYMES (js/data/amylase.js, js/data/enz3d.js; wwPDB, CC0): human salivary amylase (1SMD), the estate's own molecule,
   with the sugar chain that 3DHP shows bound in its active site, laid onto it by its alpha carbons (0.46 Å); human catalase
   (1DGB); human glucokinase open (1V4T) and closed round glucose (1V4S). Their shapes are measured; where a film moves a
   real molecule between two measured shapes, or loosens one that is denatured, the words under the i say what is drawn.
   TRUE SIZES: one scale in each picture (nm to pixels, written beside each scene); a molecule is never enlarged to keep it
   in view. An enzyme is never used up: it is on the picture before the reaction and is the same molecule after it.
   ============================================================ */
(function (global) {
  'use strict';
  var L = global.CircLearn, K = global.WKit, D = global.MolDraw, Film = global.MolFilm;
  if (!L || !K || !D || !Film) return;
  var seg = D.seg, ease = D.ease, lerp = D.lerp, clamp = D.clamp, C = D.C, TAU = D.TAU;

  function scene(W, H, o) {
    var amb = 0;
    return {
      W: W, H: H, seek: function () {}, to: function () {}, idle: function (d) { amb += d; },
      draw: function (c, t) { D.frame(c, 0, 0, W, H, 16, function () { D.ground(c, 0, 0, W, H); o.draw(c, t, amb); D.setLight(false); }); },
      labels: o.labels, read: o.read
    };
  }
  function boxOf(pts, pad) {
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    pts.forEach(function (p) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); });
    return { x: x0 - pad, y: y0 - pad, w: x1 - x0 + 2 * pad, h: y1 - y0 + 2 * pad, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
  }
  function drawBox(c, b, alpha, col) {
    if (alpha <= 0) return;
    c.strokeStyle = D.rgba(col || '#FFE9B3', .8 * alpha); c.lineWidth = 1.7; c.setLineDash([6, 5]);
    D.rr(c, b.x, b.y, b.w, b.h, 14); c.stroke(); c.setLineDash([]);
  }
  function project(P, view, cx, cy, s) {
    return P.map(function (p) { var q = D.turn(p, view.yaw || 0, view.pitch || 0, 0); return { x: cx + q[0] * s, y: cy - q[1] * s, z: q[2] }; });
  }
  function rng(seed) { return D.rng(seed); }

  /* ======================================================================= the measured molecules
     Each set is 16 bits over its own box (tools/enzyme-models.py q16). A surface: its points, its triangles, how shut in each
     point is (a groove is darker), and for catalase which chain each point belongs to. */
  function unq(o) {
    var b = global.atob(o.d), n = b.length / 2, f = [];
    for (var i = 0; i < n; i++) { var k = i % 3; f.push(o.lo[k] + (o.hi[k] - o.lo[k]) * (b.charCodeAt(2 * i) | (b.charCodeAt(2 * i + 1) << 8)) / 65535); }
    return f;
  }
  function triples(f) { var out = []; for (var i = 0; i < f.length; i += 3) out.push([f[i], f[i + 1], f[i + 2]]); return out; }
  function bytes(b64) { var s = global.atob(b64), a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; }
  function meanOf(P) { var m = [0, 0, 0]; P.forEach(function (p) { m[0] += p[0]; m[1] += p[1]; m[2] += p[2]; }); return m.map(function (q) { return q / P.length; }); }
  function minus(P, m) { return P.map(function (p) { return [p[0] - m[0], p[1] - m[1], p[2] - m[2]]; }); }
  function surfModel(S, m) {
    var v = triples(unq(S.v)), ib = global.atob(S.i), tri = [];
    for (var i = 0; i < ib.length / 2; i += 3) tri.push([0, 1, 2].map(function (q) { return ib.charCodeAt(2 * (i + q)) | (ib.charCodeAt(2 * (i + q) + 1) << 8); }));
    m = m || meanOf(v); v = minus(v, m);
    var fn = tri.map(function (t) {
      var a = v[t[0]], b = v[t[1]], d = v[t[2]], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
      var n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(n[0], n[1], n[2]) || 1;
      return [n[0] / l, n[1] / l, n[2] / l];
    });
    var out = 0; tri.forEach(function (t, j) { var c0 = v[t[0]]; out += fn[j][0] * c0[0] + fn[j][1] * c0[1] + fn[j][2] * c0[2]; });
    if (out < 0) fn = fn.map(function (n) { return [-n[0], -n[1], -n[2]]; });
    var vn = v.map(function () { return [0, 0, 0]; });
    tri.forEach(function (t, j) { t.forEach(function (q) { vn[q][0] += fn[j][0]; vn[q][1] += fn[j][1]; vn[q][2] += fn[j][2]; }); });
    vn = vn.map(function (n) { var l = Math.hypot(n[0], n[1], n[2]) || 1; return [n[0] / l, n[1] / l, n[2] / l]; });
    return { v: v, tri: tri, fn: fn, vn: vn, shut: bytes(S.shut), tag: S.tag ? bytes(S.tag) : null, m: m };
  }

  /* amylase: its alpha carbons, its surface, the pocket of its active site (each surface point's closeness to the bound
     sugar, measured), the sugar itself and its three catalytic amino acids, all centred as the Molecules Lab centres it */
  var AMY = null;
  function amy() {
    if (AMY || !global.AMYLASE || !global.ENZ3D) return AMY;
    var A = global.AMYLASE, E = global.ENZ3D, ca = triples(unq(A.ca)), m = meanOf(ca);
    var ORDER = 'ACDEFGHIKLMNPQRSTVWY';
    AMY = {
      n: A.n, ca: minus(ca, m), M: surfModel(A.surf, m), pocket: bytes(E.pocket), seq: A.seq,
      kind: (A.seq || '').split('').map(function (q) { return Math.max(0, ORDER.indexOf(q)); }),
      sug: { p: minus(triples(unq(E.sugar.xyz)), m), el: E.sugar.el, unit: E.sugar.unit, bonds: E.sugar.bonds, units: E.sugar.units },
      cat: { p: minus(triples(unq(E.cat.xyz)), m), seq: E.cat.seq, atom: E.cat.atom }
    };
    AMY.sugMid = meanOf(AMY.sug.p);
    return AMY;
  }
  var CAT = null;
  function catalase() {
    if (CAT || !global.ENZ3D) return CAT;
    var E = global.ENZ3D.cat4, M = surfModel(E.surf);
    CAT = { M: M, haem: minus(E.haem, M.m) };
    return CAT;
  }
  var GK = null;
  function gk() {
    if (GK || !global.ENZ3D) return GK;
    var E = global.ENZ3D.gk, op = triples(unq(E.open)), cl = triples(unq(E.closed)), m = meanOf(cl);
    GK = { n: E.n, dom: E.dom, open: minus(op, m), closed: minus(cl, m), glc: minus(triples(unq(E.glc)), m), glcEl: E.glcEl, glcBonds: E.glcBonds,
           sOpen: surfModel(E.surfOpen, m), sClosed: surfModel(E.surfClosed, m) };
    return GK;
  }

  /* ======================================================================= one way to paint a smooth surface
     The Molecules Lab's: each pixel takes the colour shared smoothly from the corners of its triangle, and the nearest surface
     wins (a depth buffer). base(i) gives each point's own colour; the light and the grooves shade it. Returns the depth buffer,
     so that a small molecule is drawn only where it is in front of the surface (behind() below). */
  var LIGHT = (function () { var l = [-.42, .5, .76], n = Math.hypot(l[0], l[1], l[2]); return [l[0] / n, l[1] / n, l[2] / n]; })();
  var RASTER = null, LAYER = null;
  function onLayer(c, alpha, paint) {
    if (alpha >= 1 || !c.canvas || !c.canvas.ownerDocument) return paint(c);
    if (!LAYER) LAYER = c.canvas.ownerDocument.createElement('canvas');
    if (LAYER.width !== c.canvas.width || LAYER.height !== c.canvas.height) { LAYER.width = c.canvas.width; LAYER.height = c.canvas.height; }
    var g = LAYER.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, LAYER.width, LAYER.height); g.setTransform(c.getTransform());
    var r = paint(g);
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = alpha; c.drawImage(LAYER, 0, 0); c.restore();
    return r;
  }
  function paintSurf(g, M, cx, cy, s, view, base) {
    var P = project(M.v, view, cx, cy, s), fz = M.fn.map(function (n) { return D.turn(n, view.yaw || 0, view.pitch || 0, 0)[2]; });
    var col = M.vn.map(function (n, i) {
      var q = D.turn(n, view.yaw || 0, view.pitch || 0, 0), lam = Math.max(0, q[0] * LIGHT[0] + q[1] * LIGHT[1] + q[2] * LIGHT[2]);
      var hz = Math.max(0, q[2]) * .5 + lam * .5, o = Math.pow(Math.min(1, M.shut[i] / 255 / .15), .7), k = .4 + .66 * lam, sp = Math.pow(hz, 24) * 70, b = base(i);
      return [b[0] * (1 - .32 * o) * k + sp, b[1] * (1 - .42 * o) * k + sp, b[2] * (1 - .5 * o) * k + sp].map(function (x) { return Math.min(255, x); });
    });
    if (!(g.canvas && g.canvas.ownerDocument && g.getTransform)) {
      M.tri.map(function (t, j) { return { t: t, j: j, z: (P[t[0]].z + P[t[1]].z + P[t[2]].z) / 3 }; }).filter(function (q) { return fz[q.j] > 0; })
        .sort(function (a, b) { return a.z - b.z; }).forEach(function (q) {
          var cl = col[q.t[0]], a = P[q.t[0]], b = P[q.t[1]], d = P[q.t[2]];
          g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(d.x, d.y); g.closePath(); g.fillStyle = 'rgb(' + cl.map(Math.round).join(',') + ')'; g.fill();
        });
      return null;
    }
    var m = g.getTransform(), ss = Math.hypot(m.a, m.b) < 1.5 ? 2 : 1, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    var Q = P.map(function (p) { var x = (m.a * p.x + m.c * p.y + m.e) * ss, y = (m.b * p.x + m.d * p.y + m.f) * ss; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); return [x, y, p.z]; });
    x0 = Math.floor(x0) - 1; y0 = Math.floor(y0) - 1;
    var w = Math.ceil(x1) - x0 + 2, h = Math.ceil(y1) - y0 + 2;
    if (!RASTER) RASTER = g.canvas.ownerDocument.createElement('canvas');
    if (RASTER.width !== w || RASTER.height !== h) { RASTER.width = w; RASTER.height = h; }
    var rc = RASTER.getContext('2d'), img = rc.createImageData(w, h), px = img.data, zb = new Float32Array(w * h).fill(-1e9);
    M.tri.forEach(function (t, j) {
      if (fz[j] <= 0) return;
      var a = Q[t[0]], b = Q[t[1]], c = Q[t[2]], ca = col[t[0]], cb = col[t[1]], cc = col[t[2]];
      var bx0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]) - x0)), bx1 = Math.min(w - 1, Math.ceil(Math.max(a[0], b[0], c[0]) - x0));
      var by0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]) - y0)), by1 = Math.min(h - 1, Math.ceil(Math.max(a[1], b[1], c[1]) - y0));
      var den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]); if (!den) return;
      for (var y = by0; y <= by1; y++) for (var x = bx0; x <= bx1; x++) {
        var X = x + x0 + .5, Y = y + y0 + .5, l0 = ((b[1] - c[1]) * (X - c[0]) + (c[0] - b[0]) * (Y - c[1])) / den, l1 = ((c[1] - a[1]) * (X - c[0]) + (a[0] - c[0]) * (Y - c[1])) / den, l2 = 1 - l0 - l1;
        if (l0 < -.001 || l1 < -.001 || l2 < -.001) continue;
        var z = l0 * a[2] + l1 * b[2] + l2 * c[2], k = y * w + x;
        if (z <= zb[k]) continue;
        zb[k] = z; k *= 4;
        px[k] = l0 * ca[0] + l1 * cb[0] + l2 * cc[0]; px[k + 1] = l0 * ca[1] + l1 * cb[1] + l2 * cc[1]; px[k + 2] = l0 * ca[2] + l1 * cb[2] + l2 * cc[2]; px[k + 3] = 255;
      }
    });
    rc.putImageData(img, 0, 0);
    g.save(); g.setTransform(1 / ss, 0, 0, 1 / ss, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(RASTER, x0, y0); g.restore();
    return { zb: zb, w: w, h: h, x0: x0, y0: y0, ss: ss, m: m };
  }
  /* is a point (model units x, y at depth z, in the surface's own depth units) hidden behind the painted surface? */
  function behind(Z, x, y, z) {
    if (!Z) return false;
    var X = Math.floor((Z.m.a * x + Z.m.c * y + Z.m.e) * Z.ss - Z.x0), Y = Math.floor((Z.m.b * x + Z.m.d * y + Z.m.f) * Z.ss - Z.y0);
    if (X < 0 || Y < 0 || X >= Z.w || Y >= Z.h) return false;
    var zz = Z.zb[Y * Z.w + X];
    return zz > -1e8 && z < zz - .02;
  }

  /* the colours: amylase keeps the Molecules Lab's and the Y7 game's gold; its active site is lit in teal; catalase is blue,
     each of its four chains a shade of its own; glucokinase's large part blue-grey, its moving part violet-free plum */
  var AMY_COL = [226, 162, 66], SITE_COL = [72, 214, 196], CAT_COLS = [[96, 156, 232], [120, 176, 240], [84, 140, 214], [134, 186, 244]];
  function amyBase(A, siteK) {
    return function (i) {
      var p = siteK > 0 && A.pocket[i] > 128 ? siteK : 0;   /* the site's own outline, with an edge: never a soft spot */
      return [lerp(AMY_COL[0], SITE_COL[0], p), lerp(AMY_COL[1], SITE_COL[1], p), lerp(AMY_COL[2], SITE_COL[2], p)];
    };
  }
  global.EnzDraw = { amy: amy, catalase: catalase, gk: gk, paintSurf: paintSurf, onLayer: onLayer, behind: behind, project: project,
                     amyBase: amyBase, AMY_COL: AMY_COL, SITE_COL: SITE_COL, CAT_COLS: CAT_COLS, boxOf: boxOf };

  /* ======================================================================= small molecules, at their true size
     s: pixels to one nanometre. Bond lengths (nm): O–O 0.147 and O–H 0.095 in hydrogen peroxide; O–H 0.096 at 104.5° in
     water; O=O 0.121 in oxygen. The balls are drawn at 0.9 of each atom's van der Waals radius (O 0.152, H 0.12 nm). */
  function rot2(x, y, a) { return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]; }
  function atomsOf(kind) {
    if (kind === 'h2o2') return [['O', -.0735, 0], ['O', .0735, 0], ['H', -.1, .09], ['H', .1, -.09]];
    if (kind === 'water') { var a = 104.5 / 2 * Math.PI / 180; return [['O', 0, 0], ['H', -.096 * Math.sin(a), .096 * Math.cos(a)], ['H', .096 * Math.sin(a), .096 * Math.cos(a)]]; }
    return [['O', -.0605, 0], ['O', .0605, 0]];
  }
  function small(c, kind, x, y, ang, s, alpha) {
    var A = atomsOf(kind);
    if (alpha != null && alpha <= 0) return;
    c.globalAlpha = alpha == null ? 1 : alpha;
    A.slice().sort(function (p, q) { return (p[0] === 'H') - (q[0] === 'H'); }).reverse().forEach(function (a) {
      var q = rot2(a[1], a[2], ang);
      D.ball(c, x + q[0] * s, y + q[1] * s, (a[0] === 'O' ? .152 : .12) * .9 * s, C[a[0]]);
    });
    c.globalAlpha = 1;
  }

  /* ======================================================================= 1. What a catalyst does (station 1)
     Hydrogen peroxide in water: alone it breaks down very slowly; with catalase, fast. Catalase is the real molecule (1DGB),
     at one scale with the small molecules: 24 px to 1 nm. Two hydrogen peroxide molecules give two water molecules and one
     oxygen molecule (2 H₂O₂ → 2 H₂O + O₂): catalase takes them one after the other at its active site (in reality deep
     inside, at a haem group, along a narrow channel: the molecules enter at the surface over it and are not drawn inside). */
  L.add('catfilm', Film({
    title: 'What a catalyst does',
    aria: 'Hydrogen peroxide molecules move at random in water. Without a catalyst, two of them rarely react to give two water molecules and one oxygen molecule. A real catalase molecule arrives: hydrogen peroxide molecules enter it in twos, and water and oxygen leave it, many times a second. At the end no hydrogen peroxide is left, and the catalase molecule is still there, unchanged.',
    key: [['h2o2', 'hydrogen peroxide (H₂O₂)'], ['water', 'water (H₂O)'], ['oxygen', 'oxygen (O₂)'], ['catSurf', 'catalase', [1, 2, 3]]],
    M: [0, 5.5, 13, 17.5, 21],
    notes: [['True sizes: catalase is about 10 nm across, a hydrogen peroxide molecule about 0.3 nm. In step 3 the box shows one reaction 3.5 times larger.']],
    /* IB lines: step 2 C1.1.1 (SL and HL), step 3 C1.1.10 (SL and HL) */
    steps: [
      { t: 0, still: 5.2, h: 'Without a catalyst', p: [['ig', 'Hydrogen peroxide (H₂O₂) breaks down to **water** (H₂O) and **oxygen** (O₂), but very slowly.', 'card'], ['bey', 'Cells make **hydrogen peroxide** in their metabolism. It is **toxic**, so cells must remove it quickly.']] },
      { t: 5.5, still: 12.8, h: 'With a catalyst', p: [['ig', 'With **catalase**, an enzyme made by living cells, the same reaction happens much faster: its **rate** increases.', 'card'], ['ib', '**Faster reactions** let a cell make what it needs, and remove what is harmful, as fast as it needs to: this is the **benefit of enzymes** in cells.']] },
      { t: 13, still: 17.2, h: 'One reaction', p: [['ig', 'Two hydrogen peroxide molecules enter catalase. Two water molecules and one oxygen molecule leave it.'], ['ib', 'Energy is needed to break bonds in the substrate: the **activation energy**. Energy is released when the bonds of the products form. An enzyme lowers the activation energy, so the reaction happens faster.'], ['bey', 'One catalase molecule breaks down about **40 million** hydrogen peroxide molecules every second: one of the fastest of all enzymes.']] },
      { t: 17.5, still: 21, h: 'Not changed', p: [['ig', 'At the end, the catalase molecule is still there, unchanged. It can be used again.', 'card']] }
    ],
    make: function () {
      var W = 560, H = 400, s = 24, R = rng(31), N = 24;
      var view = { yaw: .5, pitch: .25 }, home = [392, 210];
      var CA = catalase();
      /* the entrances: on the face towards the reader, the surface point in front of each haem group seen from here */
      var ent = [];
      if (CA) {
        var Pv = project(CA.M.v, view, home[0], home[1], s), Ph = project(CA.haem, view, home[0], home[1], s);
        Ph.forEach(function (h0) {
          var best = -1, bz = -1e9;
          Pv.forEach(function (p, i) { if (Math.hypot(p.x - h0.x, p.y - h0.y) < 14 && p.z > bz) { bz = p.z; best = i; } });
          if (best >= 0 && bz > 0) ent.push([Pv[best].x - home[0], Pv[best].y - home[1]]);
        });
        ent.sort(function (a, b) { return a[0] - b[0]; });   /* the two on the side the molecules come from */
        ent = ent.slice(0, 2);
      }
      if (ent.length < 2) ent = [[-60, -40], [-50, 50]];
      /* each hydrogen peroxide molecule: where it drifts, and (paired) when it reacts */
      var mol = [];
      for (var i = 0; i < N; i++) mol.push({ x: 30 + R() * 230, y: 30 + R() * (H - 60), a: R() * TAU, ph: R() * TAU, sp: .5 + R() * .5 });
      mol[23].x = 150; mol[23].y = 58;   /* the one that is named: near the top, so its name's line is short */
      mol[0].x = 70; mol[0].y = 62; mol[1].x = 112; mol[1].y = 74;   /* the pair that reacts without a catalyst: near the top too */
      var pairs = [];
      pairs.push({ i: 0, j: 1, t: 3.0, spont: true });
      for (var k = 1; k < 11; k++) pairs.push({ i: 2 * k, j: 2 * k + 1, t: 7.3 + (k - 1) * .55, e: k % 2 });
      pairs.push({ i: 22, j: 23, t: 14.4, e: 0, slow: true });
      function catAt(t) { var u = ease(seg(t, 5.5, 7.2)); return [lerp(W + 150, home[0], u), home[1]]; }
      function drift(m, t, amb) { var T = t + amb; return [m.x + 11 * Math.sin(T * .55 * m.sp + m.ph), m.y + 9 * Math.cos(T * .47 * m.sp + 1.7 * m.ph)]; }
      function pairOf(i) { for (var q = 0; q < pairs.length; q++) if (pairs[q].i === i || pairs[q].j === i) return pairs[q]; return null; }
      /* where molecule i is at time t, and how much of it is drawn (it disappears into the entrance) */
      function where(i, t, amb) {
        var m = mol[i], p = pairOf(i), d = drift(m, t, amb), second = p && p.j === i;
        if (!p) return { x: d[0], y: d[1], a: 1 };
        if (p.spont) {
          var mid = [(drift(mol[p.i], p.t - 1.6, 0)[0] + drift(mol[p.j], p.t - 1.6, 0)[0]) / 2, (drift(mol[p.i], p.t - 1.6, 0)[1] + drift(mol[p.j], p.t - 1.6, 0)[1]) / 2];
          var u = ease(seg(t, p.t - 1.6, p.t)), toward = [mid[0] + (second ? 4 : -4), mid[1]];
          if (t >= p.t) return { x: toward[0], y: toward[1], a: 0 };
          return { x: lerp(d[0], toward[0], u), y: lerp(d[1], toward[1], u), a: 1 };
        }
        var c0 = catAt(p.t), e = ent[p.e], arrive = p.t + (second ? (p.slow ? .9 : .22) : 0), leave = arrive - (p.slow ? 2.2 : 1.4);
        var tx = c0[0] + e[0], ty = c0[1] + e[1];
        if (t < leave) return { x: d[0], y: d[1], a: 1 };
        var u2 = ease(seg(t, leave, arrive)), d0 = drift(m, leave, amb);
        return { x: lerp(d0[0], tx, u2), y: lerp(d0[1], ty, u2), a: 1 - seg(t, arrive - .1, arrive + .05) };
      }
      /* the products of a pair: two water molecules and one oxygen molecule, from the moment the second molecule has reacted */
      function products(p, t, amb) {
        if (!p) return [];
        var t0 = p.spont ? p.t : p.t + (p.slow ? .9 : .22) + .25;
        if (t < t0) return [];
        var o = p.spont ? where(p.i, p.t - .01, 0) : (function () { var c0 = catAt(p.t), e = ent[p.e]; return { x: c0[0] + e[0], y: c0[1] + e[1] }; })();
        var out = [], fan = [-.38, .38, 0], away = p.spont ? 0 : Math.atan2(ent[p.e][1], ent[p.e][0]);
        ['water', 'water', 'oxygen'].forEach(function (kind, q) {
          /* a pair alone: the three spread downwards, into the water; at catalase: outwards from its centre, off its face. They spread
             fast, then slowly, and stay inside the frame */
          var dir = p.spont ? [.55, 2.55, 1.55][q] : away + fan[q] + (p.i % 4) * .06, T = t + amb, dt = T - t0;
          var r = 14 + (p.spont ? 46 : 70) * (1 - Math.exp(-(t - t0) * 1.4)) + (p.spont ? 24 : 40) * (1 - Math.exp(-dt * .15));
          var x = o.x + Math.cos(dir) * r + 6 * Math.sin(T * .6 + q + p.i), y = o.y + Math.sin(dir) * r + 6 * Math.cos(T * .5 + q * 2 + p.i);
          out.push({ kind: kind, x: Math.max(16, Math.min(W - 16, x)), y: Math.max(16, Math.min(H - 16, y)), a: seg(t, t0, t0 + .15), ang: T * .3 + q });
        });
        return out;
      }
      /* step 3's box: one reaction at one entrance of catalase, 3.5 times larger (drawn, at the molecules' true shapes): two hydrogen
         peroxide molecules go in, two water molecules and one oxygen molecule come out. A line joins it to the entrance it shows */
      function inset(c, t, a, at) {
        var bx = 22, by = 236, bw = 244, bh = 152, z = s * 3.5, cx = bx + bw - 44, cy = by + bh / 2 + 6;
        c.save(); c.globalAlpha = a;
        c.strokeStyle = 'rgba(255,233,179,.75)'; c.lineWidth = 1.6; c.setLineDash([5, 4]);
        c.beginPath(); c.moveTo(bx + bw, by + 18); c.lineTo(at[0], at[1]); c.stroke(); c.setLineDash([]);
        c.fillStyle = 'rgba(24,44,66,.97)'; D.rr(c, bx, by, bw, bh, 12); c.fill(); c.stroke();
        D.rr(c, bx, by, bw, bh, 12); c.save(); c.clip();
        /* the enzyme's surface at the right, with the entrance of the channel to its active site */
        var cc = CAT_COLS[0];
        c.fillStyle = 'rgba(' + cc.join(',') + ',.95)'; c.beginPath(); c.moveTo(cx, by); c.bezierCurveTo(cx - 14, cy - 30, cx - 14, cy + 30, cx, by + bh); c.lineTo(bx + bw, by + bh); c.lineTo(bx + bw, by); c.closePath(); c.fill();
        c.fillStyle = 'rgba(10,22,34,.9)'; c.beginPath(); c.ellipse(cx - 9, cy, 7, 13, 0, 0, TAU); c.fill();
        c.restore();
        var u1 = ease(seg(t, 13.6, 14.6)), u2 = ease(seg(t, 14.8, 15.8)), P = {};
        /* in: two hydrogen peroxide molecules, from the left to the entrance */
        [[bx + 34, cy - 34], [bx + 86, cy - 34]].forEach(function (d, k) {
          var x0 = d[0], y0 = d[1], x1 = cx - 30 - 14 * k, y1 = cy - 8 + 10 * k;
          var x = lerp(x0, x1, u1), y = lerp(y0, y1, u1);
          small(c, 'h2o2', x, y, .5 + k, z, a * (1 - seg(t, 14.5, 14.75))); c.globalAlpha = a;   /* small() leaves the alpha at 1 */
          /* once they have gone in, the two stand again, faint, where they came from: the box then reads as the whole reaction */
          var gh = seg(t, 15.2, 15.7) * .55;
          if (gh > 0) { small(c, 'h2o2', x0, y0, .5 + k, z, a * gh); c.globalAlpha = a; }
          if (k === 0) P.hp = t < 14.6 ? [x, y] : gh > .3 ? [x0, y0] : null;
        });
        c.globalAlpha = a; D.arrow(c, bx + 116, cy - 32, cx - 22, cy - 12, 2.2, 'rgba(214,232,247,.75)');
        /* out: two water molecules and one oxygen molecule, from the entrance down to the left */
        if (t >= 14.75) {
          var outs = [['water', -86, 44], ['water', -134, 44], ['o2', -180, 44]];
          outs.forEach(function (o, k) {
            var x = lerp(cx - 22, cx + o[1], u2), y = lerp(cy + 6, cy + o[2], u2);
            small(c, o[0], x, y, 1.2 + k, z, a * seg(t, 14.75, 14.95)); c.globalAlpha = a;
            if (k === 0) P.w = [x, y]; if (k === 2) P.o = [x, y];
          });
          D.arrow(c, cx - 22, cy + 12, cx - 62, cy + 36, 2.2, 'rgba(214,232,247,.75)');
        }
        c.fillStyle = '#9FB3C6'; c.font = '600 12px Inter, system-ui, sans-serif'; c.textAlign = 'right'; c.textBaseline = 'top';
        c.fillText('3.5 times larger', cx - 30, by + 8);   /* beside the enzyme, clear of the names' lines */
        c.restore();
        return P;
      }
      var lab = {};
      var sc = scene(W, H, {
        draw: function (c, t, amb) {
          var cpos = catAt(t), Z = null;
          if (CA && cpos[0] < W + 140) {
            Z = paintSurf(c, CA.M, cpos[0], cpos[1], s, view, function (i) { return CAT_COLS[CA.M.tag ? CA.M.tag[i] % 4 : 0]; });
          }
          lab.cat = cpos;
          var items = [];
          for (var i = 0; i < N; i++) { var w = where(i, t, amb); if (w.a > 0) items.push({ kind: 'h2o2', x: w.x, y: w.y, ang: mol[i].a + (t + amb) * .4 * mol[i].sp, a: w.a, i: i }); }
          pairs.forEach(function (p, pi) { products(p, t, amb).forEach(function (q) { q.pi = pi; items.push(q); }); });
          items.forEach(function (q) { small(c, q.kind === 'oxygen' ? 'o2' : q.kind, q.x, q.y, q.ang, s, q.a); });
          lab.items = items;
          lab.box = null;
          var bu = seg(t, 13.1, 13.6) * (1 - seg(t, 17.5, 17.9));   /* it stays whole to the end of step 3, while the step waits */
          if (bu > 0 && CA) lab.box = inset(c, t, bu, [cpos[0] + ent[1][0], cpos[1] + ent[1][1]]);
        },
        labels: function (t) {
          var it = [], items = lab.items || [], B = lab.box;
          var hp = items.filter(function (q) { return q.kind === 'h2o2' && q.i === 23 && q.a > .5; })[0];
          if (hp && t < 13) it.push({ id: 'hp', text: 'hydrogen peroxide', x: hp.x, y: hp.y - 5, side: 'T' });
          if (t >= 6.2 && lab.cat) it.push({ id: 'cat', text: t >= 17.5 ? 'catalase, unchanged' : 'catalase, an enzyme', x: lab.cat[0] + 20, y: lab.cat[1] - 100, side: 'T' });
          if (t >= 3.2 && t < 5.5) {   /* the pair that reacted alone: its own water and oxygen, where they are drawn */
            var w0 = items.filter(function (q) { return q.pi === 0 && q.kind === 'water'; })[0], o0 = items.filter(function (q) { return q.pi === 0 && q.kind === 'oxygen'; })[0];
            if (w0) it.push({ id: 'w0', text: 'water', x: w0.x, y: w0.y - 4, side: 'T' });
            if (o0) it.push({ id: 'o0', text: 'oxygen', x: o0.x, y: o0.y - 4, side: 'T' });
          }
          if (B && t < 17.5) {   /* step 3: the names stand on the box's larger molecules */
            if (B.hp) it.push({ id: 'hpb', text: 'hydrogen peroxide', x: B.hp[0], y: B.hp[1] - 9, side: 'T' });
            if (B.o) it.push({ id: 'ob', text: 'oxygen', x: B.o[0], y: B.o[1] + 9, side: 'B' });
            if (B.w) it.push({ id: 'wb', text: 'water', x: B.w[0], y: B.w[1] + 9, side: 'B' });
          }
          return it;
        }
      });
      return sc;
    }
  }));

  /* ======================================================================= the substrate as glucose rings
     The chain that 3DHP measures in amylase's active site is acarbose, a medicine that looks like a short starch chain.
     The lab draws it as the Molecules Lab draws starch: each sugar unit one gold ring, at the place and turn the measured
     unit has (its centre; its plane from the unit's own atoms), joined where the units are joined. So the rings stand
     where a starch chain stands in the real enzyme, and no atom of the medicine is passed off as starch. */
  var RINGS = null;
  function rings() {
    var A = amy(); if (!A) return null; if (RINGS) return RINGS;
    var U = A.sug.units.length, cen = [], nrm = [], ax = [];
    for (var u = 0; u < U; u++) {
      var P = A.sug.p.filter(function (p, i) { return A.sug.unit[i] === u; }), m = meanOf(P);
      /* the plane: the covariance's smallest axis (power iteration on the inverse is not needed: three axes by Jacobi) */
      var cv = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
      P.forEach(function (p) { var d = [p[0] - m[0], p[1] - m[1], p[2] - m[2]]; for (var i = 0; i < 3; i++) for (var j = 0; j < 3; j++) cv[i][j] += d[i] * d[j]; });
      var E3 = jacobi(cv), order = [0, 1, 2].sort(function (i, j) { return E3.val[i] - E3.val[j]; });
      cen.push(m); nrm.push(E3.vec[order[0]]); ax.push(E3.vec[order[2]]);
    }
    var links = [];
    A.sug.bonds.forEach(function (b) { var u = A.sug.unit[b[0]], v = A.sug.unit[b[1]]; if (u !== v && !links.some(function (l) { return (l[0] === u && l[1] === v) || (l[0] === v && l[1] === u); })) links.push([u, v]); });
    /* the bond the enzyme breaks: of the links, the one nearest the three catalytic amino acids' acid groups */
    var site = meanOf(A.cat.p.filter(function (p, i) { return /^O[DE]/.test(A.cat.atom[i]); })), cut = 0, best = 1e9;
    links.forEach(function (l, k) { var a = cen[l[0]], b = cen[l[1]], mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], d = Math.hypot(mid[0] - site[0], mid[1] - site[1], mid[2] - site[2]); if (d < best) { best = d; cut = k; } });
    /* the two pieces once that link is broken */
    var piece = cen.map(function () { return -1; }), stack = [links[cut][0]];
    piece[links[cut][0]] = 0;
    while (stack.length) { var x = stack.pop(); links.forEach(function (l, k) { if (k === cut) return; var y = l[0] === x ? l[1] : l[1] === x ? l[0] : -1; if (y >= 0 && piece[y] < 0) { piece[y] = 0; stack.push(y); } }); }
    piece = piece.map(function (q) { return q < 0 ? 1 : 0; });
    return (RINGS = { cen: cen, nrm: nrm, ax: ax, links: links, cut: cut, piece: piece, site: site });
  }
  function jacobi(S) {
    var a = S.map(function (r) { return r.slice(); }), v = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    for (var sweep = 0; sweep < 30; sweep++) {
      for (var p = 0; p < 2; p++) for (var q = p + 1; q < 3; q++) {
        if (Math.abs(a[p][q]) < 1e-12) continue;
        var th = (a[q][q] - a[p][p]) / (2 * a[p][q]), t = (th >= 0 ? 1 : -1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), sn = t * c;
        for (var k = 0; k < 3; k++) { var akp = a[k][p], akq = a[k][q]; a[k][p] = c * akp - sn * akq; a[k][q] = sn * akp + c * akq; }
        for (k = 0; k < 3; k++) { var apk = a[p][k], aqk = a[q][k]; a[p][k] = c * apk - sn * aqk; a[q][k] = sn * apk + c * aqk; }
        for (k = 0; k < 3; k++) { var vkp = v[k][p], vkq = v[k][q]; v[k][p] = c * vkp - sn * vkq; v[k][q] = sn * vkp + c * vkq; }
      }
    }
    return { val: [a[0][0], a[1][1], a[2][2]], vec: [0, 1, 2].map(function (i) { return [v[0][i], v[1][i], v[2][i]]; }) };
  }
  /* draw the rings: shift(u) moves unit u (view frame: x right, y up, z towards the reader, nm) */
  function drawRings(c, cx, cy, s, view, Z, shift, alpha) {
    var R = rings(); if (!R) return [];
    var out = [], items = [], rr = .26;
    var proj = function (p) { return project([p], view, cx, cy, s)[0]; };
    R.cen.forEach(function (m, u) {
      var n = R.nrm[u], a0 = R.ax[u], b0 = [n[1] * a0[2] - n[2] * a0[1], n[2] * a0[0] - n[0] * a0[2], n[0] * a0[1] - n[1] * a0[0]], sh = shift ? shift(u) : [0, 0, 0];
      var pts = [];
      for (var k = 0; k < 6; k++) { var th = k / 6 * TAU, q = proj([m[0] + rr * (Math.cos(th) * a0[0] + Math.sin(th) * b0[0]), m[1] + rr * (Math.cos(th) * a0[1] + Math.sin(th) * b0[1]), m[2] + rr * (Math.cos(th) * a0[2] + Math.sin(th) * b0[2])]); pts.push({ x: q.x + sh[0] * s, y: q.y - sh[1] * s, z: q.z + sh[2] }); }
      var cq = proj(m), cz = cq.z + sh[2], cxp = cq.x + sh[0] * s, cyp = cq.y - sh[1] * s;
      out.push({ x: cxp, y: cyp, z: cz, u: u });
      items.push({ z: cz, f: function () {
        var hidden = E_behind(Z, cxp, cyp, cz);
        c.globalAlpha = (alpha == null ? 1 : alpha) * (hidden ? .5 : 1);
        c.beginPath(); pts.forEach(function (p, k) { if (k) c.lineTo(p.x, p.y); else c.moveTo(p.x, p.y); }); c.closePath();
        c.fillStyle = D.rgba(C.sugar, .95); c.fill(); c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 2.6; c.stroke(); c.strokeStyle = C.sugarLo; c.lineWidth = 1.2; c.stroke();
        c.globalAlpha = 1;
      } });
    });
    R.links.forEach(function (l, k) {
      if (shift && shift.broken && k === R.cut) return;
      var a = out[l[0]], b = out[l[1]];
      items.push({ z: (a.z + b.z) / 2 - .05, f: function () {
        c.globalAlpha = alpha == null ? 1 : alpha;
        c.strokeStyle = C.sugarLo; c.lineWidth = Math.max(2, .07 * s); c.lineCap = 'round'; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
        c.globalAlpha = 1;
      } });
    });
    items.sort(function (p, q) { return p.z - q.z; }).forEach(function (it) { it.f(); });
    return out;
  }
  function E_behind(Z, x, y, z) { return behind(Z, x, y, z); }
  global.EnzDraw.rings = rings; global.EnzDraw.drawRings = drawRings;

  /* a sugar of n glucose units drawn face-on (each unit one gold ring, as drawRings draws them), centred at x, y, its row turned
     by ang; returns its box. Used when a piece of the chain leaves the active site */
  function flatSugar(c, x, y, n, ang, s, alpha) {
    var r = .26 * s, d = .62 * s, pts = [];
    for (var i = 0; i < n; i++) pts.push([x + Math.cos(ang) * (i - (n - 1) / 2) * d, y + Math.sin(ang) * (i - (n - 1) / 2) * d]);
    c.save(); c.globalAlpha = alpha;
    c.strokeStyle = C.sugarLo; c.lineWidth = Math.max(2, .07 * s); c.lineCap = 'round';
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); c.lineTo(pts[n - 1][0], pts[n - 1][1]); c.stroke();
    pts.forEach(function (p, k) {
      c.beginPath();
      for (var j = 0; j < 6; j++) { var th = j / 6 * TAU + ang + k * .5; if (j) c.lineTo(p[0] + r * Math.cos(th), p[1] + r * Math.sin(th)); else c.moveTo(p[0] + r * Math.cos(th), p[1] + r * Math.sin(th)); }
      c.closePath(); c.fillStyle = D.rgba(C.sugar, .95); c.fill(); c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 2.6; c.stroke(); c.strokeStyle = C.sugarLo; c.lineWidth = 1.2; c.stroke();
    });
    c.restore();
    return boxOf(pts, r + 2);
  }
  /* the pin of amylase's active site: of the site's points the reader can see, the one farthest from every ring drawn */
  function sitePin(A, Z, cx, cy, s, view, rs) {
    var P = project(A.M.v, view, cx, cy, s), best = null, bd = -1, front = null, fz = -1e9;
    P.forEach(function (p, i) {
      if (A.pocket[i] <= 200) return;
      if (p.z > fz) { fz = p.z; front = p; }
      if (behind(Z, p.x, p.y, p.z)) return;
      var d = rs.length ? Math.min.apply(null, rs.map(function (r) { return Math.hypot(r.x - p.x, r.y - p.y); })) : 0;
      if (d > bd) { bd = d; best = p; }
    });
    return best || front;
  }
  global.EnzDraw.sitePin = sitePin; global.EnzDraw.flatSugar = flatSugar;

  /* ======================================================================= the simple model: shapes that fit
     Daniel, 28 Nov 2026: "adding a little kind of rectangle that shows a simple animation as the complementary, a square or a
     triangle … that perfectly fits … and also make sure that you highlight very clearly the names of the different stages".
     A box with an enzyme whose active site is a notch, a square beside a triangle, and a substrate of exactly that shape: it
     comes, fits, forms the enzyme-substrate complex, is broken into two products, and the enzyme is left unchanged. The stage's
     name stands at the top of the box. A model: real active sites are not squares, and the box says so. */
  var STAGES = [['1 · enzyme and substrate', 'they move and collide'], ['2 · active site', 'its shape is complementary to the substrate'],
                ['3 · enzyme–substrate complex', 'the substrate fits the active site'], ['4 · products', 'the substrate is broken down into two products'],
                ['5 · enzyme unchanged', 'its active site is free again']];
  function piece(c, x, y, part, a, glow) {   /* the substrate (part 'both'), or one of its two products ('sq', 'tri'); x, y its top-left */
    c.save(); c.globalAlpha = a;
    c.fillStyle = '#FFC95C'; c.strokeStyle = glow ? '#FFF4C2' : '#B9831C'; c.lineWidth = glow ? 2.4 : 1.6;
    c.beginPath();
    if (part === 'both') { c.moveTo(x, y); c.lineTo(x + 52, y); c.lineTo(x + 38, y + 24); c.lineTo(x + 24, y); c.lineTo(x + 24, y + 24); c.lineTo(x, y + 24); c.closePath(); }
    else if (part === 'sq') { c.rect(x, y, 24, 24); }
    else { c.moveTo(x + 24, y); c.lineTo(x + 52, y); c.lineTo(x + 38, y + 24); c.closePath(); }
    c.fill(); c.stroke(); c.restore();
  }
  function simpleFit(c, bx, by, t, live) {
    /* bx, by: the box's top-left (190 x 176). t on the actfilm's clock; live false: the picture's two states (t 0 empty, t 12 fitted) */
    var bw = 190, bh = 182, nx = bx + 69, top = by + 120, hov = by + 84, k;
    c.save();
    c.fillStyle = 'rgba(10,22,34,.92)'; D.rr(c, bx, by, bw, bh, 12); c.fill(); c.strokeStyle = 'rgba(255,233,179,.6)'; c.lineWidth = 1.4; c.stroke();
    var st = live ? (t < 6 ? 0 : t < 10 ? 1 : t < 14 ? 2 : t < 19.5 ? 3 : 4) : (t < 6 ? 1 : 2), S = STAGES[st];
    var quiet = !live && document.documentElement.getAttribute('data-lab-tab') === 'do';   /* on Practise the still's words would answer its questions (30 Nov 2026) */
    c.fillStyle = '#FFE9B3'; c.font = '700 13.5px Inter, system-ui, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'top';
    var two = c.measureText(S[0]).width > bw - 20;   /* a long stage name takes two lines, never past the box */
    if (!quiet) {
      wrap(c, S[0], bx + 10, by + 9, bw - 20, 17);
      c.fillStyle = '#C9D6E4'; c.font = '500 11.5px Inter, system-ui, sans-serif'; wrap(c, S[1], bx + 10, by + (two ? 45 : 28), bw - 20, 14);
    }
    /* the enzyme, its active site a notch: a square beside a triangle */
    c.beginPath(); c.moveTo(bx + 22, top + 42); c.lineTo(bx + 22, top + 8); c.quadraticCurveTo(bx + 22, top, bx + 30, top); c.lineTo(nx, top);
    c.lineTo(nx, top + 24); c.lineTo(nx + 24, top + 24); c.lineTo(nx + 24, top); c.lineTo(nx + 38, top + 24); c.lineTo(nx + 52, top);
    c.lineTo(bx + bw - 30, top); c.quadraticCurveTo(bx + bw - 22, top, bx + bw - 22, top + 8); c.lineTo(bx + bw - 22, top + 42); c.closePath();
    c.fillStyle = '#E2A242'; c.fill(); c.strokeStyle = '#8A520C'; c.lineWidth = 1.6; c.stroke();
    var siteOn = st === 1 || st === 4 ? 1 : .55;
    c.beginPath(); c.moveTo(nx, top); c.lineTo(nx, top + 24); c.lineTo(nx + 24, top + 24); c.lineTo(nx + 24, top); c.lineTo(nx + 38, top + 24); c.lineTo(nx + 52, top);
    c.strokeStyle = 'rgba(72,214,196,' + siteOn + ')'; c.lineWidth = 3.2; c.lineJoin = 'round'; c.stroke();
    c.fillStyle = '#5B3A10'; c.font = '700 12px Inter, system-ui, sans-serif'; c.textBaseline = 'alphabetic'; c.fillText('enzyme', bx + 28, top + 37);
    /* the substrate, and later its two products */
    var lbl = null;
    function boxed() { c.setLineDash([4, 3]); c.strokeStyle = 'rgba(255,233,179,.85)'; c.lineWidth = 1.4; c.strokeRect(bx + 15, top - 6, bw - 30, 52); c.setLineDash([]); }
    if (!live) {
      if (t < 6) { piece(c, nx, hov, 'both', 1); lbl = ['substrate', nx + 26, hov - 5]; }
      else { piece(c, nx, top, 'both', 1, true); boxed(); }
    } else if (t < 16.4) {
      var x, y;
      if (t < 6) { k = ease(seg(t, .3, 5.2)); x = lerp(bx + 128, nx + 34, k) + 4 * Math.sin(t * 3); y = lerp(by + 70, hov, k); }
      else if (t < 10) { k = ease(seg(t, 6.2, 8.6)); x = lerp(nx + 34, nx, k); y = hov; }
      else { k = ease(seg(t, 10, 11.5)); x = nx; y = lerp(hov, top, k); }
      piece(c, x, y, 'both', 1, t >= 11.5);
      if (t >= 12.4) boxed();
      if (t < 10) lbl = ['substrate', x + 26, y - 5];
    } else {
      var u = ease(seg(t, 16.6, 19)), fade = 1 - seg(t, 21.5, 22.5);
      var sx2 = lerp(nx, bx + 16, u), sy2 = lerp(top, hov, u), tx2 = lerp(nx, bx + 118, u), ty2 = lerp(top, hov, u);
      piece(c, sx2, sy2, 'sq', fade); piece(c, tx2, ty2, 'tri', fade);
      if (fade > .5 && u > .5) { c.fillStyle = '#FFE9B3'; c.font = '700 12px Inter, system-ui, sans-serif'; c.textAlign = 'center'; c.fillText('product', sx2 + 12, sy2 - 5); c.fillText('product', tx2 + 38, ty2 - 5); }
      if (t >= 21) { var k2 = ease(seg(t, 21, 24)); piece(c, lerp(bx + 128, nx + 34, k2), lerp(by + 70, hov, k2), 'both', seg(t, 21, 21.4)); }
    }
    if (lbl && !quiet) { c.fillStyle = '#FFE9B3'; c.font = '700 12px Inter, system-ui, sans-serif'; c.textAlign = 'center'; c.fillText(lbl[0], Math.max(bx + 40, Math.min(lbl[1], bx + bw - 40)), lbl[2]); }
    if ((st === 1 || st === 4) && !quiet) { c.fillStyle = '#7FF0E0'; c.font = '700 12px Inter, system-ui, sans-serif'; c.textAlign = 'right'; c.fillText('active site', nx - 4, top - 6); }   /* left of the notch, clear of a substrate above it */
    c.fillStyle = '#9FB3C6'; c.font = '500 11px Inter, system-ui, sans-serif'; c.textAlign = 'right'; c.textBaseline = 'bottom'; c.fillText('a simple model', bx + bw - 8, by + bh - 3);
    c.restore();
  }
  global.EnzDraw.simpleFit = simpleFit;

  /* ======================================================================= 2. How an enzyme works (station 3)
     The real amylase, its active site lit by the measured outline of its pocket, and the substrate's rings arriving, binding,
     being split in two and leaving. One scale: 40 px to 1 nm. The enzyme never moves; only the substrate and water move. */
  L.add('actfilm', Film({
    title: 'How an enzyme works',
    aria: 'A real amylase molecule. A short starch chain moves at random in water and collides with the enzyme. The active site, a groove, is lit: its shape is complementary to the starch. The starch binds in the active site: an enzyme–substrate complex. A water molecule enters, a bond between two glucose units breaks, and two maltose molecules leave. The enzyme is unchanged and its active site is free again.',
    key: [['amySurf', 'amylase, an enzyme'], ['site', 'its active site', [1, 2, 3, 4]], ['glcRing', 'a glucose unit (in starch, or in maltose)'], ['water', 'water (used to break the bond)', [3]]],
    M: [0, 6, 10, 14, 19.5, 24],
    notes: [['The rings stand where acarbose, a medicine shaped like a short starch chain, sits in the real enzyme (PDB 3DHP). True sizes: amylase is about 8 nm across. The box is a simple model of the same steps: real active sites are not squares and triangles.']],
    /* IB lines: step 1 C1.1.6, step 2 C1.1.4, step 3 C1.1.5, step 4 C1.1.3 (all SL and HL) */
    steps: [
      { t: 0, still: 5.8, h: 'Enzyme and substrate', p: [['ig', 'Enzyme and substrate molecules move at random in water, and **collide**.', 'card'], ['ib', '**Movement** is needed for a substrate molecule and an active site to **come together**. Sometimes a large substrate cannot move (a starch grain), and sometimes the enzyme is **fixed in a membrane**: then only the other one moves.']] },
      { t: 6, still: 9.8, h: 'The active site', p: [['ig', 'The **active site** is a small part of the enzyme. Its shape is **complementary** to the **substrate**.', 'card'], ['ib', 'Amylase is a **globular protein**. Its active site is made of only a few of its 496 amino acids: three of them, numbers 197, 233 and 300, catalyse the reaction. They are far apart in the chain; the **folding of the whole chain** brings them together and gives the active site its shape and its properties.']] },
      { t: 10, still: 13.8, h: 'Enzyme–substrate complex', p: [['ig', 'The substrate binds to the active site: an **enzyme–substrate complex** forms.', 'card'], ['ib', 'As the substrate binds, both the substrate and the active site change shape a little, so that they fit closely: **induced fit**. The animation Induced fit, below, shows it in a real enzyme.']] },
      { t: 14, still: 19.3, h: 'Products', p: [['ig', 'The substrate is changed to **products**, which leave the active site. Here a bond in the starch breaks, and two **maltose** molecules leave.', 'card'], ['ib', 'A molecule of water is used to break the bond between two glucose units: **hydrolysis**, a catabolic reaction.'], ['bey', 'Real amylase makes maltose and also other short sugars, such as **maltotriose**. The syllabus answer is maltose.']] },
      { t: 19.5, still: 24, h: 'The enzyme is unchanged', p: [['ig', 'The enzyme is not changed. Its active site is free for the next substrate molecule.', 'card']] }
    ],
    make: function () {
      /* the real amylase on the right, the simple model in a box at the lower left (they show the same steps) */
      var W = 560, H = 400, s = 40, view = { yaw: -.25, pitch: .2 }, cx = 370, cy = 214;
      var R = null, start = [4.6, 2.2, 1.6], away = [[-4.4, 2.6, 1.2], [3.4, -1.8, 1.4]];
      function offAt(t, amb) {
        var u = ease(seg(t, 0, 5.6)) * .86 + ease(seg(t, 9, 12.6)) * .14, T = t + amb, w = (1 - u) * .5;
        return [lerp(start[0], 0, u) + w * Math.sin(T * 1.3), lerp(start[1], 0, u) + w * Math.cos(T * 1.1), lerp(start[2], 0, u)];
      }
      var lab = {};
      return scene(W, H, {
        draw: function (c, t, amb) {
          var A = amy(); if (!A) return; R = rings();
          var siteK = seg(t, 6, 7.6), Z = paintSurf(c, A.M, cx, cy, s, view, amyBase(A, siteK));
          /* the substrate: arriving, bound, split, leaving; then the next one arriving */
          /* step 4: the reader has the words first; the water arrives at 15-16.2 s, the bond breaks at 16.4 s, the maltose leaves 16.6-19.3 s */
          var o = offAt(Math.min(t, 14), amb), broken = t >= 16.4, lv = ease(seg(t, 16.6, 19.3)), flat = seg(t, 16.5, 17.1);
          var shift = function (u) {
            if (!broken) return o;
            var a = away[R.piece[u]], T = t + amb;
            return [a[0] * lv + .12 * lv * Math.sin(T + u), a[1] * lv + .12 * lv * Math.cos(T * 1.2 + u), a[2] * lv];
          };
          shift.broken = broken;
          var rs = t < 24.1 ? drawRings(c, cx, cy, s, view, Z, shift, 1 - flat) : [];
          lab.rs = rs;
          /* each maltose as it leaves turns to face the reader, so its two glucose rings both show (seen edge-on, one maltose
             looked like a single glucose) */
          lab.pieces = null;
          if (flat > 0 && rs.length) {
            lab.pieces = [0, 1].map(function (pc) {
              var q = rs.filter(function (r) { return R.piece[r.u] === pc; });
              var mx = q.reduce(function (a, r) { return a + r.x; }, 0) / q.length, my = q.reduce(function (a, r) { return a + r.y; }, 0) / q.length;
              return flatSugar(c, mx, my, q.length, pc ? .5 : -.4, s, flat);
            });
          }
          lab.next = null;
          if (t >= 20.5) {
            var u2 = ease(seg(t, 20.5, 24)) * .55, T2 = t + amb;
            lab.next = drawRings(c, cx, cy, s, view, Z, function () { return [lerp(start[0], 0, u2) + .4 * Math.sin(T2 * 1.3), lerp(start[1], 0, u2) + .4 * Math.cos(T2), lerp(start[2], 0, u2)]; }, .9);
          }
          /* the water that breaks the bond: it arrives at the bond, and is used in the reaction */
          if (t >= 15 && t < 16.5) {
            var A2 = rings(), a = A2.cen[A2.links[A2.cut][0]], b = A2.cen[A2.links[A2.cut][1]], mid = project([[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]], view, cx, cy, s)[0];
            var k = ease(seg(t, 15, 16.2)), wx = lerp(mid.x - 70, mid.x, k), wy = lerp(mid.y - 60, mid.y, k);
            small(c, 'water', wx, wy, t * .8, s, 1 - seg(t, 16.2, 16.45));
            lab.w = [wx, wy];
          } else lab.w = null;
          /* the enzyme–substrate complex: the two together, outlined while they are bound */
          var cxK = seg(t, 12.4, 13.2) * (1 - seg(t, 16.2, 16.6));
          if (cxK > 0) { var bb = boxOf(project(A.M.v, view, cx, cy, s).map(function (q) { return [q.x, q.y]; }), 8); drawBox(c, bb, cxK); lab.box = bb; } else lab.box = null;
          /* the active site's pin: a point of the site the reader can see, as far as it can be from the rings, so that its
             line never ends on the substrate */
          lab.pin = sitePin(A, Z, cx, cy, s, view, (lab.next || []).concat(rs));
          simpleFit(c, 10, 208, t, true);
        },
        labels: function (t) {
          var it = [], rs = lab.rs || [];
          if (rs.length && t < 12.4) { var b = boxOf(rs.map(function (q) { return [q.x, q.y]; }), 4); it.push({ id: 'sub', text: 'substrate: starch', x: b.cx, y: b.y, side: 'T' }); }
          if (t >= 6.6 && t < 19.5 && lab.pin && !(t >= 12.4 && t < 16.6)) it.push({ id: 'site', text: 'active site', x: lab.pin.x, y: lab.pin.y, side: 'B' });
          if (lab.box) it.push({ id: 'esc', text: 'enzyme–substrate complex', x: lab.box.cx, y: lab.box.y + lab.box.h, side: 'B' });
          if (t >= 17.4 && t < 19.5 && lab.pieces) {
            lab.pieces.forEach(function (bx, pc) { it.push({ id: 'm' + pc, text: 'maltose', x: bx.cx, y: pc ? bx.y + bx.h : bx.y, side: pc ? 'B' : 'T' }); });
          }
          if (t >= 19.5 && lab.pin) it.push({ id: 'free', text: 'the active site, free again', x: lab.pin.x, y: lab.pin.y, side: 'B' });
          if (lab.next && lab.next.length && t >= 21.5) { var nb = boxOf(lab.next.map(function (r) { return [r.x, r.y]; }), 4); it.push({ id: 'next', text: 'the next starch molecule', x: nb.cx, y: nb.y, side: 'T' }); }
          return it;
        }
      });
    }
  }));

  /* ======================================================================= amylase's chain, folded or loosened
     loose(k): k 0 the measured folded chain … 1 the loosest of the five snapshots tools/enzyme-models.py drew (NOT measured:
     a denatured chain has no one shape). Between snapshots each bead moves straight, so a link stays close to 0.38 nm. */
  var LOOSE = null;
  function loose(k) {
    var A = amy(); if (!A || !global.ENZ3D || !global.ENZ3D.loose) return A ? A.ca : null;
    if (!LOOSE) { var m = meanOf(triples(unq(global.AMYLASE.ca))); LOOSE = global.ENZ3D.loose.map(function (q) { return minus(triples(unq(q)), m); }); }
    var f = clamp(k) * (LOOSE.length - 1), i = Math.min(LOOSE.length - 2, Math.floor(f)), u = f - i, a = LOOSE[i], b = LOOSE[i + 1];
    return a.map(function (p, j) { return [lerp(p[0], b[j][0], u), lerp(p[1], b[j][1], u), lerp(p[2], b[j][2], u)]; });
  }
  var SITE_AA = null;
  function siteAA() { if (!SITE_AA && global.ENZ3D) { SITE_AA = {}; (global.ENZ3D.site || []).forEach(function (n) { SITE_AA[n - 1] = true; }); } return SITE_AA || {}; }
  global.EnzDraw.loose = loose; global.EnzDraw.siteAA = siteAA;

  /* ======================================================================= the temperature window (station 5)
     Enzyme and substrate molecules in water. Each enzyme is amylase's real chain, seen from the front, its 21 active-site
     amino acids teal (measured). A substrate is a short starch chain. They move at random; a substrate that meets an active
     site binds only in an effective collision, more often the warmer it is; bound, it is split into maltose, which leaves.
     Above about 45 °C each enzyme's chain loosens (denatured): its teal amino acids drift apart and nothing binds again, also
     when it is cooled. The speeds are drawn larger than the real change, so that the difference can be seen (said under the i).
     A pure function of (time, temperature schedule): the state is played forward from 0 at 30 steps a second. */
  var BODY = {};
  function TempSim(seed) {
    var W = 380, H = 400, NE = 4, NS = 16, R = rng(seed), en = [], su = [], made = [], dt = 1 / 30;
    var homes = [[84, 96], [262, 104], [150, 268], [300, 300]];
    for (var e = 0; e < NE; e++) { var a0 = R() * TAU; en.push({ x: homes[e][0], y: homes[e][1], a: a0, cs: Math.cos(a0), sn: Math.sin(a0), site: siteOffset(a0, 12), ph: R() * TAU, den: 0, busy: 0 }); }
    function newSub(i) {
      var th = R() * TAU, o = { x: 0, y: 0, vx: Math.cos(th), vy: Math.sin(th), a: R() * TAU, spin: (R() - .5) * 1.6, bound: -1, t: 0, gone: false, i: i };
      /* none starts inside an enzyme, or on another starch molecule */
      for (var tr = 0; tr < 60; tr++) {
        o.x = 30 + R() * (W - 60); o.y = 30 + R() * (H - 60);
        if (en.every(function (q) { return Math.hypot(q.x - o.x, q.y - o.y) > 72; }) && su.every(function (q) { return Math.hypot(q.x - o.x, q.y - o.y) > 24; })) break;
      }
      return o;
    }
    for (var k = 0; k < NS; k++) su.push(newSub(k));
    /* what a molecule can hit (Daniel, 29 Nov 2026: a molecule that turns where there is nothing to hit is false): the enzyme's own
       beads, as drawn, and the wall of the window. A starch molecule is three discs along its length; a maltose molecule is one */
    function body(q) {
      var key = q.den < .02 ? 0 : Math.min(20, Math.round(q.den * 20)), list = BODY[key];
      if (!list) { var P = loose(key / 20), S = siteAA(); list = BODY[key] = P ? P.map(function (p0, i0) { var t0 = D.turn(p0, 0, .15, 0); return [t0[0] * 12, t0[1] * 12, !!S[i0]]; }) : []; }
      return list;
    }
    /* the deepest contact of the point (x, y) with the enzyme q: [depth, normal x, normal y] or null */
    function touch(q, x, y, r) {
      var dx = x - q.x, dy = y - q.y;
      if (dx * dx + dy * dy > 112 * 112) return null;
      var lst = body(q), best = null, bd = r;
      for (var j = 0; j < lst.length; j++) {
        var bx = lst[j][0] * q.cs - lst[j][1] * q.sn, by = -(lst[j][0] * q.sn + lst[j][1] * q.cs), ex = dx - bx, ey = dy - by, d = Math.sqrt(ex * ex + ey * ey);
        if (d < bd) { bd = d; best = [r - d, d ? ex / d : 1, d ? ey / d : 0]; }
      }
      return best;
    }
    function bounceOff(q, n) { var v = q.vx * n[1] + q.vy * n[2]; if (v < 0) { q.vx -= 2 * v * n[1]; q.vy -= 2 * v * n[2]; } }
    var time = 0, events = [], refused = [];   /* refused: where a denatured enzyme turned a substrate away (no active site to fit) */
    function speed(T) { return .55 + .5 * clamp((T - 5) / 55); }            /* cold 0.55 … 60 °C 1.05 (drawn larger than the real change) */
    function effective(T) { return clamp(.02 + .98 * Math.pow(clamp((T - 5) / 32), 3)); }   /* the share of meetings that are effective: rises to the optimum */
    function step(T) {
      time += dt;
      var sp = 62 * speed(T);
      en.forEach(function (q) {
        if (T > 45 && q.den < 1) q.den = Math.min(1, q.den + dt / 2.2);   /* the chain loosens over about 2 s, and never folds again */
        q.x += Math.sin(time * .4 + q.ph) * .08 * speed(T); q.y += Math.cos(time * .33 + q.ph) * .08 * speed(T);
      });
      su.forEach(function (q) {
        if (q.gone) return;
        if (q.bound >= 0) {
          q.t += dt;
          if (q.t > 1.2) {                                     /* split: three maltose molecules leave the active site (bound 1.2 s, so it can be seen) */
            var e0 = en[q.bound]; e0.busy = 0; q.gone = true;
            for (var m = 0; m < 3; m++) made.push({ x: e0.x + e0.site[0], y: e0.y + e0.site[1], vx: Math.cos(m * 2.1 + q.i), vy: Math.sin(m * 2.1 + q.i), a: R() * TAU, spin: (R() - .5) * 1.6, age: 0 });
            events.push(time);
          }
          return;
        }
        /* a straight path at one speed, until it hits something: the wall, an enzyme, another starch molecule */
        var n = Math.hypot(q.vx, q.vy) || 1; q.vx /= n; q.vy /= n;
        q.x += q.vx * sp * dt; q.y += q.vy * sp * dt; q.a += q.spin * dt;
        if (q.x < 16 || q.x > W - 16) { q.vx = -q.vx; q.x = Math.max(16, Math.min(W - 16, q.x)); }
        if (q.y < 16 || q.y > H - 16) { q.vy = -q.vy; q.y = Math.max(16, Math.min(H - 16, q.y)); }
        for (var o2 = 0; o2 < su.length; o2++) {
          var w = su[o2]; if (w === q || w.gone || w.bound >= 0 || w.i < q.i) continue;
          var hx = w.x - q.x, hy = w.y - q.y, hd = Math.hypot(hx, hy);
          if (hd < 18 && hd > 0) { var m1 = [0, hx / hd, hy / hd], pu = (18 - hd) / 2; q.x -= m1[1] * pu; q.y -= m1[2] * pu; w.x += m1[1] * pu; w.y += m1[2] * pu; bounceOff(q, [0, -m1[1], -m1[2]]); bounceOff(w, m1); }
        }
        for (var ei = 0; ei < en.length && q.bound < 0; ei++) {
          var e1 = en[ei], hit = null, hx1 = 0, hy1 = 0;
          for (var pt = -1; pt <= 1; pt++) {
            var px1 = q.x + Math.cos(q.a) * 9 * pt, py1 = q.y + Math.sin(q.a) * 9 * pt, tc = touch(e1, px1, py1, 7.5);
            if (tc && (!hit || tc[0] > hit[0])) { hit = tc; hx1 = px1; hy1 = py1; }
          }
          if (!hit) continue;
          var sx = e1.x + e1.site[0], sy = e1.y + e1.site[1];
          /* a meeting at the active site (the place near its teal amino acids): effective, or the substrate bounces off */
          if (Math.hypot(hx1 - sx, hy1 - sy) < 34 && e1.den < .3 && !e1.busy && R() < Math.min(1, effective(T) * 1.0)) { q.bound = ei; e1.busy = 1; q.t = 0; q.x = sx; q.y = sy; break; }
          if (e1.den >= .6 && Math.hypot(hx1 - sx, hy1 - sy) < 50 && !(e1.lastNo > time - 1.6)) { e1.lastNo = time; refused.push({ x: hx1, y: hy1, t: time }); if (refused.length > 40) refused.splice(0, refused.length - 40); }
          q.x += hit[1] * hit[0]; q.y += hit[2] * hit[0]; bounceOff(q, hit);
        }
      });
      made.forEach(function (q) {
        q.age += dt;
        q.x += q.vx * sp * 1.3 * dt; q.y += q.vy * sp * 1.3 * dt; q.a += q.spin * dt;
        if (q.x < 10 || q.x > W - 10) { q.vx = -q.vx; q.x = Math.max(10, Math.min(W - 10, q.x)); }
        if (q.y < 10 || q.y > H - 10) { q.vy = -q.vy; q.y = Math.max(10, Math.min(H - 10, q.y)); }
        /* a product leaves the active site it was made in (1.2 s), and then bounces off what it meets */
        if (q.age > 1.2) en.forEach(function (e2) { var t2 = touch(e2, q.x, q.y, 6); if (t2) { q.x += t2[1] * t2[0]; q.y += t2[2] * t2[0]; bounceOff(q, t2); } });
      });
    }
    return {
      W: W, H: H, en: en, su: su, made: made, refused: refused, step: step, time: function () { return time; },
      rate: function () { var n = 0; events.forEach(function (x) { if (time - x < 4) n++; }); return n; },
      left: function () { return su.filter(function (q) { return !q.gone; }).length; }
    };
  }
  /* where the active site is on an enzyme drawn by drawEnzyme2D (folded), turned by rot: the middle of its teal amino acids */
  function siteOffset(rot, s) {
    var P = loose(0), S = siteAA(), m = [0, 0], n = 0; if (!P) return [0, 0];
    P.forEach(function (p, i) { if (S[i]) { var q = D.turn(p, 0, .15, 0); m[0] += q[0]; m[1] += q[1]; n++; } });
    m = [m[0] / n, m[1] / n];
    var cs = Math.cos(rot), sn = Math.sin(rot);
    return [(m[0] * cs - m[1] * sn) * s, -(m[0] * sn + m[1] * cs) * s];
  }
  /* one enzyme, seen from the front, at k (0 folded … 1 loose): its chain as small beads, the active site's in teal */
  function drawEnzyme2D(c, x, y, s, k, rot) {
    var P = loose(k); if (!P) return;
    var S = siteAA(), cs = Math.cos(rot), sn = Math.sin(rot), items = [];
    P.forEach(function (p, i) { var q = D.turn(p, 0, .15, 0); items.push([x + (q[0] * cs - q[1] * sn) * s, y - (q[0] * sn + q[1] * cs) * s, q[2], i]); });
    items.sort(function (a, b) { return a[2] - b[2]; });
    var r = Math.max(1.6, .2 * s);
    items.forEach(function (q) {
      var site = S[q[3]], f = .7 + .3 * clamp((q[2] + 3) / 6);
      c.fillStyle = site ? 'rgb(' + SITE_COL.map(function (v) { return Math.round(v * f); }).join(',') + ')' : 'rgb(' + AMY_COL.map(function (v) { return Math.round(v * f); }).join(',') + ')';
      c.beginPath(); c.arc(q[0], q[1], r, 0, TAU); c.fill();
    });
  }
  function drawStarch(c, x, y, a, n, s, alpha) {
    c.globalAlpha = alpha == null ? 1 : alpha;
    var d = .5 * s, pts = [];
    for (var i = 0; i < n; i++) { var u = (i - (n - 1) / 2) * d; pts.push([x + Math.cos(a) * u + Math.sin(i * 1.3) * d * .18 * -Math.sin(a), y + Math.sin(a) * u + Math.sin(i * 1.3) * d * .18 * Math.cos(a)]); }
    c.strokeStyle = C.sugarLo; c.lineWidth = Math.max(1.2, .07 * s); c.beginPath(); pts.forEach(function (p, i) { if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }); c.stroke();
    pts.forEach(function (p) {
      var r = .21 * s; c.beginPath(); for (var j = 0; j < 6; j++) { var th = a + j * TAU / 6; if (j) c.lineTo(p[0] + r * 1.12 * Math.cos(th), p[1] + r * 1.12 * Math.sin(th)); else c.moveTo(p[0] + r * 1.12 * Math.cos(th), p[1] + r * 1.12 * Math.sin(th)); }
      c.closePath(); c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = Math.max(1.4, r * .3); c.stroke();
      D.glc(c, p[0], p[1], r, a, alpha);
    });
    c.globalAlpha = 1;
    return pts;
  }
  /* the sketch: enzyme activity against temperature, no numbers (a model, not data); the dot is the window's temperature */
  function activityAt(T) { return T <= 37 ? Math.max(0, .08 + .92 * Math.pow(T / 37, 2)) : Math.max(0, 1 - Math.pow((T - 37) / 15, 1.6)); }
  function sketch(c, x, y, w, h, T, denatured) {
    c.fillStyle = 'rgba(10,22,34,.82)'; D.rr(c, x - 8, y - 8, w + 16, h + 30, 10); c.fill();
    c.strokeStyle = '#C9D6E4'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + h); c.lineTo(x + w, y + h); c.stroke();
    c.strokeStyle = '#FFE9B3'; c.lineWidth = 2; c.beginPath();
    for (var i = 0; i <= 60; i++) { var Ti = i, px = x + Ti / 60 * w, py = y + h - activityAt(Ti) * h * .9; if (i) c.lineTo(px, py); else c.moveTo(px, py); }
    c.stroke();
    var px0 = x + clamp(T / 60) * w, py0 = y + h - (denatured ? 0 : activityAt(T)) * h * .9;
    c.fillStyle = '#FF7468'; c.beginPath(); c.arc(px0, py0, 5, 0, TAU); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 1.4; c.stroke();
    c.fillStyle = '#C9D6E4'; c.font = '600 12px Inter, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'top';
    c.fillText('temperature', x + w / 2, y + h + 5);
    c.save(); c.translate(x - 12, y + h / 2); c.rotate(-Math.PI / 2); c.textBaseline = 'bottom'; c.fillText('enzyme activity', 0, 0); c.restore();
  }
  function thermometer(c, x, y, h, T) {
    var k = clamp(T / 70), top = y + h * (1 - k);
    c.fillStyle = 'rgba(255,255,255,.14)'; D.rr(c, x - 6, y - 6, 12, h + 6, 6); c.fill();
    c.beginPath(); c.arc(x, y + h + 6, 10, 0, TAU); c.fillStyle = '#E94F4F'; c.fill();
    c.fillStyle = '#E94F4F'; c.fillRect(x - 3, top, 6, y + h - top);
  }
  function tempWords(T, den) { return den ? 'denatured: no activity' : T < 15 ? 'slow' : T < 33 ? 'faster' : T <= 42 ? 'fastest: the optimum' : 'being denatured: activity falls'; }
  global.EnzDraw.TempSim = TempSim; global.EnzDraw.drawEnzyme2D = drawEnzyme2D; global.EnzDraw.drawStarch = drawStarch;
  global.EnzDraw.sketch = sketch; global.EnzDraw.thermometer = thermometer; global.EnzDraw.tempWords = tempWords;
  /* a scene for the film and for the station's picture: T(t) the temperature at time t */
  function tempScene(Tof, seed) {
    var W = 560, H = 400, sim = null, simT = -1, amb = 0, lastT = 0;
    function to(t) {
      var target = t + amb;
      if (!sim || target < simT - 1e-6) { sim = TempSim(seed || 7); simT = 0; }
      while (simT + 1 / 30 <= target + 1e-9) { simT += 1 / 30; sim.step(Tof(Math.min(simT, t))); }
    }
    return {
      W: W, H: H, sim: function () { return sim; },
      seek: function (t) { to(t); }, to: function (t) { lastT = t; to(t); }, idle: function (d) { amb += d; to(lastT); },
      draw: function (c, t) {
        lastT = t; to(t);
        D.frame(c, 0, 0, W, H, 16, function () {
          D.ground(c, 0, 0, W, H);
          var T = Tof(t), s0 = 12;   /* one scale for enzymes and starch: 12 px to 1 nm */
          sim.en.forEach(function (q) { drawEnzyme2D(c, q.x, q.y, s0, q.den, q.a); });
          sim.su.forEach(function (q) { if (!q.gone) drawStarch(c, q.x, q.y, q.a, 6, s0); });
          sim.made.forEach(function (q) { drawStarch(c, q.x, q.y, q.a, 2, s0); });
          /* a red cross, for a moment, where a denatured enzyme turned a starch molecule away: it no longer fits */
          var now = sim.time();
          EnzDraw.cut.marks(c, sim.refused.filter(function (q) { return now - q.t < .9; }).map(function (q) { return [q.x, q.y]; }), 1);
          /* the window of water ends here: a molecule that comes to it meets a drawn wall, and the instruments stand beyond it */
          c.fillStyle = 'rgba(10,22,34,.5)'; c.fillRect(381, -60, W - 381 + 60, H + 120);
          c.strokeStyle = 'rgba(201,214,228,.75)'; c.lineWidth = 2; c.beginPath(); c.moveTo(381, -60); c.lineTo(381, H + 60); c.stroke();
          var den = sim.en.every(function (q) { return q.den > .9; });
          sketch(c, 408, 30, 132, 92, T, den);
          thermometer(c, 422, 186, 150, T);
          c.fillStyle = '#EAF2F8'; c.font = '600 13px Inter, system-ui, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle';
          c.fillText(T < 15 ? 'cold' : T < 33 ? 'warm' : T <= 42 ? 'about 37 °C' : 'hot', 444, 214);
          c.font = '500 12px Inter, system-ui, sans-serif'; c.fillStyle = '#C9D6E4';
          if (document.documentElement.getAttribute('data-lab-tab') !== 'do') wrap(c, tempWords(T, den), 444, 240, 100, 15);   /* not on Practise: it would answer its questions (30 Nov 2026) */
        });
      },
      labels: function () { return []; }
    };
  }
  function wrap(c, text, x, y, w, lh) {
    var words = text.split(' '), line = '', yy = y;
    words.forEach(function (wd) { var tst = line ? line + ' ' + wd : wd; if (c.measureText(tst).width > w && line) { c.fillText(line, x, yy); yy += lh; line = wd; } else line = tst; });
    if (line) c.fillText(line, x, yy);
  }
  global.EnzDraw.tempScene = tempScene;

  /* the film: cold, warmer, the optimum, hot (denatured), cooled again */
  function tempOf(t) {
    if (t < 6) return 5;
    if (t < 12) return lerp(5, 30, seg(t, 6, 10));
    if (t < 18) return lerp(30, 37, seg(t, 12, 13));
    if (t < 25) return lerp(37, 62, seg(t, 19, 22));
    return lerp(62, 25, seg(t, 25, 27));
  }
  L.add('tempfilm', Film({
    title: 'Temperature and enzyme activity',
    aria: 'Enzyme and substrate molecules in water. Cold: they move slowly and the substrate seldom binds. Warmer: they move faster and effective collisions are more frequent. At the optimum temperature the reaction is fastest. Hot: each enzyme’s chain loosens, its active site loses its shape and nothing binds: the enzyme is denatured. Cooled again, it stays denatured.',
    key: [['amyBeads', 'an enzyme (amylase): its chain of amino acids'], ['siteBeads', 'its active site'], ['glcRing', 'a glucose unit (starch; two joined: maltose)']],
    M: [0, 6, 12, 18, 25, 30],
    notes: [['The speeds are drawn larger than the real change, so that it can be seen. The sketch is a model, with no values.']],
    /* IB lines: steps 2 and 3 C1.1.8 (SL and HL); step 4 C1.1.7 and B1.2.5 (SL and HL), B1.2.9 (HL) */
    steps: [
      { t: 0, still: 5.8, h: 'Cold', p: [['ig', 'At a low temperature, molecules have little **kinetic energy**. They move slowly and collide less often, so the reaction is slow. The enzyme is not denatured.', 'card']] },
      { t: 6, still: 11.8, h: 'Warmer', p: [['ig', 'As the temperature increases, molecules have more kinetic energy and move faster. **Effective collisions** between enzyme and substrate molecules become more frequent, so more enzyme–substrate complexes form each second.', 'card'], ['ib', '**Collision theory**: more frequent collisions, and more of them with enough energy to react, so more **successful collisions** each second.']] },
      { t: 12, still: 17.8, h: 'The optimum temperature', p: [['ig', 'Enzyme activity is greatest at the **optimum temperature**.', 'card'], ['ib', 'A graph of activity against temperature is a **model** of the relationship: real results are compared with it.']] },
      { t: 18, still: 24.8, h: 'Denatured', p: [['ig', 'Above the optimum, more and more enzyme molecules are **denatured**: their active sites change shape, the substrate no longer fits them, and fewer enzyme–substrate complexes form.', 'card'], ['ib', 'Heat breaks the bonds that hold the folded chain. The active site loses the shape and the properties it needs, so it no longer binds its substrate: the structure of the active site and **specificity** depend on **the whole fold**.'], ['ibhl', '**Hydrogen bonds**, **ionic bonds** and **hydrophobic interactions** between R groups hold the fold; heat breaks them. **Disulfide bonds**, which are covalent, are not broken.']] },
      { t: 25, still: 30, h: 'Cooled again', p: [['ig', 'A denatured enzyme does not regain its shape when it cools. Denaturation is permanent.', 'card']] }
    ],
    make: function () {
      var sc = tempScene(tempOf, 11), base = sc.draw;
      sc.labels = function (t) {
        var sim = sc.sim(); if (!sim) return [];
        /* the complex is named on the substrate bound in an active site (never on an enzyme whose substrate has gone); the
           word enzyme stands on another enzyme, so the two names' lines are never one line */
        var it = [], b = null; sim.su.forEach(function (q) { if (q.bound >= 0 && !q.gone && !b) b = q; });
        var e0 = sim.en[b && b.bound === 1 ? 0 : 1];
        it.push({ id: 'en', text: sim.en.every(function (q) { return q.den > .9; }) ? 'denatured enzyme' : 'enzyme', x: e0.x, y: e0.y - 30, side: 'T' });
        if (b && t >= 6 && t < 19) it.push({ id: 'esc', text: 'enzyme–substrate complex', x: b.x, y: b.y + 6, side: 'B' });
        return it;
      };
      return sc;
    }
  }));

  /* ======================================================================= 3. Enzymes in a living organism (station 2)
     A map of three chains of reactions (a diagram, not a picture of a cell): respiration, photosynthesis, digestion. On each
     arrow, its enzyme (a few drawn: respiration has more steps than are shown, said on the map). Then which build and which
     break; then one reaction's time with and without its enzyme, on a scale where each mark is 1,000 times the last. */
  function node(c, x, y, text, hi) {
    c.font = '600 13px Inter, system-ui, sans-serif'; var w = c.measureText(text).width + 18;
    c.fillStyle = hi ? 'rgba(255,233,179,.22)' : 'rgba(214,232,247,.1)'; D.rr(c, x - w / 2, y - 13, w, 26, 9); c.fill();
    c.strokeStyle = hi ? '#FFE9B3' : 'rgba(214,232,247,.45)'; c.lineWidth = hi ? 1.8 : 1; c.stroke();
    c.fillStyle = '#EAF2F8'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, x, y + .5);
    return w;
  }
  function enzMark(c, x, y, k) {
    c.save(); c.translate(x, y); c.scale(k || 1, k || 1);
    c.beginPath(); c.moveTo(-10, 2); c.bezierCurveTo(-10, -8, -2, -11, 6, -8); c.bezierCurveTo(13, -5, 12, 6, 6, 8); c.bezierCurveTo(1, 10, -10, 10, -10, 2); c.closePath();
    c.fillStyle = '#E2A242'; c.fill(); c.strokeStyle = '#8A520C'; c.lineWidth = 1; c.stroke();
    c.restore();
  }
  L.add('lifefilm', Film({
    title: 'Enzymes in a living organism',
    aria: 'A map of reactions in a living organism: respiration, photosynthesis and digestion, each a chain of reactions with an enzyme on each step. Some reactions build large molecules and some break large molecules into small ones. One reaction takes millions of years without its enzyme and a fraction of a second with it.',
    key: [['enzMark', 'an enzyme (one for each reaction)', [0, 1]], ['molDot', 'a molecule reacting', [0, 1]]],
    M: [0, 7, 13.5, 20.5],
    /* IB lines: step 1 C1.1.11 (HL); step 2 C1.1.3 (SL and HL); step 3 C1.1.1 (SL and HL). C1.1.2 (the network) and C1.1.13 (chains
       and cycles) moved on 5 Dec 2026 to the two map films below, where the picture shows them */
    steps: [
      { t: 0, still: 6.8, h: 'Metabolic reactions', p: [['ig', 'Thousands of chemical reactions happen in every cell: the **metabolic reactions**. Each one has its own enzyme.', 'card'], ['ibhl', 'Glycolysis and the Krebs cycle happen inside cells (**intracellular**); digestion in the gut happens outside cells (**extracellular**).']] },
      { t: 7, still: 13.2, h: 'Building and breaking', p: [['ig', 'Some reactions build large molecules from small ones. Others break large molecules into small ones. Enzymes catalyse both.', 'card'], ['ib', 'Building is **anabolic**: condensation reactions make large molecules from monomers (protein synthesis, glycogen formation, photosynthesis). Breaking is **catabolic**: hydrolysis of large molecules into monomers in digestion, and the oxidation of substrates in respiration.'], ['bey', 'A few reactions are catalysed by **RNA**, not protein: the **ribosome** joins amino acids together with its RNA.']] },
      { t: 13.5, still: 20.5, h: 'Too slow without enzymes', p: [['ig', 'Without enzymes, these reactions would be far too slow to keep the cell alive.', 'card'], ['ib', 'Increasing the rate of reactions makes the metabolism of a cell **fast enough to keep it alive**.'], ['bey', 'The enzyme OMP decarboxylase makes part of the building blocks of DNA and RNA. Without it, half the molecules would react in about **78 million years**; with it, in about **18 thousandths of a second** (Radzicka and Wolfenden, 1995).']] }
    ],
    make: function () {
      var W = 560, H = 400;
      var rows = [
        { y: 92, name: 'Respiration (in cells)', nodes: ['glucose + oxygen', '…', '…', 'carbon dioxide + water'], more: true, kind: 'break' },
        { y: 214, name: 'Photosynthesis (in plant cells)', nodes: ['carbon dioxide + water', '…', '…', 'glucose + oxygen'], more: true, kind: 'build' },
        { y: 336, name: 'Digestion (in the gut)', nodes: ['starch', 'maltose', 'glucose'], names: ['amylase', 'maltase'], kind: 'break' }
      ];
      var lab = {};
      return scene(W, H, {
        draw: function (c, t, amb) {
          var T = t + amb, show = seg(t, 0, 1.2), tl = seg(t, 13.5, 14.6);
          c.globalAlpha = 1 - tl;
          lab.marks = [];
          rows.forEach(function (r, ri) {
            /* step 2: the reactions that build are lit, then the ones that break, then both stay lit, each row saying which it does */
            var hi = t >= 7.6 && t < 13.5 && ((t < 10.4 && r.kind === 'build') || (t >= 10.4 && t < 12.4 && r.kind === 'break') || t >= 12.4);
            c.fillStyle = '#9FB3C6'; c.font = '600 12px Inter, system-ui, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'bottom'; c.fillText(r.name, 20, r.y - 36);
            if (hi) { c.fillStyle = '#FFE9B3'; c.textAlign = 'right'; c.fillText(r.kind === 'build' ? 'builds larger molecules' : 'breaks molecules into smaller ones', W - 20, r.y - 36); }
            /* the boxes stand with equal gaps between them, so every arrow is as long as the others */
            c.font = '600 13px Inter, system-ui, sans-serif';
            var n = r.nodes.length, wd = r.nodes.map(function (q) { return c.measureText(q).width + 32; }), sum = wd.reduce(function (a, b) { return a + b; }, 0);
            var gap = (W - 40 - sum) / (n - 1), xs = [], at = 20;
            wd.forEach(function (w) { xs.push(at + w / 2); at += w + gap; });
            xs.forEach(function (x, k) {
              if (k) {
                c.font = '600 13px Inter, system-ui, sans-serif'; var x0 = xs[k - 1] + c.measureText(r.nodes[k - 1]).width / 2 + 16, x1 = x - c.measureText(r.nodes[k]).width / 2 - 16;
                D.arrow(c, x0, r.y, x1, r.y, 2.2, hi ? '#FFE9B3' : 'rgba(214,232,247,.6)');
                var mx = (x0 + x1) / 2; enzMark(c, mx, r.y - 18, 1); lab.marks.push([mx, r.y - 18, ri, k]);
                if (r.names) { c.fillStyle = '#EAF2F8'; c.font = '500 12px Inter, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'top'; c.fillText(r.names[k - 1], mx, r.y + 8); }
                /* a molecule on its way along the arrow: the reaction is happening */
                var u = ((T * .45 + ri * .31 + k * .17) % 1);
                c.beginPath(); c.arc(lerp(x0, x1, u), r.y, 4, 0, TAU); c.fillStyle = '#FFC95C'; c.fill();
              }
              node(c, x, r.y, r.nodes[k], hi && (r.kind === 'build' ? k === n - 1 : k === 0));
            });
            if (r.more) { c.fillStyle = '#9FB3C6'; c.font = 'italic 500 12px Inter, system-ui, sans-serif'; c.textAlign = 'right'; c.textBaseline = 'top'; c.fillText('only a few of its steps are drawn', W - 24, r.y + 20); }
          });
          c.globalAlpha = 1;
          /* one reaction, with and without its enzyme: each mark is 1,000 times the one before */
          if (tl > 0) {
            c.globalAlpha = tl;
            var ticks = [['1 ms', -3], ['1 s', 0], ['17 min', 3], ['12 days', 6], ['32 years', 9], ['32,000 years', 12], ['32 million years', 15]];
            var x0 = 40, x1 = 520, y = 250, lo = -3, hi2 = 16.5, X = function (e) { return x0 + (e - lo) / (hi2 - lo) * (x1 - x0); };
            c.strokeStyle = '#C9D6E4'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke();
            /* the names under the marks in three rows, so no two ever touch (Daniel, 28 Nov 2026: they overlapped); a thin line
               joins each name to its mark */
            ticks.forEach(function (q, k) {
              var x = X(q[1]), row = 10 + (k % 3) * 16;
              c.strokeStyle = '#C9D6E4'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, y - 6); c.lineTo(x, y + 6); c.stroke();
              if (row > 10) { c.strokeStyle = 'rgba(201,214,228,.35)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x, y + 7); c.lineTo(x, y + row - 1); c.stroke(); }
              c.fillStyle = '#9FB3C6'; c.font = '500 12px Inter, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'top'; c.fillText(q[0], x, y + row);
            });
            var withE = X(Math.log10(.018)), without = X(Math.log10(78e6 * 3.156e7));
            var g1 = seg(t, 14.6, 16), g2 = seg(t, 16.4, 19.6);
            c.fillStyle = '#48D6C4'; c.fillRect(x0, y - 92, Math.max(0, withE - x0) * g1 + 2, 16);
            c.fillStyle = '#FF7468'; c.fillRect(x0, y - 44, Math.max(0, without - x0) * g2 + 2, 16);
            c.fillStyle = '#EAF2F8'; c.font = '600 13px Inter, system-ui, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle';
            if (g1 > .9) c.fillText('with its enzyme: 18 thousandths of a second', withE + 12, y - 84);
            c.textBaseline = 'bottom';
            if (g2 > .98) c.fillText('without its enzyme: 78 million years', x0, y - 50);
            c.fillStyle = '#9FB3C6'; c.font = '500 12px Inter, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'top';
            c.fillText('One reaction: the time for half the molecules to react', W / 2, 86);
            c.fillText('(each mark on the line is 1,000 times the one before)', W / 2, 104);
            c.globalAlpha = 1;
          }
        },
        labels: function (t) {
          if (t >= 13.5 || !lab.marks || !lab.marks.length) return [];
          var m = lab.marks[1] || lab.marks[0];
          return [{ id: 'e', text: 'an enzyme on each step', x: m[0], y: m[1] - 9, side: 'T' }];
        }
      });
    }
  }));

  /* ======================================================================= 3b. The map of metabolism (station 2), and its IB HL film
     The IB C1.1 deck's map film (SL C1.1.2; IB/MY LESSONS/Unit C/C1.1 Enzymes and metabolism/C1.1 build/source/films/deck-films2.js,
     FILMS.metroZoom), carried into the lab on Daniel's word (5 Dec 2026: "it's a nice thing to have in the lab"; "Yes, build it"):
     the deck's captions are the steps' words beside the picture, its names stand on the lab's label lines, and each step waits for
     the reader. One reaction (glucose to glucose 6-phosphate, the first reaction of glycolysis), the chain of ten reactions drawn
     along glycolysis's red line, the Metabolic Metro Map itself, then the whole map. The IB HL film after it lights a linear
     pathway and two cycles on the same map (C1.1.13): a film of its own, so that the IB-and-beyond switch hides it whole (a step
     inside the map film would stay on its step bar with its words hidden).
     After one expert review (5 Dec 2026): each enzyme of the chain has its own shape and its own active site, and a molecule
     reacting goes into that active site and leaves it as the product (the words say "a different enzyme" and "changes its
     substrate"); the zoom of step 2 is about glucose, which then never leaves the picture; the holes in the veil take the whole
     veil away (they were drawn in the veil's own see-through colour, so a lit pathway kept two thirds of it); the names are laid out
     once and fade in (no name re-wraps or jumps); the map's own words for what is lit are lit with it; RuBP is named.
     THE MAP: the Metabolic Metro Map, Chakazul, Wikimedia Commons, CC BY-SA 4.0 (assets/maps/metabolic-metro-map.svg, the Commons
     file byte for byte, sha1 2f667f44; 1.45 MB, about 170 KB as sent; fetched only when one of these films is first drawn). Its
     ground is transparent and its words are black, so it is drawn on paper, as its maker drew it. Its own places (its viewBox is
     1260 x 945), read from the file: glycolysis is the red line x 561.96, y 110.93 to 507.97 (path6847; its arrows point down);
     its stations are circles of radius 12.5 (15 with their rings) at y 105.5 (simple sugars), 172.5, 310.5, 401.5 (x 555.5) and
     514.5 (pyruvate, x 561.5); the citric acid (Krebs) cycle is a stadium, centres x 375.13 and 415.13, y 571.09, radius 50.6
     (path5547; its arrows clockwise); carbon fixation (the Calvin cycle) the same shape, centres x 376.53 and 416.53, y 269.33,
     its double line from 47.6 to 53.6 (path5691; its arrows anticlockwise). Its words, boxes: "Simple Sugars" 537.5, 59.9 to
     572.9, 86.4; "Glycolysis" 567.6, 218.2 to 582.6, 275.5; "Pyruvate" 510.5, 486.7 to 554.9, 500.7; "Oxalo-acetate" 427.3,
     474.8 to 462.1, 501.3; carbon fixation's "Pentose-P" (RuBP among them) 248.2, 248 to 298.2, 262. */
  var METRO = { src: 'assets/maps/metabolic-metro-map.svg', text: null, img: null, S: 0, busy: false, failed: false, wait: [] };
  var PAPER = '#F7F6F2', MAP_W = 1260, MAP_H = 945, GLY = { x: 561.96, y0: 110.93, y1: 507.97 };
  var TCA = { l: 375.13, r: 415.13, y: 571.09, R: 50.6, dir: 1 }, CFX = { l: 376.53, r: 416.53, y: 269.33, R: 50.6, dir: -1 };
  /* the map is drawn once into a canvas of its own, at the size this film shows it at its closest (0.94 of the frame's pixels a
     map unit), so the vectors are never a small picture enlarged; at most 3 times the map's own size (11 million pixels, under
     a phone's limit for one canvas) */
  function metroNeed(c) {
    var m = c.getTransform ? c.getTransform() : null, dev = m ? Math.sqrt(m.a * m.a + m.b * m.b) : 2;
    return Math.min(3, Math.max(1, Math.ceil(dev * .94 * 4) / 4));
  }
  /* the size of one unit of the picture on the screen, in CSS pixels: what a part needs at least to be seen on a phone */
  function screenPx(c) {
    var m = c.getTransform ? c.getTransform() : null;
    return m ? Math.sqrt(m.a * m.a + m.b * m.b) / (global.devicePixelRatio || 1) : 1;
  }
  function metroReady() { var w = METRO.wait; METRO.wait = []; w.forEach(function (f) { try { f(); } catch (e) {} }); }
  function metroRaster(S) {
    if (METRO.busy || METRO.failed || !global.fetch || !global.Blob || !global.URL || !global.URL.createObjectURL) return;
    METRO.busy = true;
    var got = METRO.text ? Promise.resolve(METRO.text) : global.fetch(METRO.src).then(function (r) { if (!r.ok) throw new Error('map ' + r.status); return r.text(); });
    got.then(function (svg) {
      METRO.text = svg;
      var W2 = Math.round(MAP_W * S), H2 = Math.round(MAP_H * S);
      /* the file's own size, made the size it is drawn at: every browser then draws the vectors sharp */
      var s2 = svg.replace(/<svg\b[^>]*>/, function (tag) { return tag.replace(/\bwidth="1260"/, 'width="' + W2 + '"').replace(/\bheight="945"/, 'height="' + H2 + '"'); });
      var url = global.URL.createObjectURL(new global.Blob([s2], { type: 'image/svg+xml' })), img = new global.Image();
      return new Promise(function (ok, no) { img.onload = ok; img.onerror = no; img.src = url; }).then(function () {
        var cv = document.createElement('canvas'); cv.width = W2; cv.height = H2;
        cv.getContext('2d').drawImage(img, 0, 0, W2, H2);
        global.URL.revokeObjectURL(url);
        METRO.img = cv; METRO.S = S; METRO.busy = false; metroReady();
      });
    }).catch(function () { METRO.busy = false; METRO.failed = true; metroReady(); });
  }
  /* each film asks for the map at its first frame, and is drawn again once the map has come (also with Reduce motion, where no
     frame follows by itself: MolFilm gives the scene `repaint`) */
  function metroAsk(c, sc) {
    var need = metroNeed(c);
    if ((!METRO.img || METRO.S + .01 < need) && !METRO.busy && !METRO.failed) metroRaster(need);
    if ((!METRO.img || METRO.busy) && sc.repaint && !sc.asked) { sc.asked = true; METRO.wait.push(function () { sc.asked = false; sc.repaint(); }); }
  }
  /* the view: its centre (cx, cy) and height h, in the map's units; between two views the height changes by the same share each
     moment, so the zoom feels even. A view with `about` (a point of the map) is reached by a zoom about that point: the point moves
     in a straight line on the screen, so it never leaves the picture (step 2 about glucose; a straight move of the centre carried
     glucose 35 units over the top edge and back, the review found) */
  function toScreen(v, p, W, H) { var k = H / v.h; return [W / 2 + (p[0] - v.cx) * k, H / 2 + (p[1] - v.cy) * k]; }
  function viewAt(V, t, W, H) {
    for (var i = 0; i < V.length - 1; i++) if (t < V[i + 1].t) {
      var a = V[i], b = V[i + 1], u = ease(seg(t, a.t, b.t)), h = Math.exp(lerp(Math.log(a.h), Math.log(b.h), u));
      if (!b.about) return { cx: lerp(a.cx, b.cx, u), cy: lerp(a.cy, b.cy, u), h: h };
      var p = b.about, sa = toScreen(a, p, W, H), sb = toScreen(b, p, W, H), k = H / h;
      return { cx: p[0] - (lerp(sa[0], sb[0], u) - W / 2) / k, cy: p[1] - (lerp(sa[1], sb[1], u) - H / 2) / k, h: h };
    }
    return V[V.length - 1];
  }
  function placeOf(v, W, H) {
    var k = H / v.h;
    return { k: k, x: function (mx) { return W / 2 + (mx - v.cx) * k; }, y: function (my) { return H / 2 + (my - v.cy) * k; } };
  }
  var ONE = { cx: 561.96, cy: 126, h: 100 }, CHAIN = { cx: 561.96, cy: 310, h: 470 }, WHOLE = { cx: 630, cy: 472.5, h: 960 }, THREE = { cx: 415, cy: 368, h: 600 };   /* THREE: the map's own legend words whole at the left edge */
  function drawMap(c, P, W, H, alpha) {
    if (alpha <= 0) return;
    var x0 = P.x(0), y0 = P.y(0), w = MAP_W * P.k, h = MAP_H * P.k;
    c.save(); c.globalAlpha = alpha;
    c.fillStyle = PAPER; D.rr(c, x0, y0, w, h, 10); c.fill();
    if (METRO.img) {
      D.rr(c, x0, y0, w, h, 10); c.clip();
      c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
      c.drawImage(METRO.img, x0, y0, w, h);
    } else {
      c.fillStyle = '#3B4756'; c.font = '600 15px Inter, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(METRO.failed ? 'The map could not be loaded. Open this animation again.' : 'Loading the map …', W / 2, H / 2);
    }
    c.restore();
  }
  /* what is lit: a hole in a dark veil over the map, the exact shape of the pathway (its line or its whole loop), its stations and
     the map's own words for it, so the pathway keeps the map's own colours and arrows */
  function stadium(g, P, s, R) {
    g.moveTo(P.x(s.l), P.y(s.y - R)); g.lineTo(P.x(s.r), P.y(s.y - R));
    g.arc(P.x(s.r), P.y(s.y), R * P.k, -Math.PI / 2, Math.PI / 2); g.lineTo(P.x(s.l), P.y(s.y + R));
    g.arc(P.x(s.l), P.y(s.y), R * P.k, Math.PI / 2, 3 * Math.PI / 2); g.closePath();
  }
  function stations(g, P, list) { list.forEach(function (s) { g.moveTo(P.x(s[0]) + 16 * P.k, P.y(s[1])); g.arc(P.x(s[0]), P.y(s[1]), 16 * P.k, 0, TAU); }); }
  function box(g, P, x, y, w, h) { g.rect(P.x(x), P.y(y), w * P.k, h * P.k); }
  var HOLE = {
    gly: function (g, P) { box(g, P, GLY.x - 7, 103, 14, 411); box(g, P, 565, 205, 20, 85); box(g, P, 535, 57, 41, 32); box(g, P, 508, 484, 49, 19);
                           stations(g, P, [[555.5, 105.5], [555.5, 172.5], [555.5, 310.5], [555.5, 401.5], [561.5, 514.5]]); },
    tca: function (g, P) { stadium(g, P, TCA, 59.6); box(g, P, 425, 472, 40, 32); stations(g, P, [[365.5, 514.5], [419.5, 514.5], [471.5, 580.5], [422.5, 626.5], [370.5, 626.5]]); },
    cfx: function (g, P) { stadium(g, P, CFX, 59.6); box(g, P, 246, 246, 55, 18); stations(g, P, [[318.5, 255.5], [347.5, 318.5]]); }
  };
  var VEIL = null;
  function veil(c, P, a, holes) {
    if (a <= 0 || !c.getTransform || !global.document) return;
    var cv = c.canvas, m = c.getTransform();
    if (!VEIL) VEIL = document.createElement('canvas');
    if (VEIL.width !== cv.width || VEIL.height !== cv.height) { VEIL.width = cv.width; VEIL.height = cv.height; }
    var g = VEIL.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, VEIL.width, VEIL.height);
    g.setTransform(m.a, m.b, m.c, m.d, m.e, m.f);
    g.fillStyle = 'rgba(9,18,28,' + a.toFixed(3) + ')'; D.rr(g, P.x(0), P.y(0), MAP_W * P.k, MAP_H * P.k, 10); g.fill();
    /* the holes in an opaque fill: destination-out takes away as much of the veil as the fill covers */
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000000';
    holes.forEach(function (hh) { if (hh[1] <= 0) return; g.globalAlpha = Math.min(1, hh[1]); g.beginPath(); HOLE[hh[0]](g, P); g.fill(); });
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(VEIL, 0, 0); c.restore();
  }
  /* molecules passing along a pathway, in the direction of its arrows: down glycolysis (each fades in at glucose and out at
     pyruvate, so none jumps back to the top), round each cycle */
  function onTrack(s, d) {
    var L = s.r - s.l, A = Math.PI * s.R, per = 2 * L + 2 * A;
    d = ((d * s.dir) % per + per) % per;
    if (d < L) return [s.l + d, s.y - s.R];
    if (d < L + A) { var a = -Math.PI / 2 + (d - L) / s.R; return [s.r + s.R * Math.cos(a), s.y + s.R * Math.sin(a)]; }
    if (d < 2 * L + A) return [s.r - (d - L - A), s.y + s.R];
    var b = Math.PI / 2 + (d - 2 * L - A) / s.R; return [s.l + s.R * Math.cos(b), s.y + s.R * Math.sin(b)];
  }
  function dot(c, x, y, r, a) {
    if (a <= 0) return;
    c.save(); c.globalAlpha = a; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = '#FFFFFF'; c.fill();
    c.lineWidth = Math.max(1, r * .45); c.strokeStyle = '#1B2430'; c.stroke(); c.restore();
  }
  function flow(c, P, which, T, a, minR) {
    if (a <= 0) return;
    var r = Math.max(2.2, 3.6 * P.k, minR || 0), sp = 42, i, d;
    if (which === 'gly') {
      var len = GLY.y1 - GLY.y0;
      for (i = 0; i < 4; i++) { d = ((T * sp + i * len / 4) % len + len) % len; dot(c, P.x(GLY.x), P.y(GLY.y0 + d), r, a * Math.min(1, d / 14, (len - d) / 14)); }
      return;
    }
    var s = which === 'tca' ? TCA : CFX, per = 2 * (s.r - s.l) + 2 * Math.PI * s.R;
    for (i = 0; i < 4; i++) { d = T * sp + i * per / 4; var p = onTrack(s, d); dot(c, P.x(p[0]), P.y(p[1]), r, a); }
  }
  /* the chain of glycolysis: eleven molecules evenly along the red line */
  function chainY(i) { return 105.5 + 40.9 * i; }
  function molecule(c, x, y, r, end, a) {
    if (a <= 0) return;
    c.save(); c.globalAlpha = a; c.beginPath(); c.arc(x, y, r * (.85 + .15 * Math.min(1, a)), 0, TAU);
    c.fillStyle = end ? '#FFC95C' : '#FFE9B3'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#2B1A08'; c.stroke(); c.restore();
  }
  /* the ten enzymes of glycolysis, each its own shape with its own active site: a notch facing its reaction's arrow, round, square,
     pointed or stepped, each a little wider or deeper. Drawn, not measured (said under the i): what matters is that no two are alike */
  var ENZ = [
    { a: [.07, 1.2, .05, .3, .03, 2.1], w: .52, d: .50, kind: 0, sx: 1.05, sy: .95 },
    { a: [.05, 2.6, .08, 1.1, .02, .4], w: .58, d: .44, kind: 1, sx: .95, sy: 1.08 },
    { a: [.09, .5, .03, 2.2, .04, 1.3], w: .48, d: .55, kind: 2, sx: 1.1, sy: .92 },
    { a: [.04, 1.9, .07, .8, .05, 2.6], w: .62, d: .42, kind: 3, sx: 1.0, sy: 1.02 },
    { a: [.08, .9, .06, 2.9, .02, 1.7], w: .50, d: .52, kind: 1, sx: 1.12, sy: .9 },
    { a: [.06, 2.2, .04, 1.6, .05, .2], w: .56, d: .47, kind: 0, sx: .92, sy: 1.1 },
    { a: [.05, .2, .09, 2.4, .03, 1.0], w: .60, d: .44, kind: 2, sx: 1.04, sy: 1.02 },
    { a: [.10, 1.5, .03, .6, .04, 2.8], w: .50, d: .54, kind: 3, sx: .97, sy: .97 },
    { a: [.04, 2.8, .06, 1.9, .06, .9], w: .54, d: .46, kind: 0, sx: 1.08, sy: .94 },
    { a: [.07, .7, .07, 2.5, .02, 1.5], w: .62, d: .50, kind: 1, sx: .94, sy: 1.06 }
  ];
  /* an enzyme centred at x, y, radius R; returns where a substrate sits in its active site */
  function enzyme(c, x, y, R, e, a) {
    var N = 40, pts = [], i, th, r, w = e.w;
    for (i = 0; i <= N; i++) {
      th = w + (TAU - 2 * w) * i / N;
      r = R * (1 + e.a[0] * Math.sin(2 * th + e.a[1]) + e.a[2] * Math.sin(3 * th + e.a[3]) + e.a[4] * Math.sin(5 * th + e.a[5]));
      pts.push([x + r * Math.cos(th) * e.sx, y + r * Math.sin(th) * e.sy]);
    }
    var B = pts[0], A = pts[N], ix = Math.min(A[0], B[0]) - R * e.d, my = (A[1] + B[1]) / 2;
    var site = [ix + R * .3, my];
    if (a <= 0) return site;
    c.save(); c.globalAlpha = a;
    c.beginPath(); c.moveTo(B[0], B[1]);
    for (i = 1; i <= N; i++) c.lineTo(pts[i][0], pts[i][1]);
    /* the active site: from the upper lip into the enzyme and back out to the lower lip */
    if (e.kind === 0) c.bezierCurveTo(ix, A[1], ix, B[1], B[0], B[1]);
    else if (e.kind === 1) { c.lineTo(ix, A[1] + R * .06); c.lineTo(ix, B[1] - R * .06); c.lineTo(B[0], B[1]); }
    else if (e.kind === 2) { c.lineTo(ix, my); c.lineTo(B[0], B[1]); }
    else { c.lineTo(ix + R * .14, A[1]); c.lineTo(ix, my - R * .04); c.lineTo(ix + R * .18, B[1]); c.lineTo(B[0], B[1]); }
    c.closePath();
    var gr = c.createRadialGradient(x - R * .35, y - R * .4, R * .1, x, y, R * 1.15);
    gr.addColorStop(0, '#F6CB82'); gr.addColorStop(.55, '#E2A242'); gr.addColorStop(1, '#A8681C');
    c.fillStyle = gr; c.fill(); c.lineWidth = Math.max(1, R * .07); c.lineJoin = 'round'; c.strokeStyle = '#6E4210'; c.stroke();
    c.restore();
    return site;
  }
  /* a molecule reacting at enzyme j: down its arrow to the enzyme, into the active site, a moment there, out as the product and on
     down to the product; u is where it is in its 2 s round (0 to 1) */
  function reacting(u, X0, ya, yb, ym, site) {
    if (u < .28) return [X0, lerp(ya, ym, ease(u / .28))];
    if (u < .40) return [lerp(X0, site[0], ease((u - .28) / .12)), lerp(ym, site[1], ease((u - .28) / .12))];
    if (u < .58) return site;
    if (u < .70) return [lerp(site[0], X0, ease((u - .58) / .12)), lerp(site[1], ym, ease((u - .58) / .12))];
    return [X0, lerp(ym, yb, ease((u - .70) / .30))];
  }

  L.add('metrofilm', Film({
    title: 'The map of metabolism',
    aria: 'An enzyme changes glucose into a product: a molecule enters the enzyme’s active site and leaves it as the product. A chain of reactions then grows from glucose to pyruvate, each reaction with its own enzyme, each enzyme a different shape, while a ring moves down it: the product of one reaction is the substrate of the next. A map of metabolism appears under the chain, which is one red line on it. The view moves out to the whole map, with molecules passing down the red line.',
    key: [['station', 'a molecule', [0, 1]], ['enzMark', 'an enzyme', [0, 1]], ['molDotW', 'a molecule reacting'],
          ['metroStation', 'a molecule, or a group of similar molecules', [2, 3]], ['metroLine', 'a chain of reactions', [2, 3]]],
    M: [0, 2.6, 9.4, 12.0, 15.8],
    notes: [['The map: the <a href="https://commons.wikimedia.org/wiki/File:Metabolic_Metro_Map.svg" target="_blank" rel="noopener">Metabolic Metro Map</a>, by Chakazul (Wikimedia Commons, CC BY-SA 4.0), here zoomed, partly darkened and with moving molecules added; this animation shares it under the same licence. It shows the main reactions only, and a few of them, such as the ribosome’s, are catalysed by RNA, not protein. Steps 1 and 2 are drawn, not measured: the enzymes’ shapes are drawn; each reaction is shown with one substrate and one product (several also use or make ATP, or use NAD); and in reaction 4 the molecule splits in two, so reactions 6 to 10 happen twice for each glucose.']],
    /* IB lines: step 2 C1.1.2 (SL and HL: a pathway) and C1.2.8 (HL: glycolysis); step 4 C1.1.2 (SL and HL). The 0610 idea is 5.1.2 */
    steps: [
      { t: 0, still: 2.5, h: 'One reaction, one enzyme', p: [['ig', 'This is one metabolic reaction: an enzyme changes its **substrate**, glucose, into a **product**.']] },
      { t: 2.6, still: 9.3, h: 'A chain of reactions', p: [['ig', 'Respiration starts with a chain of reactions, each catalysed by a different enzyme. The molecule in the white ring is the **product** of one reaction and the **substrate** of the next.'], ['ib', 'A chain of reactions like this is a **metabolic pathway**.'], ['ibhl', 'This one is **glycolysis**: 10 reactions from glucose to **pyruvate**, in the cytoplasm.']] },
      { t: 9.4, still: 11.9, h: 'The map of metabolism', p: [['ig', 'This is a map of the main metabolic reactions in cells. The chain is one red line on this map.']] },
      { t: 12.0, still: 15.7, h: 'All metabolic reactions', p: [['ig', 'The red line is a small part of the whole map. Every reaction on this map is catalysed by an enzyme: your cells need thousands of different enzymes.'], ['ib', 'Metabolism is a **network of reactions** that depend on each other: the pathways on this map share molecules. Each enzyme is **specific**, so each reaction needs its own enzyme, and a cell can **control its metabolism** through its enzymes.']] }
    ],
    make: function () {
      var W = 560, H = 420, sc, ringAmb = null;
      var V = [{ t: 0, cx: ONE.cx, cy: ONE.cy, h: ONE.h }, { t: 2.6, cx: ONE.cx, cy: ONE.cy, h: ONE.h }, { t: 4.2, cx: CHAIN.cx, cy: CHAIN.cy, h: CHAIN.h, about: [GLY.x, 105.5] },
               { t: 12.0, cx: CHAIN.cx, cy: CHAIN.cy, h: CHAIN.h }, { t: 15.4, cx: WHOLE.cx, cy: WHOLE.cy, h: WHOLE.h }];
      METRO.failed = false;   /* a map that could not come is asked for again when the film is opened again */
      /* where everything is at time t, worked out from t alone (the names are asked for before anything is drawn); px: the size of
         one unit on the screen, so that on a phone a molecule, an enzyme and a molecule reacting stay big enough to be seen */
      function geo(t, px) {
        var P = placeOf(viewAt(V, t, W, H), W, H), k = P.k, q = px || 9;
        var r = Math.max(5 / q, Math.max(6, Math.min(15, 3.4 * k))), R = Math.max(5 / q, Math.max(7.5, Math.min(24, 5.6 * k)));
        return { P: P, k: k, r: r, R: R, d: Math.max(2.5 / q, .26 * R), X0: P.x(GLY.x), ex: P.x(GLY.x) - 3 - .9 * R };
      }
      sc = scene(W, H, {
        draw: function (c, t, amb) {
          metroAsk(c, sc);
          var T = t + amb, G = geo(t, screenPx(c)), P = G.P, X0 = G.X0, r = G.r;
          /* step 3: the map comes in under the chain; then the chain goes, and the map's own red line is where it was */
          drawMap(c, P, W, H, ease(seg(t, 9.4, 10.4)));
          veil(c, P, .36 * ease(seg(t, 10.8, 11.6)) - .2 * ease(seg(t, 12.0, 12.8)), [['gly', 1]]);
          flow(c, P, 'gly', T, ease(seg(t, 11.0, 11.6)), 2.5 / screenPx(c));
          var cA = 1 - ease(seg(t, 10.0, 10.8));
          if (t < 8.2) ringAmb = amb;   /* the ring's own clock starts when the ring does, whatever waits came before */
          if (cA <= 0) return;
          for (var j = 0; j < 10; j++) {
            /* reaction j: its arrow grows from molecule j to molecule j + 1, its enzyme beside it, then the new molecule */
            var g0 = j ? ease(seg(t, 4.4 + (j - 1) * .4, 4.7 + (j - 1) * .4)) : ease(seg(t, .7, 1.4));
            if (g0 <= 0) continue;
            var ya = P.y(chainY(j)) + r + 2, yb = P.y(chainY(j + 1)) - r - 2, ym = (ya + yb) / 2;
            c.save(); c.globalAlpha = cA;
            D.arrow(c, X0, ya, X0, lerp(ya, yb, g0), Math.max(2, .8 * G.k), '#FF6B5E', { head: Math.max(6, 2.6 * G.k), headW: Math.max(4.2, 1.9 * G.k), halo: 'rgba(9,18,28,.6)' });
            c.restore();
            var site = enzyme(c, G.ex, ym, G.R, ENZ[j], cA * (j ? g0 : ease(seg(t, .7, 1.2))));
            /* a molecule reacting, once the arrow is whole: into this enzyme's active site, out as the product */
            if (g0 >= 1) {
              var u = (((T - 1.4) * .5 + j * .37) % 1 + 1) % 1, p = reacting(u, X0, ya - r * .2, yb + r * .2, ym, site);
              dot(c, p[0], p[1], G.d, cA * Math.min(1, u * 12, (1 - u) * 12));
            }
          }
          for (var m = 0; m <= 10; m++) {
            var ma = m === 0 ? 1 : m === 1 ? ease(seg(t, 1.4, 1.9)) : ease(seg(t, 4.6 + (m - 2) * .4, 4.8 + (m - 2) * .4));
            molecule(c, X0, P.y(chainY(m)), r, m === 0 || m === 10, cA * ma);
          }
          /* the ring: the product of one reaction is the substrate of the next, down the chain from glucose 6-phosphate, and round again */
          if (t >= 8.2) {
            var ph = Math.max(0, (t - 8.2 + amb - (ringAmb == null ? amb : ringAmb)) / .85), idx = Math.floor(ph) % 9, fr = ph - Math.floor(ph), jr = idx + 1;
            var yr = P.y(chainY(jr)), ra = ease(seg(t, 8.2, 8.6));
            if (fr > .62) { var gl = ease((fr - .62) / .38); if (jr < 9) yr = lerp(P.y(chainY(jr)), P.y(chainY(jr + 1)), gl); else ra *= 1 - gl; }
            else if (idx === 0 && ph >= 9) ra *= Math.min(1, fr / .2);
            c.save(); c.globalAlpha = cA * ra; c.lineWidth = 2.6; c.strokeStyle = '#FFFFFF'; c.beginPath(); c.arc(X0, yr, r + 5, 0, TAU); c.stroke(); c.restore();
          }
        },
        /* the names are laid out once and fade in, one at a time, so none re-wraps or jumps when the next one comes */
        labels: function (t) {
          var it = [], G = geo(t), P = G.P, X0 = G.X0;
          if (t < 2.6) {
            var ym0 = (P.y(chainY(0)) + G.r + 2 + P.y(chainY(1)) - G.r - 2) / 2;
            it.push({ id: 'glc', text: 'substrate: glucose', x: X0, y: P.y(104), side: 'T' });
            it.push({ id: 'enz', text: 'enzyme', x: G.ex - G.R * .3, y: ym0 - G.R * .55, side: 'T', op: ease(seg(t, .9, 1.2)) });
            it.push({ id: 'pro', text: 'product: glucose\u00A06\u2011phosphate', x: X0, y: P.y(chainY(1)) + G.r * .4, side: 'B', op: ease(seg(t, 1.8, 2.1)) });
            return it;
          }
          /* glucose's line ends on the chain's glucose, then on the map's own station for it as the chain goes */
          it.push({ id: 'glc', text: 'glucose', x: P.x(lerp(GLY.x, 556, ease(seg(t, 10.0, 10.8)))), y: P.y(104), side: 'T' });
          if (t < 12.0) it.push({ id: 'pyr', text: 'pyruvate', x: P.x(561.5), y: P.y(517), side: 'B', op: ease(seg(t, 8.0, 8.3)) });
          return it;
        }
      });
      return sc;
    }
  }));

  L.add('cyclefilm', Film({
    title: 'Chains and cycles (IB Biology HL)',
    aria: 'The map of metabolism. Glycolysis is lit: a line from glucose to pyruvate, with molecules passing down it. Then the Krebs cycle and the Calvin cycle are lit: two loops, with molecules passing round them in the direction of the map’s arrows. RuBP is named on the Calvin cycle.',
    key: [['molDotW', 'a molecule reacting'], ['metroStation', 'a molecule, or a group of similar molecules'], ['metroLine', 'a pathway']],
    M: [0, 2.8, 4.4, 6.0],
    notes: [['The map: the <a href="https://commons.wikimedia.org/wiki/File:Metabolic_Metro_Map.svg" target="_blank" rel="noopener">Metabolic Metro Map</a>, by Chakazul (Wikimedia Commons, CC BY-SA 4.0), here zoomed, partly darkened and with moving molecules added; this animation shares it under the same licence. The moving molecules follow the map’s own arrows.']],
    /* IB lines: C1.1.13 (HL), with the guide's three examples: glycolysis, the Krebs cycle and the Calvin cycle */
    steps: [
      { t: 0, still: 2.7, h: 'A linear pathway', p: [['ibhl', '**Glycolysis** is a **linear pathway**: its first substrate is glucose, and its last product, **pyruvate**, is not a substrate of its first reaction.']] },
      { t: 2.8, still: 4.3, h: 'A cyclical pathway', p: [['ibhl', 'The **Krebs cycle** (the map’s citric acid cycle) is a **cyclical pathway**: its last reaction regenerates **oxaloacetate**, a substrate of its first reaction.']] },
      { t: 4.4, still: 5.9, h: 'Another cycle', p: [['ibhl', 'The **Calvin cycle** (the map’s carbon fixation) is cyclical too: its last reaction regenerates **RuBP** (on the map, a pentose phosphate), the molecule that accepts carbon dioxide in its first reaction.']] }
    ],
    make: function () {
      var W = 560, H = 420, sc;
      var V = [{ t: 0, cx: WHOLE.cx, cy: WHOLE.cy, h: WHOLE.h }, { t: .2, cx: WHOLE.cx, cy: WHOLE.cy, h: WHOLE.h }, { t: 2.0, cx: THREE.cx, cy: THREE.cy, h: THREE.h }];
      METRO.failed = false;
      sc = scene(W, H, {
        draw: function (c, t, amb) {
          metroAsk(c, sc);
          var T = t + amb, P = placeOf(viewAt(V, t, W, H), W, H), q = 2.5 / screenPx(c);
          drawMap(c, P, W, H, 1);
          var lit = [['gly', ease(seg(t, 1.4, 2.0))], ['tca', ease(seg(t, 3.0, 3.6))], ['cfx', ease(seg(t, 4.6, 5.2))]];
          veil(c, P, .5 * ease(seg(t, .3, 1.3)), lit);
          flow(c, P, 'gly', T, ease(seg(t, 1.8, 2.3)), q);
          flow(c, P, 'tca', T, ease(seg(t, 3.4, 3.9)), q);
          flow(c, P, 'cfx', T, ease(seg(t, 5.0, 5.5)), q);
        },
        /* every name laid out from the first frame, each fading in with its pathway (glycolysis's at once: it leads the eye there) */
        labels: function (t) {
          var P = placeOf(viewAt(V, t, W, H), W, H);
          return [
            { id: 'gly', text: 'glycolysis: linear', x: P.x(556), y: P.y(99), side: 'T' },
            { id: 'tca', text: 'Krebs cycle: cyclical', x: P.x(395.13), y: P.y(621.7), side: 'B', op: ease(seg(t, 3.7, 4.0)) },
            { id: 'cfx', text: 'Calvin cycle: cyclical', x: P.x(370), y: P.y(219.2), side: 'T', op: ease(seg(t, 5.2, 5.5)) },
            { id: 'rubp', text: 'RuBP', x: P.x(318.5), y: P.y(250), side: 'T', op: ease(seg(t, 5.5, 5.8)) }
          ];
        }
      });
      return sc;
    }
  }));

  /* ======================================================================= 4. Only the right shape fits (station 4)
     The same real amylase and its measured active site. Starch's rings settle where the measured chain sits. Cellulose is
     glucose joined the other way: a straight chain, every second ring turned over (as in the Molecules Lab); it meets the
     active site and does not fit. A protein, a chain of amino acids, does not fit either. */
  function cellulose(c, x, y, ang, s, alpha) {
    var d = .52 * s, pts = [];
    for (var i = 0; i < 4; i++) pts.push([x + Math.cos(ang) * (i - 1.5) * d, y + Math.sin(ang) * (i - 1.5) * d]);
    c.globalAlpha = alpha == null ? 1 : alpha;
    c.strokeStyle = C.sugarLo; c.lineWidth = Math.max(2, .07 * s); c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); c.lineTo(pts[3][0], pts[3][1]); c.stroke();
    pts.forEach(function (p, i) { D.glc(c, p[0], p[1], .25 * s, ang + (i % 2 ? Math.PI : 0), alpha, false, i % 2 === 1); });
    c.globalAlpha = 1;
    return pts;
  }
  function protein(c, x, y, ang, s, alpha, T) {
    var pts = [];
    for (var i = 0; i < 6; i++) { var u = (i - 2.5) * .38 * s; pts.push([x + Math.cos(ang) * u + Math.sin(i * 1.7 + T) * 3, y + Math.sin(ang) * u + Math.cos(i * 1.3 + T) * 3]); }
    c.globalAlpha = alpha == null ? 1 : alpha;
    c.strokeStyle = '#A9B8C8'; c.lineWidth = 1.6; c.beginPath(); pts.forEach(function (p, i) { if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }); c.stroke();
    pts.forEach(function (p, i) { D.bead(c, p[0], p[1], .19 * s, D.AA[(i * 7) % D.AA.length]); });
    c.globalAlpha = 1;
    return pts;
  }
  global.EnzDraw.cellulose = cellulose; global.EnzDraw.protein = protein;
  /* ======================================================================= a model of amylase's active site, cut through
     Daniel, 28 Nov 2026: "when you're animating something and it doesn't fit, the animation really shows that it's not
     fitting … the whole idea is to understand the fitting … keep it simple, but … clear". So the specificity film is a cut
     through the active site, drawn simply (the pH film's kind of model): starch's chain curves, as its glucose units are
     joined, and its middle follows the curved groove; cellulose's chain is straight (every second unit turned over) and
     a protein's amino acids carry side groups of other shapes: each comes down, meets the rim, bounces, and rests on top,
     the groove left empty under it and the places it touches marked. The real amylase stands small in the corner, its
     active site lit, joined to the model by a line: the model is a cut through that part of the real molecule. */
  var CUT = { x: 280, top: 230, y: 252, r: 24, R: 29, half: 79 };
  var STARCH_AT = [[-100, -52], [-50, -16], [0, 6], [50, -16], [100, -52]];   /* the rings, seated: the middle three in the groove */
  /* the floor under x: the flat surface, or inside the groove the lining round the middle three rings */
  function floorAt(x) {
    var dx = x - CUT.x; if (Math.abs(dx) >= CUT.half) return CUT.top;
    var y = CUT.top;
    for (var i = 1; i <= 3; i++) { var q = STARCH_AT[i], d = dx - q[0]; if (Math.abs(d) < CUT.R) y = Math.max(y, CUT.y + q[1] + Math.sqrt(CUT.R * CUT.R - d * d)); }
    return y;
  }
  function cutBlock(c, glow, miss) {
    var x0 = 60, x1 = 500, bot = 392, L = CUT.x - CUT.half, Rr = CUT.x + CUT.half;
    c.beginPath(); c.moveTo(x0, bot); c.lineTo(x0, CUT.top + 18); c.quadraticCurveTo(x0, CUT.top, x0 + 18, CUT.top); c.lineTo(L, CUT.top);
    for (var x = L; x <= Rr; x += 2) c.lineTo(x, floorAt(x));
    c.lineTo(x1 - 18, CUT.top); c.quadraticCurveTo(x1, CUT.top, x1, CUT.top + 18); c.lineTo(x1, bot); c.closePath();
    c.fillStyle = '#D9993F'; c.fill(); c.strokeStyle = '#8A520C'; c.lineWidth = 2; c.stroke();
    /* the active site's lining, teal; brighter when the substrate fits; dashed red where it stays empty */
    c.beginPath(); for (var x2 = L; x2 <= Rr; x2 += 2) { var y2 = floorAt(x2); if (x2 === L) c.moveTo(x2, y2); else c.lineTo(x2, y2); }
    c.strokeStyle = glow > 0 ? D.mixHex('#48D6C4', '#B8FFF4', glow) : '#48D6C4'; c.lineWidth = 5 + 2 * glow; c.lineCap = 'round'; c.stroke();
    if (miss > 0) { c.save(); c.globalAlpha = miss; c.setLineDash([7, 6]); c.strokeStyle = '#FF7468'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(L + 6, CUT.top + 2); c.lineTo(Rr - 6, CUT.top + 2); c.stroke(); c.restore(); }
    return [CUT.x, floorAt(CUT.x)];
  }
  /* one chain, its units at xs (relative to CUT.x), seated with its centre line at yc; kind: starch, cellulose or protein */
  function cutChain(c, kind, yc, alpha, T) {
    var pts = [];
    c.save(); c.globalAlpha = alpha;
    if (kind === 'starch') {
      STARCH_AT.forEach(function (q) { pts.push([CUT.x + q[0], yc + q[1]]); });
      c.strokeStyle = C.sugarLo; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); pts.forEach(function (p, i) { if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }); c.stroke();
      pts.forEach(function (p, i) { D.glc(c, p[0], p[1], CUT.r, .2 * (i - 2), alpha); });
    } else if (kind === 'cellulose') {
      for (var i = 0; i < 5; i++) pts.push([CUT.x + (i - 2) * 50, yc]);
      c.strokeStyle = C.sugarLo; c.lineWidth = 4; c.beginPath(); c.moveTo(pts[0][0], yc); c.lineTo(pts[4][0], yc); c.stroke();
      pts.forEach(function (p, k) { D.glc(c, p[0], p[1], CUT.r, k % 2 ? Math.PI : 0, alpha, false, k % 2 === 1); });
    } else {
      var side = [13, 17, 11, 16, 13];
      for (var j = 0; j < 5; j++) pts.push([CUT.x + (j - 2) * 50, yc + (j % 2 ? 6 : -6)]);
      c.strokeStyle = '#C9D6E4'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); pts.forEach(function (p, i) { if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }); c.stroke();
      pts.forEach(function (p, k) {
        var col = D.AA[(k * 5 + 2) % D.AA.length], sy = p[1] + 15 + side[k] - 3;
        c.fillStyle = col; c.beginPath(); c.arc(p[0], sy, side[k], 0, TAU); c.fill(); c.strokeStyle = 'rgba(10,22,34,.5)'; c.lineWidth = 1.2; c.stroke();
        D.bead(c, p[0], p[1], 15, col);
      });
    }
    c.restore();
    return pts;
  }
  /* how far below its centre line each unit reaches (for the protein: its side group) */
  function lowOf(kind, k) { return kind === 'protein' ? (k % 2 ? 6 : -6) + 15 + [13, 17, 11, 16, 13][k] * 2 - 3 : CUT.r; }
  /* the centre line at which a chain that does not fit comes to rest, and the units that touch */
  function restOf(kind) {
    var yc = 1e9, touch = [];
    for (var k = 0; k < 5; k++) { var x = CUT.x + (k - 2) * 50; yc = Math.min(yc, floorAt(x) - lowOf(kind, k)); }
    for (var j = 0; j < 5; j++) { var xj = CUT.x + (j - 2) * 50; if (floorAt(xj) - lowOf(kind, j) - yc < 1) touch.push([xj, floorAt(xj)]); }
    return { yc: yc, touch: touch };
  }
  /* coming down, meeting the rim, a bounce, at rest: the centre line at time u seconds after it starts to come down */
  function bounceY(rest, u) {
    var from = rest - 190;
    if (u < 1.9) return lerp(from, rest, ease(clamp(u / 1.9)));
    if (u < 2.2) return rest - 14 * Math.sin((u - 1.9) / .3 * Math.PI / 2);
    if (u < 2.6) return rest - 14 * Math.cos((u - 2.2) / .4 * Math.PI / 2);
    return rest;
  }
  function contactMarks(c, touch, a) {
    if (a <= 0) return;
    c.save(); c.globalAlpha = a;
    touch.forEach(function (p) {
      c.strokeStyle = '#FF7468'; c.lineWidth = 3; c.lineCap = 'round';
      c.beginPath(); c.moveTo(p[0] - 7, p[1] - 7); c.lineTo(p[0] + 7, p[1] + 7); c.moveTo(p[0] + 7, p[1] - 7); c.lineTo(p[0] - 7, p[1] + 7); c.stroke();
    });
    c.restore();
  }
  global.EnzDraw.small = small;
  global.EnzDraw.cut = { block: cutBlock, chain: cutChain, rest: restOf, bounce: bounceY, marks: contactMarks, CUT: CUT, STARCH_AT: STARCH_AT };

  L.add('specfilm', Film({
    title: 'Only the right shape fits',
    aria: 'A model of amylase cut through at its active site, a curved groove. A starch chain curves, and its middle slides into the groove: it fits. A cellulose chain is straight: it comes down, hits the edges of the groove, bounces, and rests on top with the groove empty beneath it: it does not fit. A protein, with side groups of other shapes, does not fit either.',
    key: [['amySurf', 'amylase, cut through'], ['site', 'its active site'], ['glcRing', 'a glucose unit', [0, 1]], ['amino', 'an amino acid', [2]]],
    M: [0, 6, 12.5, 18.5],
    notes: [['A model: amylase cut through at its active site, drawn simply. In the real enzyme the charges of the active site match starch too.']],
    /* IB line: step 1 C1.1.7 (SL and HL) */
    steps: [
      { t: 0, still: 5.8, h: 'Starch fits', p: [['ig', 'Starch has a shape complementary to the active site of amylase: it fits, and an enzyme–substrate complex forms.', 'card'], ['ib', 'The shape and the chemical properties of the active site match only its substrate: **specificity** comes from the **structure of the active site**, and is lost when the enzyme is **denatured**.']] },
      { t: 6, still: 12.2, h: 'Cellulose does not fit', p: [['ig', 'Cellulose is also made of glucose, but its shape is different. It does not fit the active site of amylase.', 'card'], ['ig', 'Its chain is straight, so it cannot enter the curved active site: it rests on top. This is why amylase cannot digest cellulose: it leaves the gut as fibre.']] },
      { t: 12.5, still: 18.3, h: 'Protein does not fit', p: [['ig', 'Protein does not fit amylase either. A different enzyme, a **protease**, has an active site complementary to protein.', 'card']] }
    ],
    make: function () {
      var W = 560, H = 400, lab = {}, Rc = restOf('cellulose'), Rp = restOf('protein');
      return scene(W, H, {
        draw: function (c, t, amb) {
          var T = t + amb;
          /* the real amylase, small, its active site lit: the model below is a cut through that part of it */
          var A = amy();
          if (A) {
            var view = { yaw: -.25, pitch: .2 }, Z = paintSurf(c, A.M, 472, 104, 12, view, amyBase(A, 1)), pin = sitePin(A, Z, 472, 104, 12, view, []);
            if (pin) {
              c.save(); c.setLineDash([5, 5]); c.strokeStyle = 'rgba(255,233,179,.7)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(pin.x, pin.y); c.lineTo(CUT.x + 60, CUT.top - 6); c.stroke(); c.restore();
              c.beginPath(); c.arc(pin.x, pin.y, 5, 0, TAU); c.strokeStyle = '#FFE9B3'; c.lineWidth = 1.6; c.stroke();
            }
            c.fillStyle = '#9FB3C6'; c.font = '600 12px Inter, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'top'; c.textBaseline = 'bottom'; c.fillText('the real amylase', 472, 48);
          }
          var glow = t < 6 ? seg(t, 3.4, 4.0) : 0, miss = t >= 6 && t < 12.5 ? seg(t, 8.7, 9.2) : t >= 12.5 ? seg(t, 15.3, 15.8) : 0;
          lab.site = cutBlock(c, glow, miss);
          lab.what = null;
          if (t < 6.4) {
            /* starch: comes down and its middle slides into the groove */
            var u = ease(seg(t, .4, 3.4)), yc = lerp(CUT.y - 190, CUT.y, u);
            var pts = cutChain(c, 'starch', yc, 1 - seg(t, 6.0, 6.4), T);
            lab.what = { pts: pts, text: 'starch: fits' };   /* one name for the whole step: a Reduce-motion still keeps every name */
          } else if (t < 12.9) {
            var yc2 = bounceY(Rc.yc, t - 6.5);
            var p2 = cutChain(c, 'cellulose', yc2, (t < 12.5 ? 1 : 1 - seg(t, 12.5, 12.9)) * seg(t, 6.2, 6.6), T);
            contactMarks(c, Rc.touch, t - 6.5 >= 1.9 ? 1 : 0);
            lab.what = { pts: p2, text: 'cellulose: does not fit' };
          } else {
            var yc3 = bounceY(Rp.yc, t - 13.4);
            var p3 = cutChain(c, 'protein', yc3, seg(t, 12.9, 13.3), T);
            contactMarks(c, Rp.touch, t - 13.4 >= 1.9 ? 1 : 0);
            lab.what = { pts: p3, text: 'protein: does not fit' };
          }
        },
        labels: function (t) {
          var it = [];
          if (lab.what) { var b = boxOf(lab.what.pts, 26); it.push({ id: 'w', text: lab.what.text, x: b.cx - 40, y: b.y, side: 'T' }); }
          if (lab.site) it.push({ id: 's', text: t >= 6 ? 'active site: empty' : 'active site', x: lab.site[0], y: lab.site[1] + 2, side: 'B' });
          return it;
        }
      });
    }
  }));

  /* ======================================================================= 5. A real enzyme is denatured (station 5)
     Amylase's real chain (1SMD), its 21 active-site amino acids teal (measured), shaking more as it is heated; above the
     optimum it loosens (the loosening is drawn by the computer: tools/enzyme-models.py) and stays loose when it cools. */
  L.add('denfilm', Film({
    title: 'A real enzyme is denatured',
    aria: 'The chain of a real amylase molecule, folded, with the amino acids of its active site close together. Heated, it shakes more. Above the optimum the folded chain loosens and the amino acids of the active site move apart: the active site has lost its shape. Cooled, it stays loose, and a starch molecule that meets it cannot bind.',
    key: [['amyBeads', 'amylase: its chain of amino acids'], ['siteBeads', 'the amino acids of its active site'], ['glcRing', 'a glucose unit (in starch)', [0, 3]]],
    M: [0, 4.5, 9, 15.5, 20],
    more: ['ib', 'See which bonds break: heat an enzyme yourself in the simulation. The bonds that hold its shape are IB Higher Level (B1.2.9).', 'https://nlcsbiology.com/protein-enzyme-sim/?open=amylase', 'Protein & Enzyme Sim'],
    notes: [['The folded chain is measured (PDB 1SMD); the loosened chain is drawn by the computer: a denatured chain has no one shape.']],
    steps: [
      { t: 0, still: 4.3, h: 'Folded', p: [['ig', 'The chain of amino acids is folded into the enzyme’s 3D shape. The amino acids of the active site lie close together, and starch fits the active site.']] },
      { t: 4.5, still: 8.8, h: 'Heated', p: [['ig', 'As the temperature rises, the chain shakes more.']] },
      { t: 9, still: 15.3, h: 'Denatured', p: [['ig', 'Above the optimum, the folded shape is lost. The amino acids of the active site move apart: the active site has lost its shape.']] },
      { t: 15.5, still: 20, h: 'Cooled', p: [['ig', 'Cooled again, the chain does not fold back. The enzyme stays denatured: starch meets it, but no active site has the shape of starch, so starch cannot bind.']] }
    ],
    make: function () {
      var W = 560, H = 400, s = 34, cx = 280, cy = 214, lab = {};
      return scene(W, H, {
        draw: function (c, t, amb) {
          var T = t + amb, k = ease(seg(t, 9.4, 14.6)), amp = (t < 4.5 ? .015 : t < 9 ? lerp(.015, .12, seg(t, 4.5, 7.5)) : t < 15.5 ? .12 : lerp(.12, .015, seg(t, 15.5, 17))) * s;
          var P = loose(k); if (!P) return;
          var S = siteAA(), Q = project(P, { yaw: -.3, pitch: .15 }, cx, cy, s), zl = 1e9, zh = -1e9, sx = 0, sy = 0, n = 0;
          Q.forEach(function (q) { zl = Math.min(zl, q.z); zh = Math.max(zh, q.z); });
          var items = [];
          Q.forEach(function (q, i) {
            var jx = amp * Math.sin(T * 9 + i * 2.3), jy = amp * Math.cos(T * 8 + i * 1.7), x = q.x + jx, y = q.y + jy, fog = .36 * (zh - q.z) / Math.max(.1, zh - zl);
            if (S[i]) { sx += x; sy += y; n++; }
            items.push({ z: q.z, f: function () { D.bead(c, x, y, .17 * s, S[i] ? '#48D6C4' : '#E2A242', null, fog); } });
          });
          items.sort(function (a, b) { return a.z - b.z; }).forEach(function (it) { it.f(); });
          lab.site = n ? [sx / n, sy / n] : null; lab.k = k;
          /* step 4: a starch molecule comes to where the active site was, hits the loose chain and bounces away: it cannot fit */
          lab.st = null;
          /* step 1: starch fits the folded active site; as the heating starts it leaves, the way it came */
          if (t < 5.6 && lab.site) {
            var ox = lab.site[0] - 16, oy = lab.site[1] - 18, go = ease(seg(t, 4.5, 5.6));
            lab.st = flatSugar(c, ox - 160 * go, oy - 120 * go, 3, .5, s * 1.3, 1 - seg(t, 5.2, 5.6));
            lab.stText = 'starch: fits';
          }
          if (t >= 16 && lab.site) {
            var ub = t - 16.2, tx = lab.site[0] - 16, ty = lab.site[1] - 18, fx = tx - 160, fy = ty - 120, L0 = Math.hypot(tx - fx, ty - fy), ux = (tx - fx) / L0, uy = (ty - fy) / L0;
            var a = ease(clamp(ub / 1.4)), back = ub < 1.4 ? 0 : ub < 1.7 ? 26 * Math.sin((ub - 1.4) / .3 * Math.PI / 2) : ub < 2.2 ? 26 + 14 * ease((ub - 1.7) / .5) : 40;
            var gx = lerp(fx, tx, a) - ux * back, gy = lerp(fy, ty, a) - uy * back;
            lab.st = flatSugar(c, gx, gy, 3, .5, s * 1.3, seg(t, 16, 16.4));
            if (ub >= 1.4) EnzDraw.cut.marks(c, [[tx + 6, ty + 6]], 1);
            lab.stText = 'starch: does\u00A0not\u00A0fit';
          }
          /* a thermometer in words, top left */
          c.fillStyle = '#EAF2F8'; c.font = '600 14px Inter, system-ui, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'top';
          c.fillText(t < 4.5 ? 'about 37 °C' : t < 9 ? 'heating' : t < 15.5 ? 'hot: above the optimum' : 'cooled', 18, 16);
        },
        labels: function () {
          if (!lab.site) return [];
          var it = [{ id: 's', text: lab.k > .6 ? 'the active site: lost its shape' : 'active site', x: lab.site[0], y: lab.site[1], side: 'B' }];
          if (lab.st) it.push({ id: 'st', text: lab.stText, x: lab.st.cx, y: lab.st.y, side: 'T' });
          return it;
        }
      });
    }
  }));

  /* ======================================================================= 6. pH and the active site (station 6)
     A model, drawn as a cut through an active site (not a real enzyme's): its wall carries charged groups (− and +) that
     match the substrate's. Far from the optimum pH the charges change (H⁺ ions join or leave them), the wall moves and the
     substrate no longer fits. Then three real enzymes on the pH scale, each where it works in the gut. */
  function groove(c, x, y, k, wob) {
    /* k 0 the active site at the optimum … 1 lost its shape; the outline is one closed shape that changes, never swaps */
    var w = lerp(92, 40, k), d = lerp(64, 22, k), tilt = .25 * k;
    c.beginPath(); c.moveTo(x - 180, y - 60);
    c.lineTo(x - w - 18, y - 60 + 30 * tilt);
    c.bezierCurveTo(x - w, y - 60, x - w + 10 * wob, y - 60 + d, x - w * .4, y - 60 + d + 8);
    c.bezierCurveTo(x, y - 60 + d + 18 * (1 - k), x + w * .4, y - 60 + d + 8, x + w - 10 * wob, y - 60 + d - 6 * k);
    c.bezierCurveTo(x + w, y - 60 - 4 * k, x + w + 6, y - 60, x + w + 18, y - 60 - 26 * tilt);
    c.lineTo(x + 180, y - 60); c.lineTo(x + 180, y + 130); c.lineTo(x - 180, y + 130); c.closePath();
    c.fillStyle = '#C98F3A'; c.fill(); c.strokeStyle = '#8A520C'; c.lineWidth = 2; c.stroke();
    return { L: [x - w * .7, y - 60 + d * .5], R: [x + w * .7, y - 60 + d * .5], B: [x, y - 60 + d + 4] };
  }
  function charge(c, x, y, sign, on) {
    c.beginPath(); c.arc(x, y, 11, 0, TAU); c.fillStyle = on === false ? 'rgba(200,210,220,.35)' : sign > 0 ? '#5B8DEF' : '#EF5B5B'; c.fill();
    c.strokeStyle = '#fff'; c.lineWidth = 1.2; c.stroke();
    c.fillStyle = '#fff'; c.font = '700 15px Inter, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(on === false ? '0' : sign > 0 ? '+' : '−', x, y + .5);
  }
  function phScale(c, x0, x1, y, mark, glow) {
    for (var i = 0; i < 14; i++) {
      var col = ['#E23B3B', '#EC5A2A', '#F2792A', '#F6A323', '#F2C21B', '#CFD21B', '#8CC63F', '#3FB25E', '#2EA7A0', '#2B8CC4', '#3C64B4', '#2F55A8', '#284A96', '#203C80'][i];   /* the alkaline end in blues: violet is kept for IB */
      c.fillStyle = col; c.fillRect(x0 + i * (x1 - x0) / 14, y, (x1 - x0) / 14 + .5, 14);
    }
    c.fillStyle = '#C9D6E4'; c.font = '500 12px Inter, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'top';
    for (var p = 1; p <= 14; p++) c.fillText(String(p), x0 + (p - .5) * (x1 - x0) / 14, y + 18);
    c.textAlign = 'left'; c.fillText('pH', x1 + 8, y + 1);
    var a0 = c.globalAlpha;   /* the marks keep the fade of the whole scale */
    (mark || []).forEach(function (m) {
      var x = x0 + (m.ph - .5) * (x1 - x0) / 14, on = !glow || glow === m.id;
      c.globalAlpha = a0 * (on ? 1 : .35);
      c.strokeStyle = '#EAF2F8'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y - 4); c.lineTo(x, y - 30 - m.row * 46); c.stroke();
      var al = m.align || 'center', dx = al === 'left' ? -4 : 0;
      c.fillStyle = '#EAF2F8'; c.font = '700 13px Inter, system-ui, sans-serif'; c.textAlign = al; c.textBaseline = 'bottom'; c.fillText(m.name, x + dx, y - 48 - m.row * 46);
      c.fillStyle = '#9FB3C6'; c.font = '500 12px Inter, system-ui, sans-serif'; c.fillText(m.where, x + dx, y - 33 - m.row * 46);
      c.globalAlpha = a0;
    });
  }
  var ENZ_PH = [{ id: 'pepsin', name: 'pepsin', where: 'stomach, about pH 2', ph: 2, row: 0 }, { id: 'amylase', name: 'salivary amylase', where: 'mouth, about pH 6.8', ph: 6.8, row: 1 }, { id: 'trypsin', name: 'trypsin', where: 'small intestine, about pH 8', ph: 8, row: 0, align: 'left' }];
  global.EnzDraw.phScale = phScale; global.EnzDraw.ENZ_PH = ENZ_PH;
  L.add('phfilm', Film({
    title: 'pH and the active site',
    aria: 'A model of an active site, cut through, with charged groups on its wall that match the charges of the substrate. At the optimum pH the substrate fits. Further from the optimum pH some charges change, the shape of the active site changes and the substrate fits less well. Far from it the active site loses its shape: the enzyme is denatured. Pepsin works best at about pH 2 in the stomach, salivary amylase at about pH 6.8 in the mouth and trypsin at about pH 8 in the small intestine.',
    key: [['chargeNeg', 'a negative charge', [0, 1, 2]], ['chargePos', 'a positive charge', [0, 1, 2]], ['hion', 'a hydrogen ion (H⁺)', [1, 2]]],
    M: [0, 5.5, 11.5, 17, 23],
    more: ['ib', 'See which bonds break: change the pH yourself in the simulation. The bonds that hold an enzyme’s shape are IB Higher Level (B1.2.9).', 'https://nlcsbiology.com/protein-enzyme-sim/?open=amylase', 'Protein & Enzyme Sim'],
    notes: [['A model: a cut through an active site, with its charges, not a real enzyme.']],
    /* IB lines: step 2 B1.2.9 (HL); step 3 C1.1.8 and B1.2.5 (SL and HL) */
    steps: [
      { t: 0, still: 5.3, h: 'The optimum pH', p: [['ig', 'At its optimum pH an enzyme works fastest: its active site has the shape that fits the substrate best.', 'card']] },
      { t: 5.5, still: 11.3, h: 'Away from the optimum', p: [['ig', 'Further from the optimum pH, the shape of the active site changes. The substrate fits less well.', 'card'], ['ibhl', 'Hydrogen ions join or leave the **amine** and **carboxyl groups** of R groups, so their **charges** change. **Ionic bonds** between R groups break, and the shape changes.']] },
      { t: 11.5, still: 16.8, h: 'Denatured by pH', p: [['ig', 'Far from the optimum pH, the substrate no longer fits: the enzyme is **denatured**.', 'card'], ['ig', 'The substrate returns to the active site, but it cannot enter: it rests on top.'], ['ib', 'A very acidic or very alkaline solution changes the protein’s structure: **denaturation**. The rate falls to zero.']] },
      { t: 17, still: 23, h: 'Different enzymes, different optimum pH', p: [['ig', 'Each enzyme has its own optimum pH, matched to where it works.', 'card']] }
    ],
    make: function () {
      var W = 560, H = 400, lab = {};
      return scene(W, H, {
        draw: function (c, t, amb) {
          var T = t + amb, sc = seg(t, 17, 18.2);
          if (sc < 1) {
            c.globalAlpha = 1 - sc;
            var k = t < 5.5 ? 0 : t < 11.5 ? .35 * ease(seg(t, 6, 8.5)) : .35 + .65 * ease(seg(t, 11.8, 14.5)), wob = Math.sin(T * 2) * .3;
            c.fillStyle = '#EAF2F8'; c.font = '600 14px Inter, system-ui, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'top';
            c.fillText(t < 5.5 ? 'at the optimum pH' : t < 11.5 ? 'further from the optimum pH' : 'far from the optimum pH', 18, 16);
            var g = groove(c, 280, 236, k, wob), lost = seg(t, 6.6, 7.4);
            /* the active site's charges: at the optimum one − and one +; H⁺ ions join the − charge as the pH falls */
            var yS = g.B[1] - 30;
            charge(c, 280 - 84, yS, -1, lost > .5 ? false : true);
            charge(c, 280 + 84, yS, +1, true);
            g.L = [280 - 84, yS];
            if (t >= 5.5) {
              for (var i = 0; i < 7; i++) {
                var ph = i * .9 + 1, hx = 60 + i * 66 + 10 * Math.sin(T * .8 + ph), hy = 60 + 14 * Math.sin(T * .6 + 2 * ph);   /* below the words at the top, above the substrate */
                if (i === 2) { var u = ease(seg(t, 5.8, 6.8)); hx = lerp(hx, g.L[0] - 14, u); hy = lerp(hy, g.L[1] - 14, u); }
                c.beginPath(); c.arc(hx, hy, 11, 0, TAU); c.fillStyle = '#FFE680'; c.fill(); c.fillStyle = '#5B4A00'; c.font = '700 12px Inter, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('H⁺', hx, hy + .5);
              }
            }
            /* the substrate: its charges match the active site's; it sits in the site at the optimum, and is pushed out as the site changes */
            /* step 2: pushed part of the way out (it fits less well); step 3: right out (it no longer fits) */
            var out = t < 5.5 ? 0 : t < 11.5 ? .25 * ease(seg(t, 7, 10.5)) : .25 + .75 * ease(seg(t, 12, 14.5)), sx = 280, sy = lerp(yS, 120, out), wid = 120;
            /* step 3, then: it comes back to the site that has lost its shape, hits it, bounces and rests on top: it does not fit */
            var ub = t - 14.6, rest = 236 - 60 - 18;   /* the pill's foot on the flattened rim (the groove's top is at y 176) */
            if (t >= 14.6 && t < 17) sy = ub < 1 ? lerp(120, rest, ease(ub)) : ub < 1.3 ? rest - 12 * Math.sin((ub - 1) / .3 * Math.PI / 2) : ub < 1.7 ? rest - 12 * Math.cos((ub - 1.3) / .4 * Math.PI / 2) : rest;
            lab.noFit = t >= 15.6 && t < 17;
            /* in step 2 it also tilts: half in the site, it fits less well */
            var tilt = t < 5.5 ? 0 : t < 11.5 ? -.22 * ease(seg(t, 7, 10.5)) : -.22 * (1 - ease(seg(t, 12, 14.5)));
            c.save(); c.translate(sx, sy); c.rotate(tilt);
            c.fillStyle = D.rgba(C.sugar, .95); D.rr(c, -wid / 2, -18, wid, 36, 16); c.fill(); c.strokeStyle = C.sugarLo; c.lineWidth = 1.6; c.stroke();
            charge(c, -48, 0, +1, true); charge(c, 48, 0, -1, true);
            c.restore();
            if (lab.noFit) EnzDraw.cut.marks(c, [[280 - 30, 236 - 58], [280 + 30, 236 - 58]], 1);   /* under the flat of its foot, clear of its charges */
            lab.sub = [sx, sy - 18]; lab.site = [280, g.B[1] + 20];
            c.globalAlpha = 1;
          }
          if (sc > 0) {
            c.globalAlpha = sc;
            /* each enzyme lit in turn, then all three */
            phScale(c, 40, 500, 300, ENZ_PH, t < 18.2 || t >= 22.4 ? null : t < 19.8 ? 'pepsin' : t < 21.4 ? 'amylase' : 'trypsin');
            c.globalAlpha = 1;
          }
          lab.sc = sc;
        },
        labels: function (t) {
          if (t >= 17 || !lab.sub) return [];
          return [{ id: 'sub', text: t >= 11.5 ? 'substrate: does\u00A0not\u00A0fit' : 'substrate', x: lab.sub[0], y: lab.sub[1], side: 'T' }, { id: 'site', text: t < 13.5 ? 'active site' : 'active site: lost its shape', x: lab.site[0], y: lab.site[1], side: 'B' }];
        }
      });
    }
  }));

  /* ======================================================================= 7. Induced fit (IB Biology, station 3)
     Human glucokinase, measured twice: open with no glucose (1V4T) and closed round glucose (1V4S), laid on its large part.
     The film moves each amino acid from its first measured place to its second along a straight line (the path between is
     drawn, not measured). The large part is steel blue, the part that moves lime green. */
  /* each point of a glucokinase surface: the part ('L' large, 'S' the part that moves) of its nearest amino acid in the same shape */
  function gkParts(M, P, dom) {
    if (M.parts) return M.parts;
    var out = [];
    for (var i = 0; i < M.v.length; i++) {
      var v = M.v[i], best = 1e9, d = 'L';
      for (var j = 0; j < P.length; j++) { var p = P[j], e = (p[0] - v[0]) * (p[0] - v[0]) + (p[1] - v[1]) * (p[1] - v[1]) + (p[2] - v[2]) * (p[2] - v[2]); if (e < best) { best = e; d = dom[j]; } }
      out.push(d);
    }
    return (M.parts = out);
  }
  L.add('fitfilm', Film({
    title: 'Induced fit (IB Biology)',
    aria: 'Human glucokinase, measured open and closed. Glucose enters the cleft between its two parts, and the enzyme closes round it. The active site changes shape as the substrate binds.',
    key: [['gkL', 'glucokinase: its large part'], ['gkS', 'its part that moves'], ['glcRing', 'glucose', [1, 2, 3]]],
    M: [0, 4.5, 9, 14.5, 18],
    notes: [['Both shapes are measured (PDB 1V4T, open; 1V4S, closed round glucose); the movement between them is drawn.']],
    /* IB lines: C1.1.5 (SL and HL) */
    steps: [
      { t: 0, still: 4.3, h: 'Open', p: [['ib', 'Glucokinase has two parts with a **cleft** between them. Without its substrate the enzyme is **open**.']] },
      { t: 4.5, still: 8.8, h: 'Glucose binds', p: [['ib', 'Glucose enters the cleft and **binds to the active site**.']] },
      { t: 9, still: 14.3, h: 'The enzyme closes', p: [['ib', 'As glucose binds, the enzyme changes shape: its moving part swings and closes round the glucose. This is **induced fit**: both the substrate and the enzyme change shape when binding occurs.']] },
      { t: 14.5, still: 18, h: 'Closed', p: [['ib', '**Closed**, the active site **fits the substrate closely**, and the reaction can happen.'], ['bey', 'In 1958 Daniel Koshland proposed **induced fit**; the older **lock-and-key model** has a rigid active site.']] }
    ],
    make: function () {
      var W = 560, H = 400, s = 46, cx = 284, cy = 222, view = { yaw: .2, pitch: .1 }, lab = {};
      return scene(W, H, {
        draw: function (c, t, amb) {
          var G = gk(); if (!G) return;
          var T = t + amb, k = ease(seg(t, 10.8, 14.2)), bead = seg(t, 4.6, 5.4) * (1 - seg(t, 14.5, 15.4));   /* the open surface through step 1; the chain from step 2 */
          var Zs = null;
          if (bead < 1) {
            var M = t < 9 ? G.sOpen : G.sClosed;
            var DV = gkParts(M, t < 9 ? G.open : G.closed, G.dom);   /* each point of the surface takes the part of its nearest amino acid */
            Zs = onLayer(c, 1 - bead, function (g) { return paintSurf(g, M, cx, cy, s, view, function (i) { return DV[i] === 'S' ? [158, 211, 106] : [143, 179, 217]; }); });
            if (bead > .5) Zs = null;
          }
          if (bead > 0) {
            var P = G.open.map(function (p, i) { var q = G.closed[i]; return [lerp(p[0], q[0], k), lerp(p[1], q[1], k), lerp(p[2], q[2], k)]; });
            var Q = project(P, view, cx, cy, s), zl = 1e9, zh = -1e9, items = [];
            Q.forEach(function (q) { zl = Math.min(zl, q.z); zh = Math.max(zh, q.z); });
            c.globalAlpha = bead;
            Q.forEach(function (q, i) { var fog = .36 * (zh - q.z) / Math.max(.1, zh - zl); items.push({ z: q.z, f: function () { D.bead(c, q.x, q.y, .2 * s, G.dom[i] === 'S' ? '#9ED36A' : '#8FB3D9', null, fog); } }); });
            items.sort(function (a, b) { return a.z - b.z; }).forEach(function (it) { it.f(); });
            c.globalAlpha = 1;
          }
          /* glucose: from the water into the cleft (its measured place in the closed enzyme) */
          if (t >= 4.5) {
            var u = ease(seg(t, 5.2, 8.6)), off = [lerp(4.2, 0, u), lerp(3.2, 0, u), lerp(2, 0, u)];
            var Pg = project(G.glc, view, cx, cy, s).map(function (q) { return { x: q.x + off[0] * s, y: q.y - off[1] * s, z: q.z + off[2] }; });
            /* glucose as the station's other animation draws a glucose unit: one gold ring, at its measured place */
            var gx = Pg.reduce(function (a, q) { return a + q.x; }, 0) / Pg.length, gy = Pg.reduce(function (a, q) { return a + q.y; }, 0) / Pg.length, gz = Pg.reduce(function (a, q) { return a + q.z; }, 0) / Pg.length;
            lab.g = flatSugar(c, gx, gy, 1, .3, s, behind(Zs, gx, gy, gz) ? .45 : 1);
          } else lab.g = null;
          /* the cleft, named while the enzyme is open: where glucose binds */
          var Pc = project(G.glc, view, cx, cy, s);
          lab.cleft = t < 4.5 ? [Pc.reduce(function (a, q) { return a + q.x; }, 0) / Pc.length, Pc.reduce(function (a, q) { return a + q.y; }, 0) / Pc.length] : null;
        },
        labels: function (t) {
          var it = [];
          if (lab.g) it.push({ id: 'g', text: 'glucose', x: lab.g.cx, y: lab.g.y, side: 'T' });
          if (lab.cleft) it.push({ id: 'c', text: 'the cleft', x: lab.cleft[0], y: lab.cleft[1], side: 'B' });
          return it;
        }
      });
    }
  }));

  /* ======================================================================= How might life have begun? The first catalysts (beyond the syllabus, a pop-up)
     Daniel, 28 Nov 2026: a story, with an animation, of the alkaline hydrothermal vent hypothesis: metal minerals in the walls
     of the vents' pores as the first catalysts, their products held in the pores, enzymes later; "all anchored in real research".
     The Life on Earth Hub tells the whole story of the first cell; this film stays on catalysts. 29 Nov 2026: "You jump from having
     more molecules colliding to then came enzymes, missing some steps": the stages of Nick Lane's laboratory (Harrison et al.,
     Annu Rev Ecol Evol Syst 2023, Figures 2 and 6), each with what a laboratory has shown and what it has not. Sources (the i): Altair
     et al., JACS 2025 (CO2 + H2 to formate and acetate on Fe-S and Fe-Ni-S minerals, no enzymes); Barge et al., PNAS 2019 (alanine
     on iron oxyhydroxide); McCollom et al. 1999 (lipids at 175 °C); Jordan et al. 2019 (bags from 6 fatty acids and 6 alcohols, 70 °C,
     salt, pH 7–13) and 2021 (Fe-S clusters with cysteine); Zhu & Szostak 2009 (growth and division); Nunes Palmeira et al., PLOS
     Biology 2026 (a model: growth before information); Gianni et al., Science 2026 (QT45); Moody et al. 2024 (LUCA, 4.2 Ga);
     Understanding Evolution, UC Berkeley; Nick Lane, The Vital Question (2015). NEVER cite Purvis et al. 2024 (long fatty acids at
     90 °C): retracted 7 Aug 2025, its peaks were misidentified. Scales: step 1 the photograph; steps 2, 4 and 9 a cut through a
     chimney's wall (pores a fraction of a millimetre); step 3 zooms about 100,000 times, its atoms at their true sizes; the
     molecules, protocells, enzyme and cells of steps 5 to 9 are drawn, not to scale. */
  var VENT_IMG = null;
  function ventImg() {
    if (!VENT_IMG && global.Image) { VENT_IMG = new Image(); VENT_IMG.onload = function () { global.dispatchEvent(new Event('resize')); }; VENT_IMG.src = 'assets/photos/lost-city-900.jpg'; }   /* drawn again once it arrives */
    return VENT_IMG && VENT_IMG.complete && VENT_IMG.naturalWidth ? VENT_IMG : null;
  }
  global.EnzDraw.ventImg = function () { ventImg(); };
  var PORES = [[110, 172, 34, 25], [200, 232, 30, 23], [285, 160, 36, 27], [372, 226, 32, 24], [452, 166, 30, 23], [160, 268, 22, 15], [412, 128, 20, 14]];
  var PATHS = [[[200, 300], [200, 232], [110, 172], [110, 100]], [[372, 300], [372, 226], [285, 160], [285, 100]], [[372, 226], [452, 166], [452, 100]], [[160, 300], [160, 268], [200, 232]]];
  /* each atom: its three shades (light, mid, dark: MolDraw.ball) and its radius in px at 70 px to 1 nm; H, C and O are the estate's */
  var ATOM = { Fe: [['#F4C1A0', '#D97A3A', '#8A4318'], 9.5], Ni: [['#C9F2CF', '#5FBF6A', '#2E7A38'], 9], S: [['#FFF4B0', '#E8D44D', '#9C8A1C'], 10], C: [C.C, 8.5], O: [C.O, 8.5], H: [C.H, 5.5] };
  function atom(c, el, x, y, a) { var q = ATOM[el]; c.globalAlpha = a == null ? 1 : a; D.ball(c, x, y, q[1], q[0]); c.globalAlpha = 1; }
  function along(P, u) {   /* a point a share u of the way along a polyline */
    var L = 0, seg2 = []; for (var i = 1; i < P.length; i++) { var d = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); seg2.push(d); L += d; }
    var want = u * L; for (var k = 0; k < seg2.length; k++) { if (want <= seg2[k]) { var f = want / seg2[k]; return [lerp(P[k][0], P[k + 1][0], f), lerp(P[k][1], P[k + 1][1], f)]; } want -= seg2[k]; }
    return P[P.length - 1];
  }
  function wall(c, T, fill) {
    /* the cold ocean above, the warm vent water below, and between them a wall of mineral rock full of pores */
    var g = c.createLinearGradient(0, 0, 0, 400); g.addColorStop(0, '#16385C'); g.addColorStop(.25, '#1B3F63'); g.addColorStop(.75, '#4A3020'); g.addColorStop(1, '#6B3E1E');
    c.fillStyle = g; c.fillRect(0, 0, 560, 400);
    c.fillStyle = '#5E5A52'; c.fillRect(30, 100, 500, 200);
    var R = rng(11);
    for (var i = 0; i < 140; i++) { c.fillStyle = ['#8C7A3C', '#6F6A60', '#A08C4A'][i % 3]; c.fillRect(30 + R() * 500, 100 + R() * 200, 2.2, 2.2); }   /* grains of the iron, nickel and sulfur minerals */
    c.strokeStyle = '#101820'; c.lineCap = 'round';
    PATHS.forEach(function (P) { c.lineWidth = 12; c.beginPath(); P.forEach(function (p, k) { if (k) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }); c.stroke(); });
    PORES.forEach(function (p) { c.fillStyle = '#101820'; c.beginPath(); c.ellipse(p[0], p[1], p[2], p[3], 0, 0, TAU); c.fill(); });
    /* the warm water rising through the pores: each dot stands for very many molecules */
    for (var k = 0; k < 26; k++) {
      var P = PATHS[k % PATHS.length], u = ((T * .07 + k * .137) % 1), q = along(P, u);
      c.fillStyle = 'rgba(255,170,90,' + (.85 - .5 * u) + ')'; c.beginPath(); c.arc(q[0] + 3 * Math.sin(T + k), q[1], 2.6, 0, TAU); c.fill();
    }
    if (fill > 0) PORES.forEach(function (p, j) {   /* the new molecules collect in the pores */
      var n = Math.round(fill * (10 + j % 4)), R2 = rng(40 + j);
      for (var m = 0; m < n; m++) { var a = R2() * TAU, r = Math.sqrt(R2()) * .8; var px = p[0] + Math.cos(a) * r * p[2] + 1.5 * Math.sin(T * 2 + m), py = p[1] + Math.sin(a) * r * p[3];
        /* some react again, to larger molecules: amino acids and fatty acids */
        if (fill > .7 && m % 5 === 1) D.ball(c, px, py, 3.6, m % 2 ? ['#CFE4FF', '#6FA8EC', '#2E62A8'] : ['#FFD0E6', '#F472B6', '#A82F72']);
        else if (fill > .7 && m % 5 === 3) fattyAcid(c, px, py, a + m, 10, 2.8);
        else { c.fillStyle = '#FFC95C'; c.beginPath(); c.arc(px, py, 2.4, 0, TAU); c.fill(); }
      }
    });
  }
  function lattice(c, x0, y0, cols, rows, sp, a) {   /* a mineral of iron, nickel and sulfur, cut through: its atoms in rows */
    for (var j = 0; j < rows; j++) for (var i = 0; i < cols; i++) {
      var el = (i + j) % 2 ? 'S' : ((i * 3 + j * 5) % 7 === 0 ? 'Ni' : 'Fe');
      atom(c, el, x0 + i * sp + (j % 2) * sp / 2, y0 + j * sp * .86, a);
    }
  }
  function mol(c, kind, x, y, ang, a) {   /* at one scale: 70 px to 1 nm */
    var cs = Math.cos(ang), sn = Math.sin(ang), P = function (dx, dy) { return [x + dx * cs - dy * sn, y + dx * sn + dy * cs]; };
    if (kind === 'h2') { var p = P(-2.6, 0), q = P(2.6, 0);   /* bonds at their true lengths: H-H 0.074 nm, C=O 0.116 nm, formate's C-O 0.125 nm and C-H 0.109 nm */ atom(c, 'H', p[0], p[1], a); atom(c, 'H', q[0], q[1], a); }
    else if (kind === 'co2') { var o1 = P(-8.1, 0), o2 = P(8.1, 0); atom(c, 'O', o1[0], o1[1], a); atom(c, 'O', o2[0], o2[1], a); atom(c, 'C', x, y, a); }
    else { var f1 = P(-7.5, 4.5), f2 = P(7.5, 4.5), fh = P(0, -7.6); atom(c, 'H', fh[0], fh[1], a); atom(c, 'O', f1[0], f1[1], a); atom(c, 'O', f2[0], f2[1], a); atom(c, 'C', x, y, a); }   /* formate, HCOO- */
  }
  function feCube(c, x, y, a) {   /* a cluster of four iron and four sulfur atoms, at alternate corners of a cube */
    var k = 15, pts = [[-1, -1, -1], [1, 1, -1], [1, -1, 1], [-1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1], [1, 1, 1]];
    var pr = pts.map(function (p, i) { var z = p[2]; return { x: x + (p[0] + .45 * z) * k, y: y + (p[1] - .35 * z) * k, z: z, el: i < 4 ? 'Fe' : 'S' }; });
    c.strokeStyle = 'rgba(234,242,248,.6)'; c.lineWidth = 2;
    for (var i = 0; i < 4; i++) for (var j = 4; j < 8; j++) { if (Math.abs(pts[i][0] - pts[j][0]) + Math.abs(pts[i][1] - pts[j][1]) + Math.abs(pts[i][2] - pts[j][2]) === 2) { c.globalAlpha = a; c.beginPath(); c.moveTo(pr[i].x, pr[i].y); c.lineTo(pr[j].x, pr[j].y); c.stroke(); } }
    c.globalAlpha = 1;
    pr.slice().sort(function (p, q) { return p.z - q.z; }).forEach(function (p) { atom(c, p.el, p.x, p.y, a); });
  }
  /* --- the steps between the pores and the first cells: a fatty acid (a head and one tail), a membrane of two layers of them, a protocell --- */
  var LIP = { head: ['#FFE9C4', '#E9B66D', '#A87533'], tail: 'rgba(247,231,196,.7)' };   /* the Membrane Lab's colours */
  function fattyAcid(c, x, y, ang, len, r) {   /* its head at x, y; its tail towards ang */
    var ux = Math.cos(ang), uy = Math.sin(ang), nx = -uy, ny = ux, w = len * .1;
    c.strokeStyle = LIP.tail; c.lineWidth = Math.max(1.2, r * .42); c.lineCap = 'round';
    c.beginPath(); c.moveTo(x + ux * r * .6, y + uy * r * .6);
    c.bezierCurveTo(x + ux * len * .4 + nx * w * 2, y + uy * len * .4 + ny * w * 2, x + ux * len * .7 - nx * w * 2, y + uy * len * .7 - ny * w * 2, x + ux * len, y + uy * len); c.stroke();
    D.ball(c, x, y, r, LIP.head);
  }
  function circlePts(cx, cy, R) { var P = []; for (var i = 0; i < 160; i++) { var a = i / 160 * TAU; P.push([cx + R * Math.cos(a), cy + R * Math.sin(a)]); } return P; }
  /* a closed line that narrows at its middle as a dividing cell does (a Cassini oval): e from 0, a circle, to 1, two lobes that touch */
  function ovalPts(cx, cy, R, e) {
    var P = [], a = R * 1.2533 * e, b = R * (1 + .2533 * e * e);
    for (var i = 0; i < 160; i++) { var th = i / 160 * TAU, s2 = Math.sin(2 * th), r = Math.sqrt(Math.max(1, a * a * Math.cos(2 * th) + Math.sqrt(Math.max(0, b * b * b * b - a * a * a * a * s2 * s2)))); P.push([cx + r * Math.cos(th), cy + r * Math.sin(th)]); }
    return P;
  }
  /* the fatty acids of a membrane along a closed line: two layers, heads to the water, tails inside */
  function lipidsOf(P, th, gap) {
    var out = [];
    [1, -1].forEach(function (side) {
      var Q = P.map(function (p, i) {
        var u = P[(i + 1) % P.length], v = P[(i + P.length - 1) % P.length], dx = u[0] - v[0], dy = u[1] - v[1], n = Math.hypot(dx, dy) || 1;
        return { x: p[0] + side * th * dy / n, y: p[1] - side * th * dx / n, ang: Math.atan2(side * dx / n, -side * dy / n) };
      }), L0 = 0, seg2 = Q.map(function (q, i) { var w = Q[(i + 1) % Q.length], d = Math.hypot(w.x - q.x, w.y - q.y); L0 += d; return d; });
      var N = Math.max(8, Math.round(L0 / gap)), step = L0 / N, k = 0, acc = 0;
      for (var j = 0; j < N; j++) {
        var want = j * step; while (acc + seg2[k] < want && k < Q.length - 1) { acc += seg2[k]; k += 1; }
        var fr = seg2[k] ? (want - acc) / seg2[k] : 0, q0 = Q[k], q1 = Q[(k + 1) % Q.length];
        out.push({ x: lerp(q0.x, q1.x, fr), y: lerp(q0.y, q1.y, fr), ang: q0.ang });
      }
    });
    return out;
  }
  function membraneOf(c, P, th, gap, r) { lipidsOf(P, th, gap).forEach(function (q) { fattyAcid(c, q.x, q.y, q.ang, th * .92, r); }); }
  function poreIn(c, zoom) {   /* inside one pore: the mineral rock at the edge, the warm water within */
    c.fillStyle = '#5E5A52'; c.fillRect(0, 0, 560, 400);
    var R = rng(23); for (var i = 0; i < 150; i++) { c.fillStyle = ['#8C7A3C', '#6F6A60', '#A08C4A'][i % 3]; c.beginPath(); c.arc(R() * 560, R() * 400, 2 + R() * 2.4, 0, TAU); c.fill(); }
    var g = c.createRadialGradient(280, 190, 40, 280, 200, 320); g.addColorStop(0, '#16385C'); g.addColorStop(1, '#0E2238'); c.fillStyle = g;
    c.beginPath(); c.ellipse(280, 200, 268 * zoom, 190 * zoom, 0, 0, TAU); c.fill();
  }
  function cluster(c, x, y) {   /* four iron and four sulfur atoms, at alternate corners of a cube, seen small, held by four amino acids */
    [[-13, -7, '#6FA8EC'], [15, -13, '#F472B6'], [14, 8, '#6FA8EC'], [-9, 11, '#F472B6']].forEach(function (a) { D.ball(c, x + a[0], y + a[1], 4.4, a[2] === '#6FA8EC' ? ['#CFE4FF', '#6FA8EC', '#2E62A8'] : ['#FFD0E6', '#F472B6', '#A82F72']); });
    [[-4, -4, 'Fe'], [4, -4, 'S'], [-4, 4, 'S'], [4, 4, 'Fe'], [-1, -7, 'S'], [7, -7, 'Fe'], [7, 1, 'S'], [-1, 1, 'Fe']].forEach(function (a) { D.ball(c, x + a[0], y + a[1], 4.2, ATOM[a[2]][0]); });
  }
  var FREE = [86, 120];   /* the free fatty acid that step 5 names */
  var MEMB = lipidsOf(circlePts(320, 200, 84), 18, 11), RM = rng(77);
  var LSTART = MEMB.map(function () { var a = RM() * TAU, r = Math.sqrt(RM()); return { x: 280 + Math.cos(a) * r * 232, y: 200 + Math.sin(a) * r * 158, ang: RM() * TAU, w: RM(), ph: RM() * TAU }; });
  var STRAY = [[FREE[0], FREE[1], 1.2], [470, 120, 2.2], [490, 262, .4], [150, 250, 3.4], [428, 330, 5.2], [196, 70, 4.1]];
  var DOTS = []; for (var dk = 0; dk < 34; dk++) { var da = RM() * TAU, dr = Math.sqrt(RM()); DOTS.push([280 + Math.cos(da) * dr * 240, 200 + Math.sin(da) * dr * 165, RM() * TAU]); }
  for (dk = 0; dk < 9; dk++) DOTS.push([320 + Math.cos(dk * 2.4) * 8 * Math.sqrt(dk) * 2.2, 200 + Math.sin(dk * 2.4) * 8 * Math.sqrt(dk) * 2.2, dk]);
  var RNA = ['G', 'A', 'C', 'U', 'G', 'C', 'A', 'U'], PAIR = { G: 'C', C: 'G', A: 'U', U: 'A' }, BASE = { A: '#4C8FE8', U: '#EF5B5B', G: '#34C281', C: '#FBCB2E' };
  function baseBox(c, x, y, b, a) {
    c.globalAlpha = a; c.fillStyle = BASE[b]; D.rr(c, x - 10, y - 10, 20, 20, 5); c.fill();
    c.fillStyle = b === 'C' ? '#1A1A1A' : '#FFFFFF'; c.font = '700 13px Inter, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(b, x, y + .5); c.globalAlpha = 1;
  }
  function backbone(c, x0, x1, y, a) { if (x1 - x0 < 2) return; c.globalAlpha = a; c.strokeStyle = '#C9D6E4'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke(); c.globalAlpha = 1; }
  function protoSteps(c, t, T, lab) {
    /* step 5: in one pore, fatty acids arrange themselves in a membrane, which closes */
    if (t >= 28 && t < 38) onLayer(c, seg(t, 28, 29), function (q) {
      poreIn(q, 1);
      DOTS.forEach(function (d, i) { q.fillStyle = '#FFC95C'; q.beginPath(); q.arc(d[0] + 4 * Math.sin(T * .9 + d[2]), d[1] + 4 * Math.cos(T * .8 + d[2] + i), 2.6, 0, TAU); q.fill(); });
      STRAY.forEach(function (l, i) { fattyAcid(q, l[0] + (i ? 5 * Math.sin(T * .5 + i) : 0), l[1] + (i ? 5 * Math.cos(T * .6 + i) : 0), l[2] + .3 * Math.sin(T * .6 + i), 19, 4.6); });
      MEMB.forEach(function (m, i) {
        var s0 = LSTART[i], u = ease(seg(t, 29.8 + s0.w * 2.6, 32.2 + s0.w * 2.8)), dx = 6 * (1 - u) * Math.sin(T * .7 + s0.ph), dy = 6 * (1 - u) * Math.cos(T * .6 + s0.ph);
        var d = ((m.ang - s0.ang) % TAU + TAU * 1.5) % TAU - Math.PI;
        fattyAcid(q, lerp(s0.x, m.x, u) + dx + u * .8 * Math.sin(T * 1.4 + s0.ph), lerp(s0.y, m.y, u) + dy + u * .8 * Math.cos(T * 1.3 + s0.ph), s0.ang + d * u + .2 * (1 - u) * Math.sin(T + s0.ph), 17, 4.6);
      });
      /* one fatty acid, larger: which end mixes with water */
      q.fillStyle = 'rgba(12,26,42,.94)'; q.strokeStyle = 'rgba(255,233,179,.75)'; q.lineWidth = 1.5; D.rr(q, 16, 292, 178, 92, 10); q.fill(); q.stroke();
      fattyAcid(q, 48, 330, 0, 118, 13);
      q.fillStyle = '#EAF2F8'; q.font = '600 12px Inter, system-ui, sans-serif'; q.textBaseline = 'middle'; q.textAlign = 'left';
      q.fillText('mixes', 30, 356); q.fillText('with water', 30, 371); q.fillText('does not mix', 102, 356); q.fillText('with water', 102, 371);
    });
    /* step 6: the protocell grows and divides; its clusters of iron and sulfur atoms go to both new protocells */
    if (t >= 37 && t < 47) onLayer(c, seg(t, 37, 38), function (q) {
      poreIn(q, 1.04);
      var gr = ease(seg(t, 38.2, 41.6)), e = ease(seg(t, 41.8, 43.9)), sp2 = ease(seg(t, 43.9, 45.4)), R = lerp(64, 86, gr), cx = 280, cy = 200, two = t >= 43.9;
      var sh = two ? lerp(.95, 1.24, sp2) * R : 0, r2 = R * .7071;
      var at = [[-.5, -.22], [.5, -.16], [-.44, .34], [.46, .36]].map(function (p) { var sgn = p[0] < 0 ? -1 : 1, x0 = p[0] * R, x1 = sgn * .95 * R + (Math.abs(p[0]) - .48) * R, x = lerp(x0, x1, e) + (two ? sgn * (sh - .95 * R) : 0); return [cx + x + 2 * Math.sin(T + p[1] * 9), cy + p[1] * R * lerp(1, .8, e) + 2 * Math.cos(T * .9 + p[0] * 9)]; });
      if (two) { membraneOf(q, circlePts(cx - sh, cy, r2), 11, 8.6, 3.5); membraneOf(q, circlePts(cx + sh, cy, r2), 11, 8.6, 3.5); }
      else membraneOf(q, ovalPts(cx, cy, R, e), 11, 8.6, 3.5);
      /* the molecules inside */
      for (var m = 0; m < 14; m++) { var sg = m % 2 ? 1 : -1, ma = m * 2.4, mr = 6 + (m % 5) * 6; q.fillStyle = '#FFC95C'; q.beginPath(); q.arc(cx + sg * (two ? sh : lerp(.2, .95, e) * R) + Math.cos(ma + T * .2) * mr, cy + Math.sin(ma + T * .2) * mr, 2.4, 0, TAU); q.fill(); }
      at.forEach(function (p) { cluster(q, p[0], p[1]); });
      /* new fatty acids, made near a cluster, join the membrane: it grows */
      for (var k = 0; k < 12; k++) {
        var t0 = 38.1 + k * .28, u = seg(t, t0, t0 + 1.1); if (u <= 0 || u >= 1) continue;
        var p0 = at[k % 4], an = Math.atan2(p0[1] - cy, p0[0] - cx) + ((k * 1.7) % 1 - .5) * 1.1, ex = cx + Math.cos(an) * (R - 8), ey = cy + Math.sin(an) * (R - 8), v = ease(u);
        fattyAcid(q, lerp(p0[0], ex, v), lerp(p0[1], ey, v), an, 10, 3.5);
      }
      lab.pc = two ? [cx - sh, cy - r2 - 10] : [cx - R * lerp(.1, .95, e), cy - R * lerp(1, .72, e) - 8]; lab.cl = at[2];
    });
    /* step 7: inside one protocell, an RNA strand is copied by base pairing; amino acids join in a short protein */
    if (t >= 46 && t < 57.2) onLayer(c, seg(t, 46, 47), function (q) {
      poreIn(q, 1.5);
      membraneOf(q, circlePts(280, 200, 158), 15, 11, 4.4);
      var x0 = 196, dx = 24, y = 156, ap = ease(seg(t, 51.8, 53)), py = lerp(y + 25, y + 72, ap);
      backbone(q, x0 - 8, x0 + 7 * dx + 8, y - 14, 1);
      RNA.forEach(function (b, i) { baseBox(q, x0 + i * dx, y, b, 1); });
      var n = 0;
      RNA.forEach(function (b, i) {
        var t0 = 47.4 + i * .46, u = ease(seg(t, t0, t0 + .8));
        var sx = x0 + i * dx + ((i * 37) % 60) - 30, sy = 262 + ((i * 53) % 34);
        if (u < 1) baseBox(q, lerp(sx, x0 + i * dx, u) + (1 - u) * 3 * Math.sin(T + i), lerp(sy, y + 25, u) + (1 - u) * 3 * Math.cos(T + i), PAIR[b], 1);
        else { n = i + 1; baseBox(q, x0 + i * dx, py, PAIR[b], 1); }
        if (u >= 1 && ap === 0) { q.strokeStyle = 'rgba(214,240,255,.9)'; q.lineWidth = 1.6; q.setLineDash([2.5, 2.5]); q.beginPath(); q.moveTo(x0 + i * dx, y + 10); q.lineTo(x0 + i * dx, y + 15); q.stroke(); q.setLineDash([]); }
      });
      if (n) { backbone(q, x0 - 8, x0 + (n - 1) * dx + 8, py + 14, 1); lab.ps = [x0 + 10, py + 14]; }
      var COLS = [['#CFE4FF', '#6FA8EC', '#2E62A8'], ['#FFE9A8', '#FBBF24', '#A97908'], ['#FFD0E6', '#F472B6', '#A82F72']];
      for (var k = 0; k < 6; k++) {
        var ua = ease(seg(t, 53 + k * .25, 53.9 + k * .25)), ax = lerp(196 + ((k * 61) % 170), 262 + k * 17, ua), ay = lerp(276 - ((k * 29) % 34), 288 + 4 * Math.sin(k * 1.4), ua);
        if (k && ua >= 1) { q.strokeStyle = 'rgba(234,242,248,.8)'; q.lineWidth = 2.4; q.beginPath(); q.moveTo(ax - 17, 288 + 4 * Math.sin((k - 1) * 1.4)); q.lineTo(ax, ay); q.stroke(); }
      }
      for (k = 0; k < 6; k++) {
        ua = ease(seg(t, 53 + k * .25, 53.9 + k * .25)); ax = lerp(196 + ((k * 61) % 170), 262 + k * 17, ua); ay = lerp(276 - ((k * 29) % 34), 288 + 4 * Math.sin(k * 1.4), ua);
        D.ball(q, ax, ay, 8, COLS[k % 3]);
      }
      cluster(q, 178, 274);
    });
  }
  function firstCells(c, t, T, lab) {   /* cells rise out of the pores into the ocean: drawn much larger than true */
    [[110, 0, -30], [285, .9, 34], [452, 1.8, -46], [285, 3, -44], [110, 3.8, 44]].forEach(function (k, i) {
      var u = ease(seg(t, 64.6 + k[1], 67.6 + k[1])); if (u <= 0) return;
      var x = k[0] + k[2] * Math.max(0, u - .5) * 2 + 3 * Math.sin(T * .8 + i), y = lerp(150, 56 + (i % 3) * 14, u) + 2 * Math.cos(T * .7 + i), an = Math.PI / 2 * (1 - u) + .2 * Math.sin(T * .5 + i);
      c.save(); c.translate(x, y); c.rotate(an);
      c.fillStyle = '#1D5A73'; c.strokeStyle = '#E9B66D'; c.lineWidth = 3; c.beginPath(); c.ellipse(0, 0, 21, 12, 0, 0, TAU); c.fill(); c.stroke();
      c.strokeStyle = '#FFE9C4'; c.lineWidth = 1; c.beginPath(); c.ellipse(0, 0, 18.4, 9.6, 0, 0, TAU); c.stroke();
      c.strokeStyle = '#C9D6E4'; c.lineWidth = 2; c.beginPath(); c.moveTo(-9, 1); c.bezierCurveTo(-5, -7, -1, 7, 3, 0); c.bezierCurveTo(6, -5, 8, 5, 10, 0); c.stroke();
      [[-4, 5], [5, -5], [12, 2]].forEach(function (p) { c.fillStyle = '#E2A242'; c.beginPath(); c.arc(p[0], p[1], 2.1, 0, TAU); c.fill(); });
      c.restore();
      if (i === 1) lab.fc = [x, y - 10];
    });
  }
  L.add('ventfilm', Film({
    title: 'How might life have begun? The first catalysts',
    aria: 'The Lost City vents on the floor of the Atlantic Ocean. Then a vent of more than 4 billion years ago, in section: rock full of tiny pores, warm alkaline water rising through them, the cold, slightly acidic ocean outside. Zoomed in on the floor of one pore: hydrogen and carbon dioxide meet on the surface of a mineral of iron, nickel and sulfur and react faster, making formate. The new molecules collect in the pores and form larger molecules. In a pore, fatty acids arrange themselves in two layers, a membrane around a tiny bag, a protocell. Clusters of iron and sulfur atoms, held by amino acids inside, may help to make more fatty acids: the protocell grows and divides into two. Inside a protocell a partner strand forms on an RNA strand by base pairing, and amino acids join in a short protein. Then an enzyme, with a cluster like the minerals of the vent. Last, the first cells leave the vent. It is a hypothesis.',
    key: [['h2', 'hydrogen (H₂)', [2]], ['co2', 'carbon dioxide (CO₂)', [2]], ['feAtom', 'iron', [2, 5, 6, 7]], ['formate', 'formate (contains carbon)', [2]], ['niAtom', 'nickel', [2, 7]], ['sAtom', 'sulfur', [2, 5, 6, 7]], ['molDot', 'small molecules that contain carbon', [3, 4, 5, 8]], ['amino', 'amino acids', [3, 5, 6, 8]], ['fattyA', 'fatty acid', [3, 4, 5, 6, 8]]],
    M: [0, 6, 13, 21, 28, 37, 46, 56, 64, 72],
    notes: [['Photograph: Lost City, Ifremer, ROV Victor 6000, 2005, CC BY 4.0; its chimneys today are carbonate rock. Steps 2 to 9 show a vent of more than 4 billion years ago, as the hypothesis describes it. Not to scale: the pores are a fraction of a millimetre across; step 3 is magnified about 100,000 times, its atoms at their true sizes; the orange dots are the warm water; the molecules, protocells, enzyme and cells of steps 5 to 9 are drawn, and a real membrane has many thousands of molecules. Sources: Altair et al., Journal of the American Chemical Society, 2025; Barge et al., PNAS, 2019; McCollom et al., Origins of Life, 1999; Jordan et al., Nature Ecology & Evolution, 2019, and Nature Communications, 2021; Zhu and Szostak, Journal of the American Chemical Society, 2009; Harrison et al., Annual Review of Ecology, Evolution, and Systematics, 2023; Nunes Palmeira et al., PLOS Biology, 2026; Gianni et al., Science, 2026; Moody et al., Nature Ecology & Evolution, 2024; Understanding Evolution, UC Berkeley; Nick Lane, The Vital Question, 2015.']],
    steps: [
      { t: 0, still: 5.8, h: 'A vent today', p: [['bey', '**Lost City**: white chimneys about 800 metres deep in the Atlantic Ocean. Warm water flows out of the sea floor through them. Some scientists think life began at vents like these, more than 4 billion years ago.']] },
      { t: 6, still: 12.8, h: 'More than 4 billion years ago', p: [['bey', 'This is a section through a chimney wall of that time: rock full of tiny holes, or **pores**, with minerals that contain **iron, nickel** and sulfur. Warm, alkaline water, rich in hydrogen gas, rises through the pores. The ocean outside is cold, slightly acidic and rich in carbon dioxide.']] },
      { t: 13, still: 20.8, h: 'Metal minerals as catalysts', p: [['bey', 'Vent water and ocean water are close together here, so both gases reach the minerals; the difference in pH may help them to react. On the surface of the minerals they react faster: the minerals are **catalysts**, not made by living things. Small molecules that contain carbon form.'], ['bey', '**In the laboratory (2025):** this reaction happened on these minerals, with **no enzymes**, in a model of a vent.']] },
      { t: 21, still: 27.8, h: 'Larger molecules', p: [['bey', 'The new molecules may collect in the pores. In a small space they **collide more often**, so they may react again and form larger molecules: **amino acids** (the parts of proteins) and **fatty acids** (parts of fats).'], ['bey', '**In the laboratory:** an amino acid formed from two smaller molecules on an iron mineral, in warm, alkaline water (2019). Fatty acids formed at 175 °C, in steel vessels (1999); how they could form at a vent is not known yet.']] },
      { t: 28, still: 36.8, h: 'The first membranes', p: [['bey', 'One end of a fatty acid mixes with water; its long tail does not. In water, fatty acids can arrange themselves in **two layers**, tails inside: a **membrane** around a tiny bag of water and other molecules. This is a **protocell**, like a cell but not alive.'], ['bey', '**In the laboratory (2019):** a mixture of fatty acids and similar molecules formed these bags at 70 °C in salty, alkaline water, as in a vent.']] },
      { t: 37, still: 45.8, h: 'Growth before genes', p: [['bey', 'Inside, amino acids may have held iron and sulfur atoms in tiny **clusters**: perhaps new catalysts. If these helped to make more fatty acids, the protocell **grew** and **divided**. Each new protocell had some of the clusters: a kind of inheritance, with **no genes**.'], ['bey', '**In the laboratory:** these clusters form with an amino acid (2021), but that they make fatty acids has not been shown. Bags of fatty acids, given more fatty acids, grew and divided (2009). In a computer model (2026), growth had to come before genes.']] },
      { t: 46, still: 55.8, h: 'RNA and the first genes', p: [['bey', 'Other small molecules may have joined in chains of **RNA**, a molecule similar to DNA. Its parts, called **bases**, pair: one strand is the pattern for a partner strand, and the partner is the pattern for a **copy**. RNA may have helped amino acids to join in short **proteins**. Protocells with useful RNA would grow faster and divide more often: **natural selection** could act on these first **genes**.'], ['bey', '**In the laboratory (2026):** an RNA of 45 bases, in ice and very slowly, made its partner strand and, in a separate reaction, a copy of itself. RNA chains that form inside a protocell have not been shown yet.']] },
      { t: 56, still: 64, h: 'The first enzymes', p: [['bey', 'Short proteins can hold these clusters too. Some may have been better catalysts than the minerals: the first **enzymes**, or **biological catalysts**. Some enzymes today hold a tiny cluster of iron and sulfur atoms at their active site, similar to the minerals of the vent.']] },
      { t: 64, still: 72, h: 'The first cells', p: [['bey', 'With genes, enzymes and a membrane, **cells** could make what they needed, and they could leave the vent. All living things today are descended from cells that lived about **4.2 billion years ago** (an estimate, 2024), which were probably not the very first cells.'], ['bey', 'This is a **hypothesis**, not a fact: scientists are still testing each step, and warm pools on land are another idea with evidence.']] }
    ],
    make: function () {
      var W = 560, H = 400, lab = {}, ZX = 110, ZY = 194, ZR = 9, CX = 382, CY = 212, CR = 138;
      return scene(W, H, {
        draw: function (c, t, amb) {
          var T = t + amb; lab = {};
          /* step 1: the photograph, slowly closer to one chimney; the square that the next step cuts through */
          var ph = 1 - seg(t, 6, 7.2);
          if (t < 13 && ph < 1) wall(c, T, 0);
          if (ph > 0) {
            var im = ventImg(), z = 1 + .12 * seg(t, 0, 6) + .6 * seg(t, 6, 7.2);
            c.save(); c.globalAlpha = ph;
            if (im) { var sc = H / im.naturalHeight * z, w = im.naturalWidth * sc; c.drawImage(im, W / 2 - w * .5 - 40 * (z - 1), H / 2 - H * z / 2, w, H * z); }
            else { c.fillStyle = '#20344A'; c.fillRect(0, 0, W, H); }
            c.fillStyle = 'rgba(8,16,24,.6)'; c.fillRect(0, H - 34, W, 34);
            c.fillStyle = '#EAF2F8'; c.font = '600 13px Inter, system-ui, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText('Lost City, Atlantic Ocean, 800 m down (photograph)', 14, H - 17);
            var sq = seg(t, 4, 5);
            if (sq > 0) { c.strokeStyle = 'rgba(255,233,179,' + sq + ')'; c.lineWidth = 2; c.setLineDash([6, 5]); c.strokeRect(300, 150, 60, 44); c.setLineDash([]); }
            c.restore();
          }
          /* steps 2 to 4: the wall; in step 4 the new molecules collect in its pores */
          if (t >= 7.2 && t < 29) wall(c, T, t < 21 ? 0 : ease(seg(t, 22, 26.4)));
          if (t >= 6 && t < 13) lab.wall = true;
          /* step 3: zoom in on the FLOOR of one pore (Daniel, 29 Nov 2026: a zoom at a pore's side opened on a floor), so the small circle
             and the large one show the same thing: water above, mineral below. The molecules are at their true sizes */
          var mk = seg(t, 12.2, 12.8) * (1 - seg(t, 21, 22));
          if (mk > 0) { c.strokeStyle = 'rgba(255,233,179,' + mk + ')'; c.lineWidth = 2; c.beginPath(); c.arc(ZX, ZY, ZR, 0, TAU); c.stroke(); }
          var zo = seg(t, 13, 14.4) * (1 - seg(t, 21, 22));
          if (zo > 0 && t < 22) {
            var r = lerp(ZR, CR, ease(zo)), cx = lerp(ZX, CX, ease(zo)), cy = lerp(ZY, CY, ease(zo));
            c.strokeStyle = 'rgba(255,233,179,.7)'; c.lineWidth = 1.5;
            c.beginPath(); c.moveTo(ZX + 2, ZY - ZR); c.lineTo(cx - r * .42, cy - r * .9); c.moveTo(ZX + 2, ZY + ZR); c.lineTo(cx - r * .42, cy + r * .9); c.stroke();
            c.save(); c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.clip();
            c.fillStyle = '#123050'; c.fillRect(cx - r, cy - r, 2 * r, 2 * r);
            var base = cy + r * .36, k = r / CR;
            lattice(c, cx - r - 10, base, 16, 7, 21 * k, 1);   /* to the circle's edge: the floor is rock all the way */
            if (zo > .98) {
              /* pair A comes down, meets the surface and reacts; pair B arrives as the step ends */
              var ua = ease(seg(t, 14.6, 16.4)), react = t >= 17.4, ub = ease(seg(t, 18.2, 20.4));
              if (!react) {
                mol(c, 'h2', lerp(cx - 90, cx - 18, ua), lerp(cy - 100, base - 22, ua), T * .6, 1);
                mol(c, 'co2', lerp(cx + 80, cx + 16, ua), lerp(cy - 110, base - 24, ua), .3 + T * .3, 1);
                lab.h2 = [lerp(cx - 90, cx - 18, ua), lerp(cy - 100, base - 22, ua)]; lab.co2 = [lerp(cx + 80, cx + 16, ua), lerp(cy - 110, base - 24, ua)];
                if (t > 16.6) { c.strokeStyle = 'rgba(255,233,179,' + (.5 + .5 * Math.sin(T * 9)) + ')'; c.lineWidth = 2; c.beginPath(); c.arc(cx, base - 22, 30, 0, TAU); c.stroke(); }
              } else {
                var uf = ease(seg(t, 17.4, 20.6)), fx = lerp(cx, cx - 88, uf), fy = lerp(base - 24, cy - 34, uf);
                mol(c, 'formate', fx, fy, .2 * T, 1); lab.f = [fx, fy];
                mol(c, 'h2', lerp(cx - 70, cx - 22, ub), lerp(cy - 118, cy - 40, ub), T * .6, ub > 0 ? 1 : 0);
                mol(c, 'co2', lerp(cx + 110, cx + 50, ub), lerp(cy - 120, cy - 50, ub), .3 + T * .3, ub > 0 ? 1 : 0);
                if (ub > 0) { lab.h2 = [lerp(cx - 70, cx - 22, ub), lerp(cy - 118, cy - 40, ub)]; lab.co2 = [lerp(cx + 110, cx + 50, ub), lerp(cy - 120, cy - 50, ub)]; }
              }
              lab.min = [cx + 30, base + 10];
            }
            c.restore();
            c.strokeStyle = 'rgba(255,233,179,.85)'; c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.stroke();
            if (zo > .98) { c.fillStyle = '#EAF2F8'; c.font = '600 13px Inter, system-ui, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'top'; c.fillText('the circle: the floor of a pore,', 14, 14); c.fillText('magnified about 100,000 times', 14, 31); }   /* clear of every name's line */
          }
          if (t >= 21 && t < 28) lab.pores = true;
          protoSteps(c, t, T, lab);
          /* step 8: a mineral of the vent, and a drawn enzyme with the same kind of cluster at its active site */
          var en = t < 65 ? seg(t, 56, 57.2) : 0;
          if (en > 0) {
            c.globalAlpha = en; c.fillStyle = '#101C28'; c.fillRect(0, 0, W, H); c.globalAlpha = 1;
            lattice(c, 50, 190, 7, 5, 22, en);
            c.strokeStyle = 'rgba(255,233,179,' + en + ')'; c.lineWidth = 2; c.setLineDash([5, 4]); c.strokeRect(88, 176, 62, 52); c.setLineDash([]);
            c.globalAlpha = en;
            c.fillStyle = '#E2A242'; c.strokeStyle = '#8A520C'; c.lineWidth = 2;
            c.beginPath(); c.moveTo(330, 300); c.bezierCurveTo(300, 240, 320, 150, 390, 130); c.lineTo(400, 175); c.bezierCurveTo(410, 200, 450, 200, 460, 175); c.lineTo(470, 130);
            c.bezierCurveTo(540, 150, 545, 260, 500, 310); c.bezierCurveTo(460, 345, 360, 340, 330, 300); c.closePath(); c.fill(); c.stroke();
            c.globalAlpha = 1;
            feCube(c, 430, 172, en);
            c.strokeStyle = 'rgba(255,233,179,' + (.8 * seg(t, 58, 59)) + ')'; c.lineWidth = 1.6; c.setLineDash([6, 5]); c.beginPath(); c.moveTo(150, 200); c.quadraticCurveTo(290, 110, 408, 168); c.stroke(); c.setLineDash([]);
            lab.five = true;
          }
          /* step 9: the first cells leave the vent */
          if (t >= 64) onLayer(c, seg(t, 64, 65), function (q) { wall(q, T, 1); firstCells(q, t, T, lab); });
        },
        labels: function (t) {
          var it = [];
          if (t >= 6 && t < 13 && lab.wall) {
            it.push({ id: 'ocean', text: 'cold ocean: carbon dioxide', x: 470, y: 60, side: 'T' });
            it.push({ id: 'pore', text: 'a pore', x: 110, y: 172, side: 'T' });   /* the pore that step 3 zooms into */
            it.push({ id: 'rock', text: 'rock with metal minerals', x: 244, y: 122, side: 'T' });
            it.push({ id: 'warm', text: 'warm alkaline water: hydrogen gas', x: 300, y: 350, side: 'B' });
          }
          if (t >= 14.4 && t < 21) {
            if (lab.f) it.push({ id: 'f', text: 'formate', x: lab.f[0], y: lab.f[1] - 10, side: 'T' });
            if (lab.h2) it.push({ id: 'h2', text: 'hydrogen', x: lab.h2[0], y: lab.h2[1] - 8, side: 'T' });
            if (lab.co2) it.push({ id: 'co2', text: 'carbon dioxide', x: lab.co2[0], y: lab.co2[1] - 10, side: 'T' });
            if (lab.min) it.push({ id: 'min', text: 'mineral: a catalyst', x: lab.min[0], y: lab.min[1], side: 'B' });
          }
          if (t >= 21 && t < 28 && lab.pores) it.push({ id: 'col', text: 'new molecules collect in the pores', x: 200, y: 232, side: 'B' });
          if (t >= 56 && t < 64 && lab.five) {
            it.push({ id: 'm5', text: 'a mineral of the vent', x: 120, y: 268, side: 'B' });
            it.push({ id: 'e5', text: 'an enzyme (drawn)', x: 500, y: 300, side: 'B' });
            it.push({ id: 'c5', text: 'iron and sulfur atoms, in both', x: 430, y: 150, side: 'T' });
          }
          if (t >= 28 && t < 37) {
            it.push({ id: 'fa', text: 'a fatty acid', x: FREE[0], y: FREE[1] - 4, side: 'T' });
            if (t >= 35.2) { it.push({ id: 'mem', text: 'membrane: two layers', x: 366, y: 112, side: 'T' }); it.push({ id: 'pc', text: 'protocell', x: 320, y: 200, side: 'B' }); }
          }
          if (t >= 37 && t < 46 && lab.pc) {
            it.push({ id: 'pc', text: 'protocell', x: lab.pc[0], y: lab.pc[1], side: 'T' });
            it.push({ id: 'cl', text: 'cluster of iron and sulfur atoms', x: lab.cl[0], y: lab.cl[1], side: 'B' });
          }
          if (t >= 46 && t < 56) {
            it.push({ id: 'rna', text: 'RNA', x: 196, y: 146, side: 'T' });
            if (t >= 48.5) it.push({ id: 'ps', text: 'its partner strand', x: lab.ps ? lab.ps[0] : 208, y: lab.ps ? lab.ps[1] : 182, side: 'B' });
            if (t >= 54.6) it.push({ id: 'sp', text: 'a short protein', x: 322, y: 292, side: 'B' });
            it.push({ id: 'pm', text: 'membrane of a protocell', x: 372, y: 84, side: 'T' });
          }
          if (t >= 64) {
            it.push({ id: 'fc', text: 'the first cells', x: lab.fc ? lab.fc[0] : 300, y: lab.fc ? lab.fc[1] : 60, side: 'T' });
            it.push({ id: 'v9', text: 'rock of the vent', x: 330, y: 280, side: 'B' });
          }
          return it;
        }
      });
    }
  }));
})(window);
