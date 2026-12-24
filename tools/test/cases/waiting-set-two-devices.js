/* A set waits on phone A (no signal, or the app stopped). Another device logs a set of the same lift. When A sends its write,
   which holds the whole row, the other device's set must stay, and A's set too. */
const { open, logSet, check } = require("../lib.js"), F = require("../fakesheet.js"), J = JSON.stringify;
const seed = () => { const D = JSON.parse(J(require("../seed.json"))); D.cardio = []; return D; };
const until = async (f, ms = 9000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await new Promise(r => setTimeout(r, 60)); } return false; };
async function phone(S, ls = {}) {
  const st = { off: false }, h = await open({ now: "2026-12-21T09:00:00", hash: "#train", token: true, vp: [390, 844], settings: { goals: ["muscle"], days: 4, mins: 60 }, ls, google: async (r, u) => st.off ? r.abort() : S.handler(r, u) });
  h.st = st; await h.page.waitForTimeout(1500); h.i = await h.ev("rows.indexOf(dayRows(week,day)[0])"); h.r = await h.ev(`rows[${h.i}].r`);
  h.idle = () => until(() => h.ev("!queue.length && !flushing && !saving.size")); h.kept = () => until(() => h.ev("queue.length > 0 && !flushing && !saving.size"));
  h.sets = () => h.ev(`rows.find(x => x.r === ${h.r}).s.map(z => z.reps && z.reps + "@" + z.rir + "x" + z.load).join()`);
  h.on = async () => { st.off = false; await h.ev("flush().then(() => 1)"); await h.idle(); await h.page.waitForTimeout(500); await h.idle(); }; await h.idle(); return h;
}
const cells = (S, r) => { const v = S.get("Log", r); return [0, 1, 2, 3, 4].map(k => v[8 + 2 * k] ? v[8 + 2 * k] + "@" + v[9 + 2 * k] + "x" + v[29 + k] : "").join(); };
const put = (S, r, k, reps, rir, load, v) => { S.set("Log", r, 7, load); S.set("Log", r, 8 + 2 * k, reps); S.set("Log", r, 9 + 2 * k, rir); S.set("Log", r, 29 + k, load); if (v) S.set("Log", r, 46, [0, 1, 2, 3, 4].map(q => q === k ? v : "").join()); S.modified = "2026-12-21T09:30:00.000Z"; };
const clear = async (h, k) => { const b = `document.querySelector('.card[data-i="${h.i}"] .set[data-k="${k}"] [data-a=save]')`; await h.page.waitForTimeout(1100); await h.ev(`(trSetOpen = rows[${h.i}].r + "|${k}", render(), ${b}.click(), 1)`); await h.page.waitForTimeout(600); await h.ev(`(${b}.click(), 1)`); };
/* before = sets in the sheet first; off = what A does with no signal; other = the other device; stop = the app stops and starts again (else the signal comes back) */
async function run(label, { before = [], off, other = () => {}, want, more }) {
  for (const stop of [true, false]) {
    const l = `${label}, ${stop ? "app stopped" : "app open"}`, S = F.make(seed()); let h = await phone(S);
    for (const a of before) { await logSet(h, h.i, ...a); await h.idle(); }
    h.st.off = true; await off(h); await h.kept(); check(`${l}: the change waits on the phone`, await h.ev("queue.length") > 0); other(S, h.r);
    if (stop) { const ls = await h.page.evaluate(() => { const o = {}; for (const k of Object.keys(localStorage)) { try { o[k] = JSON.parse(localStorage[k]); } catch (_) {} } return o; }); await h.browser.close(); h = await phone(S, ls); }
    else await h.on();
    check(`${l}: the sheet has every set`, cells(S, h.r) === want, cells(S, h.r)); check(`${l}: the phone shows the same`, await h.sets() === want, await h.sets()); if (more) more(l, S, h.r);
    const n = await h.ev(`document.querySelectorAll('.card[data-i="${h.i}"] .set').length`), k = want.split(",").findIndex((v, q) => !v && q < n);   // the next free set on the card
    if (k >= 0) { const w5 = want.split(",").map((v, q) => q === k ? "5@0x40" : v).join(); await logSet(h, h.i, k, 5, 0, 40); await h.idle(); await h.ev("refresh(false).then(() => 1)"); await h.idle();
      check(`${l}: the next set moves nothing`, cells(S, h.r) === w5 && await h.sets() === w5, [cells(S, h.r), await h.sets()]); }
    check(`${l}: no page errors`, !h.errs.length, h.errs.slice(0, 2)); await h.browser.close(); } }
