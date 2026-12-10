/* ============================================================
   widgets.js — the Learn-tab widgets every lab can use. SHARED: the copy in
   labs-shared/engine/ is the source; a lab's build copies it in as js/widgets.js.

   A lab's own js/learn.js registers the widgets its topic needs on top of these:
     Widgets.register('mywidget', function (spec, ctx) { ... return element; });
   and app.js draws a station's learn.interact entries with Widgets.widget(spec, ctx).

   What is here, because more than one lab wants it:
     picture   a photograph from assets/photos/<base>-900.jpg (+ -1400 when it exists),
               WebP first, its box reserved before it loads (window.PHOTO_SIZE)
     pinned    numbered pins on a picture, named in a column beside it, joined by ruled
               lines that never cross — the way a labelled figure is drawn
     finder    a photograph with the features to find on it, built on pinned
     table     a comparison table, its words marked by the lab's Terms
     photo     a photograph with its caption and credit, opening full size on a click
     head      a widget's heading line and the sentence that asks for something
     quickfire two mirrored sets of facts asked fast, in a mixed order: no clock until two rounds with no wrong
               press, then the pupil's own best time (docs/PLAN-quick-fire-drill.md; a lab's build writes its items)
   The Classification Lab keeps an OLDER copy of the first five inside its js/learn.js, from
   before this file existed. Only table is still the same code; the others have diverged, so
   moving that lab over to this file needs a side-by-side check first.
   ============================================================ */
