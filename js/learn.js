/* ============================================================
   learn.js — the Learn tab's widgets for Topic 9: nothing here is only read.

   The generic ones — finder, table, photo — are the shared js/widgets.js. What this file adds:
     video        one of the lesson videos, with its poster, played on demand
     watch        a film on YouTube, loaded only when pressed
     curio        "Did you know?": one strange true thing, beyond the syllabus (an exam question can still use it)
     labelphoto   a photograph labelled the way a drawing is, leaders ruled level
     figure       a picture that must be read, set large
   and the topic's own widgets, each introduced where it is defined below.
   Also exported for the questions: svgFor (the drawings), so a hotspot can use one.
   ============================================================ */
(function (global) {
  'use strict';
  var W = global.Widgets;
  var h = W.h, esc = W.esc, mk = W.mk, head = W.head;
  var markCap = W.cap;     /* a picture's caption: its key words marked afresh (Terms.caption, 9 Dec 2026) */
  function svgEl(html) { var d = document.createElement('div'); d.innerHTML = html; return d.firstElementChild; }

  /* ---------- video: a lesson clip, on demand ---------- */
  function video(spec) {
    var f = h('figure', 'media media--video' + (spec.wide ? ' media--wide' : ''));   /* wide: a strip of cells, not a square film */
    var v = document.createElement('video');
    v.className = 'media__el';
    v.src = 'assets/video/' + spec.src + '.mp4';
    v.poster = 'assets/video/' + spec.src + '.jpg';
    v.controls = true; v.playsInline = true; v.preload = 'none';
    var wh = (global.PHOTO_SIZE || {})['video/' + spec.src + '.jpg'];
    if (wh) { v.width = wh[0]; v.height = wh[1]; }
    v.setAttribute('aria-label', spec.kind || 'Video');
    f.appendChild(v);
    f.appendChild(h('figcaption', 'media__cap', '<span class="kindtag">' + esc(spec.kind || 'Video') + '</span> ' + markCap(spec.cap || '') +
      (spec.credit ? (spec.url ? ' <a class="media__credit" href="' + esc(spec.url) + '" target="_blank" rel="noopener">' + esc(spec.credit) + '</a>' : ' <span class="media__credit">' + esc(spec.credit) + '</span>') : '')));
    return f;
  }

  /* ---------- watch: an embedded YouTube film ----------
     These films are not ours, so they are not copied into the repository — they play from
     YouTube, in the page, like any other video on the station.

     Two details that are deliberate. The player is not loaded until somebody presses play: what
     sits on the page is the film's own still with a play button over it, and the iframe is built
     on the click. So a station with three films on it still loads three images rather than three
     copies of YouTube's player, and a reader who never presses play is never handed to Google.
     And when it does load it loads from youtube-nocookie.com, which is YouTube's own no-tracking
     host — same film, no cookie until they choose to watch. */
  function watch(spec) {
    var id = spec.id || (String(spec.url || '').match(/[?&]v=([A-Za-z0-9_-]+)/) || [])[1] || '';
    var f = h('figure', 'ytv');
    var frame = h('div', 'ytv__frame');

    var btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'ytv__poster';
    btn.setAttribute('aria-label', 'Play: ' + (spec.title || 'video') + ' (on YouTube)');
    var still = new Image();
    still.src = 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg';
    still.alt = ''; still.loading = 'lazy'; still.className = 'ytv__still';
    still.addEventListener('error', function () { btn.classList.add('is-bare'); });
    btn.appendChild(still);
    btn.appendChild(h('span', 'ytv__btn', '▶'));
    btn.appendChild(h('span', 'ytv__over', esc(spec.title || '')));
    btn.addEventListener('click', function () {
      var ifr = document.createElement('iframe');
      ifr.className = 'ytv__ifr';
      ifr.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0&modestbranding=1&playsinline=1';
      ifr.title = spec.title || 'Video';
      ifr.allow = 'accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; web-share';
      ifr.setAttribute('allowfullscreen', '');
      ifr.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
      frame.innerHTML = ''; frame.appendChild(ifr);
    });
    frame.appendChild(btn);
    f.appendChild(frame);

    f.appendChild(h('figcaption', 'media__cap',
      '<span class="kindtag">' + esc(spec.kind || 'Video') + '</span> ' + markCap(spec.text || '') +
      ' <a class="media__credit" href="' + esc(spec.url) + '" target="_blank" rel="noopener">' +
      esc(spec.by || '') + ', on YouTube</a>'));
    return f;
  }

  /* ---------- curio: one strange true thing, fenced off from the syllabus ----------
     Daniel asked for these in the Plants Lab ("there are all these kind of weird things ... just
     display that"). A photograph, a short story in plain sentences, and the paper it comes from.
     Every card says, in its own head, that it is beyond both syllabuses, and that an exam question can
     still use it (Daniel, 28 Sep 2026: never "not examined"). ---------- */
  function curio(spec) {
    /* ~like this~ is italic. The lab's own _like this_ means "underline this exam word", which is
       not what a scientific name or a journal title wants, and Terms.mark would escape a raw tag. */
    function ital(html) { return html.replace(/~([^~]+)~/g, '<i>$1</i>'); }
    /* a card with no picture is one column: its words used to sit in the picture's 300 px column with the
       rest of the card empty (Daniel, 25 Sep: "all of the text on the left and not expanding the whole space") */
    /* side: 'right' puts the picture on the right with the words round it (Daniel, 26 Sep: the whale's
       heart and the octopus "to the right and then the text surrounding that image") */
    var right = !!(spec.img && spec.side === 'right');
    var box = h('section', 'curio' + (spec.shape === 'tall' ? ' curio--tall' : '') + (spec.img && !right ? '' : ' curio--text') + (spec.pics ? ' curio--pics' : ''));
    box.appendChild(h('div', 'curio__head',
      '<span class="curio__pill">Did you know?</span>' +
      '<span class="curio__fence">Beyond 0610 and the IB guide — an exam question can still use it.</span>'));
    var body = h('div', 'curio__body');
    if (spec.img) {
      var P = W.picture({ img: spec.img, alt: spec.alt || '' });
      var wh = (global.PHOTO_SIZE || {})[spec.img] || [4, 3];
      var fig = h('figure', 'curio__fig' + (right ? ' curio__fig--right' + (wh[1] > wh[0] ? ' curio__fig--upright' : '') : ''));
      fig.appendChild(P.pic);
      if (right && (spec.cap || spec.credit)) fig.appendChild(h('figcaption', 'curio__pcap', (spec.cap ? ital(markCap(spec.cap)) : '') + (spec.credit ? ' <span class="curio__credit">' + ital(esc(spec.credit)) + '</span>' : '')));
      else if (spec.credit) fig.appendChild(h('figcaption', 'curio__credit', ital(esc(spec.credit))));
      if (!right) body.appendChild(fig);
    }
    var txt = h('div', 'curio__text');
    if (right) txt.appendChild(fig);          /* floated: the title and the paragraphs run round it */
    txt.appendChild(h('h4', 'curio__title', esc(spec.title || '')));
    (spec.body || []).forEach(function (t) { txt.appendChild(h('p', 'curio__p', ital(W.mk(t)))); });
    if (spec.source) txt.appendChild(h('p', 'curio__src', ital(esc(spec.source))));
    body.appendChild(txt);
    box.appendChild(body);
    if (right) fitRight(box, fig, txt);
    /* two or more pictures: under the words, side by side, each with its own caption (the Laennec card:
       the 1816 scene, then the wooden stethoscope he made) */
    if (spec.pics) {
      var row = h('div', 'curio__pics');
      spec.pics.forEach(function (pc) {
        var Q = W.picture({ img: pc.img, alt: pc.alt || '' });
        if (spec.pics.length === 1) {          /* alone, it fills the card (about 690 px at 1440): say so, so a sharp screen gets the -1400 file */
          var so = Q.pic.querySelector('source'); Q.img.sizes = '(max-width: 620px) 92vw, 720px'; if (so) so.sizes = Q.img.sizes;
        }
        var f2 = h('figure', 'curio__pic');
        f2.appendChild(Q.pic);
        f2.appendChild(h('figcaption', 'curio__pcap', ital(markCap(pc.cap || '')) + (pc.credit ? ' <span class="curio__credit">' + ital(esc(pc.credit)) + '</span>' : '')));
        row.appendChild(f2);
      });
      box.appendChild(row);
    }
    return box;
  }

  /* A picture on the right is sized to its words (Daniel, 26 Sep: the whale's heart was "too big
     compared to the text", with "a huge blank below the text"). A picture with its caption under it
     may run up to 50 px past the words, as a wide picture does; one that would run further is made
     narrower, down to 170 px; if even then it would, as a tall picture beside a short text does, its
     caption moves to a line across the foot of the card and the picture runs at most 36 px past the
     words, as the octopus beside its words does.
     Laid out again whenever the card's width changes. On a phone the picture sits above the words. */
  function fitRight(box, fig, txt) {
    var cap = fig.querySelector('figcaption'), lastW = -1, busy = false;
    var endEl = txt.querySelector('.curio__src') || txt.lastElementChild;
    var below = null;
    function captionUnder(on) {
      if (!cap) return;
      if (on && !below) { below = h('p', 'curio__below'); below.appendChild(cap); txt.appendChild(below); }
      else if (!on && below) { fig.appendChild(cap); below.remove(); below = null; }
    }
    function over() { return fig.getBoundingClientRect().bottom - endEl.getBoundingClientRect().bottom; }
    function fit() {
      if (busy || !box.isConnected) return;
      var cw = txt.clientWidth; if (!cw || cw === lastW) return;
      busy = true; lastW = cw;
      captionUnder(false); fig.style.width = '';
      if (global.getComputedStyle(fig).cssFloat !== 'right') { busy = false; return; }
      var maxW = fig.getBoundingClientRect().width, minW = Math.min(maxW, 170);
      if (over() > 50) {
        fig.style.width = minW + 'px';
        if (over() > 50) {
          /* even at its narrowest it runs on: caption to the foot of the card, picture as tall as the words */
          captionUnder(true);
          var lo = 120, hi = maxW;
          for (var i = 0; i < 8; i++) { var mid = (lo + hi) / 2; fig.style.width = mid + 'px'; if (over() <= 36) lo = mid; else hi = mid; }
          fig.style.width = Math.floor(lo) + 'px';
        } else {
          var lo2 = minW, hi2 = maxW;
          for (var j = 0; j < 8; j++) { var m2 = (lo2 + hi2) / 2; fig.style.width = m2 + 'px'; if (over() <= 50) lo2 = m2; else hi2 = m2; }
          fig.style.width = Math.floor(lo2) + 'px';
        }
      }
      busy = false;
    }
    if (global.ResizeObserver) new global.ResizeObserver(function () { global.requestAnimationFrame(fit); }).observe(box);
    if (global.document.fonts && global.document.fonts.ready) global.document.fonts.ready.then(function () { lastW = -1; fit(); });
  }

  /* ---------- labelphoto: a real photograph, labelled the way a drawing is ----------
     Labels sit in the margins at their part's own height, each on a leader RULED HORIZONTALLY, so no
     two leaders can cross. Parts can be ringed, and neighbouring labels can be bracketed into the
     structure they make up (anther + filament = stamen). Positions are percentages of the picture;
     ring sizes are in the picture's own pixels, so a rotated ring keeps its shape. The leaders and
     rings carry a halo, because a photograph is dark in one place and pale in the next. */
  function labelphoto(spec) {
    var f = h('figure', 'photo lp');
    var wh = (global.PHOTO_SIZE || {})[spec.img + '-900.jpg'] || [400, 400];
    var IW = wh[0], IH = wh[1], PAD = Math.round(IW * 0.40), VW = IW + PAD * 2;
    var pins = spec.pins || [], at = {};
    var s = '<svg viewBox="0 0 ' + VW + ' ' + IH + '" class="lp__svg" role="img" aria-label="' + esc(spec.alt || '') + '">' +
      '<image href="assets/photos/' + spec.img + '-900.jpg" x="' + PAD + '" y="0" width="' + IW + '" height="' + IH + '"/>';
    (spec.rings || []).forEach(function (r) {
      var cx = PAD + r[0] / 100 * IW, cy = r[1] / 100 * IH, tr = r[4] ? ' transform="rotate(' + r[4] + ' ' + cx.toFixed(1) + ' ' + cy.toFixed(1) + ')"' : '';
      var e = ' cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" rx="' + r[2] + '" ry="' + r[3] + '"' + tr;
      s += '<ellipse class="lp__ringhalo"' + e + '/><ellipse class="lp__ring"' + e + '/>';
    });
    function textW(t) { return t.length * 7.4; }
    /* where a horizontal line at height y meets a ring, on the side facing the label — so a label can
       name the WHOLE ringed structure (the leader stops on its outline) while another names what is
       inside it (the leader goes in) */
    function ringEdgeX(r, y, right) {
      var cx = PAD + r[0] / 100 * IW, cy = r[1] / 100 * IH, rx = r[2], ry = r[3], th = (r[4] || 0) * Math.PI / 180;
      var A = rx * Math.sin(th), B = ry * Math.cos(th), R = Math.sqrt(A * A + B * B), d = y - cy;
      if (!R || Math.abs(d) > R) return null;
      var al = Math.atan2(A, B), s1 = Math.asin(d / R);
      var xs = [s1 - al, Math.PI - s1 - al].map(function (t) { return cx + rx * Math.cos(t) * Math.cos(th) - ry * Math.sin(t) * Math.sin(th); });
      return right ? Math.max(xs[0], xs[1]) : Math.min(xs[0], xs[1]);
    }
    pins.forEach(function (q) {
      var x = PAD + q[0] / 100 * IW, y = q[1] / 100 * IH, right = q[3] !== 'left';
      if (q[4] && q[4].edgeOf != null && spec.rings && spec.rings[q[4].edgeOf]) {
        var ex = ringEdgeX(spec.rings[q[4].edgeOf], y, right); if (ex != null) x = ex;
      }
      var end = right ? PAD + IW + 5 : PAD - 5, tx = right ? PAD + IW + 11 : PAD - 11;
      at[q[2]] = { y: y, right: right, w: textW(q[2]) };
      var ln = ' x1="' + x.toFixed(1) + '" y1="' + y.toFixed(1) + '" x2="' + end + '" y2="' + y.toFixed(1) + '"';
      s += '<line class="lp__leadhalo"' + ln + '/><line class="lp__lead"' + ln + '/>' +
           '<circle class="lp__dot" cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="3"/>' +
           '<text class="lp__lab" x="' + tx + '" y="' + (y + 4.5).toFixed(1) + '"' + (right ? '' : ' text-anchor="end"') + '>' + esc(q[2]) + '</text>';
    });
    /* a bracket joins two labels that sit next to each other on the same side, and names what they make up */
    (spec.groups || []).forEach(function (g) {
      var a = at[g[1]], b = at[g[2]]; if (!a || !b) return;
      var y1 = Math.min(a.y, b.y) - 8, y2 = Math.max(a.y, b.y) + 8, w = Math.max(a.w, b.w), mid = (y1 + y2) / 2;
      if (a.right) {
        var xb = PAD + IW + 11 + w + 9;
        s += '<path class="lp__brace" d="M' + (xb - 6).toFixed(1) + ' ' + y1.toFixed(1) + 'H' + xb.toFixed(1) + 'V' + y2.toFixed(1) + 'H' + (xb - 6).toFixed(1) + '"/>' +
             '<text class="lp__group" x="' + (xb + 8).toFixed(1) + '" y="' + (mid + 4.5).toFixed(1) + '">' + esc(g[3]) + '</text>';
      } else {
        var xl = PAD - 11 - w - 9;
        s += '<path class="lp__brace" d="M' + (xl + 6).toFixed(1) + ' ' + y1.toFixed(1) + 'H' + xl.toFixed(1) + 'V' + y2.toFixed(1) + 'H' + (xl + 6).toFixed(1) + '"/>' +
             '<text class="lp__group" x="' + (xl - 8).toFixed(1) + '" y="' + (mid + 4.5).toFixed(1) + '" text-anchor="end">' + esc(g[3]) + '</text>';
      }
    });
    f.innerHTML = s + '</svg><figcaption>' + (spec.cap ? markCap(spec.cap) + ' · ' : '') + esc(spec.credit || '') + '</figcaption>';
    return f;
  }


  /* ---------- the lab's own drawings, by name: for a question to show, or a word to open ---------- */
  var DIAGRAMS = {};
  function svgFor(name) {
    var k = String(name || '').split('#')[0];
    var f = DIAGRAMS[k];
    return f ? f(String(name).split('#')[1] || '') : '';
  }

  /* ---------- figure: a picture that must be read, set large ----------
     The shared photo stands a tall picture in the margin at a quarter of the column, and the words
     close round it. That suits a narrow diagram, but a four-panel figure with small labels becomes
     unreadable there: Daniel, 25 Sep, on the vertebrate hearts, "it looks very ugly being so small ...
     I'd rather be big it, and it's very informative". A figure is the same photo, across the column. */
  function figure(spec) {
    var f = W.widget(Object.assign({}, spec, { type: 'photo' }), {});
    f.classList.remove('photo--portrait', 'photo--right', 'photo--small');
    f.classList.add('photo--wide');
    return f;
  }

  /* ---------- the plate's column, and who is standing in it ----------
     Daniel, 25 Sep 2026, on "Follow one red blood cell": show the animation on the left, in place of
     the body, and keep its buttons on the right, "so you don't have to be constantly scrolling up and
     down ... I've done that in other labs and it has worked very nicely". This is the Plants Lab's
     way. On a wide screen a staged widget's drawing lives in the plate's column, out of sight, and is
     shown there, in place of the body, while the reader is level with the widget's controls; scroll
     on and the body comes back. The words and the buttons never move, so the page never jumps under
     the reader's hand. #simHost holds one thing, so one arbiter owns it: of the widgets that want it,
     the one nearest the middle of the reading area. ---------- */
  var STAGE = (function () {
    var claims = [], holder = null, pin = null;
    function scrollerOf(el) {
      var n = el && el.parentNode;
      while (n && n.nodeType === 1) {
        var st = global.getComputedStyle(n);
        if (/(auto|scroll)/.test(st.overflowY) && n.scrollHeight > n.clientHeight + 4) return n;
        n = n.parentNode;
      }
      return null;
    }
    function dist(c) {
      var el = (c.watch && c.watch()) || c.box, r = el.getBoundingClientRect(), sc = scrollerOf(c.box), t = 0, b = global.innerHeight || 800;
      if (sc) { var q = sc.getBoundingClientRect(); t = q.top; b = q.bottom; }
      return Math.abs((r.top + r.bottom) / 2 - (t + b) / 2);
    }
    function choose() {
      if (pin) return null;                      /* a part pressed on the body keeps the column (hold, below) */
      var best = null, bestD = Infinity;
      for (var i = claims.length - 1; i >= 0; i--) {
        var c = claims[i];
        if (!c.box.isConnected) { claims.splice(i, 1); if (holder === c) holder = null; continue; }
        if (!c.wants || (c.able && !c.able())) continue;
        var d = dist(c);
        if (d < bestD) { bestD = d; best = c; }
      }
      return best;
    }
    function apply() {
      var win = choose();
      if (win === holder) return;
      var old = holder;
      holder = win;
      if (old && old.off) old.off();
      if (win && win.on) win.on();
      if (global.Plate && global.Plate.stageSim) global.Plate.stageSim(!!win);
    }
    /* A part pressed on the body (app.js openGroup) lands the reader on the sentence about it, and the
       body shows that part beside it. Daniel, 26 Sep: pressing the mesenteric vein landed on its
       sentence while "Trace the route", just below, took the column and showed the vena cava; and back
       at the top of the station the body still showed the mesenteric vein. So the body keeps the column
       while that sentence is in the reading band, and when the reader moves on (scrolls it out of the
       band, or starts a widget) onEnd puts the station's own picture back and the widgets may claim again. */
    /* the sentence itself: a widget or a picture placed under it sits in the same list item, and "Trace
       the route" under the mesenteric vein's sentence made it look 600 px tall */
    function extent(el) {
      var r = el.getBoundingClientRect(), bottom = r.bottom, text = false;
      for (var n = el.firstChild; n; n = n.nextSibling) {
        if (n.nodeType === 3) { if (n.data.trim()) text = true; continue; }
        if (n.nodeType !== 1) continue;
        var block = /^(DIV|FIGURE|SECTION|ASIDE|DETAILS)$/.test(n.tagName);
        if (block && text) { bottom = n.getBoundingClientRect().top; break; }
        if (!block) text = true;
      }
      return { top: r.top, bottom: Math.max(r.top + 1, bottom) };
    }
    function inBand(el, sc) {
      var r = extent(el), t = 0, b = global.innerHeight || 800;
      if (sc) { var q = sc.getBoundingClientRect(); t = q.top; b = q.bottom; }
      return r.bottom > t + 30 && r.top < b - (b - t) * .35;
    }
    function release(tell) {
      var h = pin; if (!h) return;
      pin = null; h.off();
      if (tell && h.onEnd) h.onEnd();
      apply();
    }
    function hold(el, onEnd) {
      /* a second press replaces the first, with no moment between in which a widget could take the column */
      if (pin) { var was = pin; pin = null; was.off(); }
      var sc = scrollerOf(el || document.getElementById('panelInner')), h = pin = { onEnd: onEnd }, seen = false, t0 = Date.now(), raf = 0;
      function pos() { return sc ? sc.scrollTop : (global.pageYOffset || 0); }
      function high() { return sc ? sc.clientHeight : (global.innerHeight || 800); }
      var y0 = pos();
      function check() {
        raf = 0;
        if (pin !== h) return;
        /* a part named where the reader is, with no sentence to land on: moving on is scrolling on */
        if (!el) { if (Math.abs(pos() - y0) > high() * .4) release(true); return; }
        if (!el.isConnected) { release(false); return; }      /* the panel was rebuilt: its new owner sets the picture */
        if (inBand(el, sc)) seen = true;
        else if (seen || Date.now() - t0 > 1800) release(true);
      }
      function later() { if (!raf) raf = requestAnimationFrame(check); }
      /* pressing or tabbing into a widget that stands in the column is moving on */
      function use(e) { if (claims.some(function (c) { return c.box.contains(e.target); })) release(true); }
      var tgt = sc || global;
      tgt.addEventListener('scroll', later, { passive: true });
      document.addEventListener('pointerdown', use, true); document.addEventListener('focusin', use, true);
      h.off = function () {
        tgt.removeEventListener('scroll', later);
        document.removeEventListener('pointerdown', use, true); document.removeEventListener('focusin', use, true);
        if (raf) cancelAnimationFrame(raf);
      };
      apply();
      requestAnimationFrame(check);
    }
    return {
      /* dropHold lets go of a pressed part without bringing the station's picture back (the panel is being
         rebuilt); it was called drop, like the claims' drop below, which replaced it, so it did nothing */
      hold: hold, release: function () { release(true); }, dropHold: function () { release(false); },
      add: function (c) { c.wants = false; claims.push(c); return c; },
      drop: function (c) {
        var i = claims.indexOf(c); if (i >= 0) claims.splice(i, 1);
        /* a widget reset in place gives the column back to the body; one whose panel was rebuilt (another
           station, the Practise tab) leaves the column to whatever the new panel put there */
        if (holder === c) { holder = null; if (c.off) c.off(); apply(); if (!holder && c.box.isConnected && global.Plate && global.Plate.stageSim) global.Plate.stageSim(false); }
      },
      want: function (c, v) { v = !!v; if (c.wants === v) { if (v) apply(); return; } c.wants = v; apply(); },
      holding: function (c) { return holder === c; },
      scrollerOf: scrollerOf
    };
  })();
  /* stage(o): stand o.pack in the plate's column while the reader is level with o.watch.
       o.box   the widget; o.spec its spec (only a spec marked onStage is staged)
       o.home  where the pack lives when it is not staged, o.before() the node it goes before
       o.onPlace(staged, shown)  told after every move, to fit the drawing to its new size
     Below 1001 px, or in the Practise tab's simulation column, the pack stays in the widget. */
  function stage(o) {
    var wideQ = global.matchMedia ? global.matchMedia('(min-width: 1001px)') : { matches: true, addEventListener: function () {}, removeEventListener: function () {} };
    var park = h('div', 'stg__park'); park.hidden = true; o.box.appendChild(park);
    function host() { return document.getElementById('simHost'); }
    function owned() { var hs = host(); return !!(hs && hs.contains(o.box)); }
    function column() { return !!(o.spec && o.spec.onStage) && !owned() && !!host() && wideQ.matches; }
    function place(on) {
      var hs = host(), col = column();
      if (col) {
        var want = on ? hs : park;
        if (o.pack.parentNode !== want) {
          /* whatever else stood in the column (a widget of a station since left) makes way */
          if (want === hs) Array.prototype.slice.call(hs.children).forEach(function (c) { if (c !== o.pack) hs.removeChild(c); });
          want.appendChild(o.pack);
        }
      } else if (o.pack.parentNode !== o.home) o.home.insertBefore(o.pack, o.before ? o.before() : null);
      o.box.classList.toggle('is-staged', col);
      o.pack.classList.toggle('is-onstage', col && !!on);
      if (o.onPlace) o.onPlace(col, col && !!on);
    }
    var claim = STAGE.add({ box: o.box, able: column, watch: o.watch, on: function () { place(true); }, off: function () { place(false); } });
    /* In a card (a sentence of What you need to know that opens), the drawing stands in the column for as long as its
       card is open and the widget is shown (Daniel, 4 Nov 2026: "as long as … is open, I should be able to see the
       animation"; it had come and gone as he scrolled, and waited for its buttons to reach the band). Elsewhere, one
       observer on the controls, which never change size when the drawing leaves: the band stops a third of the way up
       from the bottom, as in the Plants Lab. */
    var io = null, mo = null, card = null, LOWER = .35;
    function cardWants() { return !!card && card.classList.contains('is-open') && !o.box.hidden && !(o.box.parentNode && o.box.parentNode.closest && o.box.parentNode.closest('[hidden]')); }
    function watch() {
      if (io) { io.disconnect(); io = null; }
      if (mo) { mo.disconnect(); mo = null; }
      card = o.box.closest ? o.box.closest('.xcard') : null;
      if (column() && card && global.MutationObserver) {
        mo = new MutationObserver(function () { if (o.box.isConnected) STAGE.want(claim, cardWants()); });
        mo.observe(card, { attributes: true, attributeFilter: ['class'] });
        mo.observe(o.box, { attributes: true, attributeFilter: ['hidden'] });
        STAGE.want(claim, cardWants());
        return;
      }
      if (!column() || !global.IntersectionObserver) { STAGE.want(claim, false); return; }
      try {
        io = new IntersectionObserver(function (es) {
          if (!es || !es.length) return;
          if (!o.box.isConnected) return;          /* not in the page yet, or gone: the tick below lets go of a widget that has gone */
          STAGE.want(claim, !!es[es.length - 1].isIntersecting);
        }, { root: STAGE.scrollerOf(o.box) || null, rootMargin: '-30px 0px -' + Math.round(LOWER * 100) + '% 0px', threshold: 0 });
        io.observe(o.watch());
      } catch (e) { io = null; }
    }
    /* a heavy station can put its widgets in the page a frame or two after building them (the main blood
       vessels, 26 Sep: "Trace the route" never reached the column): wait for it, then watch */
    var waits = 0;
    function mount() {
      if (!o.box.isConnected) { if (++waits < 180) requestAnimationFrame(mount); return; }
      waits = 0; place(STAGE.holding(claim)); watch();
    }
    function detach() {
      if (io) { io.disconnect(); io = null; }
      if (mo) { mo.disconnect(); mo = null; }
      if (wideQ.removeEventListener) wideQ.removeEventListener('change', onWide);
      STAGE.drop(claim);
      if (o.pack.parentNode && o.pack.parentNode === host()) o.pack.parentNode.removeChild(o.pack);
    }
    var onWide = function () { if (o.box.isConnected) mount(); else detach(); };
    if (wideQ.addEventListener) wideQ.addEventListener('change', onWide);
    /* the lab rebuilds the panel without telling its widgets: let go of the column once this has gone */
    var gone = 0, tick = setInterval(function () {
      if (o.box.isConnected) { gone = 0; return; }
      if (++gone >= 2) { clearInterval(tick); detach(); }
    }, 1500);
    requestAnimationFrame(mount);
    return { mount: mount, detach: function () { clearInterval(tick); detach(); }, staged: column, shown: function () { return STAGE.holding(claim); } };
  }

  /* ---------- the Grey CAT: his slides' cat, and its letters joined in their base pairs ----------
     Daniel, 27 Nov 2026: "the G and the C … the first two letters always go together … and cat, A, the last two
     letters, A and T, go together … So you need to somehow visualize that". Each letter wears its base's colour in the
     helix (the Inheritance Lab's colours); a bracket of bonds joins each pair, and its words say which */
  function greycat(spec) {
    var f = h('figure', 'media gcat');
    var pic = h('div', 'gcat__pic'), im = new Image();
    im.src = 'assets/photos/' + spec.img; im.alt = 'A grey cat lying down: the Grey CAT of the lesson slides'; im.className = 'gcat__img';
    var wh = (global.PHOTO_SIZE || {})[spec.img]; if (wh) { im.width = wh[0]; im.height = wh[1]; }
    pic.appendChild(im); f.appendChild(pic);
    var T = [['G', 8], ['C', 152], ['A', 204], ['T', 256]], tile = function (q) {
      return '<rect class="gcat__t gcat__t--' + q[0] + '" x="' + q[1] + '" y="10" width="46" height="58" rx="8"/><text class="gcat__l" x="' + (q[1] + 23) + '" y="40">' + q[0] + '</text>';
    };
    /* a pair's bracket: a stem down from each letter, joined by the dashed line of the bonds, its words under it */
    var pair = function (a, b, y, words) {
      var x1 = a[1] + 23, x2 = b[1] + 23;
      return '<path class="gcat__stem gcat__stem--' + a[0] + '" d="M' + x1 + ' 72V' + y + '"/><path class="gcat__stem gcat__stem--' + b[0] + '" d="M' + x2 + ' 72V' + y + '"/>' +
        '<path class="gcat__bond" d="M' + x1 + ' ' + y + 'H' + x2 + '"/><text class="gcat__w" x="' + (x1 + x2) / 2 + '" y="' + (y + 24) + '">' + words + '</text>';
    };
    var svg = '<svg class="gcat__svg" viewBox="0 0 312 140" role="img" aria-label="The words Grey CAT. G, the first letter, is joined to C, the first letter of CAT: G with C. A and T, the last two letters, are joined: A with T.">' +
      T.map(tile).join('') + '<text class="gcat__rest" x="60" y="40">rey</text>' +
      pair(T[0], T[1], 98, 'G with C') + pair(T[2], T[3], 98, 'A with T') + '</svg>';
    f.appendChild(h('div', 'gcat__word', svg));
    f.appendChild(h('figcaption', 'media__cap', markCap(spec.cap || '') + (spec.credit ? ' <span class="media__credit">' + esc(spec.credit) + '</span>' : '')));
    return f;
  }

  /* ---------- the 20 amino acids: a row each, its bead in its own colour ----------
     Daniel, 27 Nov 2026: one sentence ("Proteins are made from 20 different kinds") was "kind of a lame thing … add then the
     20 different ones there as a list … what the 20 different ones are known to be important for … Be accurate". The IB
     guide's own line comes first (B1.2.3, its chip); then the essential nine and the other eleven, each with what it is known
     for, marked beyond IB unless a part names its IB statement; a grey label names the 0610 section where the idea comes back.
     Each bead wears the colour its amino acid has in this station's pictures: MolDraw.AA, in the order mol-films.js reads
     amylase's letters (ORDER), so the two can never disagree. A row's text is a list of parts: a string, or { t, ib } */
  function aminoacids(spec) {
    var D = global.MolDraw, ORDER = 'ACDEFGHIKLMNPQRSTVWY';
    var chip = function (cls, t) { return '<span class="aat__chip aat__chip--' + cls + '">' + esc(t) + '</span>'; };
    var box = h('section', 'aat');
    if (spec.ib) box.appendChild(h('p', 'aat__ib', chip('ib', spec.ib.ref) + ' ' + esc(spec.ib.text)));
    box.appendChild(h('div', 'aat__h', '<span class="aat__ht">' + esc(spec.known) + '</span>' + chip('bey', spec.beyond)));
    if (spec.lead) box.appendChild(h('p', 'aat__lead', esc(spec.lead)));
    (spec.groups || []).forEach(function (g) {
      box.appendChild(h('h5', 'aat__g', esc(g.head)));
      var ul = h('ul', 'aat__list');
      g.rows.forEach(function (r) {
        var col = D && D.AA ? D.AA[ORDER.indexOf(r.k)] : '#CBD5E1';
        var words = (r.text || []).map(function (q) { return typeof q === 'string' ? esc(q) : esc(q.t) + ' ' + chip('ib', q.ib); }).join(' ');
        ul.appendChild(h('li', 'aat__row',
          '<span class="aat__bead" style="--c:' + col + '" aria-hidden="true">' + esc(r.k) + '</span>' +
          '<div class="aat__txt"><div class="aat__name"><b>' + esc(r.name) + '</b><span class="aat__abbr">' + esc(r.abbr) + ' · ' + esc(r.k) + '</span></div>' +
          '<p class="aat__p">' + words + (r.topic ? ' ' + chip('0610', r.topic) : '') + '</p></div>'));
      });
      box.appendChild(ul);
    });
    (spec.foot || []).forEach(function (t) { box.appendChild(h('p', 'aat__foot', esc(t))); });
    if (spec.source) box.appendChild(h('p', 'aat__src', esc(spec.source)));
    return box;
  }

  /* ---------- IB extension figures (the Enzymes Lab, 28 Nov 2026) ----------
     eagraph: the energy of the molecules as a reaction happens, with and without an enzyme (IB C1.1.10: "interpret graphs
     showing this effect"). A model, with no values: the products have less energy than the substrate (energy is released),
     and the hump, the activation energy, is lower with the enzyme. */
  var EA_N = 0;
  function eagraph(spec) {
    /* Daniel, 28 Nov 2026: "I read it, and I don't get it … add some highlightings of the graph as you explain things".
       Four steps, each a sentence and the part of the graph it is about: the part being explained is drawn and lit, the
       parts before it stay faint, the parts after it are not shown yet. */
    var id = 'ea' + (++EA_N), fig = document.createElement('figure'); fig.className = 'xfig eag';
    var x0 = 60, y0 = 220, x1 = 500, top = 24, SUB = 150, PRO = 200;
    function pt(u, peak) { var base = u < .5 ? SUB : SUB + (PRO - SUB) * Math.min(1, (u - .5) * 2.2), hump = Math.exp(-Math.pow((u - .48) / .13, 2)) * peak; return [x0 + 20 + u * (x1 - x0 - 40), base - hump]; }
    function path(peak, u0, u1) { var d = ''; for (var i = 0; i <= 60; i++) { var u = u0 + (u1 - u0) * i / 60, p = pt(u, peak); d += (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); } return d; }
    var RED = '#E86A5C', GRN = '#2FA894', peakR = pt(.48, 110), peakG = pt(.48, 45), xp = 452;
    function arrow(x, ya, yb, col, m) { return '<path d="M' + x + ' ' + ya + 'V' + yb + '" stroke="' + col + '" stroke-width="2" marker-end="url(#' + id + m + ')"/>'; }
    /* 12 more units under the axis's name, so it stands clear of the figure's foot on a phone (tools/edge-names.mjs, 9 Dec 2026) */
    var svg = '<svg viewBox="0 0 520 272" role="img" aria-label="' + spec.alt + '">' +
      '<defs>' + [['r', RED], ['g', GRN], ['k', 'currentColor']].map(function (m) { return '<marker id="' + id + m[0] + '" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill="' + m[1] + '"/></marker>'; }).join('') + '</defs>' +
      '<path d="M' + x0 + ' ' + top + 'V' + y0 + 'H' + x1 + '" fill="none" stroke="currentColor" stroke-width="1.6"/>' +
      '<text x="' + (x0 - 12) + '" y="' + ((top + y0) / 2) + '" transform="rotate(-90 ' + (x0 - 12) + ' ' + ((top + y0) / 2) + ')" text-anchor="middle" class="xfig__t">energy of the molecules</text>' +
      '<text x="' + ((x0 + x1) / 2) + '" y="' + (y0 + 26) + '" text-anchor="middle" class="xfig__t">progress of the reaction</text>' +
      /* step 1: the substrate's energy */
      '<g class="eag__g" data-s="1"><path d="M' + (x0 + 6) + ' ' + SUB + 'H' + (x1 - 10) + '" stroke="currentColor" stroke-dasharray="4 4" opacity=".55"/><circle cx="' + (x0 + 20) + '" cy="' + SUB + '" r="5" fill="currentColor"/><text x="' + (x0 + 30) + '" y="' + (SUB + 18) + '" class="xfig__t">substrate</text></g>' +
      /* step 2: the hump without an enzyme, and its height: the activation energy */
      '<g class="eag__g" data-s="2"><path class="eag__draw" d="' + path(110, 0, .48) + '" fill="none" stroke="' + RED + '" stroke-width="3"/>' + arrow(peakR[0] - 6, SUB - 2, peakR[1] + 4, RED, 'r') +
        '<text x="' + (peakR[0] - 16) + '" y="' + ((SUB + peakR[1]) / 2 - 8) + '" text-anchor="end" class="xfig__t" fill="' + RED + '">activation energy</text><text x="' + (peakR[0] - 16) + '" y="' + ((SUB + peakR[1]) / 2 + 8) + '" text-anchor="end" class="xfig__t" fill="' + RED + '">without an enzyme</text></g>' +
      /* step 3: down to the products; the energy released */
      '<g class="eag__g" data-s="3"><path class="eag__draw" d="' + path(110, .48, 1) + '" fill="none" stroke="' + RED + '" stroke-width="3"/><path d="M' + (xp - 30) + ' ' + PRO + 'H' + (x1 - 10) + '" stroke="currentColor" stroke-dasharray="4 4" opacity=".55"/>' +
        arrow(xp, SUB + 2, PRO - 4, 'currentColor', 'k') + '<text x="' + (xp - 10) + '" y="' + (PRO + 16) + '" text-anchor="end" class="xfig__t">products</text><text x="' + (xp + 8) + '" y="' + (SUB + 26) + '" class="xfig__t">energy</text><text x="' + (xp + 8) + '" y="' + (SUB + 40) + '" class="xfig__t">released</text></g>' +
      /* step 4: with an enzyme, the hump is lower */
      '<g class="eag__g" data-s="4"><path class="eag__draw" d="' + path(45, 0, 1) + '" fill="none" stroke="' + GRN + '" stroke-width="3"/>' + arrow(peakG[0] + 8, SUB - 2, peakG[1] + 4, GRN, 'g') +
        '<text x="' + (peakG[0] - 16) + '" y="' + (SUB - 16) + '" text-anchor="end" class="xfig__t" fill="' + GRN + '">activation energy</text><text x="' + (peakG[0] - 16) + '" y="' + (SUB - 2) + '" text-anchor="end" class="xfig__t" fill="' + GRN + '">with an enzyme: lower</text></g>' +
      '</svg>';
    var S = spec.steps || [];
    fig.innerHTML = '<div class="eag__bar" role="group" aria-label="Steps of the graph">' + S.map(function (t, i) { return '<button type="button" class="eag__b" data-s="' + (i + 1) + '" aria-pressed="false">' + (i + 1) + '</button>'; }).join('') +
      '<button type="button" class="eag__next">Next step →</button></div>' + svg + '<p class="eag__say" aria-live="polite"></p><figcaption>' + markCap(spec.cap) + '</figcaption>';
    var now = 0;
    function show(k) {
      now = k;
      Array.prototype.forEach.call(fig.querySelectorAll('.eag__g'), function (g) {
        var s2 = +g.getAttribute('data-s');
        g.classList.toggle('is-now', s2 === k); g.classList.toggle('is-past', s2 < k); g.classList.toggle('is-later', s2 > k);
        /* step 4 is about the enzyme: the curve without one stays, faint, to compare */
      });
      Array.prototype.forEach.call(fig.querySelectorAll('.eag__b'), function (b) { b.setAttribute('aria-pressed', +b.getAttribute('data-s') === k ? 'true' : 'false'); });
      fig.querySelector('.eag__say').innerHTML = '<b>' + k + '.</b> ' + esc(S[k - 1] || '');
      fig.querySelector('.eag__next').textContent = k < S.length ? 'Next step →' : 'Start again ↺';
    }
    Array.prototype.forEach.call(fig.querySelectorAll('.eag__b'), function (b) { b.addEventListener('click', function () { show(+b.getAttribute('data-s')); }); });
    fig.querySelector('.eag__next').addEventListener('click', function () { show(now < S.length ? now + 1 : 1); });
    show(1);
    return fig;
  }
  /* inhibit: two schematic cuts through an enzyme (IB C1.1.14, C1.1.15): a competitive inhibitor in the active site; a
     non-competitive one at another site, which changes the active site's shape. Abstract shapes, keyed in the caption. */
  function inhibit(spec) {
    var fig = document.createElement('figure'); fig.className = 'xfig';
    function panel(x, comp) {
      var g = '<g transform="translate(' + x + ',0)">';
      g += comp ? '<path d="M10 190V90Q10 60 40 60H78Q86 60 88 74Q96 104 110 104Q124 104 132 74Q134 60 142 60H190Q220 60 220 90V190Z" fill="#E2A242" stroke="#8A520C" stroke-width="2"/>'
                : '<path d="M10 190V90Q10 60 40 60H78Q86 60 90 80Q100 96 110 96Q120 96 130 80Q134 60 142 60H190Q220 60 220 90V150Q206 150 200 160Q196 176 182 176H170V190Z" fill="#E2A242" stroke="#8A520C" stroke-width="2"/>';
      g += comp ? '<rect x="92" y="70" width="36" height="30" rx="8" fill="#7C8BA3" stroke="#3E4A61" stroke-width="2"/>'
                : '<rect x="176" y="146" width="40" height="26" rx="8" fill="#7C8BA3" stroke="#3E4A61" stroke-width="2"/>';
      g += '<rect x="' + (comp ? 150 : 88) + '" y="' + (comp ? 14 : 22) + '" width="44" height="30" rx="14" fill="#FFC95C" stroke="#B9831C" stroke-width="2"/>';
      g += '<text x="115" y="214" text-anchor="middle" class="xfig__t">' + (comp ? 'competitive' : 'non-competitive') + '</text></g>';
      return g;
    }
    fig.innerHTML = '<svg viewBox="0 0 500 240" role="img" aria-label="' + spec.alt + '">' + panel(10, true) + panel(260, false) + '</svg><figcaption>' + markCap(spec.cap) + '</figcaption>';
    return fig;
  }
  /* ventstory: a button that opens the story of the first catalysts in a window of its own (Daniel, 28 Nov 2026: "a pop-up
     window that you open, and it tells you the story, and maybe it shows you an animation"). The window holds the film
     ventfilm and the sources; closing it removes it, so its film stops. Beyond the syllabus: the switch hides its card. */
  function ventstory(spec) {
    var wrap = document.createElement('div'); wrap.className = 'vpop__open';
    if (global.EnzDraw && global.EnzDraw.ventImg) global.EnzDraw.ventImg();   /* the photograph loads before the window opens */
    var b = document.createElement('button'); b.type = 'button'; b.className = 'vpop__btn';
    /* a picture to press, not a line of words (Daniel, 29 Nov 2026: "make sure that the students click … make it interesting") */
    b.innerHTML = '<span class="vpop__play" aria-hidden="true">\u25B6</span><span class="vpop__w"><span class="vpop__t">How might life have begun?</span><span class="vpop__s">No cells and no enzymes yet: only rock, metals and warm water. Open the story.</span></span>';
    wrap.appendChild(b);
    wrap.insertAdjacentHTML('beforeend', '<p class="vpop__cr">Photograph: the Lost City vents, Atlantic Ocean. Ifremer, ROV Victor 6000, 2005, CC BY 4.0.</p>');
    b.addEventListener('click', function () {
      var d = document.createElement('dialog'); d.className = 'vpop'; d.setAttribute('aria-label', 'How might life have begun? The first catalysts: a hypothesis');
      d.innerHTML = '<div class="vpop__bar"><p class="vpop__h">How might life have begun? <span>The first catalysts: a hypothesis, beyond the syllabus</span></p><button type="button" class="vpop__x" aria-label="Close the story">\u2715</button></div>';
      var film = global.Widgets.widget({ type: 'ventfilm', title: 'How might life have begun? The first catalysts' }, {});
      d.appendChild(film);
      d.insertAdjacentHTML('beforeend', '<p class="vpop__src">Read more: <a href="https://evolution.berkeley.edu/the-origin-of-life/the-hydrothermal-vent-hypothesis/" target="_blank" rel="noopener">the vent hypothesis, UC Berkeley \u2197</a> \u00b7 <a href="https://nlcsbiology.com/life-on-earth-hub/#story-1" target="_blank" rel="noopener">the evidence for and against, Life on Earth Hub \u2197</a> \u00b7 <a href="https://journals.plos.org/plosbiology/article?id=10.1371/journal.pbio.3003544" target="_blank" rel="noopener">Nick Lane\u2019s laboratory, 2026 \u2197</a> \u00b7 his book <i>The Vital Question</i> (2015)</p>');
      document.body.appendChild(d);
      function shut() { if (d.open) d.close(); }
      d.querySelector('.vpop__x').addEventListener('click', shut);
      d.addEventListener('click', function (e) { if (e.target === d) shut(); });   /* a press outside the window closes it */
      d.addEventListener('close', function () { if (d.parentNode) d.parentNode.removeChild(d); b.focus(); });
      if (d.showModal) d.showModal(); else d.setAttribute('open', '');
      setTimeout(function () { global.dispatchEvent(new Event('resize')); }, 30);   /* the film fits its drawing to the window */
    });
    return wrap;
  }
  var MAKERS = [['video', video], ['watch', watch], ['curio', curio], ['labelphoto', labelphoto], ['figure', figure], ['greycat', greycat], ['aminoacids', aminoacids], ['eagraph', eagraph], ['inhibit', inhibit], ['ventstory', ventstory]];
  global.CircLearn = { add: function (name, fn) { MAKERS.push([name, fn]); W.register(name, fn); }, diagram: function (name, fn) { DIAGRAMS[name] = fn; },
                       h: h, esc: esc, mk: mk, head: head, svgEl: svgEl, stage: stage,
                       holdPlate: STAGE.hold, releasePlate: STAGE.release, dropPlateHold: STAGE.dropHold };
  MAKERS.forEach(function (m) { W.register(m[0], m[1]); });
  global.Learn = { widget: W.widget, reap: W.reap, svgFor: svgFor, DIAGRAMS: DIAGRAMS };
})(window);
