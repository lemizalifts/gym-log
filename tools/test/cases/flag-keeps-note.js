const { open, rested, until, check } = require("../lib.js"), O = { now: "2026-12-21T09:00:00", hash: "#train", token: true, sheet: true };
const drain = h => until(h, "!saving.size && !queue.length", 9000);
// Two phones: a tap on a pain flag, on a phone with an older copy, emptied the note of the other phone. A note emptied the flag too.
const at = (h, r, js) => h.ev(`(x => { ${js}; return writeLog(x, "flags").then(() => 1); })(rows.find(x => x.r === ${r}))`);
(async () => {
  const a = await open(O); await rested(a); const b = await open({ ...O, sheet: a.sheet }); await rested(b);
  const [r, q] = await a.ev("dayRows(week, day).slice(0, 2).map(x => x.r)"), cells = n => a.sheet.read(`Log!S${n}:T${n}`)[0] || [];
  await at(b, r, 'x.notes = "seat 4, left knee sore"'); await drain(b); await at(a, r, 'x.flag = "P2"'); await drain(a);
  check("the flag is in the sheet and the note of the other phone stays", cells(r).join("|") === "P2|seat 4, left knee sore", cells(r));
  await at(b, q, 'x.flag = "P1"'); await drain(b); await at(a, q, 'x.notes = "use the belt"'); await drain(a);
  check("the note is in the sheet and the flag of the other phone stays", cells(q).join("|") === "P1|use the belt", cells(q));
  await at(a, r, 'x.flag = "", x.notes = "seat 5"'); await drain(a); check("both changed on one phone: both are saved", cells(r).join("|") === "|seat 5", cells(r));
  await at(a, r, 'x.notes = ""'); await drain(a); check("a note that is emptied is empty in the sheet", !cells(r).join(""), cells(r));
  check("no page errors", !a.errs.length && !b.errs.length, [...a.errs, ...b.errs]); process.exit();
})();
