/* First check of a pull request, part 1b (no Claude, no cost): the checkers' random tests, on the app before and with the change.
   Use: node first-check-sweep.js <folder that holds fix/ and base/>. Writes <folder>/sweep.md (tables) and sweep-cases.json (the bad cases).
   A. Coach: made-up training histories with known real loads. A next load far from the real one, where the app before the
      change was near it, is a fault of the change. B. Three quick saves 0.5 s apart: every set must be in the test sheet. */
const fs = require("fs"), { spawn } = require("child_process");
const [, , OUT, PART, DIR] = process.argv, wait = ms => new Promise(r => setTimeout(r, ms));

function histories() {
  let s = 1301; const R = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296, pick = a => a[Math.floor(R() * a.length)], int = (a, b) => a + Math.floor(R() * (b - a + 1)), r5 = v => Math.max(2.5, Math.round(v / 2.5) * 2.5);
  const names = ["Barbell Bench Press", "Barbell Squat", "Dumbbell Curl", "Leg press (feet low)", "Cable lateral raise", "Seated leg curl"];
  const shape = { "warm-up sets, then the top set": [[.4, .7, 1], [.2, .6, 1], [.15, .5, 1]], "top set, then lighter sets": [[1, .7, .5], [1, .3, .3], [1, 1, .15, .15]], "one light and one heavy set": [[.15, 1], [1, .15], [.2, 1, .2]] };
  const kinds = ["normal", "failed last set", "one load typed 10 or 100 times too big", "failed set, load typed 10 or 100 times too big", ...Object.keys(shape), "much lighter on purpose", "real jump, done twice", "text or a negative number in a cell"], out = [];
  for (let i = 0; i < 1500; i++) {
    const kind = kinds[i % kinds.length], reps = pick(["3-5", "4-6", "6-8", "8-12", "12-15"]), [lo, hi] = reps.split("-").map(Number), base = pick([20, 40, 52.5, 60, 80, 100, 140, 200]);
    const sess = L => [...Array(int(2, 4))].map(() => [L, int(lo, hi), int(0, 2)]), hist = [...Array(int(1, 3))].map(() => sess(base)); let last = sess(base), real = base;
    const j = int(0, last.length - 1);
    if (kind === "failed last set") last[last.length - 1][1] = 0;
    if (/too big/.test(kind)) { last[j][0] = base * pick([10, 10, 100]); if (/failed/.test(kind)) last[j][1] = 0; }
    if (shape[kind]) last = pick(shape[kind]).map(f => [f === 1 ? base : r5(base * f), int(lo, hi), int(0, 2)]);
    if (/lighter/.test(kind) && !shape[kind]) { real = r5(base * pick([.5, .6])); last = sess(real); }
    if (/jump/.test(kind)) { real = r5(base * pick([1.5, 2])); hist.push(sess(real)); last = sess(real); }
    if (/text/.test(kind)) last[j] = [pick([base, base, "abc", -20]), pick([-5, "abc", int(lo, hi)]), pick([1, "x", -3])];
    out.push({ kind, real, o: { n: pick(names), reps, rir: pick(["0-1", "1-2", "2-3"]), hist: [...hist, last] } });
  }
  return out;
}

async function coachRun() {
  const { open } = require(DIR + "/tools/test/lib.js"), T = (p, ms) => Promise.race([p, wait(ms).then(() => { throw new Error("hang"); })]);
  const boot = async () => { const h = await open({ now: "2026-12-21T09:00:00", hash: "#today" });
    await h.ev(`window.MK = (n, wk, reps, rir, sets) => { const s = sets.map(([w, r, q]) => ({ reps: String(r), rir: String(q), load: String(w), split: "", part: "", side: "", v: "" })); while (s.length < 5) s.push({ reps: "", rir: "", load: "", split: "", part: "", side: "", v: "" });
      return { added: true, orig: n, r: 902 + wk * 10, week: wk, day: "D2", name: n, plain: n, sets: 3, reps, rir, last: "", load: sets.length ? String(sets[sets.length - 1][0]) : "", s, flag: "", notes: "", vs: "", hard: "", vr: "", ex: "" }; };
      window.SIM = o => { rows = o.hist.map((z, i) => MK(o.n, i + 1, o.reps, o.rir, z)); const x = MK(o.n, o.hist.length + 1, o.reps, o.rir, []); rows.push(x);
        for (const k of ["biasCache", "r3Memo", "gapMemo"]) try { eval(k + " = null"); } catch (_) {} try { const c = coach(x); return { load: c.load, reps: c.reps, why: c.why }; } catch (e) { return { err: String(e.message) }; } }; 1`); return h; };
  const cases = histories(), out = []; let h = await boot();
  const run = cs => T(h.ev(`JSON.stringify(${JSON.stringify(cs.map(c => c.o))}.map(SIM))`), 6000 + cs.length * 200).then(JSON.parse);
  for (let i = 0; i < cases.length; i += 50) { const b = cases.slice(i, i + 50);
    try { out.push(...await run(b)); } catch (_) { for (const c of b) { try { out.push(...await run([c])); } catch (_) { out.push({ err: "the page hangs" }); h.browser.close().catch(() => 0); h = await boot(); } } } }
  await h.browser.close(); return out;
}

