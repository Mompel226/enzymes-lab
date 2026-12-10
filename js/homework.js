/* ============================================================
   homework.js — the homework a signed-in pupil has in THIS lab: coloured on the
   lab's row of stations, and a short note when they open the lab.
   SHARED: labs-shared/engine/homework.js is the source; each lab's build copies it in.

   Daniel, 29 Sep 2026: "as the students logged in, the tabs that they need to do as
   homework are shown with a different colour: red if not started, orange if partially
   completed, and green if everything is completed … when they go into a lab a pop-up
   message could appear on their window saying you have these tabs pending as homework".

   WHERE IT COMES FROM
   The labs script answers `progress` (the call every lab already makes when a pupil
   signs in) with `homework`: the pupil's own open homework, each station scored on the
   spreadsheet by the teacher's own rule (the script's _hwScoreOne_, which the Set
   homework page uses). A script from before sends no `homework`: then nothing here
   shows, and the lab is exactly as it was.

   THE RULE — the same as the teacher's page, so the two never disagree:
     done     every question in the station answered right (the best ever)
     partly   at least one answered right
     none     none yet
   The page takes the larger of the spreadsheet's count and its own best ever, so work
   done since the last save (two minutes at most) shows at once. Both only ever rise.

   THE RULE OF 4 DEC 2026, for homework set from that day (Daniel: "every question tried"
   and "at least 80% of the questions should be correct" at the first check of a round;
   under 80% another round, which opens the next day; three rounds, then "needs help"):
     done     a round with every question tried and 80% right at the first try
     again    the round is finished under 80%: the next one opens at 06:00 the next day
              (the school's time; the labs script decides, and this page says it in the
              pupil's own clock)
     round    a round that counts is being answered
     none     nothing of this homework answered yet
   The labs script sends where each station stands (`r80` on the station: its
   _hw80Verdict_), and this page carries it on with the round on the page (stand), so the
   result is there the moment the last question is checked. Homework set before that day
   sends no `r80` and keeps the rule above. A pupil is told the rule in the note and in the
   box at the top of the station's Practise tab; and when a round ends, a message says
   what they had right at the first try, whether the station is done, and when the next
   round opens. Nothing about homework is said in the lab's green pop-up (see "a message
   in a box of its own").

   HOW A LAB USES IT (short hooks in its js/app.js)
     LabHomework.init({ lab, score(id) → {done,total}, name(id), open(id), repaint(),
                        round(id) → {go, l} (the round on the page: its number, its letters),
                        save() (send the work now) })
     LabHomework.take(answer.homework, email)   after the `progress` answer arrives
     LabHomework.mark(button, id, done, total)  in paintRail, for each station button
     LabHomework.summary(id)                    the box at the top of the Practise tab (or null)
     LabHomework.guard(button, id)              "Start this station again": held while a round
                                                is not finished, or the next one is not open
     LabHomework.hold(id)                       the same, in words ('' = not held): Reset asks it
     LabHomework.refresh(id)                    after each Check: the box and the button, redrawn; and
                                                when the Check ended a round, its result in a message
     LabHomework.quiet(id)                      true: do not say "Station complete" (the homework is not
                                                done, or the round's own message is on the page)
     LabHomework.told(ids, started)             Reset left these homework stations alone: which, and why
   Signing out, or another account signing in, clears it (init listens to SignIn itself).

   THE NOTE: "You have homework in this lab", the stations still to do (each opens its
   station) and a one-line key to the colours. One press closes it. It shows at most once
   a day for each lab and account (localStorage "<lab>.hwSeen"), and only when something
   in this lab is still to do.
   ============================================================ */
