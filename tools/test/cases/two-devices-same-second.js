/* Two devices of one person save a set on the same lift within about a second. Each reads the row before the other has written, so
   the last write went over the first set and it was lost on both. Every request here takes LAT ms (half before the sheet, half after). */
const { open, check } = require("../lib.js"), F = require("../fakesheet.js"), J = JSON.stringify;
const seed = () => { const D = JSON.parse(J(require("../seed.json"))); D.cardio = []; return D; };
const nap = ms => new Promise(r => setTimeout(r, ms)), until = async (f, ms = 25000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await nap(80); } return false; };
async function phone(S, net) {   // net.lat can change between the steps; st: this phone's own signal
  const st = { off: false, eat: 0, reads: [], ends: 0 };
  const google = async (route, u) => { if (st.off) return route.abort(); const w = route.request().method() !== "GET", eat = w && /Log!H/.test(route.request().postData() || "") && st.eat > 0 && st.eat--;
    if (!w) st.reads.push(u.searchParams.getAll("ranges").join()); await nap(net.lat / 2);
    const late = f => async o => { await nap(net.lat / 2); try { await (eat ? route.abort() : f(o)); } catch (_) {} };   // eat: the write is in the sheet and its answer is lost
    return S.handler({ request: () => route.request(), fulfill: late(o => route.fulfill(o)), abort: late(() => route.abort()) }, u); };
  const h = await open({ now: "2026-12-21T09:00:00", hash: "#train", token: true, settings: { goals: ["muscle"], days: 4, mins: 60 }, google });
  h.st = st; await nap(1500); h.r = await h.ev("dayRows(week,day)[0].r"); h.x = `rows.find(x => x.r === ${h.r})`;
  h.idle = () => until(() => h.ev("!queue.length && !flushing && !saving.size"));
  h.put = (k, reps, rir, load) => h.ev(`(() => { const x = ${h.x}; x.load = x.load || "${load}"; lastSave = { r: x.r, k: ${k}, at: Date.now() }; x.s[${k}] = { reps: "${reps}", rir: "${rir}", load: "${load}", split: "", part: "", side: "", v: "" }; render(); writeLog(x, "sets").then(() => { window.__saved = performance.now(); }); return 1; })()`);
  h.wipe = k => h.ev(`(() => { const x = ${h.x}; x.s[${k}] = { reps: "", rir: "", load: "", split: "", part: "", side: "", v: "" }; writeLog(x, "sets"); return 1; })()`);
  h.sets = () => h.ev(`${h.x}.s.filter(z => z.reps !== "").map(z => z.reps + "@" + z.rir + "x" + z.load).sort().join()`);
  h.fresh = async () => { await h.ev("refresh(false).then(() => 1)"); await h.idle(); };
  await h.idle(); return h;
}
const cells = (S, r) => { const v = S.get("Log", r); return [0, 1, 2, 3, 4].map(k => v[8 + 2 * k] ? v[8 + 2 * k] + "@" + v[9 + 2 * k] + "x" + v[29 + k] : "").filter(Boolean).sort().join(); };
/* go = what the two devices do; want = the sets that must be in the sheet and on both devices, in any order */
async function run(label, lat, before, go, want, more) {
  const net = { lat: 0 }, S = F.make(seed()), [a, b] = await Promise.all([phone(S, net), phone(S, net)]); want = want.slice().sort().join();
  for (const [k, s] of before.entries()) { await a.put(k, ...s); await a.idle(); } if (before.length) { await nap(2500); await b.fresh(); }
  net.lat = lat; await go(a, b, S); await until(() => cells(S, a.r) === want, 14000); await nap(3000 + 4 * lat);   // the wait: nothing is added later either
  check(`${label}: the sheet`, cells(S, a.r) === want, cells(S, a.r));
  if (more) await more(a, b, S); else { net.lat = 0; await a.idle(); await b.idle(); await a.fresh(); await b.fresh(); await nap(300);
    check(`${label}: both devices after a refresh`, await a.sets() === want && await b.sets() === want, [await a.sets(), await b.sets()]); check(`${label}: the sheet after it`, cells(S, a.r) === want, cells(S, a.r)); }
  check(`${label}: no page errors`, !a.errs.length && !b.errs.length, [...a.errs, ...b.errs].slice(0, 2)); await a.browser.close(); await b.browser.close();
}
const A = [6, 2, 40], B = [7, 1, 50], sa = "6@2x40", sb = "7@1x50", old = [8, 2, 40], so = "8@2x40", four = [[11, 2, 40], [12, 2, 40], [13, 2, 40], [14, 2, 40]], s4 = four.map(([r, i, l]) => `${r}@${i}x${l}`);
const jobs = [];
for (const lat of [300, 900]) for (const gap of [0, 300, 600, 1000, 1500]) jobs.push([`gap ${gap} ms, request ${lat} ms`, lat, [], async (a, b) => { await a.put(0, ...A); await nap(gap); await b.put(0, ...B); }, [sa, sb]]);
jobs.push(
  ["set 1 on one, set 2 on the other", 300, [], async (a, b) => { await a.put(0, ...A); await b.put(1, ...B); }, [sa, sb]],
  ["same reps and RIR, other load, 0 ms", 300, [], async (a, b) => { await a.put(0, 6, 2, 40); await b.put(0, 6, 2, 60); }, [sa, "6@2x60"]],
  ["same reps and RIR, other load, 1500 ms", 300, [], async (a, b) => { await a.put(0, 6, 2, 40); await nap(1500); await b.put(0, 6, 2, 60); }, [sa, "6@2x60"]],
  ["the next set follows at once", 300, [], async (a, b) => { await a.put(0, ...A); await nap(300); await b.put(0, ...B); await nap(1200); await a.put(1, 9, 0, 40); }, [sa, sb, "9@0x40"]],
  // still open: A's first set was in the sheet, B wrote over it, and A lost its signal before its check. That looks the same as a correction on B (waiting-set-two-devices.js), and a correction wins
  ["the next set waits with no signal", 300, [], async (a, b) => { await a.put(0, ...A); await nap(300); await b.put(0, ...B); await a.idle(); a.st.off = true; await a.put(1, 9, 0, 40); await nap(900); a.st.off = false; await a.ev("flush().then(() => 1)"); }, [sb, "9@0x40"]],
  ["corrected on the same device", 300, [], async (a, b) => { await a.put(0, ...A); await b.put(0, ...B); await nap(500); await a.put(0, 10, 2, 40); }, ["10@2x40", sb]],
  ["corrected after it was saved", 300, [], async (a, b) => { await a.put(0, ...A); await a.idle(); await a.put(0, 10, 2, 40); await nap(200); await b.put(0, ...B); }, ["10@2x40", sb]],
  ["an old set corrected, set 2 on the other", 300, [old], async (a, b) => { await a.put(0, 10, 2, 40); await b.put(1, ...B); }, ["10@2x40", sb]],
  ["an old set cleared, set 2 on the other", 300, [old], async (a, b) => { await a.wipe(0); await b.put(1, ...B); }, [sb]],
  ["cleared on the other device", 300, [], async (a, b) => { await a.put(0, ...A); await a.idle(); await b.fresh(); await nap(1200); await b.wipe(0); }, []],
  ["corrected on the other device", 300, [], async (a, b) => { await a.put(0, ...A); await a.idle(); await b.fresh(); await nap(1200); await b.put(0, 9, 0, 40); }, ["9@0x40"]],
  ["the answer of the first write is lost", 300, [], async (a, b) => { a.st.eat = 1; await a.put(0, ...A); await b.put(0, ...B); }, [sa, sb]],
  ["the answer is lost, one device only", 300, [], async a => { a.st.eat = 1; await a.put(0, ...A); }, [sa]],
  ["two sets waited with no signal, 0 ms", 300, [], async (a, b) => { a.st.off = true; await a.put(0, ...A); await a.put(1, 9, 0, 40); await nap(500); a.st.off = false; await a.ev("(flush(), 1)"); await b.put(0, ...B); }, [sa, sb, "9@0x40"]],
  ["two sets waited with no signal, 600 ms", 300, [], async (a, b) => { a.st.off = true; await a.put(0, ...A); await a.put(1, 9, 0, 40); await nap(500); a.st.off = false; await a.ev("(flush(), 1)"); await nap(600); await b.put(0, ...B); }, [sa, sb, "9@0x40"]],
  ["a fast double save", 300, [], async (a, b) => { await a.put(0, ...A); await a.put(0, ...A); await b.put(0, ...B); await b.put(0, ...B); }, [sa, sb]]);
