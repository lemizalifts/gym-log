/* A lift renamed on the phone while the Library, Log or Program tab was sorted (or a row deleted) on a PC (22 Dec).
   The rename wrote each row by number and changed the row's own name, so the sorted-row check (SH1) skipped it: other
   lifts got the new name and the renamed lift kept its old one. Uses the sheet kept in memory (tools/test/years.js). */
const { open, check } = require("../lib.js"), Y = require("../years.js");
const COL = { Library: ["A5", "AL400", 0], Log: ["A5", "AV700", 26], Program: ["A5", "Q45", 16] };
const start = async () => { let S;
  const h = await open({ token: true, hash: "#today", now: "2026-12-16T09:00:00", ls: { "gl.practiceAsked": 1 }, mut: D => { S = Y.fake(D); }, route: (page, ctx) => S.route(ctx) });
  for (let i = 0; i < 300 && !S.backups.length; i++) await h.page.waitForTimeout(100);   // the copy is made after the first read of the sheet: a late first read would change the rows under the test
  await h.page.waitForTimeout(500);
  const all = t => S.get(`${t}!${COL[t][0]}:${COL[t][1]}`).map(r => r.map(v => String(v ?? "")));
  const flip = t => { const w = { Library: 38, Log: 48, Program: 17 }[t], v = all(t), n = v.findLastIndex(r => r.some(Boolean)) + 1; S.write([{ range: `${t}!A5`, values: v.slice(0, n).reverse().map(r => Array.from({ length: w }, (_, i) => r[i] ?? "")) }]); };
  const settle = async () => { await h.page.waitForFunction(() => window.__ev("queue.length === 0 && !flushing"), null, { timeout: 30000 }).catch(() => {}); await h.page.waitForTimeout(400); };
  const from = await h.ev(`D.log.map(v => v && v[26]).find(n => n && libRowOf(n) >= 0 && D.prog.some(p => p && p[16] === n) && D.log.filter(v => v && v[26] === n).length > 1)`);
  // the rows as a set, with the old name changed to the new one: what the sheet must hold after the rename, in any order
  const want = (t, to) => all(t).map(r => { const c = r.slice(); if (c[COL[t][2]] === from) { const p = { Library: 0, Log: 2, Program: 3 }[t]; c[COL[t][2]] = to; if (t !== "Library" && c[p].replace(/ \[.*\]$/, "").trim() === from) c[p] = c[p].replace(from, to); } return key(t, c); }).filter(Boolean).sort();
  const key = (t, r) => (t === "Library" ? r.slice(0, 20) : t === "Log" ? [...r.slice(0, 8), r[26]] : [...r.slice(0, 5), r[16]]).map(v => v && v !== "0" ? v : "").join("|").replace(/\|+$/, "");
  const got = t => all(t).map(r => key(t, r)).filter(Boolean).sort();
  const diff = (a, b) => [a.filter(x => !b.includes(x)).slice(0, 2), b.filter(x => !a.includes(x)).slice(0, 2)];
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  return { h, S, from, flip, settle, want, got, diff, same, all }; };
const ren = (h, from, to) => h.ev(`(() => { const v = D.lib[libRowOf(${JSON.stringify(from)})]; return renameLift(${JSON.stringify(from)}, ${JSON.stringify(to)}, MUSC.map((_, k) => +v[k < 19 ? k + 1 : k + 14] || 0)); })()`).catch(() => {});
const cases = {
  async R0() { const { h, from, settle, want, got, diff, same } = await start(), w = ["Library", "Log", "Program"].map(t => [t, want(t, "Renamed lift")]);
    await ren(h, from, "Renamed lift"); await settle();
    for (const [t, x] of w) check(`R0 with no sort, a rename is right in ${t}`, same(got(t), x), [from, diff(got(t), x)]); return h; },
  ...Object.fromEntries(["Library", "Log", "Program"].map((t, i) => ["R" + (i + 1), async () => { const { h, from, flip, settle, want, got, diff, same } = await start(); flip(t); const x = want(t, "Renamed lift");
    await ren(h, from, "Renamed lift"); await settle();
    check(`R${i + 1} the ${t} tab was sorted on the PC: the rename reaches only the lift's own rows`, same(got(t), x) && await h.ev("queue.length") === 0, [from, diff(got(t), x)]); return h; }])),
  async R4() { const { h, S, from, flip, settle, want, got, diff, same } = await start(); let n = 0, sorted = false; const x = want("Log", "Renamed lift");
    S.fail = r => n && !sorted ? "abort" : r.method === "POST" && /values:batchUpdate/.test(r.path) && JSON.stringify(r.body).includes("Renamed lift") && n++ === 0 ? "lost" : undefined;
    await ren(h, from, "Renamed lift"); await h.page.waitForTimeout(300); flip("Log"); sorted = true; await h.page.waitForTimeout(1500); await h.ev("flush()"); await settle();
    check("R4 a rename sent again after a lost answer and a sort is right and does not get stuck", n > 1 && same(got("Log"), x) && await h.ev("queue.length") === 0, [n, await h.ev("queue.length"), diff(got("Log"), x)]); return h; },
  async R5() { const { h, S, from, flip, settle, want, got, diff, same, all } = await start(); const r = await h.ev(`D.log.findIndex(v => v && v[26] === ${JSON.stringify(from)})`), who = all("Log")[r].slice(0, 2);
    S.fail = () => "abort"; ren(h, from, "Renamed lift"); await h.page.waitForTimeout(500); h.ev(`enqueue([{ range: "Log!T${r + 5}", values: [["note after"]] }])`).catch(() => {}); await h.page.waitForTimeout(1200);
    flip("Log"); const x = want("Log", "Renamed lift"); S.fail = null; await h.ev("flush()"); await settle();
    const notes = all("Log").filter(v => v[19] === "note after");
    check("R5 no signal, a rename, then a note, then a sort: both reach the lift's own row", same(got("Log"), x) && notes.length === 1 && notes[0][26] === "Renamed lift" && notes[0].slice(0, 2).join() === who.join(), [notes.map(v => [v[0], v[1], v[26]]), who, diff(got("Log"), x)]); return h; },
  async R6() { const { h, S, from, settle, got, all } = await start(); const v = all("Library"), i = v.findIndex(r => r[0] === from), next = v[i + 1][0];
    S.write([{ range: `Library!A${i + 5}`, values: [...v.slice(i + 1), []].map(r => Array.from({ length: 38 }, (_, c) => r[c] ?? "")) }]);
    await ren(h, from, "Renamed lift"); await settle();
    check("R6 the lift's Library row was deleted on the PC: the next lift keeps its name and nothing is stuck", all("Library").some(r => r[0] === next) && await h.ev("queue.length") === 0 && all("Log").some(r => r[26] === "Renamed lift"), [next, await h.ev("queue.length")]); return h; },
  async R7() { const { h, settle, flip, all } = await start(), n = await h.ev(`(() => { const s = {}; D.prog.forEach(v => { if (v && v[16] && libRowOf(v[16]) >= 0) s[v[16]] = (s[v[16]] || 0) + 1; }); return Object.keys(s).find(k => s[k] > 1); })()`);
    const days = all("Program").filter(r => r[16] === n).map(r => r.slice(4, 7).join()).sort(), others = all("Program").filter(r => r[16] && r[16] !== n).map(r => r[16]).sort(); flip("Program");
    await ren(h, n, "Renamed lift"); await settle();
    check("R7 a lift on two days of a sorted Program tab: both rows are renamed and nothing is stuck", days.length > 1 && await h.ev("queue.length") === 0 && all("Program").filter(r => r[16] === "Renamed lift").map(r => r.slice(4, 7).join()).sort().join("/") === days.join("/") && all("Program").filter(r => r[16] && r[16] !== "Renamed lift").map(r => r[16]).sort().join() === others.join(), [n, days, await h.ev("queue.length")]); return h; },
  async R8() { const { h, from, settle, flip, all } = await start(), was = all("Library").map(r => r[0]).filter(Boolean).sort().join(); flip("Library"); await ren(h, from, from); await settle();
    check("R8 only the muscles changed, after a sort: no other lift is overwritten", all("Library").map(r => r[0]).filter(Boolean).sort().join() === was); return h; },
  async R9() { const { h, S, from, settle, flip, all } = await start(); flip("Log"); let n = 0;
    S.fail = r => r.method === "POST" && /values:batchUpdate/.test(r.path) && n++ === 0 ? "abort" : undefined; ren(h, from, "Renamed lift"); await h.page.waitForTimeout(900); S.fail = r => r.method === "POST" ? "abort" : undefined;
    await h.ev("refresh(true)").catch(() => {}); await h.page.waitForTimeout(900);
    const r = await h.ev(`D.log.findIndex(v => v && v[26] === "Renamed lift")`); h.ev(`enqueue([{ range: "Log!T${r + 5}", values: [["note after"]] }])`).catch(() => {}); await h.page.waitForTimeout(900);
    S.fail = q => q.method === "POST" && JSON.stringify(q.body).includes("note after") && n++ < 3 ? "abort" : undefined; for (let i = 0; i < 5; i++) { await h.ev("flush()"); await h.page.waitForTimeout(300); } await settle();
    const got = all("Log").filter(v => v[19] === "note after"); check("R9 a note saved behind a moved rename is sent to the lift's own row and does not get stuck", await h.ev("queue.length") === 0 && got.length === 1 && got[0][26] === "Renamed lift", [r, await h.ev("queue.length"), got.map(v => v[26])]); return h; },
  async R11() { const { h, S, from, settle, flip, all } = await start(), r = await h.ev(`D.log.findIndex(v => v && v[26] === ${JSON.stringify(from)})`), who = all("Log")[r].slice(0, 3).join(); let n = 0; flip("Log");
    S.fail = q => q.method === "GET" && /ranges=Log(!|%21)A/.test(q.url) && n++ === 0 ? "abort" : undefined;   // only the read that checks the row gets no answer
    h.ev(`enqueue([{ range: "Log!T${r + 5}", values: [["note after"]] }])`).catch(() => {}); await h.page.waitForTimeout(1500); await h.ev("flush()"); await settle();
    const got = all("Log").filter(v => v[19] === "note after"); check("R11 the check of a row got no answer: the save waits for the next try, and is not sent to a row that was not checked", n > 0 && got.length === 1 && got[0].slice(0, 3).join() === who && await h.ev("queue.length") === 0, [n, who, got.map(v => v.slice(0, 3).join()), await h.ev("queue.length")]); return h; },
  async R10() { const { h, S, from, settle, flip, all } = await start(), n = await h.ev(`(() => { let i = 0; D.log.forEach(v => { if (v && v[26] && i++ < 60) { v[2] = v[26] = ${JSON.stringify(from)}; } }); return i; })()`);
    for (const [i, v] of (await h.ev("JSON.stringify(D.log.map(v => [v[2], v[26]]))").then(JSON.parse)).entries()) S.write([{ range: `Log!C${i + 5}`, values: [[v[0] ?? ""]] }, { range: `Log!AA${i + 5}`, values: [[v[1] ?? ""]] }]);
    const cnt = x => all("Log").filter(r => r[26] === x).length, was = cnt(from); flip("Log"); let long = 0; h.page.on("request", r => { long = Math.max(long, r.url().length); });
    await ren(h, from, "Renamed lift"); await settle();
    check("R10 a rename of 60 or more rows after a sort: all are renamed and no request address is over 2,000 letters", n > 59 && was > 59 && cnt("Renamed lift") === was && cnt(from) === 0 && await h.ev("queue.length") === 0 && long < 2000, [was, cnt("Renamed lift"), long, await h.ev("queue.length")]); return h; },
};
(async () => { const todo = Object.values(cases); await Promise.all([1, 2, 3, 4, 5].map(async () => { for (let f; (f = todo.shift());) { const h = await f(); await h.browser.close(); } })); })();   // five at a time
