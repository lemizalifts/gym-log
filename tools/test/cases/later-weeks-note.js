const { open, rested, until, check } = require("../lib.js"), O = { now: "2026-12-21T09:00:00", hash: "#train", token: true, sheet: true };
const drain = h => until(h, "!saving.size && !queue.length", 9000);
// A swap with "Later weeks too" replaced the notes that were written on those weeks.
(async () => {
  const h = await open(O); await rested(h); const r = await h.ev('dayRows(1, "D1")[0].r'), G = `rows.find(x => x.r === ${r})`, ys = await h.ev(`laterSlots(${G}).map(y => y.r)`), note = n => String(h.sheet.read("Log!T" + n));
  await h.ev(`(y => { y.notes = "use the belt · seat 4"; return writeLog(y, "flags").then(() => 1); })(rows.find(x => x.r === ${ys[0]}))`); await drain(h);
  const swap = async k => { const n = await h.ev(`prog[${G}.orig].${k}`); await h.ev(`(${G}._fwd = ${JSON.stringify(n)}, swapForward(${G}).then(() => 1))`); await drain(h); return n; };
  let n = await swap("alt1"); check("the note of a later week stays behind the swap", note(ys[0]) === "swap: " + n + " · use the belt · seat 4", note(ys[0]));
  check("a week with no note has only the swap", note(ys[1]) === "swap: " + n, note(ys[1]));
  n = await swap("alt2"); check("a second swap replaces the first swap, not the note", note(ys[0]) === "swap: " + n + " · use the belt · seat 4", note(ys[0]));
  check("no page errors", !h.errs.length, h.errs); process.exit();
})();
