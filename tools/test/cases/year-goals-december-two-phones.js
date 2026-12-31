// Phone and PC are both open and each changes the year goals: one marks a goal of 2026, the other saves the goals for 2027. Both stay.
const { open, check } = require("../lib.js"), F = require("../fakesheet.js");
const T = (t, done) => ({ k: "text", t, done: !!done }), G = [T("alpha"), T("beta"), { k: "sess", n: 5 }];
const seed = () => JSON.parse(JSON.stringify(require("../seed.json")));
const short = o => Object.entries(o || {}).map(([y, g]) => y + "=" + g.map(x => (x.t || x.k + x.n) + (x.done ? "*" : "")).join(",")).join(" ");
const cell = S => { const r = S.tabs["App settings"].rows.find(x => x && x[0] === "yrGoals"); return r ? short(JSON.parse(String(r[1]).replace(/^'/, ""))) : ""; };
const until = async (h, f, ms = 12000) => { for (let t = 0; t < ms; t += 150) { if (await f()) return true; await h.page.waitForTimeout(150); } return false; };
const ready = h => until(h, () => h.ev("setTab !== undefined && !queue.length"));
const phone = async (S, now) => { const h = await open({ now, hash: "#progress/overview", token: true, google: S.handler }); await ready(h); await h.page.waitForTimeout(300); return h; };
const idle = h => until(h, async () => { await h.page.waitForTimeout(1700); return h.ev("!queue.length"); });
const read = async h => { await h.ev("lastWrite = 0; loadAll(true)"); await h.page.waitForTimeout(600); };
const page = h => h.ev(`(recApi.open("goals"), recApi.show(recApi.cur.P.findIndex(p => p.id === "goals-past")), 1)`);
const tap = (h, w) => h.ev(`[...document.querySelectorAll("#rcap [data-rcdone]")].find(b => b.textContent.includes("${w}")).click()`);
const mark = async (h, w) => { await page(h); await tap(h, w); await idle(h); };
const form = async (h, n) => { await h.ev(`(() => { recApi.open("goals"); const f = () => document.querySelector("#rcap [data-rcgoals]"), set = (s, v) => { const e = f().querySelector(s); e.value = v; for (const t of ["input", "change"]) e.dispatchEvent(new Event(t, { bubbles: true })); };
  set('select[data-g="0"]', "sess"); set('input[data-g="0"][data-f="n"]', "${n}"); f().querySelector("[type=submit]").click(); })()`); await idle(h); };
const off = (h, v) => h.page.context().setOffline(v);
const run = async (name, steps, want, { now = "2026-12-29T09:00:00", now2 = "2026-12-29T09:01:00", start = { 2026: G } } = {}) => {
  const S = F.make(seed()), a = await phone(S, now); await a.ev(`settings.yrGoals = ${JSON.stringify(start)}; saveSettings(); 1`); await idle(a); const b = await phone(S, now2);
  await steps(a, b, S); await idle(a); await idle(b);
  const sheet = cell(S); for (const h of [a, b]) { await h.page.reload(); await ready(h); await read(h); }
  const got = [sheet, short(await a.ev("settings.yrGoals")), short(await b.ev("settings.yrGoals")), cell(S)];
  check(name, got.every(g => g === want) && !a.errs.length && !b.errs.length, { got, want, errs: [...a.errs, ...b.errs].slice(0, 2) }); await a.browser.close(); await b.browser.close(); };
const both = "2026=alpha*,beta,sess5 2027=sess150";
(async () => {
  await Promise.all([
    run("the other device saved the goals for 2027, then this one marks a goal of 2026: both stay", async (a, b) => { await form(b, 150); await mark(a, "alpha"); }, both, { now2: "2026-12-29T08:59:00" }),
    run("a mark on one device, then the 2027 form on the other: both stay", async (a, b) => { await mark(a, "alpha"); await form(b, 150); }, both),
  ]);
  await Promise.all([
    run("each device marks another goal of 2026: both marks stay", async (a, b) => { await mark(a, "alpha"); await mark(b, "beta"); }, "2026=alpha*,beta*,sess5"),
    run("a mark made with no signal joins the goals that the other device saved", async (a, b) => { await off(a, true); await page(a); await tap(a, "alpha"); await a.page.waitForTimeout(1800); await form(b, 150); await off(a, false); await a.ev("flush(); 1"); }, both),
  ]);
  await Promise.all([
    run("the page is old and the goal is already marked on the other device: the tap keeps the mark", async (a, b) => { await page(a); await mark(b, "alpha"); await read(a); await tap(a, "alpha"); }, "2026=alpha*,beta,sess5"),
    run("the other device put the goals in another order: the tap marks the goal in its words", async (a, b) => { await page(a); await b.ev(`settings.yrGoals = ${JSON.stringify({ 2026: [G[1], G[0], G[2]] })}; saveSettings(); 1`); await idle(b); await read(a); await tap(a, "alpha"); }, "2026=beta,alpha*,sess5"),
  ]);
  await Promise.all([
    run("a mark taken off stays off when the other device, not yet up to date, marks another goal", async (a, b) => { await mark(a, "alpha"); await mark(b, "beta"); }, "2026=alpha,beta*,sess5", { start: { 2026: [T("alpha", 1), G[1], G[2]] } }),
    run("a hand edit of the cell to an empty text does not delete the goals", async (a, b, S) => { S.tabs["App settings"].rows.find(x => x && x[0] === "yrGoals")[1] = '""'; await read(a); await form(b, 150); }, "2026=alpha,beta,sess5 2027=sess150"),
    run("both devices save other goals for 2027: the later list stays, with the mark of 2026", async (a, b) => { await form(a, 120); await mark(a, "alpha"); await form(b, 150); }, both),
  ]);
})();
