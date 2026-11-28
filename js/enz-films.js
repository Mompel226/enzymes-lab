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
    key: [['h2o2', 'hydrogen peroxide'], ['water', 'water'], ['oxygen', 'oxygen'], ['catSurf', 'catalase, an enzyme', [1, 2, 3]]],
    M: [0, 5.5, 13, 17.5, 21],
    notes: [['True sizes: catalase is about 10 nm across, a hydrogen peroxide molecule about 0.3 nm. In step 3 the box shows one reaction 3.5 times larger.']],
    /* IB lines: step 2 C1.1.1 (SL and HL), step 3 C1.1.10 (SL and HL) */
    steps: [
      { t: 0, still: 5.2, h: 'Without a catalyst', p: [['ig', 'Hydrogen peroxide breaks down to **water** and **oxygen**, but very slowly.', 'card'], ['bey', 'Cells make **hydrogen peroxide** in their metabolism. It is **toxic**, so cells must remove it quickly.']] },
      { t: 5.5, still: 12.8, h: 'With a catalyst', p: [['ig', 'With **catalase**, an enzyme made by living cells, the same reaction happens much faster: its **rate** increases.', 'card'], ['ib', '**Faster reactions** let a cell make what it needs, and remove what is harmful, as fast as it must: this is the **benefit of enzymes** in cells.']] },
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
          if (t >= 6.2 && lab.cat) it.push({ id: 'cat', text: t >= 17.5 ? 'catalase, unchanged' : 'catalase', x: lab.cat[0] + 20, y: lab.cat[1] - 100, side: 'T' });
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
    c.fillStyle = '#FFE9B3'; c.font = '700 13.5px Inter, system-ui, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'top';
    var two = c.measureText(S[0]).width > bw - 20;   /* a long stage name takes two lines, never past the box */
    wrap(c, S[0], bx + 10, by + 9, bw - 20, 17);
    c.fillStyle = '#C9D6E4'; c.font = '500 11.5px Inter, system-ui, sans-serif'; wrap(c, S[1], bx + 10, by + (two ? 45 : 28), bw - 20, 14);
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
    if (lbl) { c.fillStyle = '#FFE9B3'; c.font = '700 12px Inter, system-ui, sans-serif'; c.textAlign = 'center'; c.fillText(lbl[0], Math.max(bx + 40, Math.min(lbl[1], bx + bw - 40)), lbl[2]); }
    if (st === 1 || st === 4) { c.fillStyle = '#7FF0E0'; c.font = '700 12px Inter, system-ui, sans-serif'; c.textAlign = 'right'; c.fillText('active site', nx - 4, top - 6); }   /* left of the notch, clear of a substrate above it */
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
  function TempSim(seed) {
    var W = 380, H = 400, NE = 4, NS = 16, R = rng(seed), en = [], su = [], made = [], dt = 1 / 30;
    var homes = [[84, 96], [262, 104], [150, 268], [300, 300]];
    for (var e = 0; e < NE; e++) { var a0 = R() * TAU; en.push({ x: homes[e][0], y: homes[e][1], a: a0, site: siteOffset(a0, 12), ph: R() * TAU, den: 0, busy: 0 }); }
    function newSub(i) { return { x: 30 + R() * (W - 60), y: 30 + R() * (H - 60), vx: R() - .5, vy: R() - .5, a: R() * TAU, bound: -1, t: 0, gone: false, i: i }; }
    for (var k = 0; k < NS; k++) su.push(newSub(k));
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
            for (var m = 0; m < 3; m++) made.push({ x: e0.x + e0.site[0], y: e0.y + e0.site[1], vx: Math.cos(m * 2.1 + q.i) , vy: Math.sin(m * 2.1 + q.i), a: R() * TAU });
            events.push(time);
          }
          return;
        }
        var n = Math.hypot(q.vx, q.vy) || 1; q.vx += (R() - .5) * .9; q.vy += (R() - .5) * .9; n = Math.hypot(q.vx, q.vy) || 1;
        q.x += q.vx / n * sp * dt; q.y += q.vy / n * sp * dt; q.a += (R() - .5) * .2;
        if (q.x < 16 || q.x > W - 16) { q.vx = -q.vx; q.x = Math.max(16, Math.min(W - 16, q.x)); }
        if (q.y < 16 || q.y > H - 16) { q.vy = -q.vy; q.y = Math.max(16, Math.min(H - 16, q.y)); }
        en.forEach(function (e1, ei) {
          var px = e1.x + e1.site[0], py = e1.y + e1.site[1], d = Math.hypot(q.x - px, q.y - py);
          if (d < 42 && q.bound < 0) {
            /* a meeting: effective, or the substrate bounces away */
            if (!e1.busy && e1.den < .3 && R() < effective(T) * dt * 30 * .6) { q.bound = ei; e1.busy = 1; q.t = 0; q.x = px; q.y = py; }
            else {
              if (e1.den >= .6 && !(e1.lastNo > time - 1.6)) { e1.lastNo = time; refused.push({ x: q.x, y: q.y, t: time }); if (refused.length > 40) refused.splice(0, refused.length - 40); }
              q.vx = (q.x - px) / (d || 1); q.vy = (q.y - py) / (d || 1);
            }
          }
        });
      });
      made.forEach(function (q) { q.vx += (R() - .5) * .9; q.vy += (R() - .5) * .9; var n = Math.hypot(q.vx, q.vy) || 1; q.x += q.vx / n * sp * 1.3 * dt; q.y += q.vy / n * sp * 1.3 * dt;
        if (q.x < 10 || q.x > W - 10) q.vx = -q.vx; if (q.y < 10 || q.y > H - 10) q.vy = -q.vy; });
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
          var den = sim.en.every(function (q) { return q.den > .9; });
          sketch(c, 408, 30, 132, 92, T, den);
          thermometer(c, 422, 186, 150, T);
          c.fillStyle = '#EAF2F8'; c.font = '600 13px Inter, system-ui, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle';
          c.fillText(T < 15 ? 'cold' : T < 33 ? 'warm' : T <= 42 ? 'about 37 °C' : 'hot', 444, 214);
          c.font = '500 12px Inter, system-ui, sans-serif'; c.fillStyle = '#C9D6E4';
          wrap(c, tempWords(T, den), 444, 240, 100, 15);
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
    /* IB lines: step 1 C1.1.2 (SL and HL), C1.1.11 and C1.1.13 (HL); step 2 C1.1.3 (SL and HL); step 3 C1.1.1 (SL and HL) */
    steps: [
      { t: 0, still: 6.8, h: 'Metabolic reactions', p: [['ig', 'Thousands of chemical reactions happen in every cell: the **metabolic reactions**. Each one has its own enzyme.', 'card'], ['ib', 'Metabolism is a **network of reactions** that depend on each other. Each enzyme is specific, so an organism needs many different enzymes, and it can **control its metabolism** through them.'], ['ibhl', 'Glycolysis and the Krebs cycle happen inside cells (**intracellular**); digestion in the gut happens outside cells (**extracellular**). Some pathways are **chains** (glycolysis); some are **cycles** (the Krebs cycle, the Calvin cycle).']] },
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
              var x = X(q[1]), row = 10 + (k % 3) * 16, last = k === ticks.length - 1;
              c.strokeStyle = '#C9D6E4'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, y - 6); c.lineTo(x, y + 6); c.stroke();
              if (row > 10) { c.strokeStyle = 'rgba(201,214,228,.35)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x, y + 7); c.lineTo(x, y + row - 1); c.stroke(); }
              c.fillStyle = '#9FB3C6'; c.font = '500 12px Inter, system-ui, sans-serif'; c.textAlign = last ? 'right' : 'center'; c.textBaseline = 'top'; c.fillText(q[0], last ? x + 8 : x, y + row);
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

  /* ======================================================================= The first catalysts? (beyond the syllabus, a pop-up)
     Daniel, 28 Nov 2026: a story, with an animation, of the alkaline hydrothermal vent hypothesis: metal minerals in the walls
     of the vents' pores as the first catalysts, their products held in the pores, enzymes later; "all anchored in real research".
     The Life on Earth Hub tells the whole story of the first cell; this film stays on catalysts. Sources (the i): Altair et al.,
     JACS 2025 (CO2 + H2 to formate and acetate on Fe-S and Fe-Ni-S minerals, vent gradients, no enzymes); Understanding Evolution,
     UC Berkeley (the hypothesis; white smokers; a honeycomb of pores); Nick Lane, The Vital Question (2015). Scales: step 1 the
     photograph; steps 2 and 4 a cut through a chimney's wall (pores a fraction of a millimetre); step 3 zooms about 100,000
     times, its atoms at their true sizes; step 5's enzyme is drawn. */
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
      for (var m = 0; m < n; m++) { var a = R2() * TAU, r = Math.sqrt(R2()) * .8; c.fillStyle = '#FFC95C'; c.beginPath(); c.arc(p[0] + Math.cos(a) * r * p[2] + 1.5 * Math.sin(T * 2 + m), p[1] + Math.sin(a) * r * p[3], 2.4, 0, TAU); c.fill(); }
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
  L.add('ventfilm', Film({
    title: 'The first catalysts? A hypothesis',
    aria: 'The Lost City vents on the floor of the Atlantic Ocean. Then a vent of 4 billion years ago, in section: rock full of tiny pores, warm alkaline water rising through them, the cold, slightly acidic ocean outside. Zoomed in: hydrogen and carbon dioxide meet on the surface of a mineral of iron, nickel and sulfur and react faster, making a small carbon molecule. The new molecules collect in the pores. Much later, enzymes do this work; some still hold clusters of iron and sulfur atoms like the minerals. It is a hypothesis.',
    key: [['h2', 'hydrogen', [2]], ['co2', 'carbon dioxide', [2]], ['formate', 'formate, a small molecule that contains carbon', [2]], ['feAtom', 'iron', [2, 4]], ['niAtom', 'nickel', [2]], ['sAtom', 'sulfur', [2, 4]]],
    M: [0, 6, 13, 21, 27, 34],
    notes: [['Photograph: Lost City, Ifremer, ROV Victor 6000, 2005, CC BY 4.0; its chimneys today are carbonate rock. Steps 2 to 5 show a vent of about 4 billion years ago, as the hypothesis describes it. Not to scale: the pores are a fraction of a millimetre across; step 3 zooms in about 100,000 times, its atoms at their true sizes; the enzyme in step 5 is drawn. Sources: Altair et al., Journal of the American Chemical Society, 2025; Understanding Evolution, UC Berkeley; Nick Lane, The Vital Question, 2015.']],
    steps: [
      { t: 0, still: 5.8, h: 'A vent today', p: [['bey', '**Lost City**: white chimneys about 800 metres deep in the Atlantic Ocean. Warm water flows out of the sea floor through them. Some scientists think life began at vents like these, about 4 billion years ago.']] },
      { t: 6, still: 12.8, h: '4 billion years ago', p: [['bey', 'Now go back about 4 billion years. This is a section through a chimney wall of that time: rock full of tiny holes, or **pores**, with minerals of the metals **iron and nickel**, with sulfur. Warm, alkaline water, rich in hydrogen gas, rises through the pores. The ocean outside is cold, slightly acidic and rich in carbon dioxide.']] },
      { t: 13, still: 20.8, h: 'Metal minerals as catalysts', p: [['bey', 'On the surface of these minerals, hydrogen and carbon dioxide react faster: the minerals are **catalysts**, not made by living things. Small molecules that contain carbon form.'], ['bey', 'In 2025 a laboratory did this with these minerals, and **no enzymes**, in a model of a vent.']] },
      { t: 21, still: 26.8, h: 'Held in the pores', p: [['bey', 'The new molecules stay in the pores and collect there. More molecules in a small space **collide more often**, so they may react again and make larger molecules.']] },
      { t: 27, still: 34, h: 'Then came enzymes', p: [['bey', 'Much later, living cells made enzymes, **biological catalysts**, which catalyse the same reactions much faster. Some enzymes today hold a tiny cluster of iron and sulfur atoms at their active site, similar to the minerals of the vent.'], ['bey', 'This is a **hypothesis**, not a fact: scientists are still testing it, and warm pools on land are another idea with evidence.']] }
    ],
    make: function () {
      var W = 560, H = 400, lab = {}, ZX = 321, ZY = 162, CX = 382, CY = 212, CR = 138;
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
          if (t >= 7.2 && t < 27.6) wall(c, T, t < 21 ? 0 : ease(seg(t, 22, 26.4)));
          if (t >= 6 && t < 13) lab.wall = true;
          /* step 3: zoom into one pore's wall: the molecules at their true sizes */
          var zo = seg(t, 13, 14.4) * (1 - seg(t, 21, 22));
          if (zo > 0 && t < 22) {
            var r = lerp(6, CR, ease(zo)), cx = lerp(ZX, CX, ease(zo)), cy = lerp(ZY, CY, ease(zo));
            c.strokeStyle = 'rgba(255,233,179,.7)'; c.lineWidth = 1.5;
            c.beginPath(); c.moveTo(ZX, ZY); c.lineTo(cx - r * .7, cy - r * .7); c.moveTo(ZX, ZY); c.lineTo(cx - r * .7, cy + r * .7); c.stroke();
            c.save(); c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.clip();
            c.fillStyle = '#123050'; c.fillRect(cx - r, cy - r, 2 * r, 2 * r);
            var base = cy + r * .36, k = r / CR;
            lattice(c, cx - r - 10, base, 16, 4, 21 * k, 1);
            if (zo > .98) {
              /* pair A comes down, meets the surface and reacts; pair B arrives as the step ends */
              var ua = ease(seg(t, 14.6, 16.4)), react = t >= 17.4, ub = ease(seg(t, 18.2, 20.4));
              if (!react) {
                mol(c, 'h2', lerp(cx - 90, cx - 18, ua), lerp(cy - 100, base - 22, ua), T * .6, 1);
                mol(c, 'co2', lerp(cx + 80, cx + 16, ua), lerp(cy - 110, base - 24, ua), .3 + T * .3, 1);
                lab.h2 = [lerp(cx - 90, cx - 18, ua), lerp(cy - 100, base - 22, ua)]; lab.co2 = [lerp(cx + 80, cx + 16, ua), lerp(cy - 110, base - 24, ua)];
                if (t > 16.6) { c.strokeStyle = 'rgba(255,233,179,' + (.5 + .5 * Math.sin(T * 9)) + ')'; c.lineWidth = 2; c.beginPath(); c.arc(cx, base - 22, 30, 0, TAU); c.stroke(); }
              } else {
                var uf = ease(seg(t, 17.4, 20.6)), fx = lerp(cx, cx - 40, uf), fy = lerp(base - 24, cy - 80, uf);
                mol(c, 'formate', fx, fy, .2 * T, 1); lab.f = [fx, fy];
                mol(c, 'h2', lerp(cx - 120, cx - 40, ub), lerp(cy - 110, cy - 40, ub), T * .6, ub > 0 ? 1 : 0);
                mol(c, 'co2', lerp(cx + 110, cx + 50, ub), lerp(cy - 120, cy - 50, ub), .3 + T * .3, ub > 0 ? 1 : 0);
                if (ub > 0) { lab.h2 = [lerp(cx - 120, cx - 40, ub), lerp(cy - 110, cy - 40, ub)]; lab.co2 = [lerp(cx + 110, cx + 50, ub), lerp(cy - 120, cy - 50, ub)]; }
              }
              lab.min = [cx + 30, base + 10];
            }
            c.restore();
            c.strokeStyle = 'rgba(255,233,179,.85)'; c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.stroke();
            if (zo > .98) { c.fillStyle = '#EAF2F8'; c.font = '600 13px Inter, system-ui, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'top'; c.fillText('the circle: zoomed in about 100,000 times', 14, 14); }   /* clear of every name's line */
          }
          if (t >= 21 && t < 27) lab.pores = true;
          /* step 5: a mineral of the vent, and a drawn enzyme with the same kind of cluster at its active site */
          var en = seg(t, 27, 28.2);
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
            c.strokeStyle = 'rgba(255,233,179,' + (.8 * seg(t, 29, 30)) + ')'; c.lineWidth = 1.6; c.setLineDash([6, 5]); c.beginPath(); c.moveTo(150, 200); c.quadraticCurveTo(290, 110, 408, 168); c.stroke(); c.setLineDash([]);
            lab.five = true;
          }
        },
        labels: function (t) {
          var it = [];
          if (t >= 6 && t < 13 && lab.wall) {
            it.push({ id: 'ocean', text: 'cold ocean: carbon dioxide', x: 470, y: 60, side: 'T' });
            it.push({ id: 'pore', text: 'a pore', x: 285, y: 160, side: 'T' });
            it.push({ id: 'rock', text: 'rock with metal minerals', x: 150, y: 120, side: 'T' });
            it.push({ id: 'warm', text: 'warm alkaline water: hydrogen gas', x: 300, y: 350, side: 'B' });
          }
          if (t >= 14.4 && t < 21) {
            if (lab.h2) it.push({ id: 'h2', text: 'hydrogen', x: lab.h2[0], y: lab.h2[1] - 8, side: 'T' });
            if (lab.co2) it.push({ id: 'co2', text: 'carbon dioxide', x: lab.co2[0], y: lab.co2[1] - 10, side: 'T' });
            if (lab.min) it.push({ id: 'min', text: 'mineral: a catalyst', x: lab.min[0], y: lab.min[1], side: 'B' });
          }
          if (t >= 21 && t < 27 && lab.pores) it.push({ id: 'col', text: 'new molecules collect in the pores', x: 200, y: 232, side: 'B' });
          if (t >= 27 && lab.five) {
            it.push({ id: 'm5', text: 'a mineral of the vent', x: 120, y: 290, side: 'B' });
            it.push({ id: 'e5', text: 'an enzyme (drawn)', x: 500, y: 300, side: 'B' });
            it.push({ id: 'c5', text: 'iron and sulfur atoms, in both', x: 430, y: 150, side: 'T' });
          }
          return it;
        }
      });
    }
  }));
})(window);