(function (global) {
  'use strict';

  var WORDS = { none: 'not started', partly: 'part done', done: 'done' };

  /* the teacher's rule for one station (the labs script's _hwScoreOne_ gives the same state) */
  function stateOf(done, total) {
    done = +done || 0; total = +total || 0;
    return (total && done >= total) ? 'done' : (done > 0 ? 'partly' : 'none');
  }

  /* ---------- the rule of 4 Dec 2026 (the labs script's _hw80Need_, _hw80Read_ and _hw80Verdict_ say the same) ---------- */
  var ROUNDS = 3;                                        /* rounds under 80% before "ask your teacher for help" */
  /* the questions that must be right at the first try: 80% of n, rounded up */
  function need(n) { n = Math.floor(+n || 0); return n > 0 ? Math.ceil(n * 4 / 5) : 0; }
  /* one round's letters (f right at the first try · 1 right after more · t tried · 0 not tried) against n questions.
     §qk (5 Dec 2026): `g`, the places of the station's Quick checks, stay out of the count: f, tried, full and the 80% are
     of the other m questions, and the answer adds m and g (every Quick check right in this round). The script's _hw80Read_. */
  function read(l, n, g) {
    l = String(l || ''); n = Math.floor(+n || 0); g = g && g.length ? g : null;
    var f = 0, tried = 0, m = 0, ok = true;
    for (var i = 0; i < n; i++) {
      var c = l.charAt(i);
      if (g && g.indexOf(i) >= 0) { if (c !== 'f' && c !== '1') ok = false; continue; }
      m++; if (c === 'f') f++; if (c === 'f' || c === '1' || c === 't') tried++;
    }
    var full = m > 0 && tried >= m, o = { f: f, tried: tried, full: full, pass: full && f >= need(m) };
    if (g) { o.m = m; o.g = ok; }
    return o;
  }
  /* when the next round opens after a round that ends at `now`: `nx` is the script's own next 06:00 (the school's time)
     when it answered; a page left open past it moves on a day at a time */
  function nextOpen(nx, now) { var t = +nx || 0; if (!t) return 0; while (t <= now) t += 864e5; return t; }
  /* Where one homework station stands under the rule, now. `s` is the station as the script sent it (r80: v, used, opens,
     go, full, f, need, help); `loc` the round on this page ({ go, l }), or null. The script has the last word on every
     round it has seen finished; the round on this page that it has not judged yet is read here, by the same rule.
     `now`: the moment the round on the page ended, when it has (standing notes it).
     { state done|again|round|none, used, opens, help, f, need, n, tried (of the round on the page), mine: the round on
     this page has just decided it } or null (not under the rule). */
  function stand(s, loc, now) {
    var V = s && s.r80;
    if (!V) return null;
    /* §qk: with a Quick check, n is the other questions; q says where the Quick check stands (done · last: only it is left ·
       todo) */
    var g = V.g && V.g.length ? V.g : null, total = +s.total || 0, n = total - (g ? g.length : 0);
    var o = { state: V.v, used: +V.used || 0, opens: +V.opens || 0, help: !!V.help, f: V.f == null ? null : +V.f,
              need: +V.need || need(n), n: n, tried: null };
    if (g) o.q = V.q || 'todo';
    if (o.state === 'done' || !loc) return o;
    var r = read(loc.l, total, g), ok = !g || r.g || V.q === 'done';
    if (g && r.g) o.q = 'done';
    o.tried = r.tried;
    /* the round on the page counts and the script has not seen it finished: a later round than the script knows, or the
       same one, which it saw still being answered */
    var open = loc.go > (+V.go || 0) || (loc.go === (+V.go || 0) && (V.v === 'round' || V.v === 'none'));
    if (!open) return o;
    if (r.tried) o.f = r.f;
    if (r.pass && ok) { o.state = 'done'; o.help = false; o.opens = 0; o.mine = true; if (g) o.q = 'done'; }
    else if (r.pass) { o.state = 'round'; o.q = 'last'; o.mine = true; }     /* §qk: the others are enough: the Quick check is left */
    else if (r.full) { o.state = 'again'; o.used = o.used + 1; o.opens = nextOpen(s.nx, now); o.help = o.used >= (s.rounds || ROUNDS); o.mine = true; }
    else o.state = (r.tried || o.used) ? 'round' : 'none';
    return o;
  }
  /* the three colours of the row, from where a station stands */
  function colourOf(st) { return st.state === 'done' ? 'done' : st.state === 'none' ? 'none' : 'partly'; }
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  /* "Thursday at 06:00", in the pupil's own clock (a pupil abroad reads their own time) */
  function when(ms) { var d = new Date(ms); return DAYS[d.getDay()] + ' at ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  /* a few words for the note's list and a screen reader */
  function words(st, now) {
    if (st.state === 'done') return 'done';
    if (st.q === 'last') return 'pass the Quick check';
    if (st.state === 'none') return 'not started';
    if (st.state === 'round') return 'round ' + (st.used + 1);
    if (st.opens > now) return 'round ' + (st.used + 1) + ' opens ' + when(st.opens);
    return 'start round ' + (st.used + 1);
  }
  /* Why "Start this station again" is held, as a sentence, or '' (it is free: not homework under the rule, done, or the
     next round is open). A round must be finished before the next one, and the next one opens the next day. */
  function whyOf(st, now) {
    if (!st || st.state === 'done') return '';
    if (st.q === 'last') return 'Pass the Quick check first.';
    if (st.state === 'round' && st.tried) return 'Answer every question in this round first.';
    if (st.state === 'again' && st.opens > now) return 'Round ' + (st.used + 1) + ' opens on ' + when(st.opens) + '.';
    return '';
  }
  /* the same beside the held button */
  function holdOf(st, now) { var w = whyOf(st, now); return w ? 'Homework: ' + w.charAt(0).toLowerCase() + w.slice(1) : ''; }
  /* What to do after a round under 80%, as two steps (Daniel, 4 Dec 2026, of "correct the answers you missed": "so what do
     you mean they correct the answers? … can they fix them there in the lab? … find the right answer now, and then you will
     have to retry next time … it's a bit unclear what you're asking the students to do"). TODAY: find the right answers,
     on this page, as practice (the round's score is already fixed). FROM the opening: the whole station again, where the
     first tries count. [[label, sentence], [label, sentence]]; with the next round already open, the second step alone. */
  function steps(st, now) {
    var nxt = st.used + 1, again = 'Press "Start this station again". Round ' + nxt + ' is every question again. Your first try at each question counts.';
    if (!(st.opens > now)) return [['Now', again]];
    return [['Today', 'Find the right answer to each question you missed. You can try the questions again on this page. This is practice: your score for round ' + st.used + ' stays the same.'],
            ['From ' + when(st.opens), again]];
  }
  /* The box at the top of a station's Practise tab, above "Start this station again": { kind done|none|partly, text:
     [sentences], steps: [[label, sentence]] (what to do after a round under 80%; else none) }. Plain words for EAL
     readers: "you", one fact a sentence, the same words as the Classroom post. */
  function say(st, now) {
    var n = st.n, nxt = st.used + 1, out = [];
    var last = function (k) { return 'Round ' + k + ': ' + (st.f == null ? 'under 80%' : st.f + ' of ' + n) + ' right at the first try.'; };
    if (st.state === 'done') {
      if (st.tried != null && st.f != null) out.push(last(nxt));
      out.push('This station is done for your homework.');
      return { kind: 'done', text: out };
    }
    var qk = st.q === 'todo' ? ['Pass the Quick check too.'] : [];          /* §qk */
    if (st.state === 'none') {
      return { kind: 'none', text: st.q ? ['This station is homework.', 'It is done when you have answered the other ' + n + ' questions, with at least ' + st.need +
        ' right at your first try (80%), and passed the Quick check.'] : ['This station is homework.', 'It is done when you have answered every question and at least ' + st.need + ' of ' + n +
        ' were right at your first try (80%).'] };
    }
    if (st.state === 'round' && st.q === 'last') {
      return { kind: 'partly', text: ['Your answers are enough: ' + (st.f == null ? st.need : st.f) + ' of ' + n + ' right at the first try.', 'Now pass the Quick check to finish this station.'] };
    }
    if (st.state === 'round') {
      return { kind: 'partly', text: ['Round ' + nxt + ': you have answered ' + (st.tried || 0) + ' of ' + n + ' questions' + (st.q ? ' (not counting the Quick check).' : '.'), 'Answer every question to finish the round.',
        'You need ' + st.need + ' of ' + n + ' right at the first try.'].concat(qk) };
    }
    if (!st.used) {
      return { kind: 'none', text: ['Your teacher set this station as homework after you answered these questions.',
        'Press "Start this station again" below: that is round 1.'] };
    }
    if (st.help) out.push('You have used ' + st.used + ' rounds.', 'Ask your teacher for help: your teacher can see this.');
    else out.push(last(st.used), 'You need ' + st.need + '.', 'This station is not done yet.');
    if (!(st.opens > now)) out.push('Round ' + nxt + ' is open.');
    out = out.concat(qk);
    return { kind: 'partly', text: out, steps: steps(st, now) };
  }

  /* This lab's part of the answer: each homework with the stations it sets HERE. Anything
     that is not the right shape is left out, never trusted. */
  function forLab(list, labId) {
    var out = [];
    (Array.isArray(list) ? list : []).forEach(function (hw) {
      if (!hw || typeof hw !== 'object') return;
      var st = (Array.isArray(hw.stations) ? hw.stations : []).filter(function (s) {
        return s && typeof s === 'object' && s.lab === labId && s.id;
      }).map(function (s) {
        var o = { id: String(s.id), name: String(s.name || s.id),
                  done: Math.max(0, +s.done || 0), total: Math.max(0, +s.total || 0) };
        /* the rule of 4 Dec 2026: where its rounds stand, and what a round that ends now would open */
        var v = s.r80;
        if (v && typeof v === 'object' && /^(done|again|round|none)$/.test(String(v.v))) {
          o.r80 = { v: String(v.v), used: Math.max(0, +v.used || 0), opens: Math.max(0, +v.opens || 0), go: Math.max(0, +v.go || 0),
                    full: !!v.full, f: v.f == null ? null : Math.max(0, +v.f || 0), need: Math.max(0, +v.need || 0), help: !!v.help };
          /* §qk: the places of the station's Quick checks, and where they stand */
          if (Array.isArray(v.g) && v.g.length && v.g.every(function (x) { return x === Math.floor(x) && x >= 0; })) {
            o.r80.g = v.g.slice(); o.r80.q = /^(done|last|todo)$/.test(String(v.q)) ? String(v.q) : 'todo';
          }
          o.nx = Math.max(0, +hw.nx || 0); o.rounds = Math.max(1, +hw.rounds || ROUNDS);
        }
        return o;
      });
      if (st.length) out.push({ id: String(hw.id || ''), title: String(hw.title || ''), due: String(hw.due || ''),
                                overdue: !!hw.overdue, rule: hw.rule === 'r80' ? 'r80' : '', stations: st });
    });
    return out;
  }

  /* One station: the spreadsheet's count or this page's best ever, whichever is larger, out of
     the published total (the teacher's), or the page's own when none came. */
  function merge(server, local) {
    var total = (server && +server.total) || (local && +local.total) || 0;
    var done = Math.max((server && +server.done) || 0, (local && +local.done) || 0);
    if (total) done = Math.min(done, total);
    return { done: done, total: total, state: stateOf(done, total) };
  }

  /* ---------- what this page holds ---------- */
  var cfg = null, list = [], owner = '';

  function call(fn, a) { try { return fn ? fn(a) : null; } catch (e) { return null; } }
  /* A station set by two homework is read from the one still to do: under the rule and not done first, then under the
     rule, then the first that names it. */
  function station(id) {
    var best = null, rank = -1;
    for (var i = 0; i < list.length; i++)
      for (var j = 0; j < list[i].stations.length; j++) {
        var s = list[i].stations[j];
        if (s.id !== id) continue;
        var r = s.r80 ? (s.r80.v === 'done' ? 1 : 2) : 0;
        if (r > rank) { best = s; rank = r; }
      }
    return best;
  }
  /* (a round's end is noted the first time this page sees every question in it tried, so the next round's opening is
     counted from that moment, not from whenever the page is next painted) */
  var ended80 = {};
  function standing(s, now) {
    if (!s || !s.r80) return null;
    now = now || Date.now();
    var loc = cfg ? call(cfg.round, s.id) : null, at = now;
    if (loc && read(loc.l, s.total, s.r80.g).full) { var k = s.id + '@' + loc.go; at = ended80[k] || (ended80[k] = now); }
    return stand(s, loc, at);
  }
  /* one station as the row and the note show it: under the rule from where its rounds stand; else by the count */
  function shown(s, local) {
    var st = standing(s);
    if (!st) return merge(s, local);
    var total = +s.total || 0, m = merge(s, null);
    /* its number: all its questions once it has passed; until then the most right at the first try, never all */
    var done = st.state === 'done' ? total : Math.min(Math.max(0, total - 1), Math.max(m.done, st.f || 0));
    return { done: done, total: total, state: colourOf(st), r80: st };
  }
  /* each homework station here, as it stands now: [{ id, name, done, total, state, r80 }] in the order set */
  function stations() {
    var out = [], seen = {};
    list.forEach(function (hw) {
      hw.stations.forEach(function (s0) {
        if (seen[s0.id]) return; seen[s0.id] = 1;
        var s = station(s0.id), m = shown(s, cfg ? call(cfg.score, s.id) : null);
        out.push({ id: s.id, name: (cfg && call(cfg.name, s.id)) || s.name, done: m.done, total: m.total, state: m.state, r80: m.r80 || null });
      });
    });
    return out;
  }

  var hooked = false;
  function init(o) {
    cfg = o || null;
    css();
    /* signed out, or another account signed in (here or in another tab of the site): that pupil's homework goes */
    if (!hooked && global.SignIn && typeof global.SignIn.on === 'function') {
      hooked = true;
      global.SignIn.on(function (v) { if (!v || (owner && v.email !== owner)) clear(); });
    }
  }

  /* the `progress` answer's homework (null or missing: nothing), for the account signed in */
  function take(hw, email) {
    list = cfg ? forLab(hw, cfg.lab) : [];
    owner = list.length ? String(email || '') : '';
    if (cfg) call(cfg.repaint);
    redraw();
    if (list.length) popup(false);
  }
  function clear() {
    if (!list.length) return;
    list = []; owner = ''; ended80 = {}; full80 = {};
    closePopup(); closeTell();
    if (cfg) call(cfg.repaint);
    redraw();
  }
  /* one station button on the lab's row: coloured if it is homework, and said for a screen reader */
  function mark(el, id, done, total) {
    if (!el || !el.classList) return;
    el.classList.remove('hw', 'hw--none', 'hw--partly', 'hw--done');
    var s = station(id);
    if (!s) return;
    var m = shown(s, { done: done, total: total });
    var w = m.r80 ? words(m.r80, Date.now()) : WORDS[m.state];
    el.classList.add('hw', 'hw--' + m.state);
    if (el.ownerDocument) {
      var sr = el.ownerDocument.createElement('span');
      sr.className = 'hw__sr';
      sr.textContent = ' (homework: ' + w + ')';
      el.appendChild(sr);
    }
    /* a button named by aria-label is read by its label only, never by the words inside it: the homework goes into the label
       too (10 Dec 2026; the row's buttons carry one since their counts) */
    if (el.getAttribute && el.getAttribute('aria-label') && el.getAttribute('aria-label').indexOf('· Homework:') < 0)
      el.setAttribute('aria-label', el.getAttribute('aria-label') + ' · Homework: ' + w);
    if (el.title) el.title += ' · Homework: ' + w;
  }

  /* ---------- the end of the Practise tab, and "Start this station again" (the rule of 4 Dec 2026) ---------- */
  var box80 = null, guard80 = null, full80 = {}, timer80 = null;
  /* The lab's own green pop-up "Station complete" stays quiet for a homework station under the rule that has not passed
     (every question right is not "complete" for the homework: the box says where it stands), and while the round's own
     message is on the page. */
  function quiet(id) {
    if (tellBox) return true;
    var s = station(id), st = s && s.r80 ? standing(s) : null;
    return !!(st && st.state !== 'done');
  }
  /* ---------- a message in a box of its own ----------
     Daniel, 4 Dec 2026, of the lab's green pop-up saying a homework station "cannot start again yet. Open its Practise tab
     to see why": "why do they need to open the Practise tab … why they cannot be informed there … in green is very hard to
     really differentiate from any of the other kind of buttons". So nothing about homework is said in the lab's pop-up: a
     message is a white box in the middle of the page, in the homework's own colours (red, orange, green), it says the
     whole reason where the pupil is, and one press closes it. Built from text only (never innerHTML). */
  var tellBox = null, tellBefore = null;
  function closeTell() {
    if (!tellBox) return;
    if (tellBox.parentNode) tellBox.parentNode.removeChild(tellBox);
    tellBox = null;
    document.removeEventListener('keydown', onTellKey, true);
    if (tellBefore && tellBefore.focus) { try { tellBefore.focus(); } catch (e) {} }
    tellBefore = null;
  }
  function onTellKey(e) { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); closeTell(); } }
  function el(tag, cls, text) { var x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; }
  /* o: { kind done|partly|none, kicker, title, score: [big, rest, small] | null, lines: [..], listTitle, list: [[name or
     label, sentence]], foot } */
  function tell(o) {
    if (typeof document === 'undefined' || !document.body) return false;
    closeTell(); closePopup();
    var wrap = el('div', 'modal hwpop hwtell hwtell--' + o.kind), boxEl = el('div', 'modal__box modal__box--sm');
    wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true'); wrap.setAttribute('aria-labelledby', 'hwtellT');
    boxEl.appendChild(el('p', 'hwtell__k', o.kicker));
    var h = el('h2', '', o.title); h.id = 'hwtellT'; boxEl.appendChild(h);
    if (o.score) {
      var sc = el('p', 'hwtell__score');
      sc.appendChild(el('b', '', o.score[0])); sc.appendChild(el('span', 'hwtell__of', o.score[1]));
      if (o.score[2]) sc.appendChild(el('span', 'hwtell__need', o.score[2]));
      boxEl.appendChild(sc);
    }
    (o.lines || []).forEach(function (t, i) { boxEl.appendChild(el('p', 'hwtell__p' + (i ? '' : ' hwtell__p--first'), t)); });
    if (o.listTitle) boxEl.appendChild(el('p', 'hwtell__h', o.listTitle));
    if (o.list && o.list.length) {
      var ul = el('ul', 'hwtell__list');
      o.list.forEach(function (r) { var li = el('li'); li.appendChild(el('b', '', r[0])); li.appendChild(document.createTextNode(' ')); li.appendChild(el('span', '', r[1])); ul.appendChild(li); });
      boxEl.appendChild(ul);
    }
    if (o.foot) boxEl.appendChild(el('p', 'hwtell__foot', o.foot));
    var row = el('div', 'dlgrow'), okb = el('button', 'btn', 'OK'); okb.type = 'button'; row.appendChild(okb); boxEl.appendChild(row);
    wrap.appendChild(boxEl);
    wrap.addEventListener('click', function (e) { if (e.target === wrap || e.target === okb) closeTell(); });
    tellBefore = document.activeElement;
    tellBox = wrap;
    document.body.appendChild(wrap);
    document.addEventListener('keydown', onTellKey, true);
    if (okb.focus) okb.focus();
    return true;
  }
  /* The result of a round, the moment its last question is checked: what was right at the first try, whether the station
     is done, and when the next round opens. `st` is where the station stands now (stand), `name` the station's name. */
  function roundSays(st, name, now) {
    var done = st.state === 'done', k = done ? st.used + 1 : st.used, lines = [];
    /* §qk: the other questions are enough, and the Quick check is left (the round stays open for it) */
    if (!done && st.q === 'last') return { listTitle: '', list: [], kind: 'partly', kicker: 'Your homework · ' + name, title: 'Your answers are enough',
      score: [String(st.f == null ? st.need : st.f), 'of ' + st.n + ' right at the first try', ''], lines: ['Now pass the Quick check to finish this station.'] };
    if (done) lines.push('This station is done for your homework.');
    else {
      lines.push(st.help ? 'You have used ' + st.used + ' rounds. Ask your teacher for help: your teacher can see this.' : 'This station is not done yet.');
    }
    return { listTitle: done ? '' : 'What to do', list: done ? [] : steps(st, now), kind: done ? 'done' : 'partly', kicker: 'Your homework · ' + name, title: 'Round ' + k + ' is finished',
             score: [String(st.f == null ? 0 : st.f), 'of ' + st.n + ' right at the first try', done ? '' : 'You need ' + st.need + '.'], lines: lines };
  }
  /* Reset pressed while homework stations are held: which ones, and why each, said here (`started`: how many other
     stations did start again). Returns whether the message is showing. */
  function told(ids, started) {
    var now = Date.now(), list = [];
    (ids || []).forEach(function (id) {
      var s = station(id), why = s && s.r80 ? whyOf(standing(s, now), now) : '';
      if (why) list.push([(cfg && call(cfg.name, id)) || (s && s.name) || id, why]);
    });
    if (!list.length) return false;
    return tell({ kind: 'partly', kicker: 'Your homework',
      title: list.length === 1 ? 'This homework station did not start again' : 'These homework stations did not start again',
      list: list, foot: started > 0 ? (started === 1 ? 'The other station started again.' : 'The other ' + started + ' stations started again.') : '' });
  }

  /* `hold(id)`: why this station cannot start again now, in words, or '' */
  function hold(id) { var s = station(id); return s && s.r80 ? holdOf(standing(s), Date.now()) : ''; }
  function paintBox() {
    if (!box80 || !box80.el) return;
    var s = station(box80.id), st = standing(s), el = box80.el;
    if (!st) { el.hidden = true; el.textContent = ''; return; }
    var y = say(st, Date.now());
    el.hidden = false;
    el.className = 'hwsum hwsum--' + y.kind;
    el.textContent = '';
    var t = document.createElement('span'); t.className = 'hwsum__t'; t.textContent = 'Your homework';
    el.appendChild(t);
    el.appendChild(document.createTextNode(' '));          /* read aloud as two things, not "homeworkRound" */
    y.text.forEach(function (x, i) { var p = document.createElement('span'); p.className = 'hwsum__s' + (i ? '' : ' hwsum__s--first'); p.textContent = x + ' '; el.appendChild(p); });
    (y.steps || []).forEach(function (x) {
      var p = document.createElement('span'), b = document.createElement('b');
      p.className = 'hwsum__step'; b.textContent = x[0] + ': ';
      p.appendChild(b); p.appendChild(document.createTextNode(x[1] + ' ')); el.appendChild(p);
    });
  }
  function paintGuard() {
    if (!guard80 || !guard80.btn) return;
    var why = hold(guard80.id), b = guard80.btn;
    b.disabled = !!why;
    if (why) b.setAttribute('aria-describedby', 'hwheld'); else b.removeAttribute('aria-describedby');
    guard80.note.textContent = why;
    guard80.note.hidden = !why;
  }
  /* a page left open until the next round opens: the box and the button change at that moment */
  function arm() {
    if (timer80) { clearTimeout(timer80); timer80 = null; }
    var now = Date.now(), at = 0;
    [box80, guard80].forEach(function (x) { var st = x ? standing(station(x.id), now) : null; if (st && st.state === 'again' && st.opens > now && (!at || st.opens < at)) at = st.opens; });
    if (at && at - now < 2e9) timer80 = setTimeout(function () { timer80 = null; redraw(); if (cfg) call(cfg.repaint); }, at - now + 1000);
  }
  function redraw() { if (typeof document === 'undefined') return; paintBox(); paintGuard(); arm(); }
  /* the box at the top of a station's Practise tab, or null when the station is not homework under the rule */
  function summary(id) {
    box80 = null;
    var s = station(id);
    if (!s || !s.r80 || typeof document === 'undefined') return null;
    var el = document.createElement('div');
    el.setAttribute('role', 'status');
    box80 = { el: el, id: id };
    paintBox(); arm();
    return el;
  }
  /* "Start this station again", held with its reason beside it while the rule holds it */
  function guard(btn, id) {
    guard80 = null;
    if (!btn || !btn.parentNode || typeof document === 'undefined') return;
    var note = document.createElement('span');
    note.className = 'hwheld'; note.id = 'hwheld'; note.hidden = true;
    btn.parentNode.insertBefore(note, btn.nextSibling);
    guard80 = { btn: btn, note: note, id: id };
    paintGuard(); arm();
  }
  /* after a Check at station `id`: the box and the button as they stand now. The moment a round's last question is
     answered the work is sent, so the labs script's clock notes the round's end at once, and the round's result is said
     in a message of its own (roundSays), wherever on the page the pupil is. */
  function refresh(id) {
    var s = station(id);
    if (!s || !s.r80) return;
    var g = s.r80.g || null, loc = cfg ? call(cfg.round, id) : null, r = loc ? read(loc.l, s.total, g) : null, key = id + '@' + (loc ? loc.go : 0);
    /* a round ends when its questions are all tried; §qk: a round whose other questions pass is told again when its Quick
       check is passed, because that is when the station is done */
    var f = !!(r && r.full), q = !!(g && r && r.pass && r.g);
    var ended = (f && !full80[key]) || (q && !full80[key + ':q']);
    if (f) full80[key] = 1;
    if (q) full80[key + ':q'] = 1;
    if (ended && cfg) call(cfg.save);
    redraw();
    if (ended) { var st = standing(s); if (st && st.mine) tell(roundSays(st, (cfg && call(cfg.name, id)) || s.name, Date.now())); }
  }

  /* ---------- once a day, per lab and account ---------- */
  function today(now) {
    var d = now ? new Date(now) : new Date();
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function seenKey() { return (cfg && cfg.lab ? cfg.lab : 'lab') + '.hwSeen'; }
  function seenToday(now) {
    try { return global.localStorage.getItem(seenKey()) === today(now) + ' ' + owner; } catch (e) { return false; }
  }
  function markSeen(now) {
    try { global.localStorage.setItem(seenKey(), today(now) + ' ' + owner); } catch (e) {}
  }

  /* ---------- the note ---------- */
  var box = null, before = null;
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function dot(state) { return '<i class="hwdot hwdot--' + state + '" aria-hidden="true"></i>'; }
  function closePopup() {
    if (!box) return;
    if (box.parentNode) box.parentNode.removeChild(box);
    box = null;
    document.removeEventListener('keydown', onKey, true);
    if (before && before.focus) { try { before.focus(); } catch (e) {} }
    before = null;
  }
  function onKey(e) { if (e.key === 'Escape') { e.preventDefault(); closePopup(); } }
  /* Shows the note when something here is still to do and it has not been shown today (force: show it anyway).
     Returns whether it is showing. */
  function popup(force) {
    if (!cfg || !list.length || typeof document === 'undefined' || !document.body) return false;
    var now = stations(), state = {}, todo = [];
    now.forEach(function (s) { state[s.id] = s; });
    if (!now.some(function (s) { return s.state !== 'done'; })) return false;
    if (!force && seenToday()) return false;
    markSeen();
    closePopup();
    var html = '', rule = false, nowMs = Date.now();
    list.forEach(function (hw) {
      var left = hw.stations.filter(function (s) { return state[s.id] && state[s.id].state !== 'done'; });
      if (!left.length) return;
      if (hw.rule) rule = true;
      html += '<p class="hwpop__hw"><b>' + esc(hw.title || 'Homework') + '</b>' +
              (hw.due ? ' · ' + (hw.overdue ? 'it was due ' : 'due ') + esc(hw.due) : '') + '</p><ul class="hwpop__list">';
      left.forEach(function (s) {
        var x = state[s.id];
        todo.push(s.id);
        html += '<li><button type="button" class="hwpop__st" data-hwgo="' + esc(s.id) + '">' + dot(x.state) +
                '<span>' + esc(x.name) + '</span><small>' + (x.r80 ? esc(words(x.r80, nowMs)) : WORDS[x.state] +
                (x.state === 'partly' ? ': ' + x.done + ' of ' + x.total : '')) + '</small></button></li>';
      });
      html += '</ul>';
    });
    box = document.createElement('div');
    box.className = 'modal hwpop';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-labelledby', 'hwpopT');
    box.innerHTML = '<div class="modal__box modal__box--sm">' +
      '<h2 id="hwpopT">You have homework in this lab</h2>' +
      /* the rule, said before they start (Daniel, 4 Dec 2026), in the words of the Classroom post */
      (rule ? '<p class="hwpop__rule">A station is done when you have answered every question and at least 80% of your answers were right at your ' +
        'first try. If your score is under 80%, do another round: a new round opens at 06:00 on the next day. You have three rounds.</p>' : '') +
      '<p class="hwpop__lead">Still to do:</p>' + html +
      /* a key gives each dot its words, never colour words (10 Dec 2026, colour-blind pupils); with the switch "✓ ~ ✗ for colour
         blindness" on, each dot carries ✗ ~ ✓ (labs-shared/marks/marks.js) */
      '<p class="hwpop__key">In the row of stations, your homework is marked: ' + dot('none') + ' not started; ' +
        dot('partly') + ' ' + (rule ? 'not done yet' : 'part done') + '; ' + dot('done') + ' done.</p>' +
      '<div class="dlgrow"><button type="button" class="btn" id="hwpopOk">OK</button></div></div>';
    box.addEventListener('click', function (e) {
      var go = e.target && e.target.closest ? e.target.closest('[data-hwgo]') : null;
      if (go) { var id = go.getAttribute('data-hwgo'); closePopup(); if (cfg) call(cfg.open, id); return; }
      if (e.target === box || (e.target && e.target.id === 'hwpopOk')) closePopup();
    });
    before = document.activeElement;
    document.body.appendChild(box);
    document.addEventListener('keydown', onKey, true);
    var ok = document.getElementById('hwpopOk');
    if (ok && ok.focus) ok.focus();
    return todo.length > 0;
  }

  /* ---------- how it looks: one small style block, the same in every lab ----------
     Every colour is one of the lab's theme tokens (--card, --ink, --grey, --bad, --amber, --ok and their tints), so the
     dark version of a lab paints the note and the row dark too (20 Nov 2026: the note's buttons were white with the dark
     version's pale words on them; tools/panel-contrast.mjs keeps it). A fallback after a comma is for a token a lab
     may not have (--accent: the bright-only labs call their green --green; --on-ink: words on a coloured fill). */
  function css() {
    if (typeof document === 'undefined' || !document.head || document.getElementById('hw-style')) return;
    var st = document.createElement('style');
    st.id = 'hw-style';
    st.textContent =
      '.rstep.hw--none{border-color:var(--bad);background:var(--bad-tint);box-shadow:inset 0 0 0 1px var(--bad)}' +
      '.rstep.hw--partly{border-color:var(--amber);background:var(--amber-tint);box-shadow:inset 0 0 0 1px var(--amber)}' +
      '.rstep.hw--done{border-color:var(--ok);background:var(--ok-tint);box-shadow:inset 0 0 0 1px var(--ok)}' +
      '.rstep.hw[aria-current="true"]{background:var(--accent,var(--green));color:var(--on-ink,#fff)}' +
      '.rstep.hw--none .rstep__n{background:var(--bad);color:var(--on-ink,#fff)}' +
      '.rstep.hw--partly .rstep__n{background:var(--amber);color:var(--on-ink,#fff)}' +
      '.rstep.hw--done .rstep__n{background:var(--ok);color:var(--on-ink,#fff)}' +
      '.hw__sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}' +
      '.hwdot{display:inline-block;width:12px;height:12px;border-radius:50%;flex:none;vertical-align:-1px}' +
      '.hwdot--none{background:var(--bad)}.hwdot--partly{background:var(--amber)}.hwdot--done{background:var(--ok)}' +
      '.hwpop__lead{margin:8px 0 0;font-size:15px}' +
      '.hwpop__hw{margin:12px 0 4px;font-size:14.5px}' +
      '.hwpop__list{list-style:none;padding:0;margin:4px 0 6px}' +
      '.hwpop__list li{margin:0 0 5px}' +
      '.hwpop__st{display:flex;align-items:center;gap:9px;width:100%;text-align:left;border:1px solid var(--edge);' +
        'background:var(--card);border-radius:10px;padding:9px 12px;font:inherit;font-size:14.5px;color:var(--ink);cursor:pointer}' +
      '.hwpop__st:hover,.hwpop__st:focus-visible{border-color:var(--accent,var(--green))}' +
      '.hwpop__st small{margin-left:auto;color:var(--grey);font-size:12.5px;white-space:nowrap;padding-left:8px}' +
      '.hwpop__key{font-size:13px;line-height:1.7;color:var(--grey);margin:12px 0 0}' +
      /* the rule of 4 Dec 2026: its line in the note, the box at the end of Practise, the reason beside a held button */
      '.hwpop__rule{font-size:14px;line-height:1.5;color:var(--ink);margin:10px 0 0}' +
      '.hwsum{margin:4px 0 14px;padding:12px 14px;border:1px solid var(--edge);border-left:5px solid var(--amber);border-radius:10px;' +
        'background:var(--card);color:var(--ink);font-size:15px;line-height:1.55}' +
      '.hwsum--done{border-left-color:var(--ok)}.hwsum--none{border-left-color:var(--bad)}' +
      '.hwsum__t{display:block;font-size:12.5px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:var(--grey);margin-bottom:3px}' +
      '.hwsum__s--first{font-weight:700}' +
      '.hwsum__step{display:block;margin-top:7px}' +
      '.hwheld{font-size:13.5px;line-height:1.4;color:var(--grey)}' +
      /* a message in a box of its own: a band in the homework's colour, the score large, each fact on its own line */
      '.hwtell .modal__box{border-top:6px solid var(--amber)}' +
      '.hwtell--done .modal__box{border-top-color:var(--ok)}.hwtell--none .modal__box{border-top-color:var(--bad)}' +
      '.hwtell h2{color:var(--ink)}' +
      '.hwtell__k{margin:0 0 4px;font-size:12.5px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:var(--grey)}' +
      '.hwtell__score{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 9px;margin:14px 0 4px;padding:12px 14px;border-radius:10px;' +
        'background:var(--amber-tint);color:var(--ink)}' +
      '.hwtell--done .hwtell__score{background:var(--ok-tint)}' +
      '.hwtell__score b{font-size:34px;line-height:1;font-weight:800}' +
      '.hwtell__of{font-size:16px;font-weight:600}' +
      '.hwtell__need{flex-basis:100%;font-size:14.5px}' +
      '.hwtell__p{margin:10px 0 0;font-size:15.5px;line-height:1.5;color:var(--ink)}' +
      '.hwtell__p--first{font-weight:700}' +
      '.hwtell__h{margin:16px 0 0;font-size:12.5px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:var(--grey)}' +
      '.hwtell__h + .hwtell__list{margin-top:6px}' +
      '.hwtell .hwtell__list{list-style:none;margin:14px 0 0;padding:0}' +
      '.hwtell .hwtell__list li{margin:0 0 8px;padding:10px 12px;border:1px solid var(--edge);border-left:5px solid var(--amber);border-radius:10px;' +
        'background:var(--card);font-size:15px;line-height:1.45;color:var(--ink)}' +
      '.hwtell__list b{display:block}' +
      '.hwtell__foot{margin:12px 0 0;font-size:14.5px;color:var(--grey)}';
    document.head.appendChild(st);
  }

  global.LabHomework = {
    WORDS: WORDS, stateOf: stateOf, forLab: forLab, merge: merge,
    init: init, take: take, clear: clear, mark: mark, stations: stations, popup: popup,
    /* the rule of 4 Dec 2026 */
    need: need, read: read, stand: stand, say: say, steps: steps, holdOf: holdOf, nextOpen: nextOpen,
    summary: summary, guard: guard, hold: hold, refresh: refresh, quiet: quiet, told: told,
    whyOf: whyOf, roundSays: roundSays,
    /* for the unit tests */
    _seenToday: seenToday, _markSeen: markSeen, _today: today
  };
})(typeof window !== 'undefined' ? window : this);
