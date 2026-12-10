/* ============================================================
   engine.js — the activity engine. SHARED: the copy in labs-shared/engine/ is the
   source; each lab's build copies it in. Edit it there, then rebuild every lab.

   Types: blank · drag · mcq · order · match · sort · ph

   Check as often as you like. Right or wrong only — you have to think,
   not read the answer off the screen. One exception, by the teacher's
   choice (LabHelp, below): a pupil with the accommodation sees why the
   option they chose is wrong after their SECOND wrong check of an MCQ.

   Marking goes through Marking.check(), which compares hashes. The correct
   answer is never in the page: there is no way to be shown it, only to be
   told which parts are wrong.

   A question's answer survives a reload (18 Nov 2026): card.__draft() and Engine.render's
   fourth argument, below (keepable). The lab's app.js keeps the drafts in the browser.

   Every colour that marks an answer can have its symbol beside it, ✓ right, ~ partly right, ✗ wrong, for the pupils who
   switch them on ("✓ ~ ✗ for colour blindness", beside each result; off, the page is as before: 10 Dec 2026, colour-blind
   pupils: labs-shared/marks/marks.js, loaded before this file). The badges are drawn from the classes below (ok, near, no,
   is-right, is-wrong); foot() calls Marks.sync(card) after each check and after Try again, for the switch, the typed gaps
   and the parts named by aria-label. The words never name a colour or a mark ("marked wrong" is true either way).
   ============================================================ */
