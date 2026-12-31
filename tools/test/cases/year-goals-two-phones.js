// Phone and PC are both open and each changes the year goals: no device puts its old copy back over the change of the other one.
const { open, check } = require("../lib.js"), F = require("../fakesheet.js");
const T = (t, done) => ({ k: "text", t, done: !!done }), G = [T("alpha"), T("beta")];
const seed = () => JSON.parse(JSON.stringify(require("../seed.json")));
const short = o => Object.entries(o || {}).map(([y, g]) => y + "=" + g.map(x => (x.t || x.k + x.n) + (x.done ? "*" : "")).join(",")).join(" ");
const cell = S => { const r = S.tabs["App settings"].rows.find(x => x && x[0] === "yrGoals"); return r ? short(JSON.parse(String(r[1]).replace(/^'/, ""))) : ""; };
const until = async (h, f, ms = 12000) => { for (let t = 0; t < ms; t += 150) { if (await f()) return true; await h.page.waitForTimeout(150); } return false; };
const ready = h => until(h, () => h.ev("setTab !== undefined && !queue.length"));
const phone = async (S, now) => { const h = await open({ now, hash: "#progress/overview", token: true, google: S.handler }); await ready(h); await h.page.waitForTimeout(300); return h; };
const idle = h => until(h, async () => { await h.page.waitForTimeout(1700); return h.ev("!queue.length"); });
const read = async h => { await h.ev("lastWrite = 0; loadAll(true)"); await h.page.waitForTimeout(600); };
const tap = (h, w) => h.ev(`(() => { recApi.open("goals"); [...document.querySelectorAll("#rcap .rc-g")].find(f => [...f.querySelectorAll("input")].some(i => i.value === "${w}")).querySelector("[data-rcdone]").click(); })()`);
const mark = async (h, w) => { await tap(h, w); await idle(h); };
const form = async (h, n) => { await h.ev(`(() => { recApi.open("goals"); const f = () => document.querySelector("#rcap [data-rcgoals]"), set = (s, v) => { const e = f().querySelector(s); e.value = v; for (const t of ["input", "change"]) e.dispatchEvent(new Event(t, { bubbles: true })); };
  set('select[data-g="2"]', "sess"); set('input[data-g="2"][data-f="n"]', "${n}"); f().querySelector("[type=submit]").click(); })()`); await idle(h); };
const off = (h, v) => h.page.context().setOffline(v);
const run = async (name, steps, want, { now = "2026-06-16T09:00:00", now2 = "2026-06-16T09:01:00", start = { 2026: G } } = {}) => {
  const S = F.make(seed()), a = await phone(S, now); await a.ev(`settings.yrGoals = ${JSON.stringify(start)}; saveSettings(); 1`); await idle(a); const b = await phone(S, now2);
  await steps(a, b, S); await idle(a); await idle(b);
  const sheet = cell(S); for (const h of [a, b]) { await h.page.reload(); await ready(h); await read(h); }
  const got = [sheet, short(await a.ev("settings.yrGoals")), short(await b.ev("settings.yrGoals")), cell(S)];
  check(name, got.every(g => g === want) && !a.errs.length && !b.errs.length, { got, want, errs: [...a.errs, ...b.errs].slice(0, 2) }); await a.browser.close(); await b.browser.close(); };
(async () => {
  await Promise.all([
    run("each device marks another goal: both marks stay", async (a, b) => { await mark(a, "alpha"); await mark(b, "beta"); }, "2026=alpha*,beta*"),
    run("a mark on one device, then a goal added on the other in its older list: both stay", async (a, b) => { await mark(a, "alpha"); await form(b, 150); }, "2026=alpha*,beta,sess150"),
  ]);
  await Promise.all([
    run("a mark made with no signal joins the mark of the other device", async (a, b) => { await off(a, true); await tap(a, "alpha"); await a.page.waitForTimeout(1800); await mark(b, "beta"); await off(a, false); await a.ev("flush(); 1"); }, "2026=alpha*,beta*"),
    run("a mark taken off stays off when the other device, not yet up to date, marks another goal", async (a, b) => { await mark(a, "alpha"); await mark(b, "beta"); }, "2026=alpha,beta*", { start: { 2026: [T("alpha", 1), G[1]] } }),
  ]);
  await Promise.all([
    run("the goals of another year, saved on the other device, stay", async (a, b) => { await b.ev(`settings.yrGoals = Object.assign({}, settings.yrGoals, { 2027: [{ k: "sess", n: 150 }] }); saveSettings(); 1`); await idle(b); await mark(a, "alpha"); }, "2026=alpha*,beta 2027=sess150"),
    run("a mark whose answer got lost, then taken off with no signal: it stays off", async (a, b, S) => { await b.page.waitForTimeout(100); S.mode = "elevator"; await tap(a, "alpha"); await a.page.waitForTimeout(2600); const there = /alpha\*/.test(cell(S)); await off(a, true); await tap(a, "alpha"); await a.page.waitForTimeout(1800); S.mode = "ok"; await off(a, false); await a.ev("flush(); 1"); check("  (the write was in the sheet)", there, cell(S)); }, "2026=alpha,beta"),
    run("a hand edit in the sheet that is undone there stays undone", async (a, b, S) => { const r = S.tabs["App settings"].rows.find(x => x && x[0] === "yrGoals"), was = r[1]; const hand = async v => { r[1] = v; S.modified = new Date(Date.now() + 1e6 + S.writes.length + v.length).toISOString(); await read(a); }; await hand(JSON.stringify({ 2026: [T("gamma")] })); check("  (the phone read the hand edit)", await a.ev(`settings.yrGoals[2026][0].t === "gamma"`)); await hand(was); }, "2026=alpha,beta"),
    run("a hand edit of the cell to an empty text does not delete the goals", async (a, b, S) => { S.tabs["App settings"].rows.find(x => x && x[0] === "yrGoals")[1] = '""'; await read(a); await mark(b, "beta"); }, "2026=alpha,beta*"),
  ]);
})();
