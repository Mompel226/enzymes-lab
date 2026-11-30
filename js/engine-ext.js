/* ============================================================
   engine-ext.js — what this lab adds to the shared activity engine.

   Two activity types the Classification Lab added, which this lab needs as well:
     grid     a table of ticks — things down the side, properties along the top —
              marked row by row, so a wrong row is named but never corrected
     hotspot  click the features on a photograph or a drawing; the answer is the set of regions
   And one thing a question can SHOW beside its prompt, which is not the answer:
     svg      one of the lab's own drawings, by name (js/learn.js, DIAGRAMS)
   ============================================================ */
(function (global) {
  'use strict';
  var E = global.Engine, U = E.util, h = U.h;

  /* ============================= GRID ============================= */
  function grid(a, idx, id, draft) {
    var card = U.shell(a, idx);
    var wrap = h('div', 'gridq');
    var tbl = document.createElement('table');
    var thead = document.createElement('thead'), hr = document.createElement('tr');
    hr.appendChild(h('th', null, ''));
    (a.cols || []).forEach(function (c) {
      var th = document.createElement('th');
      th.innerHTML = '<span>' + esc(c.label || c) + '</span>' + (c.short ? '<small>' + esc(c.short) + '</small>' : '');
      hr.appendChild(th);
    });
    thead.appendChild(hr); tbl.appendChild(thead);
    var tb = document.createElement('tbody');
    var boxes = [];
    (a.rows || []).forEach(function (r, ri) {
      var tr = document.createElement('tr');
      var th = document.createElement('th'); th.setAttribute('scope', 'row');
      th.innerHTML = esc(r.label) + (r.note ? '<small>' + esc(r.note) + '</small>' : '');
      tr.appendChild(th);
      boxes[ri] = [];
      (a.cols || []).forEach(function (c, ci) {
        var td = document.createElement('td');
        var cb = document.createElement('input'); cb.type = 'checkbox';
        cb.setAttribute('aria-label', (r.label) + ' — ' + (c.label || c));
        td.appendChild(cb); tr.appendChild(td); boxes[ri][ci] = cb;
      });
      tb.appendChild(tr);
    });
    tbl.appendChild(tb); wrap.appendChild(tbl); card.appendChild(wrap);
    card.appendChild(h('p', 'act__hint', 'Tick every box that is true. A row is marked as a whole: it is right only when every tick in it is right.'));

    U.foot(card, function () {
      var resp = {};
      boxes.forEach(function (row, ri) { resp[ri] = row.map(function (cb, ci) { return cb.checked ? ci : -1; }).filter(function (x) { return x >= 0; }); });
      return global.Marking.check(a, id, resp).then(function (res) {
        Array.prototype.forEach.call(tb.children, function (tr, ri) {
          tr.classList.toggle('ok', !!res.gaps[ri]);
          tr.classList.toggle('no', !res.gaps[ri]);
        });
        return res;
      });
    }, function () {
      Array.prototype.forEach.call(tb.children, function (tr) { tr.classList.remove('ok', 'no'); });
    });
    /* kept through a reload (18 Nov 2026, engine.js keepable; an older engine.js has none): c: the boxes ticked, [row, column] */
    if (U.keepable) U.keepable(card, function () {
      var c = [];
      boxes.forEach(function (row, ri) { row.forEach(function (cb, ci) { if (cb.checked) c.push([ri, ci]); }); });
      return { c: c };
    }, function (d) {
      (Array.isArray(d.c) ? d.c : []).forEach(function (rc) { var cb = rc && boxes[rc[0]] && boxes[rc[0]][rc[1]]; if (cb) cb.checked = true; });
    }, draft);
    return card;
  }

  /* ============================= HOTSPOT ============================= */
  function hotspot(a, idx, id, draft) {
    var card = U.shell(a, idx);
    var stage = h('div', 'hs__stage');
    if (a.svg) {
      stage.innerHTML = global.Learn ? global.Learn.svgFor(a.svg) : '';
      if (stage.querySelector('svg.hs__fig')) stage.classList.add('hs__stage--fig');   /* a cell drawing: narrow, centred */
    } else if (a.img) {
      /* .hs__stage is position:relative and every clickable region is placed at left:x%,
         top:y%, so until the photograph lands the stage has no height and the regions pile
         into the corner. A student on a slow link could then click a region that is not yet
         where it will be — inside a question that is marked. The size comes from PHOTO_SIZE,
         which the build keys by the WHOLE filename for exactly this call. */
      var im = new Image();
      var whh = (global.PHOTO_SIZE || {})[a.img];
      if (whh) { im.width = whh[0]; im.height = whh[1]; }
      im.decoding = 'async'; im.alt = a.imgCap || ''; im.loading = 'lazy';
      im.src = 'assets/photos/' + a.img;
      stage.appendChild(im);
    }
    var picked = {}, btnOf = {};
    var count = h('p', 'hs__count');
    function paintCount() {
      var n = Object.keys(picked).length;
      count.innerHTML = '<b>' + n + '</b> of ' + a.need + ' chosen. Press a part to choose it; press it again to remove your choice.';
    }
    (a.regions || []).forEach(function (r) {
      var b = h('button', 'hs__pt'); b.type = 'button';
      b.style.left = r.x + '%'; b.style.top = r.y + '%';
      var d = (r.r || 7) * 2;
      b.style.width = d + '%';            /* a circle: the stylesheet keeps it square with aspect-ratio */
      b.setAttribute('aria-pressed', 'false');
      b.setAttribute('aria-label', 'Feature ' + r.id);
      btnOf[r.id] = b;
      b.addEventListener('click', function () {
        if (b.dataset.locked === '1') return;
        if (picked[r.id]) { delete picked[r.id]; b.setAttribute('aria-pressed', 'false'); }
        else { picked[r.id] = 1; b.setAttribute('aria-pressed', 'true'); }
        paintCount();
      });
      stage.appendChild(b);
    });
    card.appendChild(stage);
    if (a.credit) { var cr = h('p', 'act__credit'); cr.innerHTML = a.credit; card.appendChild(cr); }
    card.appendChild(count); paintCount();

    /* its own wrong-answer words: a hotspot colours none of the features chosen (the right ones stay hidden), so the
       engine's "look again at the ones marked in red" would point at nothing (answers audit 3, 8 Oct 2026) */
    U.foot(card, function () {
      var sel = Object.keys(picked);
      if (!sel.length) return null;
      return global.Marking.check(a, id, sel);
    }, function () {
      picked = {};
      Array.prototype.forEach.call(stage.querySelectorAll('.hs__pt'), function (b) { b.setAttribute('aria-pressed', 'false'); b.dataset.locked = ''; });
      paintCount();
    }, 'Not right yet. Check each feature you chose, and how many the question asks for, then try once more.');
    if (U.keepable) U.keepable(card, function () {                      /* p: the parts chosen */
      return { p: Object.keys(picked) };
    }, function (d) {
      (Array.isArray(d.p) ? d.p : []).forEach(function (rid) {
        var b = Object.prototype.hasOwnProperty.call(btnOf, rid) ? btnOf[rid] : null;
        if (b) { picked[rid] = 1; b.setAttribute('aria-pressed', 'true'); }
      });
      paintCount();
    }, draft);
    return card;
  }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]; }); }

  E.register('grid', grid, 'Tick the grid');
  E.register('hotspot', hotspot, 'Find it on the picture');

  /* ---------- what a question shows beside its prompt ---------- */

  /* ============================= A GRAPH IN A QUESTION ============================= */
  /* `graph` on any question (30 Nov 2026, the practice-questions audit: pupils read no graph in 442 questions):
     { kind: 'line' | 'bar' | 'hist', x: { label, min, max, step } or { label, names: [...] }, y: { label, min, max, step },
       series: [{ name, pts: [[x, y] …], curve: true }], bars: [numbers], fig: 'Figure 1. …', alt: '…' }
     The ink is the page's own, so it reads in the bright and the dark version. Lines are straight from point to point (ruled,
     as 0610 asks) unless `curve`; a histogram's bars touch. */
  function qgraph(g) {
    var W = 470, left = 78, right = W - 18, top = 16, base = 250, s = '', ink = 'fill:var(--ink)', soft = 'fill:var(--muted)';
    var DASH = ['', '7 5', '2 5'], MARK = ['circle', 'square', 'cross'];
    var yv = g.y, xv = g.x, hist = g.kind === 'hist', names = xv.names;
    function Y(n) { return base - (n - yv.min) * (base - top) / (yv.max - yv.min); }
    function X(n) { return names ? left + (right - left) * (n + .5) / names.length : left + (n - xv.min) * (right - left) / (xv.max - xv.min); }
    function num(v) { return String(Math.round(v * 1000) / 1000); }
    var v, i;
    for (v = yv.min; v <= yv.max + 1e-9; v += yv.step) {
      s += '<line x1="' + left + '" x2="' + right + '" y1="' + Y(v) + '" y2="' + Y(v) + '" style="stroke:var(--line);stroke-width:1"/>' +
           '<text x="' + (left - 8) + '" y="' + (Y(v) + 4.5) + '" text-anchor="end" font-size="13" style="' + soft + '">' + num(v) + '</text>';
    }
    if (names) names.forEach(function (n, k) { s += '<text x="' + X(k) + '" y="' + (base + 19) + '" text-anchor="middle" font-size="' + (names.length > 6 ? 11 : 13) + '" style="' + ink + '">' + esc(n) + '</text>'; });
    else for (v = xv.min; v <= xv.max + 1e-9; v += xv.step) s += '<line x1="' + X(v) + '" x2="' + X(v) + '" y1="' + base + '" y2="' + (base + 5) + '" style="stroke:var(--ink);stroke-width:1.4"/><text x="' + X(v) + '" y="' + (base + 19) + '" text-anchor="middle" font-size="13" style="' + soft + '">' + num(v) + '</text>';
    if (g.bars) {
      var slot = (right - left) / g.bars.length, w = hist ? slot : slot * .6;
      g.bars.forEach(function (n, k) { s += '<rect x="' + (left + slot * (k + .5) - w / 2) + '" y="' + Y(n) + '" width="' + w + '" height="' + (base - Y(n)) + '" style="fill:var(--accent-tint);stroke:var(--accent);stroke-width:1.6"/>'; });
    }
    (g.series || []).forEach(function (se, k) {
      var p = se.pts.map(function (q) { return [X(q[0]), Y(q[1])]; }), d = 'M' + p[0][0] + ' ' + p[0][1];
      for (i = 1; i < p.length; i++) {
        if (se.curve) { var a0 = p[Math.max(0, i - 2)], a1 = p[i - 1], a2 = p[i], a3 = p[Math.min(p.length - 1, i + 1)];
          d += 'C' + (a1[0] + (a2[0] - a0[0]) / 6) + ' ' + (a1[1] + (a2[1] - a0[1]) / 6) + ' ' + (a2[0] - (a3[0] - a1[0]) / 6) + ' ' + (a2[1] - (a3[1] - a1[1]) / 6) + ' ' + a2[0] + ' ' + a2[1]; }
        else d += 'L' + p[i][0] + ' ' + p[i][1];
      }
      s += '<path d="' + d + '" fill="none" style="stroke:var(--accent);stroke-width:2.2" stroke-dasharray="' + DASH[k % 3] + '"/>';
      if (!se.plain) p.forEach(function (q) {
        s += MARK[k % 3] === 'circle' ? '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="3.6" style="fill:var(--accent)"/>'
           : MARK[k % 3] === 'square' ? '<rect x="' + (q[0] - 3.4) + '" y="' + (q[1] - 3.4) + '" width="6.8" height="6.8" style="fill:var(--accent)"/>'
           : '<path d="M' + (q[0] - 4) + ' ' + (q[1] - 4) + 'l8 8m0-8l-8 8" style="stroke:var(--accent);stroke-width:2"/>';
      });
      if (se.name) { var at = se.at || se.pts[se.pts.length - 1]; s += '<text x="' + (X(at[0]) + (se.dx || 0)) + '" y="' + (Y(at[1]) + (se.dy == null ? -10 : se.dy)) + '" text-anchor="' + (se.anchor || 'end') + '" font-size="14" font-weight="700" style="' + ink + ';paint-order:stroke;stroke:var(--card);stroke-width:4px;stroke-linejoin:round">' + esc(se.name) + '</text>'; }
    });
    s += '<path d="M' + left + ' ' + top + 'V' + base + 'H' + right + '" fill="none" style="stroke:var(--ink);stroke-width:1.6"/>' +
         '<text x="' + ((left + right) / 2) + '" y="' + (base + 42) + '" text-anchor="middle" font-size="14" font-weight="600" style="' + ink + '">' + esc(xv.label) + '</text>' +
         '<text transform="translate(18 ' + ((top + base) / 2) + ') rotate(-90)" text-anchor="middle" font-size="14" font-weight="600" style="' + ink + '">' +
           String(yv.label).split('|').map(function (t, k, l) { return '<tspan x="0" dy="' + (k ? 17 : l.length > 1 ? -2 : 5) + '">' + esc(t) + '</tspan>'; }).join('') + '</text>';
    var lines = [], cur = '';
    String(g.fig || '').split(' ').forEach(function (wd) { if ((cur + ' ' + wd).length > 62) { lines.push(cur); cur = wd; } else cur = cur ? cur + ' ' + wd : wd; });
    if (cur) lines.push(cur);
    s += lines.map(function (t, k) { return '<text x="10" y="' + (base + 70 + k * 18) + '" font-size="13.5" font-style="italic" style="' + ink + '">' + esc(t) + '</text>'; }).join('');
    return '<svg viewBox="0 0 ' + W + ' ' + (base + 62 + lines.length * 18) + '" role="img" aria-label="' + esc(g.alt || g.fig || 'a graph') + '">' + s + '</svg>';
  }

  var render = E.render;
  E.render = function (a, idx, id, draft) {
    var card = render(a, idx, id, draft);
    var L = global.Learn;
    var after = card.querySelector('.act__prompt') || card.querySelector('.act__top');
    var shows = [];
    if (a.svg && a.type !== 'hotspot' && L) { var sb = h('div', 'svgbox'); sb.innerHTML = L.svgFor(a.svg); shows.push(sb); }
    if (a.graph) { var gb = h('div', 'svgbox qgraph'); gb.innerHTML = qgraph(a.graph); shows.push(gb); }
    shows.reverse().forEach(function (el) {
      var box = h('div', 'qshow'); box.appendChild(el);
      after.parentNode.insertBefore(box, after.nextSibling);
    });
    return card;
  };
})(window);