async function savesRun() {
  const { open, logSet } = require(DIR + "/tools/test/lib.js"), F = require(DIR + "/tools/test/fakesheet.js"), out = [];
  for (const lag of [0, 0, 1500]) {
    const S = F.make(JSON.parse(fs.readFileSync(DIR + "/tools/test/seed.json", "utf8")));
    const slow = (rt, u) => !lag ? S.handler(rt, u) : S.handler(new Proxy(rt, { get: (t, k) => k === "fulfill" || k === "abort" ? (...a) => setTimeout(() => t[k](...a).catch(() => {}), lag) : typeof t[k] === "function" ? t[k].bind(t) : t[k] }), u);   // the answer travels for `lag` ms
    const h = await open({ now: "2026-12-21T09:00:00", hash: "#train", token: true, google: slow }); await wait(3000 + lag * 8);
    const i = await h.ev('+document.querySelector(".card[data-i]").dataset.i'), r = await h.ev(`rows[${i}].r`);
    for (const [k, reps] of [[0, 8], [1, 7], [2, 6]]) { await logSet(h, i, k, reps, 2, 60); await wait(500); }
    const t = Date.now(); while (Date.now() - t < 60000 && (await h.ev("queue.length") || await h.ev("!!flushing"))) await wait(150);
    await wait(500); const v = S.get("Log", r); out.push([v[8], v[10], v[12]].join()); await h.browser.close();
  }
  return out;
}

if (PART) (PART === "coach" ? coachRun() : savesRun()).then(o => { fs.writeFileSync(`${OUT}/sweep-${PART}-${DIR.split("/").pop()}.json`, JSON.stringify(o)); process.exit(0); }, e => { console.error(String(e.stack).slice(0, 400)); process.exit(1); });
else (async () => {
  const child = (part, d) => new Promise(res => { const p = spawn("node", [__filename, OUT, part, `${OUT}/${d}`], { stdio: "inherit" }), k = setTimeout(() => p.kill("SIGKILL"), 420000); p.on("close", () => { clearTimeout(k); try { res(JSON.parse(fs.readFileSync(`${OUT}/sweep-${part}-${d}.json`, "utf8"))); } catch (_) { res(null); } }); });
  const [cf, cb, sf, sb] = await Promise.all([child("coach", "fix"), child("coach", "base"), child("saves", "fix"), child("saves", "base")]);
  const md = [], bad = [];
  if (cf && cb) {
    const near = (a, real, kind) => !a.err && !(/failed/.test(kind) && +a.load > real) && (a.load === undefined || a.load === "" || a.load === null || (+a.load >= real * .55 && +a.load <= real * 1.3 + 5)), t = {};
    histories().forEach((c, i) => { const g = t[c.kind] = t[c.kind] || { n: 0, diff: 0, worse: 0, better: 0, both: 0 }, f = near(cf[i], c.real, c.kind), b = near(cb[i], c.real, c.kind); g.n++;
      if (String(cf[i].load) !== String(cb[i].load) || cf[i].err !== cb[i].err) g.diff++;
      if (!f && b) { g.worse++; if (g.worse <= 3) bad.push({ kind: c.kind, realLoad: c.real, reps: c.o.reps, rir: c.o.rir, lift: c.o.n, sessions: c.o.hist, before: cb[i], withChange: cf[i] }); }
      if (f && !b) g.better++; if (!f && !b) g.both++; });
    md.push("Coach, 1,500 made-up histories with known real loads (right = 55% to 130% of the real load, and never above it after a failed set):", "", "| Kind of last session | Histories | Different answer | NEWLY WRONG | Repaired | Wrong in both |", "|---|---|---|---|---|---|", ...Object.entries(t).map(([k, g]) => `| ${k} | ${g.n} | ${g.diff} | ${g.worse} | ${g.better} | ${g.both} |`));
  } else md.push("Coach histories: did not run to the end.");
  const saves = o => o ? `${o.filter(x => x === "8,7,6").length} of ${o.length} runs kept every set (${o.join(" / ")})` : "did not run to the end";
  md.push("", `Three quick saves 0.5 s apart, the third run on a slow signal. Before: ${saves(sb)}. With the change: ${saves(sf)}.`);
  fs.writeFileSync(`${OUT}/sweep.md`, md.join("\n") + "\n"); fs.writeFileSync(`${OUT}/sweep-cases.json`, JSON.stringify(bad, null, 1));
  console.log(`sweep: newly wrong examples ${bad.length}`);
})();