// all five places are taken: one of the two stays, the other device says that its set is not saved
const full = (label, gap) => (async () => { const lat = 300, net = { lat: 0 }, S = F.make(seed()), [a, b] = await Promise.all([phone(S, net), phone(S, net)]);
  for (const [k, s] of four.entries()) { await a.put(k, ...s); await a.idle(); } await nap(2500); await b.fresh(); net.lat = lat;
  await a.put(4, ...A); await nap(gap); await b.put(4, ...B); await nap(9000);
  const got = cells(S, a.r), who = got.includes(sa) ? [b, sb] : [a, sa]; check(`${label}: five sets, one of the two`, [[...s4, sa], [...s4, sb]].some(w => w.sort().join() === got), got);
  if (gap) check(`${label}: the set that was there first is not overwritten`, got.includes(sa), got);
  const see = await who[0].page.evaluate(() => ({ t: (document.querySelector(".nosavemsg") || { textContent: "" }).textContent, b: document.getElementById("banner").textContent }));
  check(`${label}: the person sees "Not saved" on that device`, see.t === "Not saved. Tap Retry." && /not saved/.test(see.b), see); check(`${label}: the set is still on that device`, (await who[0].sets()).includes(who[1]), await who[0].sets());
  await who[0].ev("flush().then(() => 1)"); await nap(1500); check(`${label}: Retry overwrites nothing`, cells(S, a.r) === got, cells(S, a.r));
  const other = who[0] === a ? b : a; check(`${label}: no message on the other device`, !/not saved/i.test(await other.page.evaluate(() => document.getElementById("banner").textContent)));
  await other.wipe(1); await other.idle(); await who[0].ev("flush().then(() => 1)"); await nap(2500);   // a place is free now: Retry works
  check(`${label}: Retry saves it when a place is free`, cells(S, a.r).includes(sa) && cells(S, a.r).includes(sb) && !cells(S, a.r).includes(s4[1]), cells(S, a.r));
  check(`${label}: no page errors`, !a.errs.length && !b.errs.length, [...a.errs, ...b.errs].slice(0, 2)); await a.browser.close(); await b.browser.close(); })();
