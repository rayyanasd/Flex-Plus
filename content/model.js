/* Flex+ model: pure functions for marks, grades and GPA. No DOM writes, no storage, so it can be tested in Node.
   Grading follows "NUCES Grading Policy wef Spring 2020":
   - the course percentage is rounded to the nearest integer before a grade is given;
   - absolute scheme: A+ >= 90, A 86, A- 82, B+ 78, B 74, B- 70, C+ 66, C 62, C- 58, D+ 54, D 50, else F;
   - relative scheme: the grade on the rounded Modified Class Average (MCA) is C+ below 50, B- for 50-64, B from 65.
     That grade spans MCA-2..MCA+2, every other grade spans 5 points from it. 50% always passes, 90% always earns an A,
     passing below 30% and an A below 65% need the HOD, so the table stops there (Table-1 of the policy).
   - SGPA/CGPA: credit-weighted averages of grade points; W, I, S and non-credit courses carry no points; a repeated
     course counts only its latest attempt. */
(function (root) {
  "use strict";
  const POINTS = { "A+": 4, A: 4, "A-": 3.67, "B+": 3.33, B: 3, "B-": 2.67, "C+": 2.33, C: 2, "C-": 1.67, "D+": 1.33, D: 1, F: 0, FA: 0 };
  const ORDER = ["D", "D+", "C-", "C", "C+", "B-", "B", "B+", "A-", "A", "A+"]; // ascending passing grades
  const ABSOLUTE = { "A+": 90, A: 86, "A-": 82, "B+": 78, B: 74, "B-": 70, "C+": 66, C: 62, "C-": 58, "D+": 54, D: 50 };
  const fin = (v) => typeof v === "number" && isFinite(v);
  const round2 = (v) => Math.round(v * 100) / 100;

  /* Start of each passing grade for a rounded MCA. Grades the policy drops (squeezed out by a clamp) are left out.
     o (all optional, for "what if" in the GPA tab): width (points per grade, policy 5), centre (grade at the MCA,
     policy C+/B-/B by MCA), limits (false drops the 30/50/65/90 clamps), round (false grades the unrounded percentage). */
  function relativeTable(mcaIn, o = {}) {
    const mca = o.round === false ? mcaIn : Math.round(mcaIn);
    const w = fin(o.width) && o.width >= 1 ? o.width : 5, lim = o.limits !== false;
    const g0 = ORDER.includes(o.centre) ? o.centre : mca < 50 ? "C+" : mca < 65 ? "B-" : "B";
    const i0 = ORDER.indexOf(g0), s = {}, lo = mca - Math.floor(w / 2);
    ORDER.slice(0, 10).forEach((g, i) => { s[g] = lo + w * (i - i0); });
    if (lim) s.A = Math.max(65, Math.min(90, s.A)); // 90% guarantees an A; an A below 65% needs the HOD
    s["A+"] = s.A + w;
    if (lim && s.D > 50) s.D = 50;                    // 50% guarantees a pass
    if (lim) for (const g of ORDER) if (s[g] < 30) s[g] = 30; // passing below 30% needs the HOD
    // A grade whose start is not below the next grade up has been squeezed out.
    const out = {}; let ceiling = Infinity;
    for (const g of ORDER.slice().reverse()) { if (s[g] < ceiling) { out[g] = s[g]; ceiling = s[g]; } }
    return out;
  }
  const absoluteTable = () => Object.assign({}, ABSOLUTE);
  function gradeFrom(table, pct, o = {}) {
    if (!fin(pct)) return null;
    const p = o.round === false ? pct : Math.round(pct);
    let best = "F", at = -Infinity;
    for (const [g, start] of Object.entries(table)) if (p >= start && start > at) { best = g; at = start; }
    return best;
  }
  const tableFor = (scheme, mca, o) => (scheme === "relative" && fin(mca) ? relativeTable(mca, o) : absoluteTable());
  const grade = (pct, scheme, mca, o) => gradeFrom(tableFor(scheme, mca, o), pct, o);
  // The next grade up and the rounded percentage it starts at.
  function nextGrade(pct, scheme, mca, o) {
    const t = tableFor(scheme, mca, o), p = Math.round(pct);
    const above = Object.entries(t).filter(([, s]) => s > p).sort((a, b) => a[1] - b[1]);
    return above.length ? { grade: above[0][0], at: above[0][1] } : null;
  }

  // Weights on Flex are stored to two decimals (13 quizzes of 5/13 show 0.38 each and add to 4.94 or 4.99).
  // A section whose weights add to within a rounding error of a whole (or half) number is snapped to it.
  function snapTotal(sum, n) {
    if (!fin(sum) || sum <= 0 || n < 2) return sum;
    const tol = Math.max(0.02, 0.011 * n);
    for (const step of [1, 0.5]) { const r = Math.round(sum / step) * step; if (r > 0 && Math.abs(r - sum) <= tol) return r; }
    return sum;
  }

  /* One section (Quiz, Assignment, Sessional-I ...): items {w, o, t, a, mn, mx}. o is NaN when Flex shows "-".
     missing: "auto" (a "-" after your last graded item in the section is pending: marks are probably not entered yet)
              "zero" (every "-" that the class has marks for counts as 0, which is how Flex's own total counts it). */
  function section(items, missing = "auto") {
    const rawW = items.reduce((s, x) => s + (fin(x.w) && x.w > 0 ? x.w : 0), 0);
    const wn = items.filter((x) => fin(x.w) && x.w > 0).length;
    const snapped = snapTotal(rawW, wn), k = rawW > 0 ? snapped / rawW : 1;
    const weighted = rawW > 0;
    let lastGraded = -1; items.forEach((x, i) => { if (fin(x.o)) lastGraded = i; });
    const r = { weighted, full: weighted ? snapped : 0, held: 0, earned: 0, cls: 0, min: 0, max: 0, clsHeld: 0, rawO: 0, rawT: 0, rawFull: 0, rawA: 0, rawClsT: 0, rawMin: 0, rawMax: 0,
      graded: 0, missed: 0, pending: 0, n: items.length, items: [] };
    items.forEach((x, i) => {
      const w = weighted ? (fin(x.w) ? x.w * k : 0) : 0, t = x.t, out = fin(t) && t > 0;
      const has = fin(x.o), classHas = fin(x.a);
      let state = has ? "graded" : classHas ? (missing === "zero" || i < lastGraded ? "missed" : "pending") : "none";
      r.items.push({ w, state });
      if (out) r.rawFull += t; // every listed item's total marks, graded or not: what the section is out of
      if (state === "none" || !out) return;
      if (classHas) { r.cls += (w * x.a) / t; r.clsHeld += w; r.rawA += x.a; r.rawClsT += t; if (fin(x.mn)) { r.min += (w * x.mn) / t; r.rawMin += x.mn; } if (fin(x.mx)) { r.max += (w * x.mx) / t; r.rawMax += x.mx; } }
      if (state === "pending") { r.pending++; return; }
      if (state === "missed") r.missed++; else r.graded++;
      r.held += w; r.rawT += t;
      if (has) { r.earned += (w * x.o) / t; r.rawO += x.o; }
    });
    return r;
  }

  /* Course: {cats: [{name, items}]}. Percentages are of what has been graded so far (your held weight).
     Sections with weights add up in weight units (the course is out of 100); a course with no weights uses raw marks. */
  function course(c, missing = "auto") {
    const cats = (c.cats || []).map((k) => Object.assign({ name: k.name }, section(k.items || [], missing)));
    const weighted = cats.some((k) => k.weighted);
    const sum = (f) => cats.reduce((s, k) => s + (weighted ? (k.weighted ? f(k) : 0) : f(k)), 0);
    const held = weighted ? sum((k) => k.held) : sum((k) => k.rawT);
    const earned = weighted ? sum((k) => k.earned) : sum((k) => k.rawO);
    const clsHeld = weighted ? sum((k) => k.clsHeld) : sum((k) => k.rawClsT);
    const cls = weighted ? sum((k) => k.cls) : sum((k) => k.rawA);
    const out = {
      code: c.code, name: c.name, section: c.section || "", weighted, cats,
      held: round2(held), earned, clsEarned: cls, clsHeld,
      full: weighted ? sum((k) => k.full) : NaN, rawFull: sum((k) => k.rawFull),
      graded: cats.reduce((s, k) => s + k.graded, 0), missed: cats.reduce((s, k) => s + k.missed, 0), pending: cats.reduce((s, k) => s + k.pending, 0),
    };
    out.you = held > 0 ? (100 * earned) / held : NaN;
    // Class average over the same evaluations you were graded on where possible.
    out.cls = clsHeld > 0 ? (100 * cls) / clsHeld : NaN;
    if (!weighted) { const rawT = cats.reduce((s, k) => s + k.rawClsT, 0), rawA = cats.reduce((s, k) => s + k.rawA, 0); out.cls = rawT > 0 ? (100 * rawA) / rawT : NaN; out.clsHeld = rawT; }
    return out;
  }

  const NO_POINTS = /^(W|I|S|U|CR|NC|P)$/i;
  // Transcript rows -> the attempt that counts for each code (latest that carries points).
  function counted(rows) {
    const by = new Map();
    for (const r of rows) { if (!r.code || NO_POINTS.test(r.grade || "") || /non\s*credit/i.test(r.type || "") || !(r.cr > 0) || !(r.grade in POINTS)) continue; by.set(r.code, r); }
    return by;
  }

  /* GPA projection.
     courses: [{code, cr, pct (projected course %), scheme, mca, include}]
     past: {cgpa, credits} before this semester, or rows (transcript) to work it out exactly with repeats. */
  function project(courses, past) {
    let q = 0, cr = 0;
    const list = courses.map((c) => {
      const g = c.grade || grade(c.pct, c.scheme, c.mca, c.opts), pts = g ? POINTS[g] : NaN;
      if (c.include !== false && g && fin(pts) && c.cr > 0) { q += pts * c.cr; cr += c.cr; }
      return Object.assign({}, c, { grade: g, points: pts });
    });
    const sgpa = cr > 0 ? q / cr : NaN;
    let cgpa = NaN;
    if (past && Array.isArray(past.rows)) {
      const prev = counted(past.rows);
      for (const c of list) if (c.include !== false && c.grade && c.cr > 0) prev.set(c.code, { code: c.code, cr: c.cr, grade: c.grade });
      let pq = 0, pc = 0; for (const r of prev.values()) { pq += POINTS[r.grade] * r.cr; pc += r.cr; }
      cgpa = pc > 0 ? pq / pc : NaN;
    } else if (past && fin(past.cgpa) && fin(past.credits)) {
      let pq = past.cgpa * past.credits, pc = past.credits;
      for (const c of list) if (c.include !== false && c.grade && c.cr > 0) {
        if (c.replaces && c.replaces.grade in POINTS && c.replaces.cr > 0) { pq -= POINTS[c.replaces.grade] * c.replaces.cr; pc -= c.replaces.cr; }
        pq += POINTS[c.grade] * c.cr; pc += c.cr;
      }
      cgpa = pc > 0 ? pq / pc : NaN;
    }
    return { courses: list, sgpa, cgpa, credits: cr };
  }

  root.FxModel = { POINTS, ABSOLUTE, relativeTable, absoluteTable, tableFor, grade, gradeFrom, nextGrade, snapTotal, section, course, counted, project };
})(typeof self !== "undefined" ? self : globalThis);
