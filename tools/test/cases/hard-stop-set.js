/* The phone stops hard (crash, empty battery: no pagehide) while a ticked set waits for the read of its row. The set was in
   no storage key and not in the sheet. The phone's storage is copied at that moment and a new browser starts from the copy. */
const { open, logSet, check } = require("../lib.js"), F = require("../fakesheet.js"), J = JSON.stringify, NOW = "2026-12-21T09:00:00";
const seed = () => { const D = JSON.parse(J(require("../seed.json"))); D.cardio = []; return D; };
const until = async (f, ms = 9000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await new Promise(r => setTimeout(r, 60)); } return false; };
async function phone(S, ls, now = NOW) {
  const st = { hold: false }, h = await open({ now, hash: "#train", token: true, vp: [390, 844], settings: { goals: ["muscle"], days: 4, mins: 60 }, ls,
    google: async (r, u) => { if (st.hold && /values:batchGet/.test(u.pathname)) await until(() => !st.hold, 20000); try { await S.handler(r, u); } catch (_) {} } });
  h.st = st; h.i = await h.ev("rows.indexOf(dayRows(week,day)[0])"); [h.r, h.name] = await h.ev(`(x => x ? [x.r, x.name] : [])(rows[${h.i}])`);
  h.idle = () => until(() => h.ev("!queue.length && !flushing && !saving.size")); h.sets = () => h.ev(`rows.find(x => x.week === 2 && x.day === "D1" && stripTags(x.name) === stripTags(${J(h.name)})).s.map(z => z.reps && z.reps + "@" + z.rir + "x" + z.load).filter(Boolean).join()`);
  h.draft = () => h.page.evaluate(() => localStorage.getItem("gl.tdraft") || "");
  await h.page.waitForTimeout(1800); await h.idle(); return h;
}
const cells = (S, r) => { const v = S.get("Log", r); return [0, 1, 2, 3, 4].map(k => v[8 + 2 * k] && v[8 + 2 * k] + "@" + v[9 + 2 * k] + "x" + v[29 + k]).filter(Boolean).join(); };
const put = (S, r, k, reps, rir, load) => { S.set("Log", r, 7, load); S.set("Log", r, 8 + 2 * k, reps); S.set("Log", r, 9 + 2 * k, rir); S.set("Log", r, 29 + k, load); S.modified = "2026-12-21T09:30:00.000Z"; };
/* first = sets that are in the sheet before; hit = what the finger does while the read hangs; between = what changes while the phone is off */
async function run(label, { first = [], hit, between = () => {}, now, mode = "ok", want, more }) {
  const S = F.make(seed()), h = await phone(S, {}); let r = h.r;
  for (const a of first) { await logSet(h, h.i, ...a); await h.idle(); }
  h.st.hold = true; await hit(h); await h.page.waitForTimeout(400);
  const ls = await h.page.evaluate(() => { const o = {}; for (const k of Object.keys(localStorage)) { try { o[k] = JSON.parse(localStorage[k]); } catch (_) {} } return o; });
  check(`${label}: no page errors before the stop`, !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
  const w = S.writes.length; r = between(S, r) || r; S.mode = mode;
  const g = await phone(S, ls, now); g.name = h.name;
  check(`${label}: the phone shows it after a new start`, await g.sets() === want, await g.sets());
  if (mode !== "ok") { S.mode = "ok"; await g.ev("flush().then(() => refresh(false)).then(() => 1)"); await g.page.waitForTimeout(600); await g.idle(); }
  check(`${label}: no old value stands in the boxes as a typed edit`, !/"rir":"/.test(await g.draft()) && !await g.ev('document.querySelectorAll("#view .set.edited").length'), await g.draft());
  check(`${label}: the sheet holds it, one time`, cells(S, r) === want, cells(S, r)); if (more) await more(g, S, r);
  await g.ev("refresh(false).then(() => 1)"); await g.page.waitForTimeout(400); await g.idle();
  check(`${label}: the next read changes nothing, and nothing stays kept`, await g.sets() === want && cells(S, r) === want && !/"h"/.test(await g.draft()), [await g.sets(), cells(S, r), await g.draft()]);
  check(`${label}: no page errors`, !g.errs.length, g.errs.slice(0, 2)); await g.browser.close();
}
const one = h => logSet(h, h.i, 0, 8, 2, 40);
const clear = async h => { const b = `document.querySelector('.card[data-i="${h.i}"] .set[data-k="0"] [data-a=save]')`; await h.page.waitForTimeout(1100); await h.ev(`(trSetOpen = rows[${h.i}].r + "|0", render(), ${b}.click(), 1)`); await h.page.waitForTimeout(600); await h.ev(`(${b}.click(), 1)`); };
const cases = [
  ["first set", { hit: one, want: "8@2x40" }],
  ["set 2 with its own load", { first: [[0, 8, 2, 40]], hit: h => logSet(h, h.i, 1, 7, 1, 42.5), want: "8@2x40,7@1x42.5" }],
  ["two sets, both waiting", { hit: async h => { await one(h); await logSet(h, h.i, 1, 7, 1, 40); }, want: "8@2x40,7@1x40" }],
  ["opened the next day", { hit: one, now: "2026-12-22T08:00:00", want: "8@2x40" }],
  ["opened with no signal", { hit: one, mode: "offline", want: "8@2x40" }],
  ["row sorted on a PC", { hit: one, between: (S, r) => { const t = S.tabs.Log, a = r - t.r0; [t.rows[a], t.rows[a + 1]] = [t.rows[a + 1], t.rows[a]]; S.modified = "2026-12-21T09:30:00.000Z"; return r + 1; }, want: "8@2x40" }],
  ["same set logged again on another phone", { hit: one, between: (S, r) => put(S, r, 0, "8", "2", "40"), want: "8@2x40" }],
  ["another set in this slot from another phone", { hit: one, between: (S, r) => put(S, r, 0, "12", "1", "30"), want: "12@1x30,8@2x40" }],
  ["cleared, then ticked with other reps", { first: [[0, 8, 2, 40]], hit: async h => { await clear(h); await logSet(h, h.i, 0, 10, 1, 40); }, want: "10@1x40" }],
  ["a badge added on another phone", { hit: one, between: (S, r) => { S.set("Log", r, 2, S.get("Log", r)[2] + " [RP]"); S.modified = "2026-12-21T09:30:00.000Z"; }, want: "8@2x40" }],
  ["partials added after the tick", { hit: async h => { await one(h); await h.ev(`(trSetOpen = rows[${h.i}].r + "|0", render(), document.querySelector('.card[data-i="${h.i}"] .set[data-k="0"] [data-a=part]').click(), 1)`); }, want: "8@2x40", more: async (g, S, r) => check("partials added after the tick: the sheet has them", S.get("Log", r)[39] === "1", S.get("Log", r)[39]) }],
  ["a set ticked while an earlier save lands", { first: [[0, 8, 2, 40]], hit: async h => { await h.ev(`(async () => { const real = enqueue; let go; enqueue = (...a) => { enqueue = real; real(...a); return new Promise(ok => { go = () => ok(true); }); };
      window.__go = () => go(); mergeRemote = () => Promise.resolve(false); writeLog(rows[${h.i}], "sets"); await 0; await 0; await 0; mergeRemote = () => new Promise(() => {}); return 1; })()`); await logSet(h, h.i, 1, 7, 1, 40); await h.ev("(window.__go(), 1)"); }, want: "8@2x40,7@1x40" }],
  ["an edit", { first: [[0, 8, 2, 40]], hit: h => logSet(h, h.i, 0, 9, 1, 40), want: "9@1x40" }],
  ["an edit, and a newer value from another phone", { first: [[0, 8, 2, 40]], hit: h => logSet(h, h.i, 0, 9, 1, 40), between: (S, r) => put(S, r, 0, "10", "0", "40"), want: "10@0x40" }],
  ["ticked, then cleared", { hit: async h => { await one(h); await h.page.waitForTimeout(1200); await clear(h); }, want: "" }],
];
(async () => { for (let i = 0; i < cases.length; i += 3) await Promise.all(cases.slice(i, i + 3).map(c => run(...c)));
})().catch(e => { console.log("CRASH", e); process.exit(1); });