(function (global) {
  'use strict';

  function h(tag, cls, html) { var n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]; }); }
  function mk(t) { return (global.Terms && global.Terms.mark) ? global.Terms.mark(t) : esc(t); }
  /* a picture's caption: its key words marked afresh, the caption read on its own (each lab's Terms.caption; Daniel, 9 Dec 2026:
     "make sure that you highlight keywords in captions") */
  function cap(t) { return (global.Terms && global.Terms.caption) ? global.Terms.caption(t) : mk(t); }

  function head(title, ask, tryWord) {
    var d = h('div', 'widget__h', esc(title) + (tryWord ? '<span class="widget__try">' + esc(tryWord) + '</span>' : ''));
    var frag = document.createDocumentFragment(); frag.appendChild(d);
    if (ask) frag.appendChild(h('p', 'widget__ask', mk(ask)));
    return frag;
  }

  /* How wide a picture is really drawn, measured across the widgets at 390, 820, 1100 and
     1440 px: the widest is about 440. Saying the true width lets the browser pick the
     smaller file whenever it can. */
  var SIZES_ATTR = '(max-width: 620px) 92vw, 440px';

  var WEBP = (function () {
    try { var c = document.createElement('canvas'); c.width = c.height = 1;
          return !!c.toDataURL && c.toDataURL('image/webp').indexOf('data:image/webp') === 0; }
    catch (e) { return false; }
  })();
  function sizeOf(base) { return (global.PHOTO_SIZE || {})[base.replace('assets/photos/', '')] || null; }
  function hasBig(base) { return !!(global.PHOTO_SIZE || {})[base.replace('assets/photos/', '') + '-1400.jpg']; }
  function bigVariant(base) { return base + (hasBig(base) ? '-1400' : '-900') + (WEBP ? '.webp' : '.jpg'); }

  /* a picture: assets/photos/<base>-900.jpg, and -1400 where the build found one. Every
     base has its WebP twin; <picture> asks for it safely. A picture whose source was small
     has no -1400, and the srcset simply stops at 900. */
  function picture(spec) {
    if (!spec || !spec.img) return null;
    var base = 'assets/photos/' + spec.img, alt = spec.alt || '', credit = spec.credit || '', url = spec.url || '';
    var im = new Image();
    var wh = sizeOf(spec.img + '-900.jpg') || sizeOf(spec.img);
    if (wh) { im.width = wh[0]; im.height = wh[1]; }
    var big = hasBig(base);
    var pic = document.createElement('picture');
    var wp = document.createElement('source');
    wp.type = 'image/webp';
    wp.srcset = base + '-900.webp 900w' + (big ? ', ' + base + '-1400.webp 1400w' : '');
    wp.sizes = SIZES_ATTR;
    pic.appendChild(wp);
    im.src = base + '-900.jpg';
    im.srcset = base + '-900.jpg 900w' + (big ? ', ' + base + '-1400.jpg 1400w' : '');
    im.sizes = SIZES_ATTR;
    im.alt = alt; im.loading = 'lazy'; im.decoding = 'async';
    pic.appendChild(im);
    return { img: im, pic: pic, base: base,
             credit: url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(credit) + '</a>' : esc(credit) };
  }

  /* every pinned picture on screen, so one listener can lay them all out again */
  var LIVE = [];
  window.addEventListener('resize', function () {
    for (var i = LIVE.length - 1; i >= 0; i--) {
      if (!LIVE[i].box.isConnected) { LIVE.splice(i, 1); continue; }
      LIVE[i].layout();
    }
  });

  /* ---------- pins on a picture, named in a column, joined by ruled lines ----------
     Nothing is written on the picture: a pin carries a number, its name sits in a column
     beside the picture at the same height as the pin, and clicking either rules a line
     between them. A second click takes the line away. Two lines are never allowed to
     cross: names are placed level with their pins, kept apart, and swapped if their lines
     would meet. Beside each found name is a close crop of the feature. */
  function pinned(box, stage, spotsIn, list, opts) {
    opts = opts || {};
    var spots = spotsIn.slice().sort(function (a, b) { return a.y - b.y; });
    var lines = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    lines.setAttribute('class', 'pins__lines'); lines.setAttribute('aria-hidden', 'true');
    box.appendChild(lines);
    var found = {}, pins = [], items = [], zooms = [], Y = [], order = [];
    var NARROW = 520, MIN_COL = 150;
    var splitOn = false;
    function stacked() {
      if (splitOn) return true;
      var b = list.parentNode && list.parentNode.getBoundingClientRect();
      if (b && b.width && b.width < NARROW) return true;
      var sb = stage.getBoundingClientRect(), lb = list.getBoundingClientRect();
      if (lb.top >= sb.bottom - 4) return true;
      if (lb.width && lb.width < MIN_COL) return true;
      return false;
    }
    function crosses(a, b, c, d) {
      function ccw(p, q, r) { return (r.y - p.y) * (q.x - p.x) > (q.y - p.y) * (r.x - p.x); }
      return ccw(a, c, d) !== ccw(b, c, d) && ccw(a, b, c) !== ccw(a, b, d);
    }
    function layout() {
      var sb = stage.getBoundingClientRect(), lb = list.getBoundingClientRect();
      /* In a shut card (8 Nov 2026, the sentence cards) nothing can be measured: decide nothing. Deciding then put the
         names under the picture, and .finder--narrow (one column) kept them there for good, because stacked() then
         found them under it. So the class comes off before each measurement, and the picture is watched (below):
         it is laid out again the moment its card opens. The Classification Lab's fix, in the shared code. */
      if (!sb.width && !sb.height && !lb.width && !lb.height) { drawOver(); return; }
      if (list.parentNode && !splitOn) { list.parentNode.classList.remove('finder--narrow'); sb = stage.getBoundingClientRect(); lb = list.getBoundingClientRect(); }
      var narrow = stacked();
      if (list.parentNode) list.parentNode.classList.toggle('finder--narrow', narrow);
      if (!sb.width || !sb.height || narrow) {
        items.forEach(function (li) { li.style.position = ''; li.style.top = ''; });
        list.style.minHeight = ''; list.classList.remove('is-column'); drawLines(); return;
      }
      list.classList.add('is-column');
      var H = items.map(function (li) { return li.offsetHeight; }), gap = 6;
      var py = spots.map(function (sp) { return sb.top + sp.y / 100 * sb.height - lb.top; });
      var px = spots.map(function (sp) { return sb.left + sp.x / 100 * sb.width - lb.left; });
      order = spots.map(function (sp, i) { return i; }).sort(function (a, b) { return py[a] - py[b]; });
      function place(ord) {
        ord = ord || order;
        var top = ord.map(function (i) { return py[i] - H[i] / 2; });
        for (var pass = 0; pass < 80; pass++) {
          var moved = false;
          for (var k = 0; k + 1 < ord.length; k++) {
            var over = (top[k] + H[ord[k]] + gap) - top[k + 1];
            if (over > 0.5) { top[k] -= over / 2; top[k + 1] += over / 2; moved = true; }
          }
          if (top[0] < 0) { var d = -top[0]; for (var m = 0; m < top.length; m++) top[m] += d; moved = true; }
          if (!moved) break;
        }
        var out = [];
        ord.forEach(function (i, k) { out[i] = top[k]; });
        return out;
      }
      /* The lines are drawn from each pin to an elbow just left of its item, then across;
         two lines cross only if those slanted legs do. The column order that gives no
         crossings is found by trying every order (there are never more than a handful of
         pins), keeping the one whose items sit nearest their pins; beyond eight pins the
         search would be slow, so adjacent pairs are swapped until none cross. */
      function endOf(i, Yi) { var elbow = Math.min(38, Math.max(14, -px[i] * 0.34)); return { x: -elbow, y: Yi + H[i] / 2 }; }
      function score(ord) {
        var Yt = place(ord), cross = 0, drift = 0;
        for (var i = 0; i < ord.length; i++) {
          drift += Math.abs(Yt[ord[i]] + H[ord[i]] / 2 - py[ord[i]]);
          for (var j = i + 1; j < ord.length; j++) {
            var p = ord[i], q = ord[j];
            if (crosses({ x: px[p], y: py[p] }, endOf(p, Yt[p]), { x: px[q], y: py[q] }, endOf(q, Yt[q]))) cross++;
          }
        }
        return { cross: cross, drift: drift, Y: Yt };
      }
      var best = score(order);
      if (best.cross > 0 && order.length <= 8) {
        var perm = order.slice(), c = perm.map(function () { return 0; }), k = 0, bestOrder = order.slice();
        while (k < perm.length) {
          if (c[k] < k) {
            if (k % 2 === 0) { var t0 = perm[0]; perm[0] = perm[k]; perm[k] = t0; } else { var t1 = perm[c[k]]; perm[c[k]] = perm[k]; perm[k] = t1; }
            var sc = score(perm);
            if (sc.cross < best.cross || (sc.cross === best.cross && sc.drift < best.drift)) { best = sc; bestOrder = perm.slice(); if (best.cross === 0 && best.drift < 1) break; }
            c[k]++; k = 0;
          } else { c[k] = 0; k++; }
        }
        order = bestOrder;
      } else if (best.cross > 0) {
        for (var pass2 = 0; pass2 < 40; pass2++) {
          var swapped = false;
          for (var k2 = 0; k2 + 1 < order.length && !swapped; k2++) {
            var i2 = order[k2], j2 = order[k2 + 1], Yn = place(order);
            if (crosses({ x: px[i2], y: py[i2] }, endOf(i2, Yn[i2]), { x: px[j2], y: py[j2] }, endOf(j2, Yn[j2]))) { order[k2] = j2; order[k2 + 1] = i2; swapped = true; }
          }
          if (!swapped) break;
        }
        best = score(order);
      }
      Y = best.Y;
      items.forEach(function (li, i) { li.style.position = 'absolute'; li.style.top = Y[i] + 'px'; });
      var bottom = Math.max.apply(null, items.map(function (li, i) { return Y[i] + H[i]; }));
      list.style.minHeight = Math.max(sb.height, bottom) + 'px';
      drawLines();
    }
    /* ---- the picture in another column (split): the names stay here, in a plain list, and the pin just pressed (or the
       name) is joined to its name by a line ruled across the page, from the pin to a bend past the picture's edge, then to
       the name. One line, the last pressed: with the names in a list on the other side of the page, several lines would
       cross as the page scrolls (memory label-lines-never-cross); the others stay lit and numbered. Show every label
       lights them all, with no line. A line is drawn only while both ends can be seen (not scrolled away, not under the
       page's sticky bar). Daniel, 8 Nov 2026 (Plants Lab): "put the image on the left … and then you show on the right the
       root tip, the seed coat, the root hairs". */
    var over = null, overTick = 0, lastI = null, bulk = false;
    function seen(el, x, y) {
      if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return false;
      var at = document.elementFromPoint(x, y);
      return !!at && (at === el || el.contains(at));
    }
    function drawOver() {
      if (!splitOn || !box.isConnected) { if (over) { over.remove(); over = null; } return; }
      if (!over) {
        over = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        over.setAttribute('class', 'pins__lines pins__over'); over.setAttribute('aria-hidden', 'true');
        document.body.appendChild(over);
      }
      var W = innerWidth, H = innerHeight, sr = stage.getBoundingClientRect(), out = '';
      over.setAttribute('viewBox', '0 0 ' + W + ' ' + H); over.style.width = W + 'px'; over.style.height = H + 'px';
      pins.forEach(function (pin, i) {
        if (!found[i] || i !== lastI) return;
        var a = pin.getBoundingClientRect(), c = items[i].getBoundingClientRect();
        var x1 = a.left + a.width / 2, y1 = a.top + a.height / 2, x2 = c.left - 3, y2 = c.top + Math.min(c.height / 2, 14);
        if (!seen(pin, x1, y1) || !seen(items[i], c.left + 6, y2)) return;
        /* as beside the picture: straight from the pin to a bend just past the picture's edge, level with the name, then
           level into it (so no line runs along another pin's) */
        var xe = Math.max(sr.right + 12, Math.min(x2 - 12, sr.right + 40));
        var dx = xe - x1, dy = y2 - y1, len = Math.sqrt(dx * dx + dy * dy) || 1, rr = a.width / 2 + 1;
        var pts = (x1 + dx / len * rr) + ',' + (y1 + dy / len * rr) + ' ' + xe + ',' + y2 + ' ' + x2 + ',' + y2;
        out += '<polyline class="pins__halo" points="' + pts + '"/><polyline class="pins__line" points="' + pts + '"/>';
      });
      over.innerHTML = out;
    }
    function overSoon() { if (!overTick) overTick = requestAnimationFrame(function () { overTick = 0; drawOver(); }); }
    function split(on) {
      on = !!on;
      if (on === splitOn) { layout(); return; }
      splitOn = on;
      if (on) { document.addEventListener('scroll', overSoon, { passive: true, capture: true }); window.addEventListener('resize', overSoon); }
      else { document.removeEventListener('scroll', overSoon, true); window.removeEventListener('resize', overSoon); }
      layout(); drawOver();
    }
    function drawLines() {
      if (splitOn) { lines.innerHTML = ''; drawOver(); return; }
      var b = box.getBoundingClientRect(), out = '';
      if (!b.width) return;
      lines.setAttribute('viewBox', '0 0 ' + b.width + ' ' + b.height);
      lines.style.width = b.width + 'px'; lines.style.height = b.height + 'px';
      if (!stacked()) pins.forEach(function (pin, i) {
        if (!found[i]) return;
        var a = pin.getBoundingClientRect(), c = items[i].getBoundingClientRect();
        var x1 = a.left + a.width / 2 - b.left, y1 = a.top + a.height / 2 - b.top;
        var x2 = c.left - b.left, y2 = c.top + c.height / 2 - b.top;
        var elbow = Math.min(38, Math.max(14, (x2 - x1) * 0.34));
        var xe = x2 - elbow;
        var dx = xe - x1, dy = y2 - y1, len = Math.sqrt(dx * dx + dy * dy) || 1, r = a.width / 2 + 1;
        x1 += dx / len * r; y1 += dy / len * r;
        var pts = x1 + ',' + y1 + ' ' + (xe > x1 ? xe : x1) + ',' + y2 + ' ' + x2 + ',' + y2;
        out += '<polyline class="pins__halo" points="' + pts + '"/><polyline class="pins__line" points="' + pts + '"/>';
      });
      lines.innerHTML = out;
    }
    var ZOOM_W = 64, ZOOM_FRAC = 0.13;
    function zoomInto(i) {
      var z = zooms[i], sb = stage.getBoundingClientRect(); if (!z || !opts.zoom || !sb.width) return;
      var frac = spots[i].z || ZOOM_FRAC;
      var bgW = ZOOM_W / frac, bgH = bgW * (sb.height / sb.width);
      if (bgH < ZOOM_W) { bgW *= ZOOM_W / bgH; bgH = ZOOM_W; }
      z.style.backgroundImage = 'url("' + opts.zoom + '")';
      z.style.backgroundSize = bgW + 'px ' + bgH + 'px';
      var cx = spots[i].cx != null ? spots[i].cx : spots[i].x;
      var cy = spots[i].cy != null ? spots[i].cy : spots[i].y;
      var x = cx / 100 * bgW - ZOOM_W / 2, y = cy / 100 * bgH - ZOOM_W / 2;
      x = Math.max(0, Math.min(x, bgW - ZOOM_W)); y = Math.max(0, Math.min(y, bgH - ZOOM_W));
      z.style.backgroundPosition = (-x) + 'px ' + (-y) + 'px';
    }
    function toggle(i, on) {
      var now = on == null ? !found[i] : !!on;
      if (now === !!found[i]) return;
      if (now) { found[i] = 1; zoomInto(i); } else delete found[i];
      lastI = bulk ? null : now ? i : (lastI === i ? null : lastI);
      pins[i].classList.toggle('is-found', now); items[i].classList.toggle('is-found', now);
      pins[i].setAttribute('aria-pressed', now ? 'true' : 'false');
      /* in a split, the name of a pressed pin comes into view: to the middle of the notes, unless it can already be seen
         whole (not under the page's sticky bars, not scrolled away) */
      if (now && splitOn && !bulk) { var ir = items[i].getBoundingClientRect(); if (!seen(items[i], ir.left + 6, ir.top + 3) || !seen(items[i], ir.left + 6, ir.bottom - 3)) items[i].scrollIntoView({ block: 'center', behavior: 'smooth' }); }
      layout();
      if (opts.onChange) opts.onChange(Object.keys(found).length, spots.length);
    }
    spots.forEach(function (sp, i) {
      var pin = h('button', 'pin' + (opts.pinClass ? ' ' + opts.pinClass : '') + (sp.extra ? ' pin--extra' : ''), String(i + 1)); pin.type = 'button';
      pin.style.left = sp.x + '%'; pin.style.top = sp.y + '%';
      pin.setAttribute('aria-label', (opts.pinWord || 'Spot') + ' ' + (i + 1) + ': ' + sp.label); pin.setAttribute('aria-pressed', 'false');
      pin.addEventListener('click', function () { toggle(i); });
      stage.appendChild(pin); pins.push(pin);
      var li = h('li', 'pins__item' + (sp.extra ? ' pins__item--extra' : ''), '<span class="n">' + (i + 1) + '</span><span class="pins__txt"><b>' + esc(sp.label) + '</b>' +
        (sp.extra ? '<span class="pins__tag">not in 0610</span>' : '') +
        (sp.note ? '<small>' + esc(sp.note) + '</small>' : '') + '</span>' + (opts.zoom ? '<span class="pins__zoom" aria-hidden="true">' +
          (sp.mark ? '<svg class="pins__mark" viewBox="0 0 100 100" preserveAspectRatio="none">' +
            (sp.mark.line || []).map(function (l) {
              return '<line class="pins__markl" x1="' + l[0] + '" y1="' + l[1] + '" x2="' + l[2] + '" y2="' + l[3] + '"/>';
            }).join('') + '</svg>' : '') + '</span>' : ''));
      li.setAttribute('role', 'button'); li.tabIndex = 0;
      li.addEventListener('click', function () { toggle(i); });
      li.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(i); } });
      list.appendChild(li); items.push(li); zooms.push(li.querySelector('.pins__zoom'));
    });
    var im = stage.querySelector('img');
    if (im) { im.addEventListener('load', layout); if (im.complete) setTimeout(layout, 0); }
    LIVE.push({ box: box, layout: layout });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
    setTimeout(layout, 50);
    if (global.ResizeObserver) {
      var roTick = 0, ro = new ResizeObserver(function () {
        if (!box.isConnected && !stage.isConnected) { ro.disconnect(); return; }
        if (!roTick) roTick = requestAnimationFrame(function () { roTick = 0; layout(); });
      });
      ro.observe(stage); ro.observe(list);
    }
    return { toggle: toggle, layout: layout, split: split, count: function () { return Object.keys(found).length; },
             all: function (on) { bulk = true; spots.forEach(function (sp, i) { toggle(i, on); }); bulk = false; lastI = null; drawOver(); } };
  }

  /* ---------- finder: a photograph and the features to find on it ---------- */
  function finder(spec, ctx) {
    var box = h('div', 'widget'); if (spec.group) box.setAttribute('data-group', spec.group);
    box.appendChild(head(spec.title || 'Find the features', spec.ask || 'Click a numbered pin on the picture, or its name beside it, and a line is ruled between them — the way a labelled figure is drawn. Click again to take the line away. The small picture beside a name is a close-up of that feature.', spec.tryWord || 'Click the pins'));
    var wrap = h('div', 'finder pins');
    var stage = h('div', 'finder__stage');
    var pic = picture(spec); if (pic) stage.appendChild(pic.pic);
    var list = h('ul', 'finder__list');
    var left = h('div', 'finder__left'); left.appendChild(stage);
    var done = null, all;
    var ctl = pinned(wrap, stage, spec.spots, list, {
      zoom: pic ? bigVariant(pic.base) : null,
      onChange: function (n, total) {
        all.textContent = n === total ? 'Hide every label' : 'Show every label';
        if (n === total && !done) { done = h('p', 'widget__done', mk(spec.done || ('All ' + total + ' found.'))); box.appendChild(done); }
        if (n < total && done) { done.remove(); done = null; }
      }
    });
    var tools = h('div', 'finder__tools');
    all = h('button', 'wbtn wbtn--quiet', 'Show every label'); all.type = 'button';
    all.addEventListener('click', function () { ctl.all(ctl.count() < spec.spots.length); });
    tools.appendChild(all);
    if (pic && pic.credit) tools.appendChild(h('p', 'finder__credit', pic.credit));
    left.appendChild(tools);
    wrap.appendChild(left); wrap.appendChild(list);
    box.appendChild(wrap);
    if (spec.note) box.appendChild(h('p', 'widget__note', mk(spec.note)));
    /* The picture (with its pins, its line to Show every label and its credit) may stand somewhere else, a lab's picture
       column, while its names stay here: box.__split(host) moves it into host, box.__split(null) brings it back. A lab
       that has such a column offers it through ctx.stageFinder (the Plants Lab, 8 Nov 2026); other labs never call it. */
    var stub = h('p', 'finder__stub', '<span aria-hidden="true">\u25C0</span> The picture is on the left. Press a numbered pin on it, or a name below.');
    stub.hidden = true;
    wrap.insertBefore(stub, list);
    box.__split = function (host) {
      if (host) { if (left.parentNode !== host) host.appendChild(left); }
      else if (left.parentNode !== wrap) wrap.insertBefore(left, stub);
      wrap.classList.toggle('finder--split', !!host);
      stub.hidden = !host;
      ctl.split(!!host);
    };
    if (ctx && typeof ctx.stageFinder === 'function') ctx.stageFinder(box, spec);
    return box;
  }

  /* ---------- table: a comparison, its words marked ---------- */
  function table(spec) {
    var box = h('div', 'ctable'); if (spec.group) box.setAttribute('data-group', spec.group);
    box.innerHTML = '<table>' + (spec.caption ? '<caption>' + esc(spec.caption) + '</caption>' : '') +
      '<thead><tr>' + spec.head.map(function (c) { return '<th>' + mk(c) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      spec.rows.map(function (r) { return '<tr>' + r.map(function (c, i) { return i === 0 ? '<th scope="row">' + mk(c) + '</th>' : '<td>' + mk(c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
    return box;
  }

  /* ---------- two pictures on one row: the drawing, and the thing itself ----------
     A diagram says what the parts are called; a photograph says what they actually look like.
     Side by side, a reader does not have to hold one of them in their head while looking at the
     other. The cells are sized by aspect ratio so both pictures come out the same HEIGHT —
     equal widths would make a tall close-up tower over a wide diagram. Below 620px there is no
     room for two columns and they stack. Opt in with `beside`, so nothing else changes. */
  function photoPair(spec) {
    var f = h('figure', 'photo photo--pair'), row = h('div', 'photo__row'), credits = [];
    [spec, spec.beside].forEach(function (s) {
      var pic = picture(s); if (!pic) return;
      var cell = h('div', 'photo__cell');
      var wh = sizeOf(s.img + '-900.jpg') || sizeOf(s.img);
      cell.style.flex = (wh && wh[1] ? (wh[0] / wh[1]).toFixed(3) : '1') + ' 1 0';
      cell.appendChild(pic.pic);
      pic.img.addEventListener('click', function () {
        if (global.LabLightbox) global.LabLightbox(pic.img.currentSrc || pic.img.src, s.cap || '', s.kind || 'Photograph', pic.credit);
      });
      if (s.cap) cell.appendChild(h('figcaption', 'photo__sub', cap(s.cap)));
      if (pic.credit && credits.indexOf(pic.credit) < 0) credits.push(pic.credit);
      row.appendChild(cell);
    });
    f.appendChild(row);
    f.appendChild(h('figcaption', null, (spec.pairCap ? cap(spec.pairCap) + ' · ' : '') + credits.join(' · ')));
    return f;
  }

  /* ---------- photo: a photograph with its credit, full size on a click ---------- */
  function photo(spec) {
    if (spec.beside) return photoPair(spec);
    /* A portrait picture set full width leaves a column of empty paper beside it — worst on a
       tall, narrow diagram like a xylem vessel or a sieve tube. Those are marked so the page can
       stand them beside the prose instead. The shape is known before the file loads, from the
       sizes the build wrote, so nothing moves once it arrives. */
    var wh0 = sizeOf(spec.img + '-900.jpg') || sizeOf(spec.img);
    var tall = wh0 && wh0[0] && wh0[1] / wh0[0] > 1.15;
    var f = h('figure', 'photo' + (spec.small ? ' photo--small' : '') + (tall ? ' photo--portrait' : '') +
                       (spec.align === 'right' ? ' photo--right' : '')); if (spec.group) f.setAttribute('data-group', spec.group);   /* small: a low-resolution diagram drawn at its own size, not blown up */
    var pic = picture(spec);
    if (pic) {
      f.appendChild(pic.pic);
      pic.img.addEventListener('click', function () { if (global.LabLightbox) global.LabLightbox(pic.img.currentSrc || pic.img.src, spec.cap || '', spec.kind || 'Photograph', pic.credit); });
    }
    f.appendChild(h('figcaption', null, (spec.cap ? cap(spec.cap) + ' · ' : '') + (pic ? pic.credit : '')));
    return f;
  }

  /* A widget a reader clicks through — tubes pressed, pins opened, sliders moved — gets a small reset in its
     header that builds it afresh in the same place. Pictures, videos, tables and the potometer (which has resets
     of its own) do not. */
  var NO_RESET = { video: 1, photo: 1, table: 1, potometer: 1, auxin: 1 };
  function addReset(spec, e, remake) {
    if (NO_RESET[spec.type] || !e.querySelector) return;
    var hd = e.querySelector('.widget__h'); if (!hd || !e.querySelector('button, input, select, [role="button"]')) return;
    var b = h('button', 'widget__reset', '↺ Reset'); b.type = 'button'; b.title = 'Start this one again';
    b.addEventListener('click', function () {
      /* the words this one introduced are marked again when it is built again */
      if (global.Terms && global.Terms.unsee) { var ws = [], js = []; Array.prototype.forEach.call(e.querySelectorAll('.t'), function (t) { ws.push(t.textContent); if (t.getAttribute('data-jump')) js.push(t.getAttribute('data-jump')); }); global.Terms.unsee(ws, js); }
      if (typeof e.__onReset === 'function') e.__onReset();   /* state kept outside the node — a saved route — goes too */
      var fresh = remake(); if (e.parentNode) e.parentNode.replaceChild(fresh, e); if (global.Widgets && global.Widgets.reap) global.Widgets.reap();
    });
    hd.appendChild(b);
  }
  /* ---------- quick-fire: two mirrored sets of facts, recalled fast (4 Dec 2026) ----------
     Daniel, 4 Dec 2026: "there are some elements within the curriculum that are very hard to remember … for inspiration
     and expiration … the question gets really quickly kind of randomized … you're training the speed at which they can
     recall that information." The plan and its reasons: docs/PLAN-quick-fire-drill.md.

     spec, as a lab's build writes it (the master holds `sides`, `facts` and `links`; the page holds no answer):
       { type: 'quickfire', id, title, ask, sides: [a, b], items: [{ id, side: 0 | 1 | -1, say, opts: [x, y], k }] }
       side -1 is a link ("…, so the pressure in the thorax …"), asked under no side. `say` shows … where the words go.
     Each item is marked as a two-option multiple-choice question by the lab's own Marking.check, so its right answer is a
     fingerprint like every other answer of the lab; opts stand in A–Z order in the file and are drawn in a new order
     each time, so neither a place in the file nor a place on the screen is ever the answer.

     A round is every item answered right once, in a new mixed order. A wrong press shows the correct sentence, waits
     for the reader (Next), and the item is asked again later in the round. There is NO clock until the pupil has
     finished QF_CLEAN rounds with no wrong press (accuracy before speed: a clock on facts not yet known trains
     guessing); from then each round is timed, a wrong press adds QF_ADD seconds, and the card keeps the best time and
     each day's rounds in this browser only (<lab>.quickfire, under the lab's own <lab>.owner, so the next pupil on the
     computer never sees them). It is practice: nothing here is part of a station's record, of "done" or of homework.

     The round lives in QF_LIVE, outside the node, because a lab draws its Learn tab again when it saves or when a word
     is ticked in the glossary: the card comes back as it was, in the middle of a round. Reset forgets the round, never
     the rounds already finished. */
  var QF_ADD = 3, QF_CLEAN = 2, QF_DAYS = 14, QF_LIVE = {}, QF_HELD = {};
  var QF_MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function qfLab() {
    var p = String((global.location && global.location.pathname) || '').split('/').filter(function (s) { return /-lab$/.test(s); });
    return p.length ? p[p.length - 1] : 'lab';
  }
  function qfDay() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function qfDayName(k, today) { if (k === today) return 'today'; var p = k.split('-'); return (+p[2]) + ' ' + (QF_MONTH[(+p[1]) - 1] || ''); }
  function qfSecs(ms) { return (Math.round(ms / 100) / 10).toFixed(1) + ' s'; }
  function qfClock(ms) { var s = Math.floor(ms / 1000); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  function qfNow() { return (global.performance && global.performance.now) ? global.performance.now() : Date.now(); }
  function qfShuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  /* a new mixed order; where it can, another sentence stands between the two halves of one pair */
  function qfOrder(items) {
    var q = qfShuffle(items);
    for (var i = 1; i < q.length; i++) {
      if (q[i].say !== q[i - 1].say) continue;
      for (var j = i + 1; j < q.length; j++) if (q[j].say !== q[i].say) { var t = q[i]; q[i] = q[j]; q[j] = t; break; }
    }
    return q;
  }
  /* the whole sentence with its words in place, the words underlined */
  function qfSentence(it, opt) {
    var say = String(it.say), plain = (say.indexOf('…') >= 0 ? say.replace('…', opt) : say + ' ' + opt).trim();
    var html = say.indexOf('…') >= 0 ? esc(say).replace('…', '<u>' + esc(opt) + '</u>') : esc(say) + ' <u>' + esc(opt) + '</u>';
    return html + (/[.!?]$/.test(plain) ? '' : '.');
  }
  /* the finished rounds of one card: { c: rounds with no wrong press, b: best time in ms, d: { day: { n, b } } } */
  function qfLoad(lab, id) {
    var all, owner = '';
    try { all = JSON.parse(localStorage.getItem(lab + '.quickfire') || '{}'); owner = localStorage.getItem(lab + '.owner') || ''; }
    catch (e) { all = QF_HELD[lab]; }                     /* a browser that keeps nothing: the page remembers until it is closed */
    if (!all || typeof all !== 'object' || (all.o && all.o !== owner)) all = {};      /* another pupil's rounds are never shown */
    var sets = (all.s && typeof all.s === 'object') ? all.s : {}, r = (sets[id] && typeof sets[id] === 'object') ? sets[id] : {};
    return { all: { o: owner, s: sets }, rec: { c: +r.c || 0, b: +r.b || 0, d: (r.d && typeof r.d === 'object') ? r.d : {} } };
  }
  function qfSave(lab, id, clean, ms) {
    var got = qfLoad(lab, id), rec = got.rec, day = qfDay(), d = (rec.d[day] && typeof rec.d[day] === 'object') ? rec.d[day] : {};
    if (clean) rec.c += 1;
    d.n = (+d.n || 0) + 1;
    if (ms > 0) { if (!(+d.b > 0) || ms < d.b) d.b = Math.round(ms); if (!(rec.b > 0) || ms < rec.b) rec.b = Math.round(ms); }
    rec.d[day] = d;
    Object.keys(rec.d).sort().slice(0, -QF_DAYS).forEach(function (k) { delete rec.d[k]; });
    got.all.s[id] = rec; QF_HELD[lab] = got.all;
    try { localStorage.setItem(lab + '.quickfire', JSON.stringify(got.all)); } catch (e) {}
    return rec;
  }
  /* its look, in the lab's own colours (bright and dark versions); written once, by the widget itself */
  function qfStyle() {
    if (!document.head || document.getElementById('qf-style')) return;
    var st = document.createElement('style'); st.id = 'qf-style';
    st.textContent = [
      '.qf__stage{border:2px solid var(--edge);border-radius:var(--r-lg);background:var(--card);padding:14px 14px 16px}',
      '.qf__stage.is-ok{border-color:var(--ok)}',
      '.qf__top{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;margin:0 0 12px;font-size:13.5px;color:var(--grey)}',
      '.qf__top b{color:var(--ink)}',
      '.qf__clock{margin-left:auto;font-family:var(--mono);font-size:16px;color:var(--ink)}',
      '.qf__side{display:inline-block;font-size:clamp(20px,5.4vw,30px);font-weight:800;letter-spacing:.06em;text-transform:uppercase;line-height:1.2;color:var(--ink);padding:5px 16px;border-radius:var(--r-pill);border:2px solid var(--edge);background:var(--card-2)}',
      '.qf__side--0{border-color:var(--teal);background:var(--teal-tint)}',
      '.qf__side--1{border-color:var(--amber);background:var(--amber-tint)}',
      '.qf__side--link{font-size:clamp(15px,4.2vw,20px)}',       /* a label, not one of the two sides: smaller, and on one line on a phone */
      '.qf__say{font-size:18px;line-height:1.4;color:var(--ink);margin:12px 0;min-height:2.8em}',
      '.qf__opts{display:flex;gap:10px;flex-wrap:wrap}',
      '.qf__opt{flex:1 1 220px;min-height:54px;font:inherit;font-size:17px;font-weight:600;line-height:1.3;color:var(--ink);background:var(--card-2);border:2px solid var(--edge);border-radius:var(--r-lg);padding:10px 12px;cursor:pointer}',
      '.qf__opt:focus-visible,.qf__go:focus-visible{outline:3px solid var(--ink);outline-offset:2px}',
      '@media (hover:hover){.qf__opt:hover{border-color:var(--ink)}}',
      '.qf__go{font:inherit;font-size:16px;font-weight:700;color:var(--paper);background:var(--ink);border:2px solid var(--ink);border-radius:var(--r-pill);padding:9px 22px;cursor:pointer}',
      '.qf__no{border-left:4px solid var(--bad);background:var(--bad-tint);color:var(--ink);border-radius:var(--r-lg);padding:10px 12px;margin:0 0 12px;font-size:17px;line-height:1.5}',
      '.qf__tag{display:inline-block;font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--ink);background:var(--card-2);border:1px solid var(--edge);border-radius:var(--r-pill);padding:1px 8px;margin-right:6px;vertical-align:middle}',
      '.qf__note{font-size:14.5px;line-height:1.5;color:var(--grey);margin:10px 0 0}',
      '.qf__end{font-size:18px;font-weight:700;color:var(--ink);margin:0 0 8px}',
      '.qf__done p{font-size:15.5px;line-height:1.5;color:var(--ink);margin:0 0 8px}',
      '.qf__list{margin:0 0 10px;padding-left:20px;font-size:15.5px;line-height:1.6;color:var(--ink)}',
      '.qf__rec{font-size:13.5px;line-height:1.5;color:var(--grey);margin:10px 2px 0}',
      '.qf__rec b{color:var(--ink)}'
    ].join('');
    document.head.appendChild(st);
  }

  function quickfire(spec, ctx) {
    qfStyle();
    var lab = (ctx && ctx.lab) || qfLab(), id = String(spec.id || 'set'), key = lab + '/' + id;
    var sides = spec.sides || [], items = spec.items || [];
    var box = h('div', 'widget qf'); box.setAttribute('data-qf', id);
    box.appendChild(head(spec.title || 'Quick-fire', spec.ask));
    if (!items.length || !global.Marking) { box.appendChild(h('p', 'widget__note', 'This card has no questions yet.')); return box; }
    var stage = h('div', 'qf__stage'), recLine = h('p', 'qf__rec'), clock = null, timer = 0;
    box.appendChild(stage); box.appendChild(recLine);
    var owner = qfLoad(lab, id).all.o, S = QF_LIVE[key];
    if (!S || (S.owner != null && S.owner !== owner)) S = QF_LIVE[key] = { phase: 'home' };     /* a round in progress never passes to the next pupil */
    box.__onReset = function () { delete QF_LIVE[key]; };

    function button(cls, text, fn) { var b = h('button', cls, esc(text)); b.type = 'button'; b.addEventListener('click', fn); return b; }
    function spent() { return S.ms + (S.timed && S.phase === 'ask' ? qfNow() - S.t0 : 0) + S.wrong * QF_ADD * 1000; }
    function tick() {
      if (!box.isConnected || !S.timed || S.phase === 'done' || S.phase === 'home') { clearInterval(timer); timer = 0; return; }
      if (clock) clock.textContent = qfClock(spent());
    }
    function top() {
      var t = h('div', 'qf__top', '<span class="qf__tally">Right: <b>' + S.right + '</b> · Left: <b>' + (S.queue.length + (S.phase === 'wrong' ? 0 : 1)) + '</b></span>');
      clock = null;
      if (S.timed) { clock = h('span', 'qf__clock', qfClock(spent())); clock.setAttribute('aria-hidden', 'true'); t.appendChild(clock); if (!timer) timer = setInterval(tick, 250); }
      return t;
    }
    function sideTag(it, cls) { return it.side >= 0 ? '<span class="' + cls + (cls === 'qf__side' ? ' qf__side--' + it.side : '') + '">' + esc(sides[it.side]) + '</span>' : ''; }
    function recText(rec) {
      var today = qfDay(), days = Object.keys(rec.d).sort().reverse().slice(0, 5);
      recLine.hidden = !days.length;
      recLine.innerHTML = days.length ? '<b>Your rounds:</b> ' + days.map(function (k) {
        var d = rec.d[k] || {}, n = +d.n || 0;
        return esc(qfDayName(k, today)) + ', ' + n + (n === 1 ? ' round' : ' rounds') + (+d.b > 0 ? ' (best ' + qfSecs(+d.b) + ')' : '');
      }).join(' · ') : '';
    }

    function take() {
      S.cur = S.queue.shift() || null;
      if (S.cur) { S.show = qfShuffle(S.cur.opts); S.phase = 'ask'; S.t0 = qfNow(); }
      return S.cur;
    }
    function begin() {
      var rec = qfLoad(lab, id).rec;
      S.owner = owner; S.timed = rec.c >= QF_CLEAN; S.queue = qfOrder(items); S.right = 0; S.wrong = 0; S.missed = []; S.ms = 0; S.busy = false;
      take(); S.paint(true);
    }
    function press(opt) {
      if (S.busy || S.phase !== 'ask' || !S.cur) return;
      var it = S.cur, idx = it.opts.indexOf(opt);
      S.busy = true; if (S.timed) S.ms += qfNow() - S.t0;
      S.phase = 'wait';
      Promise.resolve().then(function () { return global.Marking.check({ type: 'mcq', k: it.k }, it.id, [idx]); }).then(function (res) {
        S.busy = false;
        if (res && res.correct) { S.right += 1; if (take()) { S.flash = true; S.paint(true); } else finish(); return; }
        S.wrong += 1;
        var other = it.opts[idx === 0 ? 1 : 0];
        if (!S.missed.some(function (m) { return m.it === it; })) S.missed.push({ it: it, opt: other });
        S.queue.splice(Math.min(S.queue.length, 2 + Math.floor(Math.random() * 3)), 0, it);       /* asked again, a few questions later */
        S.other = other; S.phase = 'wrong'; S.paint(true);
      }, function () { S.busy = false; S.phase = 'broken'; S.paint(); });
    }
    function finish() {
      var total = S.timed ? Math.round(S.ms + S.wrong * QF_ADD * 1000) : 0, was = qfLoad(lab, id).rec.b;
      S.total = total; S.isBest = total > 0 && (!(was > 0) || total < was);
      S.clean = qfSave(lab, id, S.wrong === 0, total).c;
      S.phase = 'done'; S.paint(true);
    }

    function render(focus) {
      var had = focus && box.contains(document.activeElement);
      stage.innerHTML = ''; stage.className = 'qf__stage';
      var rec = qfLoad(lab, id).rec, first = null;
      if (S.phase === 'ask' || S.phase === 'wait') {
        var it = S.cur, q = h('div', 'qf__q', (sideTag(it, 'qf__side') || '<span class="qf__side qf__side--link">' + esc(spec.linkName || 'Cause and effect') + '</span>') + '<p class="qf__say">' + esc(it.say) + '</p>');
        q.setAttribute('aria-live', 'polite');
        var row = h('div', 'qf__opts');
        S.show.forEach(function (o) { var b = button('qf__opt', o, function () { press(o); }); row.appendChild(b); first = first || b; });
        stage.appendChild(top()); stage.appendChild(q); stage.appendChild(row);
        /* a right press: the stage's edge flashes and a ✓ badge shows on it (labs-shared/marks/marks.js), and a screen reader
           hears "Correct." before the next question (10 Dec 2026: never colour alone) */
        if (S.flash) { S.flash = false; stage.classList.add('is-ok'); if (global.Marks) q.insertAdjacentHTML('afterbegin', global.Marks.say('ok')); setTimeout(function () { stage.classList.remove('is-ok'); }, 350); }
      } else if (S.phase === 'wrong') {
        var no = h('div', 'qf__no', '<b>Not correct.</b> The correct sentence is:<br>' + sideTag(S.cur, 'qf__tag') + qfSentence(S.cur, S.other));
        no.setAttribute('role', 'status');
        first = button('qf__go', 'Next', function () { if (S.phase !== 'wrong') return; take(); S.paint(true); });
        stage.appendChild(top()); stage.appendChild(no); stage.appendChild(first);
        stage.appendChild(h('p', 'qf__note', 'You will see this question again in this round.' + (S.timed ? ' ' + QF_ADD + ' seconds are added to your time.' : '')));
      } else if (S.phase === 'done') {
        var d = h('div', 'qf__done'), html = '<p class="qf__end">Round finished.</p>';
        html += S.wrong
          ? '<p>Wrong answers: <b>' + S.wrong + '</b>. Read ' + (S.missed.length === 1 ? 'this sentence' : 'these sentences') + ' again:</p><ul class="qf__list">' +
            S.missed.map(function (m) { return '<li>' + sideTag(m.it, 'qf__tag') + qfSentence(m.it, m.opt) + '</li>'; }).join('') + '</ul>'
          : '<p>Every answer was correct the first time.</p>';
        if (S.timed) html += '<p>Your time: <b>' + qfSecs(S.total) + '</b>' + (S.wrong ? ' (' + QF_ADD + ' seconds are added for each wrong answer)' : '') + '. ' +
          (S.isBest ? 'This is your best time.' : 'Your best time: <b>' + qfSecs(rec.b) + '</b>.') + '</p>';
        else html += S.clean >= QF_CLEAN
          ? '<p>You have finished ' + QF_CLEAN + ' rounds with no wrong answer. From now, each round is timed.</p>'
          : '<p>Rounds with no wrong answer: <b>' + S.clean + ' of ' + QF_CLEAN + '</b>. After ' + QF_CLEAN + ', each round is timed.</p>';
        html += '<p>Do another round tomorrow.' + (S.timed ? ' Try to be faster than your best time.' : '') + ' Short practice on several days helps you to remember for longer.</p>';
        d.innerHTML = html; d.setAttribute('role', 'status');
        first = button('qf__go', 'Another round', begin);
        stage.appendChild(d); stage.appendChild(first);
      } else if (S.phase === 'broken') {
        stage.appendChild(h('p', 'qf__note', 'This browser could not check the answer. Reload the page and start the round again.'));
      } else {
        first = button('qf__go', 'Start a round', begin);
        stage.appendChild(first);
        stage.appendChild(h('p', 'qf__note', 'One round has ' + items.length + ' questions, in a new order each time. ' + (rec.c >= QF_CLEAN
          ? 'Each round is timed. A wrong answer adds ' + QF_ADD + ' seconds.' + (rec.b > 0 ? ' Your best time: <b>' + qfSecs(rec.b) + '</b>.' : '')
          : 'There is no timer yet. First, finish ' + QF_CLEAN + ' rounds with no wrong answer' + (rec.c ? ' (you have ' + rec.c + ').' : '.'))));
      }
      recText(rec);
      if (had && first && first.focus) { try { first.focus({ preventScroll: true }); } catch (e) { first.focus(); } }
    }
    S.paint = render;
    render();
    return box;
  }

  var MAKERS = { finder: finder, table: table, photo: photo, quickfire: quickfire };
  global.Widgets = {
    register: function (type, maker) { MAKERS[type] = maker; },
    widget: function (spec, ctx) {
      var maker = MAKERS[spec.type];
      if (!maker) return h('p', 'widget__note', 'Unknown widget: ' + esc(spec.type));
      var e = maker(spec, ctx || {});
      if (spec.group && !e.getAttribute('data-group')) e.setAttribute('data-group', spec.group);
      addReset(spec, e, function () { return global.Widgets.widget(spec, ctx); });
      return e;
    },
    /* drop the pinned pictures that have left the page; call after a station is cleared
       and before the next is built */
    reap: function () { for (var i = LIVE.length - 1; i >= 0; i--) if (!LIVE[i].box.isConnected) LIVE.splice(i, 1); },
    has: function (type) { return !!MAKERS[type]; },
    h: h, esc: esc, mk: mk, cap: cap, head: head, picture: picture, pinned: pinned, bigVariant: bigVariant, hasBig: hasBig, addReset: addReset
  };
})(window);