const set = (...a) => h => logSet(h, h.i, ...a);
const cases = [
  ["set 1 on A, set 2 on the other device", { off: set(0, 8, 2, 40), other: (S, r) => put(S, r, 1, "12", "1", "30"), want: "8@2x40,12@1x30,,," }],
  ["both logged set 1", { off: set(0, 8, 2, 40), other: (S, r) => put(S, r, 0, "12", "1", "30"), want: "12@1x30,8@2x40,,," }],
  ["A logged two sets, the other device one", { off: async h => { await logSet(h, h.i, 0, 8, 2, 40); await h.kept(); await logSet(h, h.i, 1, 7, 1, 42.5); }, other: (S, r) => put(S, r, 0, "12", "1", "30"), want: "12@1x30,7@1x42.5,8@2x40,," }],
  ["the same set on both", { off: set(0, 8, 2, 40), other: (S, r) => put(S, r, 0, "8", "2", "40"), want: "8@2x40,,,," }],
  ["a normal second set", { before: [[0, 8, 2, 40]], off: set(1, 7, 1, 40), want: "8@2x40,7@1x40,,," }],
  ["an edit of set 1, set 2 on the other device", { before: [[0, 8, 2, 40]], off: set(0, 9, 1, 40), other: (S, r) => put(S, r, 1, "12", "1", "30"), want: "9@1x40,12@1x30,,," }],
  ["set 2 on A, set 1 corrected on the other device", { before: [[0, 8, 2, 40]], off: set(1, 7, 1, 40), other: (S, r) => put(S, r, 0, "10", "0", "40"), want: "10@0x40,7@1x40,,," }],
  ["set 1 cleared on A, set 2 on the other device", { before: [[0, 8, 2, 40]], off: h => clear(h, 0), other: (S, r) => put(S, r, 1, "12", "1", "30"), want: ",12@1x30,,," }],
  ["both logged set 1, same reps, other load", { off: set(0, 8, 2, 40), other: (S, r) => put(S, r, 0, "8", "2", "60"), want: "8@2x60,8@2x40,,," }],
  ["set 2 is in the sheet but its answer was lost, then its RIR is changed", { before: [[0, 8, 2, 40]], off: async h => { await logSet(h, h.i, 1, 7, 2, 40); await h.kept(); await logSet(h, h.i, 1, 7, 1, 40); }, other: (S, r) => put(S, r, 1, "7", "2", "40"), want: "8@2x40,7@1x40,,," }],
  ["set 2 is in the sheet but its answer was lost, then it is cleared", { before: [[0, 8, 2, 40]], off: async h => { await logSet(h, h.i, 1, 7, 2, 40); await h.kept(); await clear(h, 1); }, other: (S, r) => put(S, r, 1, "7", "2", "40"), want: "8@2x40,,,," }],
  ["a limiter flag on each set 1", { off: async h => { await logSet(h, h.i, 0, 8, 2, 40); await h.kept(); await h.ev(`(rows[${h.i}].flag = "G#1", writeLog(rows[${h.i}], "flags"), 1)`); }, other: (S, r) => { put(S, r, 0, "12", "1", "30"); S.set("Log", r, 18, "B#1"); }, want: "12@1x30,8@2x40,,,", more: (l, S, r) => check(`${l}: each flag stays with its set`, S.get("Log", r)[18].split(" ").sort().join() === "B#1,G#2", S.get("Log", r)[18]) }],
  ["a limiter flag from the other device only", { off: set(0, 8, 2, 40), other: (S, r) => { put(S, r, 1, "12", "1", "30"); S.set("Log", r, 18, "B#2"); }, want: "8@2x40,12@1x30,,,", more: (l, S, r) => check(`${l}: it stays`, S.get("Log", r)[18] === "B#2", S.get("Log", r)[18]) }],
  ["a max set and a note on the other device", { off: set(0, 8, 2, 40), other: (S, r) => { put(S, r, 1, "3", "", "60", "str"); S.set("Log", r, 19, "from the PC"); }, want: "8@2x40,3@x60,,,", more: (l, S, r) => check(`${l}: the max mark and the note stay`, /str/.test(S.get("Log", r)[46]) && S.get("Log", r)[19] === "from the PC", [S.get("Log", r)[46], S.get("Log", r)[19]]) }],
];
(async () => { for (let i = 0; i < cases.length; i += 3) await Promise.all(cases.slice(i, i + 3).map(c => run(...c))); })().catch(e => { console.log("CRASH", e); process.exit(1); });
