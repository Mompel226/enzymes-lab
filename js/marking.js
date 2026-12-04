/* ============================================================
   marking.js — marks answers without holding them. SHARED: the copy in
   labs-shared/engine/ is the source; each lab's build copies it in.

   Each question ships a salted SHA-256 hash of its correct answer. Types: blank, mcq,
   order, match, sort, drag, ph, grid, hotspot.
   We hash what the student did and compare. A wrong answer can be
   reported as wrong; a right answer cannot be read out of the file.

   The answers themselves are not in the site at all — there is no mode
   that shows them, so nothing here can produce one. A student is told
   which parts are wrong and works out the rest.

   The canonical forms below must stay byte-identical to tools/build.mjs.
   ============================================================ */
(function (global) {
  'use strict';

  var enc = new TextEncoder();

  function hex(buf) {
    var b = new Uint8Array(buf), s = '';
    for (var i = 0; i < b.length; i++) s += b[i].toString(16).padStart(2, '0');
    return s;
  }
  function norm(s) {
    return String(s == null ? '' : s).toLowerCase().trim()
      .replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
      .replace(/\s+/g, ' ').replace(/[.,;:!?]+$/, '').replace(/^(the|a|an)\s+/, '');
  }
  /* §gap-forms (4 Dec 2026; labs-shared/engine/gap-forms.mjs says why, and makes the same texts at build time).
     squash: hyphens and spaces between two letters do not count ("semi-permeable" = "semipermeable").
     soundKey: how a word sounds, roughly (its consonants in order, a V where vowels stand); '' = too short to judge.
     Both MUST give exactly what the functions of the same names in gap-forms.mjs give (the marking gate checks). */
  var SEP = /([a-zà-öø-ÿµ])[\s\-\u2010\u2011\u2013]+(?=[a-zà-öø-ÿµ])/g;
  function squash(s) { return String(s == null ? '' : s).replace(SEP, '$1'); }
  function soundKey(s) {
    var w = String(s == null ? '' : s).replace(/[^a-z]/g, '');
    if (w.length < 6) return '';
    w = w.replace(/ae|oe/g, 'e').replace(/ph/g, 'f').replace(/ck/g, 'k').replace(/[cq]/g, 'k').replace(/z/g, 's').replace(/y/g, 'i');
    w = w.charAt(0) + w.slice(1).replace(/h/g, '');
    w = w.replace(/[aeiou]+/g, 'V').replace(/([^V])\1+/g, '$1');
    return w.replace(/V/g, '').length >= 3 ? w : '';
  }
  function H(parts) {
    var msg = (global.ANSWER_SALT || '') + '|' + parts.join('|');
    return crypto.subtle.digest('SHA-256', enc.encode(msg)).then(function (d) {
      return hex(d).slice(0, 32);
    });
  }
  /* `anyOrder` on a drag or an order question (7 Oct 2026, Daniel: pupils were marked wrong for
     "water + carbon dioxide"): groups of positions, counted from 0, whose contents may come in any
     order: the two reactants of an equation, or two steps that happen at the same time. Inside each
     group the answers are put in one fixed order before hashing, so every order of the group gives
     the same hash, and an answer moved out of its group still does not. Must stay byte-identical to
     settle() in every lab's tools/build.mjs. */
  function settle(list, groups) {
    var r = list.slice();
    (groups || []).forEach(function (g) {
      var vals = g.map(function (j) { return r[j]; }).sort();
      g.slice().sort(function (x, y) { return x - y; }).forEach(function (j, k) { r[j] = vals[k]; });
    });
    return r;
  }

  /* ---------- canonical response for each type ---------- */
  function canon(a, id, r) {
    switch (a.type) {
      case 'mcq':   return H([id, 'mcq', r.slice().sort(function (x, y) { return x - y; }).join(',')]);
      case 'order': return H([id, 'order', settle(r, a.anyOrder).join('~')]);
      case 'match': return H([id, 'match', r.map(function (p) { return p.join('-'); }).sort().join(',')]);
      case 'sort':  return H([id, 'sort', r.map(function (p) { return norm(p[0]) + '=' + p[1]; }).sort().join(',')]);
      case 'drag':  return H([id, 'drag', settle(r.map(norm), a.anyOrder).map(function (t, j) { return j + '=' + t; }).join(',')]);
      /* The slider moves in half units, and an optimum like amylase's 6.8 does
         not sit on that grid. Snap before hashing so marking never depends on
         how the value happened to arrive. */
      case 'ph':    return H([id, 'ph', (Math.round(Number(r) * 2) / 2).toFixed(1)]);
      /* hotspots on a picture: the response is the ids of the regions clicked */
      case 'hotspot': return H([id, 'hotspot', r.slice().sort().join(',')]);
    }
    return Promise.resolve('');
  }

  /* Returns {correct, score, total, gaps?} — never the answer itself. */
  function check(a, id, response) {
    if (a.type === 'blank') {
      var keys = Object.keys(a.k);
      var groups = a.anyOrder || [];
      function groupIx(k) {
        for (var i = 0; i < groups.length; i++) if (groups[i].indexOf(k) >= 0) return i;
        return -1;
      }
      /* A gap's accepted words are hashed under a label, and the label normally carries the gap
         number — which is exactly what has to change for a list. Gaps grouped by `anyOrder` are
         hashed under the GROUP's label for each item instead, so a word typed in one gap can be
         tested against another gap's words. Without this a "different order" answer could never
         match anything. The labels here must stay byte-identical to tools/build.mjs. */
      var jobs = [];
      keys.forEach(function (g) {
        var gi = groupIx(g);
        if (gi < 0) { jobs.push({ g: g, m: null, label: 'g' + g }); return; }
        groups[gi].forEach(function (m) { jobs.push({ g: g, m: m, label: 'grp' + gi + ':' + m }); });
      });

      /* §gap-forms: each answer is tried as typed and with the hyphens and spaces between its letters taken out. A gap
         that is not one of a list is also tried as "right idea, wrong form": another ending of the word (in k as
         "f:" + fingerprint) or its sound (as "s:" + fingerprint). Such a gap counts as right, and `near` tells the page
         which kind, so it can ask the pupil to put the word right. A lab built before §gap-forms has none of these in
         its k, and marks exactly as it did. */
      return Promise.all(jobs.map(function (j) {
        var t = norm(response[j.g]), q = squash(t), want = [H([id, j.label, t]), q !== t ? H([id, j.label, q]) : null];
        if (j.m === null) {
          var sk = soundKey(q);
          want.push(q ? H([id, j.label + '~f', q]) : null);
          want.push(sk ? H([id, j.label + '~s', sk]) : null);
        }
        return Promise.all(want);
      })).then(function (hs) {
        var gaps = {}, fits = {}, near = {};
        jobs.forEach(function (j, i) {
          var list = (j.m === null ? a.k[j.g] : a.k[j.m]) || [], h = hs[i];
          var hit = list.indexOf(h[0]) >= 0 || (!!h[1] && list.indexOf(h[1]) >= 0);
          if (j.m === null) {
            if (!hit && h[2] && list.indexOf('f:' + h[2]) >= 0) { hit = true; near[j.g] = 'form'; }
            if (!hit && h[3] && list.indexOf('s:' + h[3]) >= 0) { hit = true; near[j.g] = 'spell'; }
            gaps[j.g] = hit; return;
          }
          (fits[j.g] = fits[j.g] || {})[j.m] = hit;
        });

        /* Marking a list is a matching, not a lookup: every gap in the group must be paired with
           a DIFFERENT item of the list. That distinction is the whole point. Looking each gap up
           on its own would accept "fats" and "lipids" as two separate items; the matching pairs
           one of them with lipids, finds nothing left for the other, and marks that one wrong —
           without the page ever learning what either word was. */
        groups.forEach(function (group) {
          var can = {};
          group.forEach(function (g) {
            can[g] = group.filter(function (m) { return (fits[g] || {})[m]; });
          });
          var heldBy = {};
          function pair(g, tried) {
            for (var i = 0; i < can[g].length; i++) {
              var m = can[g][i];
              if (tried[m]) continue;
              tried[m] = 1;
              /* the item is free, or the gap holding it can move along to another item */
              if (heldBy[m] === undefined || pair(heldBy[m], tried)) { heldBy[m] = g; return true; }
            }
            return false;
          }
          group.forEach(function (g) { gaps[g] = pair(g, {}); });
        });

        var right = keys.filter(function (g) { return gaps[g]; }).length;
        var out = { correct: right === keys.length, score: right, total: keys.length, gaps: gaps };
        if (Object.keys(near).length) out.near = near;         /* gap → 'form' | 'spell': right, and to be put right */
        return out;
      });
    }
    /* A grid of ticks is marked row by row, like the gaps of a cloze: the response is
       {row: [ticked column indexes]}, and each row's ticks are hashed against its own key,
       so a wrong row can be named without any row being corrected. */
    if (a.type === 'grid') {
      var rows = Object.keys(a.k);
      return Promise.all(rows.map(function (r) {
        var ticked = (response[r] || []).slice().sort(function (x, y) { return x - y; }).join(',');
        return H([id, 'grid', String(r), ticked]).then(function (h) { return h === a.k[r]; });
      })).then(function (oks) {
        var right = oks.filter(Boolean).length, gaps = {};
        rows.forEach(function (r, i) { gaps[r] = oks[i]; });
        return { correct: right === rows.length, score: right, total: rows.length, gaps: gaps };
      });
    }
    if (a.type === 'ph') {
      return canon(a, id, response).then(function (h) {
        var ok = a.k.indexOf(h) >= 0;
        return { correct: ok, score: ok ? 1 : 0, total: 1 };
      });
    }
    return canon(a, id, response).then(function (h) {
      var ok = h === a.k;
      return { correct: ok, score: ok ? 1 : 0, total: 1 };
    });
  }

  global.Marking = { check: check, norm: norm };
})(window);
