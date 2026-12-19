// A new plan (Use as my plan, Import, Start next block) rewrites the Log rows. Writes still waiting in the queue (gl.queue)
// name Log rows by number, so they must reach the sheet before the plan is written, or the plan is refused until they do.
const { open, check } = require("../lib.js");
const { OWN_PLAN } = require("../friends.js");
const parsed = h => h.writes.map(w => { try { return JSON.parse(w); } catch (_) { return {}; } }).flatMap(j => (j.data || []).map(d => d.range));
const WAIT = [{ range: "Log!H5:K5", values: [["60", "10", "2", "9"]] }];
(async () => {
  // offline: a change is waiting; the plan is refused with a plain sentence and nothing is written
  let h = await open({ now: "2026-12-14T09:00:00", token: true, mode: "offline", ls: { "gl.queue": [{ data: WAIT, t: 1 }] } });
  let r = await h.ev(`writePlan(${JSON.stringify(OWN_PLAN)}).then(() => "saved", e => e.msg || e.code || "error")`);
  check("offline with 1 change waiting: the plan is refused", r === "1 change is still saving to your sheet. Try again when you are online.", r);
  check("offline: the change is still waiting", await h.ev("queue.length") === 1);
  await h.browser.close();
  // the signal is back but nothing flushed yet: the waiting change goes first, then the plan (the read-back after it fails here: the harness has no sheet to read)
  h = await open({ now: "2026-12-14T09:00:00", token: true, mode: "offline", ls: { "gl.queue": [{ data: WAIT, t: 1 }] } });
  h.state.mode = "ok";
  r = await h.ev(`writePlan(${JSON.stringify(OWN_PLAN)}).then(() => "saved", e => e.msg || e.code || "error")`);
  const w = parsed(h), iLog = w.indexOf("Log!H5:K5"), iPlan = w.indexOf("Program!A5:AM45");
  check("online again: the waiting Log write lands before the plan, never after it", iLog >= 0 && iPlan > iLog && await h.ev("queue.length") === 0, { r, iLog, iPlan, q: await h.ev("queue.length") });
  check("no page errors", !h.errs.length, h.errs.slice(0, 3));
  await h.browser.close();
})();
