/* Build 525: a valid but far-off date in one copy of the attendance record (2016-09-14 typed for 2026-09-14, or 2036)
   made attMerge join a record longer than ATT_MAX; attClean then dropped it and attRec deleted settings.att. Now the join is
   skipped and the copy that ends nearest today is kept; a normal join of two good copies is unchanged. */
const { open, check } = require("../lib.js");
(async () => {
  const h = await open({ now: "2026-12-30T09:00:00", token: true });
  const r = await h.ev(`(() => { const n = 90, good = { d0: isoDay(addD(start, -n)), s: "1".repeat(n), t: "--".repeat(n) }, bad = Object.assign({}, good, { d0: "2016-09-14" });
  settings.att = JSON.parse(JSON.stringify(good)); attRec(); const before = (settings.att.s.match(/1/g) || []).length;
  settings.att = attMerge(settings.att, bad); attRec(); return { before, after: (settings.att && settings.att.s.match(/1/g) || []).length }; })()`);
  check("a far-off date in one copy keeps the attendance record", r.after >= r.before, r);

  // past and future far-off dates, in the phone copy (first) and the sheet copy (second): the good record stays
  const both = await h.ev(`(() => { const n = 90, good = { d0: isoDay(addD(start, -n)), s: "1".repeat(n), t: "--".repeat(n) }, out = [];
    for (const d0 of ["2016-09-14", "2036-09-14", "1990-01-01"]) { const bad = { d0, s: "10".repeat(20), t: "--".repeat(40) };
      for (const [x, y] of [[good, bad], [bad, good]]) { settings.att = attMerge(x, y); attRec();
        const k = settings.att ? (settings.att.s.match(/1/g) || []).length : -1; if (k < n) out.push(d0 + (x === bad ? " phone" : " sheet") + " -> " + k); } }
    return out; })()`);
  check("far-off past and future dates in either copy never cut the record", !both.length, both);

  // same done-day count: the copy that ends nearest today is kept, so the record keeps growing
  const tie = await h.ev(`(() => { const n = 90, good = { d0: isoDay(addD(start, -n)), s: "1".repeat(n), t: "--".repeat(n) }, out = [];
    for (const d0 of ["2016-09-14", "2036-09-14"]) { const bad = Object.assign({}, good, { d0 }); for (const [x, y] of [[good, bad], [bad, good]]) { const m = attMerge(x, y); if (m.d0 !== good.d0) out.push(d0 + " -> " + m.d0); } }
    return out; })()`);
  check("a tie keeps the copy that ends nearest today", !tie.length, tie);

  // the damaged copy has more done days: it must still lose, because attRec stops writing to a record that runs past ATT_MAX
  const more = await h.ev(`(() => { const at = (d0, n) => ({ d0, s: "1".repeat(n), t: "--".repeat(n) }), d = isoDay(addD(start, -90)); return ["2016-09-14", "2036-09-14"].map(x => attMerge(at(d, 60), at(x, 90)).d0 === d && attMerge(at(x, 90), at(d, 60)).d0 === d); })()`);
  check("a damaged copy with more done days does not win", more.every(Boolean), more);

  // a normal join of two good copies is unchanged
  const m = await h.ev(`JSON.stringify(attMerge({ d0: "2026-12-14", s: "10", t: "1a--" }, { d0: "2026-09-14", s: "0".repeat(93), t: "--".repeat(93) }))`);
  check("a normal join still joins day by day", m === JSON.stringify({ d0: "2026-09-14", s: "0".repeat(91) + "10", t: "--".repeat(91) + "1a--" }), m);

  // the sheet route: a damaged "att" row with a far-off date does not delete the phone's record
  const sh = await h.ev(`(async () => { const n = 90, good = { d0: isoDay(addD(start, -n)), s: "1".repeat(n), t: "--".repeat(n) }, out = [];
    settings.sheetId = settings.sheetId || "x"; const keep = getRanges;
    try { for (const d0 of ["2016-09-14", "2036-09-14"]) { settings.att = JSON.parse(JSON.stringify(good)); attRec(); const before = (settings.att.s.match(/1/g) || []).length;
        const row = JSON.stringify({ d0, s: "1".repeat(n), t: "--".repeat(n) });
        getRanges = async () => [[["att", row, String(Date.now() + 1000)]], [["999"]]]; await loadSettingsTab(); attRec();
        const after = settings.att ? (settings.att.s.match(/1/g) || []).length : -1; if (after < before) out.push(d0 + ": " + before + " -> " + after); } }
    finally { getRanges = keep; } return out; })()`);
  check("sheet read: a far-off date in the sheet's att row keeps the phone's record", !sh.length, sh);
  check("no page errors", !h.errs.length, h.errs.slice(0, 2));
  await h.browser.close();
})();