// one device on a slow signal: "saved" comes after the same four requests as before, and the check is sent later
const alone = async () => { const net = { lat: 0 }, S = F.make(seed()), a = await phone(S, net); net.lat = 900; a.st.reads.length = 0;
  const t0 = await a.ev("performance.now()"); await a.put(0, ...A); await until(() => a.page.evaluate(() => window.__saved)); const ms = await a.page.evaluate(() => window.__saved) - t0, n = a.st.reads.length;
  check("one device, 900 ms: saved after four requests, no longer", ms < 4600 && n === 3, { ms, n }); await nap(6000);
  check("one device: the check after the write runs once, later", a.st.reads.filter(r => r === `Log!A${a.r}:AV${a.r}`).length === 1, a.st.reads); check("one device: one set in the sheet", cells(S, a.r) === sa, cells(S, a.r)); check("one device: no page errors", !a.errs.length, a.errs); await a.browser.close(); };
(async () => { const only = process.env.ONLY, all = [...jobs.map(j => [j[0], () => run(...j)]), ["full, 0 ms", () => full("full, 0 ms", 0)], ["full, 1500 ms", () => full("full, 1500 ms", 1500)], ["one device", alone]].filter(([l]) => !only || l.includes(only));
  await Promise.all(Array.from({ length: 4 }, async () => { while (all.length) await all.shift()[1](); })); })().catch(e => { console.log("CRASH", e); process.exit(1); });