(function (global) {
  'use strict';

  var KIND_NAME = { blank:'Fill the gaps', drag:'Drag & drop', mcq:'Multiple choice',
                    order:'Put in order', match:'Match the pairs', sort:'Sort into groups', ph:'Set the pH' };


  /* ---------- the accommodation (Daniel, 8 Oct 2026) ----------
     A pupil the teacher gave the accommodation (the Students tab; the labs script's progress answer says acc: 1, for that
     pupil only, and the lab's pull() calls LabHelp.set) sees, after their SECOND wrong check of a multiple-choice question,
     the explanation written for each option they chose (the master's `why`, which the page otherwise never shows).
     Everyone else: right or wrong only (Daniel: "if I'm a lazy student … I click, I get the explanation … I don't even
     have to find the right answer"). The explanations come from js/data/whys.js, written by the lab's build and fetched
     ONLY for these pupils; it is scrambled with the build's salt, a lock a pupil could pick rather than a safe (the
     answers themselves are no safer: an MCQ can be clicked through). It is on only while the pupil it was set for is the
     one signed in: another account or a sign-out turns it off by itself. */
  var LabHelp = { email: '', whys: null, asked: false };
  LabHelp.set = function (on, email) {
    LabHelp.email = on ? String(email || '').trim().toLowerCase() : '';
    if (LabHelp.email) LabHelp.load();
  };
  LabHelp.on = function () {
    var who = global.SignIn && global.SignIn.who ? global.SignIn.who() : null;
    return !!LabHelp.email && !!who && String(who.email || '').trim().toLowerCase() === LabHelp.email;
  };
  LabHelp.load = function () {
    if (LabHelp.whys || LabHelp.asked || !global.document) return;
    LabHelp.asked = true;
    var me = document.querySelector('script[src*="js/engine.js"]'), v = me ? (/[?&]v=([^&]+)/.exec(me.getAttribute('src')) || [])[1] : '';
    var sc = document.createElement('script');
    sc.src = 'js/data/whys.js' + (v ? '?v=' + v : '');
    sc.onload = function () {
      try {
        var key = String(global.ANSWER_SALT || ''), bin = atob(String(global.LAB_WHYS || '')), out = '';
        for (var i = 0; i < bin.length; i++) out += String.fromCharCode(bin.charCodeAt(i) ^ key.charCodeAt(i % key.length));
        LabHelp.whys = JSON.parse(decodeURIComponent(escape(out)));
      } catch (e) { LabHelp.whys = null; }
    };
    sc.onerror = function () { LabHelp.asked = false; };
    document.head.appendChild(sc);
  };
  /* the explanation of each option chosen, as the pupil saw the options (A, B, …) */
  LabHelp.mcq = function (a, id, sel, shown) {
    var w = LabHelp.whys && LabHelp.whys[id];
    if (!w) return '';
    return sel.map(function (i) {
      if (!w[i]) return '';
      var pos = shown.indexOf(i);
      return '<p class="helpbox__l"><b>' + (pos >= 0 ? String.fromCharCode(65 + pos) + '. ' : '') + escH((a.options || [])[i] || '') + '</b> — ' + escH(w[i]) + '</p>';
    }).filter(Boolean).join('');
  };
  function escH(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]; }); }
  /* its look, once, here: each lab keeps its own stylesheet, and this box is the engine's */
  function helpStyle() {
    if (!global.document || document.getElementById('helpbox-css')) return;
    var st = document.createElement('style'); st.id = 'helpbox-css';
    st.textContent = '.helpbox{margin-top:10px;padding:9px 11px;border-left:3px solid var(--help-edge,rgba(30,79,168,.6));background:var(--help-wash,rgba(30,79,168,.07));border-radius:0 6px 6px 0;line-height:1.5}' +
      '.helpbox__h{margin:0 0 4px;font-weight:600;font-size:.72rem;letter-spacing:.09em;text-transform:uppercase;opacity:.8}.helpbox__l{margin:4px 0 0}' +
      '.goline--redo{flex-wrap:wrap}';
    document.head.appendChild(st);
  }

  /* ---------- utilities ---------- */
  function h(tag, cls, txt) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt != null) n.textContent = txt;
    return n;
  }
  function shuffle(a) {
    var r = a.slice(), i, j, t;
    for (i = r.length - 1; i > 0; i--) { j = Math.floor(Math.random() * (i + 1)); t = r[i]; r[i] = r[j]; r[j] = t; }
    return r;
  }

  /* ---------- a question's answer, kept through a reload (Daniel, 18 Nov 2026) ----------
     A pupil who reloaded a lab found every question empty again. Each maker now gives its card card.__draft(), which
     returns what the pupil has done in it as a small plain object (the words in the gaps, the options picked, the order
     of the steps, where each word or item was put, the pairs, the ticks, the parts chosen, the slider), and draws a draft
     given to Engine.render (its fourth argument) back into the new card. Never the verdict: a question comes back
     unchecked, to be checked again. The lab's app.js keeps the drafts in the browser, per station and round. A draft
     that no longer fits its question (another length, an index out of range) gives back only what still fits, so a bad
     one can only give back less. A shuffled question drawn from a draft keeps the order the pupil saw, so its letters
     and places are the ones they chose by. */
  function keepable(card, get, put, draft) {
    card.__draft = function () { try { return get(); } catch (e) { return null; } };
    if (draft && typeof draft === 'object') { try { put(draft); } catch (e) {} }
  }
  /* the order a pupil saw, from a draft, when it is a true order of 0 … n-1; otherwise a fresh shuffle */
  function drawnOrder(o, n) {
    var fresh = [], seen = {}, k;
    for (k = 0; k < n; k++) fresh.push(k);
    if (!Array.isArray(o) || o.length !== n) return shuffle(fresh);
    for (k = 0; k < n; k++) {
      var v = o[k];
      if (typeof v !== 'number' || v < 0 || v >= n || v % 1 || seen[v]) return shuffle(fresh);
      seen[v] = 1;
    }
    return o.slice();
  }
  function isIx(v, n) { return typeof v === 'number' && v >= 0 && v < n && v % 1 === 0; }

  /* ---------- pointer drag, shared by drag / sort / order ---------- */
  /* Rewritten because it dropped gestures in real use. Three faults:

     1. The browser's own drag-and-drop could take over the gesture. Once it
        did, no pointerup ever arrived, so the floating copy of the word was
        never removed — the word sat stuck on the screen with no way to
        dismiss it.
     2. pointermove/pointerup were bound to the token itself. If the token was
        re-rendered, or pointer capture was lost, the drag could never finish.
        They are on the window now, and any lost drag is swept up on blur,
        on Escape, and at the start of the next one.
     3. The drop had to land exactly inside a box. Release a few pixels short
        and the word flew back to the pool for no visible reason. A release
        that misses now snaps to the nearest box within 56px.

     There is also no longer any need to drag at all: a token is focusable and
     Enter or Space moves it on to the next box, which is both an answer for
     anyone who cannot drag and a way out if a drag misbehaves. */
  var live = null;                       /* the one drag in progress, if any */

  function sweepDragArtefacts() {
    var i, g = document.querySelectorAll('.is-ghost');
    for (i = 0; i < g.length; i++) g[i].remove();
    var d = document.querySelectorAll('.is-drag');
    for (i = 0; i < d.length; i++) d[i].classList.remove('is-drag');
    var o = document.querySelectorAll('.over');
    for (i = 0; i < o.length; i++) o[i].classList.remove('over');
  }

  function finishDrag(e, cancelled) {
    var L = live;
    if (!L) { sweepDragArtefacts(); return; }
    live = null;
    window.removeEventListener('pointermove', L.move, true);
    window.removeEventListener('pointerup', L.up, true);
    window.removeEventListener('pointercancel', L.up, true);
    try { L.node.releasePointerCapture(L.pid); } catch (_) {}
    sweepDragArtefacts();
    if (cancelled) return;
    if (L.dragging) { if (L.opts.onDrop && e) L.opts.onDrop(L.node, e.clientX, e.clientY); }
    else if (L.opts.onTap) L.opts.onTap(L.node);
  }

  window.addEventListener('blur', function () { finishDrag(null, true); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') finishDrag(null, true); });
  /* the browser's own drag would swallow the gesture and strand the ghost */
  document.addEventListener('dragstart', function (e) {
    if (e.target && e.target.closest && e.target.closest('.tok,.oitem')) e.preventDefault();
  });

  function makeDraggable(node, opts) {
    node.draggable = false;
    node.setAttribute('tabindex', '0');
    node.setAttribute('role', 'button');

    node.addEventListener('keydown', function (e) {
      if (node.dataset.locked === '1') return;
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
        e.preventDefault();
        if (opts.onTap) { opts.onTap(node); node.focus(); }
      }
    });

    node.addEventListener('pointerdown', function (e) {
      if (e.button != null && e.button !== 0) return;
      if (node.dataset.locked === '1') return;
      finishDrag(null, true);                       /* never two at once */
      e.preventDefault();
      var L = { node:node, opts:opts, pid:e.pointerId,
                sx:e.clientX, sy:e.clientY, dragging:false, ghost:null };
      L.move = function (ev) {
        if (live !== L || (ev.pointerId != null && ev.pointerId !== L.pid)) return;
        if (!L.dragging) {
          if (Math.abs(ev.clientX - L.sx) < 5 && Math.abs(ev.clientY - L.sy) < 5) return;
          L.dragging = true;
          L.ghost = node.cloneNode(true);
          L.ghost.classList.add('is-ghost');
          L.ghost.removeAttribute('tabindex');
          L.ghost.style.width = node.offsetWidth + 'px';
          document.body.appendChild(L.ghost);
          node.classList.add('is-drag');
        }
        if (ev.cancelable) ev.preventDefault();
        L.ghost.style.left = ev.clientX + 'px';
        L.ghost.style.top = ev.clientY + 'px';
        if (opts.onOver) opts.onOver(ev.clientX, ev.clientY);
      };
      L.up = function (ev) {
        if (live !== L || (ev.pointerId != null && ev.pointerId !== L.pid)) return;
        finishDrag(ev, false);
      };
      live = L;
      try { node.setPointerCapture(L.pid); } catch (_) {}
      /* on the window, so losing capture cannot strand the drag */
      window.addEventListener('pointermove', L.move, true);
      window.addEventListener('pointerup', L.up, true);
      window.addEventListener('pointercancel', L.up, true);
    });
  }

  /* Exact hit first; nothing found means the reader released in the gap
     between the boxes, so snap to the nearest one rather than throwing the
     word back to the pool. */
  var SNAP = 56;
  function underPoint(zones, x, y) {
    for (var i = 0; i < zones.length; i++) {
      var r = zones[i].getBoundingClientRect();
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return zones[i];
    }
    return null;
  }
  function nearest(zones, x, y, tol) {
    var best = null, bestD = Infinity, i, r, dx, dy, d;
    for (i = 0; i < zones.length; i++) {
      r = zones[i].getBoundingClientRect();
      if (!r.width && !r.height) continue;
      dx = Math.max(r.left - x, 0, x - r.right);
      dy = Math.max(r.top - y, 0, y - r.bottom);
      d = Math.sqrt(dx * dx + dy * dy);
      if (d < bestD) { bestD = d; best = zones[i]; }
    }
    return bestD <= tol ? best : null;
  }
  /* zones includes the pool; targets are the real drop boxes only.
     Order matters, and getting it wrong was the actual bug: the pool sits
     directly above the boxes and is a big target, so a reader dragging
     downwards who let go a little early landed back in the pool and the word
     sprang home for no visible reason. A box therefore wins over the pool
     anywhere within 56px of it — someone dragging towards a box means the
     box, not the empty space they happen to be over. */
  function dropTarget(zones, targets, x, y) {
    return underPoint(targets, x, y) ||
           nearest(targets, x, y, SNAP) ||
           underPoint(zones, x, y);
  }

  /* Dragging is not the only way in — say so, because a reader who cannot
     make the drag work will otherwise think the question is broken. */
  function dragHint(card) {
    var hint = h('div', 'act__hint', 'Drag a word into a box \u2014 or click the word to move it.');
    card.appendChild(hint);
  }

  /* ---------- card shell ---------- */
  function shell(a, idx) {
    var card = h('div', 'act');
    card.dataset.idx = idx;
    var top = h('div', 'act__top');
    var kind = h('span', 'act__kind', KIND_NAME[a.type] || a.type);
    kind.dataset.k = a.type;
    top.appendChild(kind);
    top.appendChild(h('span', 'act__n', 'Question ' + (idx + 1)));
    card.appendChild(top);
    if (a.prompt) card.appendChild(h('p', 'act__prompt', a.prompt));
    /* A hotspot draws the SAME photograph itself, with its clickable regions on top. Drawn
       here as well, the picture appeared twice in one question — the plain copy at its
       natural width, overflowing the card, above the interactive one. */
    if (a.img && a.type !== 'hotspot') card.appendChild(imgEl(a.img, a.imgCap));
    if (a.table) card.appendChild(tableEl(a.table));
    return card;
  }

  /* A graph or photograph the question is about — reading it is the skill being tested. */
  function imgEl(src, cap) {
    var fig = document.createElement('figure'); fig.className = 'qimg';
    var im = document.createElement('img'); im.src = 'assets/photos/' + src; im.alt = cap || ''; im.loading = 'lazy';
    fig.appendChild(im);
    if (cap) { var fc = document.createElement('figcaption'); fc.textContent = cap; fig.appendChild(fc); }
    return fig;
  }

  /* A data table is part of the question, not decoration: Paper 6 gives the
     numbers ruled, and reading them is the skill being tested. */
  function tableEl(t) {
    var wrap = h('div', 'qtable'), tbl = document.createElement('table');
    var thead = document.createElement('thead'), tr = document.createElement('tr');
    (t.head || []).forEach(function (c) { var th = document.createElement('th'); th.textContent = c; tr.appendChild(th); });
    thead.appendChild(tr); tbl.appendChild(thead);
    var tb = document.createElement('tbody');
    (t.rows || []).forEach(function (row) {
      var r = document.createElement('tr');
      row.forEach(function (c, i) { var td = document.createElement(i === 0 ? 'th' : 'td'); if (i === 0) td.setAttribute('scope', 'row'); td.textContent = c; r.appendChild(td); });
      tb.appendChild(r);
    });
    tbl.appendChild(tb); wrap.appendChild(tbl);
    return wrap;
  }

  /* onCheck() must return a Promise of {correct,...} or null to abort */
  /* `wrongMsg` matters more than it looks. blank and grid mark every gap or row
     separately, so "the ones marked wrong" names them truthfully. order, sort,
     match and drag are marked as one whole answer — the page cannot know which
     piece is misplaced, and marking them all wrong while saying "look at the ones
     marked wrong" tells a student something false. Those types pass their own wording. */
  function foot(card, onCheck, onReset, wrongMsg) {
    var f = h('div', 'act__foot');
    var check = h('button', 'btn', 'Check answer');
    var again = h('button', 'btn btn--quiet', 'Try again');
    var verdict = h('span', 'verdict');
    verdict.setAttribute('role', 'status');            /* a screen reader hears "✓ Correct" or "✗ Not yet" when it appears */
    again.style.display = 'none';
    f.appendChild(check); f.appendChild(again); f.appendChild(verdict);
    card.appendChild(f);
    var fb = h('div', 'feedback'); fb.style.display = 'none'; card.appendChild(fb);
    var checks = 0;

    check.addEventListener('click', function () {
      check.disabled = true;
      var run;
      try { run = Promise.resolve(onCheck(checks + 1)); } catch (err) { run = Promise.reject(err); }
      run.catch(function (err) {
        /* Marking can only fail if the browser has no crypto.subtle — a page served over plain
           http, or opened from a downloaded copy. Say so: a button that goes grey and never
           comes back reads to a student as "I broke it". */
        check.disabled = false;
        verdict.className = 'verdict no';
        verdict.textContent = '\u2717 Could not check';
        fb.className = 'feedback no'; fb.style.display = '';
        fb.innerHTML = 'This page could not mark your answer. Open it from the https:// address, not a downloaded copy, and try again.';
        console.error('marking failed', err);
        return null;
      }).then(function (res) {
        check.disabled = false;
        if (res == null) return;
        checks++;
        card.classList.toggle('is-right', res.correct);
        card.classList.toggle('is-wrong', !res.correct);
        verdict.className = 'verdict ' + (res.correct ? 'ok' : 'no');
        verdict.textContent = res.correct ? '✓ Correct'
          : (res.total > 1 ? '✗ ' + res.score + ' of ' + res.total + ' right' : '✗ Not yet');
        check.style.display = 'none';
        again.style.display = res.correct ? 'none' : '';
        if (!res.correct) {
          fb.className = 'feedback no'; fb.style.display = '';
          fb.innerHTML = (typeof wrongMsg === 'string' ? wrongMsg
            : 'Not right yet — check the ones marked wrong, and try once more.') +
            (res.help ? '<div class="helpbox"><p class="helpbox__h">Why</p>' + res.help + '</div>' : '');
        }
        /* §gap-forms (4 Dec 2026): the idea is right and the word is not quite (its ending, or its spelling). The
           question counts as right at this check; the gap is amber, the words say what to put right, and Check stays
           so the pupil can check the corrected word. */
        var nearMsg = res.correct ? nearWords(res.near) : '';
        if (nearMsg) {
          nearStyle();
          check.style.display = '';
          fb.className = 'feedback near'; fb.style.display = '';
          fb.innerHTML = nearMsg;
        } else if (res.correct) { fb.style.display = 'none'; }
        if (global.Marks) global.Marks.sync(card);      /* ✓ ~ ✗ beside each colour (labs-shared/marks/marks.js) */
        /* one result for a question once it is right: a check of the corrected word changes nothing in the record */
        if (card.dataset.settled === '1') return;
        if (res.correct) card.dataset.settled = '1';
        card.dispatchEvent(new CustomEvent('result', { bubbles:true, detail:res }));
      });
    });
    again.addEventListener('click', function () {
      if (onReset) onReset();
      card.classList.remove('is-right', 'is-wrong');
      verdict.textContent = ''; verdict.className = 'verdict';
      check.style.display = ''; again.style.display = 'none';
      fb.style.display = '';
      fb.style.display = 'none';
      if (global.Marks) global.Marks.sync(card);
    });
    return { check:check, again:again, verdict:verdict, fb:fb };
  }

  /* §gap-forms (4 Dec 2026; Daniel: "grant it as correct … but highlight it and … a message saying verb subject …
     agreement"; "accept the answer as correct the first time, but then the spelling needs to be fixed") — the words
     under a question whose idea is right and whose word is not quite, by what Marking.check found (`near`: gap →
     'form' | 'spell'). The page holds no answers, so it cannot show the right word: it says what kind of slip it is.
     The words name the gap by its number, never by its colour or its mark: its ~ shows only for a pupil who switched the
     marks on (labs-shared/marks/marks.js, 10 Dec 2026). */
  function nearWords(near) {
    var ks = Object.keys(near || {});
    if (!ks.length) return '';
    var form = ks.filter(function (k) { return near[k] === 'form'; }), spell = ks.filter(function (k) { return near[k] === 'spell'; });
    function gapsOf(list) { return (list.length > 1 ? 'Gaps ' : 'Gap ') + (list.length < 2 ? list[0] : list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1]); }
    var out = '<b>Right idea.</b> One thing to put right:';
    if (form.length) out += '<br>' + gapsOf(form) + ': check the ending of the word. A verb agrees with its subject (it increase<u>s</u>, they increase), and a noun is one or many as the sentence needs.';
    if (spell.length) out += '<br>' + gapsOf(spell) + ': check the spelling of the word.';
    return out + '<br>Change it and press Check answer.';
  }
  var nearStyled = false;
  function nearStyle() {          /* the lab's own amber tokens (bright and dark versions); written once, by the engine itself */
    if (nearStyled || !document.head) return;
    nearStyled = true;
    var st = document.createElement('style');
    st.id = 'gap-near-style';
    st.textContent = 'input.gap.near{border-color:var(--amber) !important;background:var(--amber-tint) !important;box-shadow:0 0 0 2px var(--amber)}' +
      '.feedback.near{border-left:4px solid var(--amber);background:var(--amber-tint);color:var(--ink);padding:8px 12px;border-radius:8px;margin-top:8px}';
    document.head.appendChild(st);
  }

  /* ============================= BLANK ============================= */
  function blank(a, idx, id, draft) {
    var card = shell(a, idx);
    var wrap = h('div', 'cloze');
    var inputs = {};

    /* Gaps listed together in `anyOrder` are the items of a list, and marking lets them be
       written in any order. The hints have to follow, or the help turns into a trap: a student
       who put proteins in the third box and pressed its "?" would be told about fibre and
       would "correct" a right answer. So a clue no longer belongs to a box. The group shares
       one pile of clues; pressing any "?" in the group turns over the next one, still one at a
       time, and every clue is labelled with the gaps it could belong to. */
    var groups = a.anyOrder || [];
    var piles = groups.map(function (g) {
      return g.map(function (k) { return (a.hints || {})[k]; }).filter(Boolean);
    });
    function groupIx(k) {
      for (var i = 0; i < groups.length; i++) if (groups[i].indexOf(k) >= 0) return i;
      return -1;
    }
    function gapList(g) {
      return g.length < 2 ? g[0] : g.slice(0, -1).join(', ') + ' and ' + g[g.length - 1];
    }

    String(a.text).split(/(\{\d+\})/).forEach(function (p) {
      var m = p.match(/^\{(\d+)\}$/);
      if (!m) { wrap.appendChild(document.createTextNode(p)); return; }
      var key = m[1];
      var inp = h('input', 'gap');
      inp.type = 'text'; inp.autocomplete = 'off'; inp.spellcheck = false;
      inp.setAttribute('aria-label', 'Gap ' + key);
      inp.size = 12;
      inputs[key] = inp;
      wrap.appendChild(inp);
      var hint = (a.hints || {})[key];
      var gi = groupIx(key);
      var pile = gi >= 0 ? piles[gi] : null;
      var label = gi >= 0 ? 'gaps ' + gapList(groups[gi]) + ', in any order' : 'gap ' + key;
      if (hint || (pile && pile.length)) {
        var hb = h('button', 'hintbtn', '?');
        hb.type = 'button';
        hb.title = pile ? 'Show a clue for these gaps' : 'Show a hint for this gap';
        hb.setAttribute('aria-label', pile ? 'Hint for ' + label : 'Hint for gap ' + key);
        hb.addEventListener('click', function () {
          var clue;
          if (pile) {
            clue = pile.shift();                     /* shared pile: never tied to this box */
            if (!clue) return;
          } else {
            if (hb.dataset.shown === '1') return;
            hb.dataset.shown = '1';
            clue = hint;
          }
          card.insertBefore(h('span', 'hinttext', 'Hint (' + label + '): ' + clue),
                            card.querySelector('.act__foot'));
        });
        wrap.appendChild(hb);
      }
    });
    card.appendChild(wrap);
    groups.forEach(function (g) {
      card.appendChild(h('p', 'act__hint',
        'Gaps ' + gapList(g) + ' are a list — write them in any order you like.'));
    });

    foot(card, function () {
      var vals = {};
      Object.keys(inputs).forEach(function (k) { vals[k] = inputs[k].value; });
      return window.Marking.check(a, id, vals).then(function (res) {
        Object.keys(inputs).forEach(function (k) {
          var nr = !!(res.near && res.near[k]);               /* §gap-forms: right idea, the word to be put right */
          inputs[k].classList.toggle('ok', !!res.gaps[k] && !nr);
          inputs[k].classList.toggle('near', nr);
          inputs[k].classList.toggle('no', !res.gaps[k]);
          });
        return res;
      });
    }, function () {
      Object.keys(inputs).forEach(function (k) { inputs[k].classList.remove('ok', 'no', 'near'); });
    });
    keepable(card, function () {                                      /* g: gap -> the words in it */
      var g = {};
      Object.keys(inputs).forEach(function (k) { if (inputs[k].value) g[k] = inputs[k].value; });
      return { g: g };
    }, function (d) {
      Object.keys(d.g || {}).forEach(function (k) { if (inputs[k] && typeof d.g[k] === 'string') inputs[k].value = d.g[k].slice(0, 300); });
    }, draft);
    return card;
  }

  /* ============================= MCQ ============================= */
  /* The options are drawn in a fresh order every time a question is drawn, as order, sort and match
     already were (7 Oct 2026, Daniel: pupils found the right answer was nearly always A, because the
     master lists it first). The letters A, B, C… follow the screen. Marking still works in the
     master's own numbers, `i` below, because those are what the answer is hashed against: nothing
     published changes, so no station's fingerprint changes and nobody's saved work moves. */
  function mcq(a, idx, id, draft) {
    var card = shell(a, idx);
    var box = h('div', 'opts');
    var picked = {};
    var order = drawnOrder(draft && draft.p && draft.p.length ? draft.o : null, (a.options || []).length);   /* the letters they chose by, when they had chosen */
    var btns = order.map(function (i, pos) {
      var b = h('button', 'opt');
      b.type = 'button';
      b.setAttribute('aria-pressed', 'false');
      b.appendChild(h('span', 'opt__k', String.fromCharCode(65 + pos)));
      var body = h('span'); body.appendChild(document.createTextNode(a.options[i]));
      b.appendChild(body);
      b.addEventListener('click', function () {
        if (b.dataset.locked === '1') return;
        if (!a.multi) { btns.forEach(function (o) { o.setAttribute('aria-pressed', 'false'); }); picked = {}; }
        var on = b.getAttribute('aria-pressed') === 'true';
        b.setAttribute('aria-pressed', on ? 'false' : 'true');
        if (on) delete picked[i]; else picked[i] = 1;
      });
      box.appendChild(b);
      return b;
    });
    card.appendChild(box);

    var wrongTried = {};          /* the different wrong answers this pupil has checked on this card */
    foot(card, function () {
      var sel = Object.keys(picked).map(Number).sort(function (x, y) { return x - y; });
      if (!sel.length) return null;
      return window.Marking.check(a, id, sel).then(function (res) {
        /* only what THEY chose is marked — the right answer stays hidden */
        btns.forEach(function (b, pos) {
          if (sel.indexOf(order[pos]) >= 0) b.classList.add(res.correct ? 'ok' : 'no');
        });
        /* the accommodation: from the SECOND different wrong answer on, why each option chosen is right or wrong (the same
           option checked again is not a new try: the audit, 8 Oct 2026) */
        if (!res.correct) wrongTried[sel.join(',')] = 1;
        if (!res.correct && Object.keys(wrongTried).length >= 2 && LabHelp.on()) { helpStyle(); res.help = LabHelp.mcq(a, id, sel, order); }
        return res;
      });
    }, function () {
      picked = {};
      btns.forEach(function (b) {
        b.dataset.locked = ''; b.classList.remove('ok', 'no'); b.setAttribute('aria-pressed', 'false');
        var w = b.querySelector('.opt__why'); if (w) w.remove();
      });
    });
    keepable(card, function () {                                      /* o: the options' order on screen; p: the options picked (the master's numbers) */
      return { o: order.slice(), p: Object.keys(picked).map(Number) };
    }, function (d) {
      (Array.isArray(d.p) ? d.p : []).slice(0, a.multi ? 99 : 1).forEach(function (i) {
        var pos = order.indexOf(i);
        if (pos < 0) return;
        picked[i] = 1; btns[pos].setAttribute('aria-pressed', 'true');
      });
    }, draft);
    return card;
  }

  /* ============================= ORDER ============================= */
  /* The numbers are PLACES (1 = first) and never move; only the step cards move beside them.
     Until 21 Oct 2026 each card carried its own number and was renumbered on the drop, so the
     column always read 1, 2, 3 … and a pupil thought nothing had moved (only the words had
     changed). The numbers now stand in their own column outside the cards, the other cards slide
     out of the way while one is dragged, and the card just dropped is outlined for a moment. */
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  function slide(nodes, was) {
    if (still && still.matches) return;
    nodes.forEach(function (n, i) {
      var dy = was[i] - n.getBoundingClientRect().top;
      if (dy && n.animate) n.animate([{ transform:'translateY(' + dy + 'px)' }, { transform:'none' }], { duration:200, easing:'ease-out' });
    });
  }
  function order(a, idx, id, draft) {
    var card = shell(a, idx);
    var list = h('div', 'order');
    function cards() { return Array.prototype.slice.call(list.querySelectorAll('.oitem')); }
    (a.items || []).forEach(function (_, i) {
      var n = h('span', 'oitem__n', String(i + 1));
      n.style.gridRow = String(i + 1);
      list.appendChild(n);
    });
    drawnOrder(draft && draft.o, (a.items || []).length).forEach(function (ix) {
      var txt = a.items[ix], row = h('div', 'oitem');
      row.dataset.txt = txt; row.dataset.ix = ix;
      row.appendChild(h('span', 'oitem__grip', '⋮⋮'));
      row.appendChild(h('span', null, txt));
      makeDraggable(row, {
        onOver:function (x, y) {
          var all = cards(), target = null;
          all.forEach(function (r) {
            if (r === row) return;
            var b = r.getBoundingClientRect();
            if (y > b.top && y < b.bottom) target = { r:r, before:y < b.top + b.height / 2 };
          });
          if (!target) return;
          var was = all.map(function (r) { return r.getBoundingClientRect().top; });
          list.insertBefore(row, target.before ? target.r : target.r.nextSibling);
          slide(all, was);
        },
        onDrop:function () {
          row.classList.add('is-moved');
          setTimeout(function () { row.classList.remove('is-moved'); }, 900);
        }
      });
      list.appendChild(row);
    });
    card.appendChild(list);

    foot(card, function () {
      var got = cards().map(function (r) { return r.dataset.txt; });
      return window.Marking.check(a, id, got).then(function (res) {
        list.classList.toggle('is-ok', res.correct);
        list.classList.toggle('is-no', !res.correct);
        cards().forEach(function (r) {
          r.classList.toggle('ok', res.correct);
          r.classList.toggle('no', !res.correct);
        });
        return res;
      });
    }, function () {
      /* Keep the order the student arranged. Re-shuffling here threw away every
         decision they had made and sent them back to a fresh random list. */
      list.classList.remove('is-ok', 'is-no');
      cards().forEach(function (r) { r.classList.remove('ok', 'no'); });
    }, 'Not right yet. Your answer is kept as you left it \u2014 move only what you want to change, then check again.');
    keepable(card, function () {                                      /* o: the steps' order now (their numbers in the master) */
      return { o: cards().map(function (r) { return Number(r.dataset.ix); }) };
    }, function () {}, draft);                                        /* drawn in that order above */
    return card;
  }

  /* ============================= MATCH ============================= */
  function match(a, idx, id, draft) {
    var card = shell(a, idx);
    var grid = h('div', 'match');
    var L = h('div', 'mcol'), R = h('div', 'mcol');
    L.appendChild(h('div', 'mcol__h', a.leftHead || 'Match these…'));
    R.appendChild(h('div', 'mcol__h', a.rightHead || '…to these'));
    var sel = { side:null, i:null }, links = {};
    var rIndex = drawnOrder(draft && draft.o, (a.right || []).length);

    function repaint() {
      lbtn.forEach(function (b, i) {
        b.querySelector('.mitem__b').textContent = links[i] != null ? String.fromCharCode(65 + i) : '';
        b.classList.toggle('paired', links[i] != null);
        b.setAttribute('aria-pressed', sel.side === 'L' && sel.i === i ? 'true' : 'false');
      });
      rbtn.forEach(function (b, k) {
        var ri = rIndex[k], owner = null;
        Object.keys(links).forEach(function (li) { if (links[li] === ri) owner = Number(li); });
        b.querySelector('.mitem__b').textContent = owner != null ? String.fromCharCode(65 + owner) : '';
        b.classList.toggle('paired', owner != null);
        b.setAttribute('aria-pressed', sel.side === 'R' && sel.i === ri ? 'true' : 'false');
      });
    }
    var lbtn = (a.left || []).map(function (txt, i) {
      var b = h('button', 'mitem'); b.type = 'button';
      if (a.leftNotes) b.classList.add('mitem--person');
      b.appendChild(h('span', 'mitem__b', ''));
      var body = h('span');
      body.appendChild(h('b', 'mitem__who', txt));
      if (a.leftNotes && a.leftNotes[i]) body.appendChild(h('span', 'mitem__note', a.leftNotes[i]));
      b.appendChild(body);
      b.addEventListener('click', function () {
        if (b.dataset.locked === '1') return;
        if (sel.side === 'R') { links[i] = sel.i; sel = { side:null, i:null }; }
        else if (sel.side === 'L' && sel.i === i) sel = { side:null, i:null };
        else sel = { side:'L', i:i };
        repaint();
      });
      L.appendChild(b); return b;
    });
    var rbtn = rIndex.map(function (ri) {
      var b = h('button', 'mitem'); b.type = 'button';
      if (a.rightCharts && a.rightCharts[ri] && window.Figures) b.classList.add('mitem--chart');
      b.appendChild(h('span', 'mitem__b', ''));
      if (a.rightCharts && a.rightCharts[ri] && window.Figures) {
        var ch = document.createElement('span');
        ch.className = 'mitem__chart';
        ch.innerHTML = window.Figures.pie(a.rightCharts[ri], 104) +
                       window.Figures.pieKey(a.rightCharts[ri]);
        b.appendChild(ch);
      }
      b.appendChild(h('span', null, a.right[ri]));
      b.addEventListener('click', function () {
        if (b.dataset.locked === '1') return;
        if (sel.side === 'L') { links[sel.i] = ri; sel = { side:null, i:null }; }
        else if (sel.side === 'R' && sel.i === ri) sel = { side:null, i:null };
        else sel = { side:'R', i:ri };
        repaint();
      });
      R.appendChild(b); return b;
    });
    grid.appendChild(L); grid.appendChild(R);
    card.appendChild(h('p', 'hinttext', 'Click one on the left, then its partner on the right.'));
    card.appendChild(grid);
    repaint();

    foot(card, function () {
      var pairs = Object.keys(links).map(function (k) { return [Number(k), links[k]]; });
      if (pairs.length < (a.left || []).length) return null;
      return window.Marking.check(a, id, pairs).then(function (res) {
        lbtn.forEach(function (b) { b.classList.add(res.correct ? 'ok' : 'no'); });
        return res;
      });
    }, function () {
      /* the pairs stay; only the marking is cleared */
      sel = { side:null, i:null };
      lbtn.concat(rbtn).forEach(function (b) { b.dataset.locked = ''; b.classList.remove('ok', 'no'); });
      repaint();
    }, 'Not right yet. Your answer is kept as you left it \u2014 move only what you want to change, then check again.');
    keepable(card, function () {                                      /* o: the right column's order; l: left -> right, the pairs made */
      var l = {};
      Object.keys(links).forEach(function (k) { l[k] = links[k]; });
      return { o: rIndex.slice(), l: l };
    }, function (d) {
      var nl = (a.left || []).length, nr = (a.right || []).length;
      Object.keys(d.l || {}).forEach(function (k) { if (isIx(Number(k), nl) && isIx(d.l[k], nr)) links[Number(k)] = d.l[k]; });
      repaint();
    }, draft);
    return card;
  }

  /* ============================= SORT ============================= */
  function sort(a, idx, id, draft) {
    var card = shell(a, idx);
    var pool = h('div', 'tokens');
    var binsWrap = h('div', 'bins');
    var bins = (a.bins || []).map(function (name, i) {
      var b = h('div', 'bin');
      b.appendChild(h('div', 'bin__h', name));
      b.dataset.bin = i;
      binsWrap.appendChild(b);
      return b;
    });
    var zones = bins.concat([pool]);
    function mkTok(text) {
      var t = h('span', 'tok', text);
      makeDraggable(t, {
        onOver:function (x, y) {
          zones.forEach(function (z) { z.classList.remove('over'); });
          var z = dropTarget(zones, bins, x, y);
          if (z && z !== pool) z.classList.add('over');
        },
        onDrop:function (node, x, y) {
          zones.forEach(function (z) { z.classList.remove('over'); });
          (dropTarget(zones, bins, x, y) || pool).appendChild(node);
        },
        onTap:function (node) {
          var here = bins.indexOf(node.parentElement);
          var next = here < 0 ? 0 : (here + 1 < bins.length ? here + 1 : -1);
          (next < 0 ? pool : bins[next]).appendChild(node);
        }
      });
      return t;
    }
    var toks = (a.items || []).map(function (t) { return mkTok(t); });
    drawnOrder(draft && draft.o, toks.length).forEach(function (i) { pool.appendChild(toks[i]); });
    dragHint(card);
    card.appendChild(pool);
    card.appendChild(binsWrap);

    foot(card, function () {
      var placed = [];
      bins.forEach(function (b, bi) {
        Array.prototype.forEach.call(b.querySelectorAll('.tok'), function (t) { placed.push([t.textContent, bi]); });
      });
      var left = pool.querySelectorAll('.tok').length;
      if (left) return null;
      return window.Marking.check(a, id, placed).then(function (res) {
        Array.prototype.forEach.call(card.querySelectorAll('.tok'), function (t) {
          t.classList.add(res.correct ? 'ok' : 'no');
        });
        return res;
      });
    }, function () {
      /* tokens stay in the bins the student put them in */
      Array.prototype.forEach.call(card.querySelectorAll('.tok'), function (t) { t.classList.remove('ok', 'no'); });
    }, 'Not right yet. Your answer is kept as you left it \u2014 move only what you want to change, then check again.');
    keepable(card, function () {                                      /* o: every item in the order it stands; b: item -> its group */
      var b = {};
      bins.forEach(function (bin, bi) {
        Array.prototype.forEach.call(bin.querySelectorAll('.tok'), function (t) { b[toks.indexOf(t)] = bi; });
      });
      return { o: Array.prototype.map.call(card.querySelectorAll('.tok'), function (t) { return toks.indexOf(t); }), b: b };
    }, function (d) {
      var o = drawnOrder(d.o, toks.length);
      o.forEach(function (i) { var bi = (d.b || {})[i]; if (isIx(bi, bins.length)) bins[bi].appendChild(toks[i]); });
    }, draft);
    return card;
  }

  /* ============================= DRAG ============================= */
  /* A drag question with `text` shows its sentence, with each box where its {n} stands (slot 0 at {0}, and
     so on), as a fill-the-gaps question does (12 Nov 2026). Before, the builds left `text` out and only the
     boxes were drawn, each under its label, so the Immunity Lab's "Complete the sentence" showed no sentence,
     only boxes named "first" and "second" (Daniel: it "makes no sense"). A box keeps its slot's place in the
     answer whatever the sentence's order; a slot the sentence does not name is drawn as before, under it.
     The look is the lab's own: the box is the `.slot` (its colours when marked come from the lab's
     `.slot.ok`/`.slot.no`), made a pill inside the line by the few rules below, added once. */
  var inlineCss = false;
  function dragInlineCss() {
    if (inlineCss || !document.head) return;
    inlineCss = true;
    var st = document.createElement('style');
    st.textContent =
      '.slot.slot--in{display:inline-flex;vertical-align:middle;padding:0;margin:2px 3px;min-height:0;gap:0;' +
        'border-width:1.8px;border-style:dashed;border-radius:999px}' +
      '.slot.slot--in.ok,.slot.slot--in.no{border-style:solid}' +
      '.slot.slot--in .slot__well{border:0;width:auto;min-width:7.5em;min-height:32px;background:none;line-height:1.3}' +
      '.slot.slot--in .slot__well.over{background:var(--teal-tint)}' +
      '.drag__glue{white-space:nowrap}';
    document.head.appendChild(st);
  }
  function drag(a, idx, id, draft) {
    var card = shell(a, idx);
    var pool = h('div', 'tokens');
    var slotsWrap = h('div', 'slots');
    var said = {}, sentence = null;
    if (a.text) {
      dragInlineCss();
      sentence = h('p', 'cloze drag__text');
      var glue = null;                     /* a box and the comma or full stop after it never part at a line end */
      String(a.text).split(/(\{\d+\})/).forEach(function (part) {
        var m = part.match(/^\{(\d+)\}$/);
        if (m && a.slots && a.slots[+m[1]] && !said[m[1]]) {
          glue = sentence.appendChild(h('span', 'drag__glue'));
          said[m[1]] = glue.appendChild(h('span', 'slot slot--in'));
          return;
        }
        var stop = glue && part.match(/^[,.;:!?)\u2019]+/);
        if (stop) { glue.appendChild(document.createTextNode(stop[0])); part = part.slice(stop[0].length); }
        glue = null;
        if (part) sentence.appendChild(document.createTextNode(part));
      });
    }
    var wells = (a.slots || []).map(function (s, i) {
      var row = said[i];
      var well = h(row ? 'span' : 'div', 'slot__well', 'drop here');
      if (row) {
        well.setAttribute('aria-label', 'Box ' + (i + 1));
      } else {
        row = h('div', 'slot');
        row.appendChild(h('span', 'slot__lab', s.label));
        slotsWrap.appendChild(row);
      }
      row.appendChild(well);
      return well;
    });
    var zones = wells.concat([pool]);
    function tidy() {
      wells.forEach(function (w) { if (!w.querySelector('.tok') && !w.textContent) w.textContent = 'drop here'; });
    }
    function mkTok(text) {
      var t = h('span', 'tok', text);
      makeDraggable(t, {
        onOver:function (x, y) {
          zones.forEach(function (z) { z.classList.remove('over'); });
          var z = dropTarget(zones, wells, x, y);
          if (z && z !== pool) z.classList.add('over');
        },
        onDrop:function (node, x, y) {
          zones.forEach(function (z) { z.classList.remove('over'); });
          var z = dropTarget(zones, wells, x, y) || pool;
          if (z !== pool) {
            var sitting = z.querySelector('.tok');
            if (sitting && sitting !== node) pool.appendChild(sitting);
            z.textContent = '';
          }
          z.appendChild(node);
          tidy();
        },
        onTap:function (node) {
          if (node.parentElement !== pool) { pool.appendChild(node); tidy(); return; }
          for (var i = 0; i < wells.length; i++)
            if (!wells[i].querySelector('.tok')) { wells[i].textContent = ''; wells[i].appendChild(node); tidy(); return; }
        }
      });
      return t;
    }
    var toks = (a.tokens || []).concat(a.distractors || []).map(function (t) { return mkTok(t); });
    drawnOrder(draft && draft.o, toks.length).forEach(function (i) { pool.appendChild(toks[i]); });
    dragHint(card);
    card.appendChild(pool);
    if (sentence) card.appendChild(sentence);
    if (slotsWrap.firstChild) card.appendChild(slotsWrap);
    tidy();

    foot(card, function () {
      var got = wells.map(function (w) { var t = w.querySelector('.tok'); return t ? t.textContent : ''; });
      if (got.some(function (x) { return !x; })) return null;
      return window.Marking.check(a, id, got).then(function (res) {
        wells.forEach(function (w) {
          w.parentElement.classList.toggle('ok', res.correct);
          w.parentElement.classList.toggle('no', !res.correct);
        });
        return res;
      });
    }, function () {
      /* each token stays where it was dropped */
      wells.forEach(function (w) { w.parentElement.classList.remove('ok', 'no'); });
      tidy();
    }, 'Not right yet. Your answer is kept as you left it \u2014 move only what you want to change, then check again.');
    keepable(card, function () {                                      /* o: the words in the order they stand; w: box -> the word in it (-1: none) */
      return { o: Array.prototype.map.call(card.querySelectorAll('.tok'), function (t) { return toks.indexOf(t); }),
               w: wells.map(function (w) { var t = w.querySelector('.tok'); return t ? toks.indexOf(t) : -1; }) };
    }, function (d) {
      var used = {};
      (Array.isArray(d.w) ? d.w : []).forEach(function (ti, wi) {
        if (!isIx(ti, toks.length) || !wells[wi] || used[ti]) return;
        used[ti] = 1; wells[wi].textContent = ''; wells[wi].appendChild(toks[ti]);
      });
      tidy();
    }, draft);
    return card;
  }

  /* ============================= pH ============================= */
  function ph(a, idx, id, draft) {
    var card = shell(a, idx);
    var box = h('div', 'ph');
    var scale = h('div', 'ph__scale');
    var marks = h('div', 'ph__marks');
    for (var i = 0; i <= 14; i += 2) marks.appendChild(h('span', null, String(i)));
    var slider = h('input');
    slider.type = 'range'; slider.min = '0'; slider.max = '14'; slider.step = '0.5'; slider.value = '7';
    slider.setAttribute('aria-label', 'pH');
    var read = h('div', 'ph__read');
    var val = h('span', 'ph__val', '7.0');
    var stateChip = h('span', 'ph__state off', 'Move the slider, then check');
    read.appendChild(val); read.appendChild(stateChip);
    var wrap = h('div');
    wrap.innerHTML =
      '<svg class="ph__enz" viewBox="0 0 300 88" role="img" aria-label="Enzyme active site">' +
      '<path class="enzBody" d="M20,66 L20,34 C20,26 26,20 34,20 L82,20 C90,20 96,26 96,34 L96,40 ' +
      'L112,40 L112,26 L140,26 L140,40 L156,40 L156,34 C156,26 162,20 170,20 L218,20 C226,20 232,26 232,34 L232,66 Z" ' +
      'fill="#DDEDE2" stroke="#14572B" stroke-width="2" stroke-linejoin="round"/>' +
      '<rect class="sub" x="112" y="4" width="28" height="22" rx="4" fill="#A16207"/>' +
      '<text class="phMsg" x="252" y="46" font-size="12" fill="#6B6B6B" font-family="Calibri,sans-serif"></text></svg>';
    box.appendChild(scale); box.appendChild(marks); box.appendChild(slider); box.appendChild(read); box.appendChild(wrap);
    card.appendChild(box);

    var body = wrap.querySelector('.enzBody'), sub = wrap.querySelector('.sub'), msg = wrap.querySelector('.phMsg');
    var FIT = 'M20,66 L20,34 C20,26 26,20 34,20 L82,20 C90,20 96,26 96,34 L96,40 L112,40 L112,26 L140,26 L140,40 L156,40 L156,34 C156,26 162,20 170,20 L218,20 C226,20 232,26 232,34 L232,66 Z';

    slider.addEventListener('input', function () {
      val.textContent = parseFloat(slider.value).toFixed(1);
    });

    foot(card, function () {
      return window.Marking.check(a, id, parseFloat(slider.value)).then(function (res) {
        stateChip.className = 'ph__state ' + (res.correct ? 'on' : 'off');
        stateChip.textContent = res.correct ? (a.enzyme || 'Enzyme') + ' is working'
                                            : (a.enzyme || 'Enzyme') + ' is not at its best here';
        if (res.correct) { body.setAttribute('d', FIT); body.setAttribute('fill', '#DDEDE2');
                           body.setAttribute('stroke', '#14572B'); sub.setAttribute('y', 8);
                           msg.textContent = 'substrate fits'; msg.setAttribute('fill', '#1E7A3E'); }
        return res;
      });
    }, function () {
      slider.value = '7'; val.textContent = '7.0';
      stateChip.className = 'ph__state off'; stateChip.textContent = 'Move the slider, then check';
      body.setAttribute('d', FIT); body.setAttribute('fill', '#DDEDE2'); body.setAttribute('stroke', '#14572B');
      msg.textContent = '';
    });
    keepable(card, function () {                                      /* v: where the slider stands */
      return { v: parseFloat(slider.value) };
    }, function (d) {
      var v = Number(d.v);
      if (isFinite(v) && v >= 0 && v <= 14) { slider.value = String(v); val.textContent = parseFloat(slider.value).toFixed(1); }
    }, draft);
    return card;
  }

  var MAKERS = { blank:blank, drag:drag, mcq:mcq, order:order, match:match, sort:sort, ph:ph };

  /* ---------- redo (Daniel, 8 Oct 2026: "redo the ones I got wrong") ----------
     A station's questions that were not right at the first try in this round, again, as practice: drawn fresh, checked as
     usual, never recorded (the cards' results go to no record and no save), with "right at the first try this time"
     counted on the line above them. The lab's app.js decides which questions and gives the way back. */
  function redo(host, st, list, onBack) {
    helpStyle();
    var line = h('div', 'goline goline--redo'), say = h('span'), firstRight = 0, done = 0;
    function words() {
      say.innerHTML = '<b>Redo</b> · practice: your record does not change. ' + (done
        ? 'Right at the first try this time: <b>' + firstRight + '</b> of ' + done + (done < list.length ? ' so far.' : '.')
        : 'The ' + (list.length === 1 ? 'question' : list.length + ' questions') + ' you did not answer correctly at the first try.');
    }
    function backBtn() { var b = h('button', 'btn btn--quiet', 'Back to all the questions'); b.type = 'button'; b.addEventListener('click', onBack); return b; }
    words(); line.appendChild(say); line.appendChild(backBtn()); host.appendChild(line);
    list.forEach(function (i) {
      var card = global.Engine.render(st.activities[i], i, st.id + ':' + i), counted = false;   /* as the lab draws it (engine-ext wraps render) */
      card.addEventListener('result', function (e) {
        if (counted || !e.detail) return; counted = true; done++;
        if (e.detail.correct) firstRight++;
        words();
      });
      host.appendChild(card);
    });
    var foot2 = h('div', 'act__foot'); foot2.appendChild(backBtn()); host.appendChild(foot2);
  }

  global.LabHelp = LabHelp;
  global.Engine = {
    render: function (a, idx, id, draft) {                            /* draft: what the pupil had done, to draw back (keepable) */
      var maker = MAKERS[a.type];
      if (!maker) { var e = h('div', 'act'); e.textContent = 'Unknown activity type: ' + a.type; return e; }
      return maker(a, idx, id, draft);
    },
    /* A lab can add an activity type of its own: register(type, maker, "Name shown on the card").
       The maker gets (a, idx, id, draft) and returns the card (util.keepable gives it a draft and draws one back); the helpers below build the shell and
       the Check / Try again foot exactly as the built-in types do. */
    register: function (type, maker, name) { MAKERS[type] = maker; if (name) KIND_NAME[type] = name; },
    redo: redo,
    util: { h:h, shell:shell, foot:foot, shuffle:shuffle, imgEl:imgEl, makeDraggable:makeDraggable, dropTarget:dropTarget, dragHint:dragHint,
            keepable:keepable, drawnOrder:drawnOrder },
    KIND_NAME: KIND_NAME
  };
})(window);
