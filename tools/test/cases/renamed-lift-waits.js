// A set waits on the phone, the lift gets a corrected name on the PC, and the phone reads the sheet before it can send: the queue stopped with "is no longer on row ...".
const { open, check, until } = require("../lib.js");
const NEW = "Corrected name";
const run = async (n, edit, test, again, added) => {
  const h = await open({ now: "2026-12-21T09:00:00", hash: "#train", token: true, sheet: true }); await until(h, "!queue.length && !!D", 15000); await h.page.waitForTimeout(1200);
  const pick = added ? "rows.find(x => x.r === 399)" : "dayRows(week, day)[0]";
  if (added) { h.sheet.write("Log!A399:C399", [["2", "D1", "Added lift"]], "RAW"); h.sheet.write("Log!AA399", [["Added lift"]], "RAW"); await h.ev("loadAll().then(() => 1)"); }
  const [r, old] = await h.ev(`(x => [x.r, x.plain])(${pick})`), S = h.sheet, read = a => S.read(a), put = (a, v) => S.write(a, [[v]], "RAW"), row = k => read(`Log!A${k}:AV${k}`)[0];
  let stop = true; await h.page.route(/values:batchUpdate/, x => stop && x.request().method() === "POST" ? x.abort() : x.fallback());
  await h.ev(`(x => { x.load = "44"; x.s[0] = { reps: "9", rir: "2", load: "44", split: "", part: "", side: "", v: "" }; return writeLog(x, "sets").then(() => 1, () => 1); })(${pick})`); await until(h, "queue.length > 0", 8000);
  const all = name => { read("Log!A5:AV700").forEach((v, i) => { if (String(v[2] || "").startsWith(old)) { put(`Log!C${i + 5}`, name); put(`Log!AA${i + 5}`, name); } }); read("Program!A5:AM45").forEach((v, i) => { if (String(v[3] || "").startsWith(old)) { put(`Program!D${i + 5}`, name); put(`Program!Q${i + 5}`, name); } }); };
  await edit({ h, r, all, put, row, read }); await h.ev("loadAll().then(() => 1, () => 1)"); await h.ev("loadAll().then(() => 1, () => 1)");
  if (again) { await h.page.reload(); await until(h, "!!D", 15000); }
  stop = false; await h.ev("(qAgain(), flush().catch(() => 1).then(() => 1))"); await until(h, "!queue.length", 4000).catch(() => {});
  await test({ h, r, row, read, q: await h.ev("queue.length"), b: await h.ev('document.querySelector("#banner").innerText') }); check(`${n}: no page errors`, !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
};
// a full read is on its way while a badge lands: the old name in its answer is no correction
const badge = async () => {
  const h = await open({ now: "2026-12-21T09:00:00", hash: "#train", token: true, sheet: true }); await until(h, "!queue.length && !!D", 15000); await h.page.waitForTimeout(1200);
  const r = await h.ev("dayRows(week, day)[0].r"); let free, held = false, stop = false; const go = new Promise(f => free = f);
  await h.page.route(/values:batchGet/, async x => { const u = decodeURIComponent(x.request().url()); if (held || !u.includes("Library!A5")) return x.fallback(); held = true; const body = JSON.stringify(h.sheet.handle("GET", x.request().url(), null).body); await go; return x.fulfill({ status: 200, contentType: "application/json", body }); });
  await h.page.route(/values:batchUpdate/, x => stop && x.request().method() === "POST" ? x.abort() : x.fallback());
  const load = h.ev("loadAll().then(() => 1, () => 1)"); for (let i = 0; i < 100 && !held; i++) await h.page.waitForTimeout(30);
  await h.ev(`setMods(rows.find(x => x.r === ${r}), ["LP"]).then(() => 1, () => 1)`); await until(h, "!queue.length", 8000); stop = true;
  await h.ev(`(x => { x.load = "44"; x.s[0] = { reps: "9", rir: "2", load: "44", split: "", part: "", side: "", v: "" }; return writeLog(x, "sets").then(() => 1, () => 1); })(rows.find(x => x.r === ${r}))`); await until(h, "queue.length > 0", 8000);
  free(); await load; stop = false; await h.ev("(qAgain(), flush().catch(() => 1).then(() => 1))"); await until(h, "!queue.length", 4000).catch(() => {}); const v = h.sheet.read(`Log!A${r}:AV${r}`)[0];
  check("CONTROL a badge that lands during a read: the set is saved on its lift", held && await h.ev("queue.length") === 0 && /\[LP\]/.test(v[2]) && String(v[8]) === "9", [held, v.slice(0, 10), await h.ev('document.querySelector("#banner").innerText')]); await h.browser.close();
};
(async () => {
  await Promise.all([
    ...[["", false], [", also when the app was closed before it could send", true]].map(([t, again]) => run("a corrected name" + t, ({ all }) => all(NEW), ({ row, r, q, b }) => { const v = row(r); check("the set goes to its own row, under the corrected name" + t, q === 0 && v[2] === NEW && String(v[7]) === "44" && String(v[8]) === "9", [q, v.slice(0, 10), b]); }, again)),
    run("CONTROL another lift of the plan is in that row", ({ h, r, put }) => h.ev("dayRows(week, day)[1].name").then(n => { put(`Log!C${r}`, n); put(`Log!AA${r}`, n); }), ({ row, r, q }) => check("CONTROL the set does not go onto another lift of the plan", q > 0 && String(row(r)[8] || "") === "", [q, row(r).slice(0, 10)])),
    ...[["moves down one row", async ({ h, r, put, row }, old) => { put(`Log!C${r}`, "Brand new lift"); put(`Log!AA${r}`, "Brand new lift"); await h.ev("loadAll().then(() => 1)"); put(`Log!C${r + 1}`, old); put(`Log!AA${r + 1}`, old); }], ["changes places with the next one, through another name", async ({ h, r, put, row }, old) => { const b = row(r + 1)[2]; for (const [k, n] of [[r, "Temporary name"], [r + 1, old], [r, b]]) { await h.ev("loadAll().then(() => 1)"); put(`Log!C${k}`, n); put(`Log!AA${k}`, n); } }]].map(([t, f]) => run("the lift " + t, x => f(x, x.row(x.r)[2]), ({ row, r, q }) => check(`the lift ${t}: the set goes with it`, q === 0 && String(row(r)[8] || "") === "" && String(row(r + 1)[8]) === "9", [q, row(r).slice(0, 10), row(r + 1).slice(0, 10)]))),
    run("CONTROL a lift of the Library", ({ h, all }) => h.ev("libList().find(e => !(D.log || []).some(v => stripTags(v && v[2]) === e.name)).name").then(all), ({ row, r, q }) => check("CONTROL the lift was replaced by another one of the Library: the set waits", q > 0 && String(row(r)[8] || "") === "", [q, row(r).slice(0, 10)])),
    run("CONTROL a deleted row", ({ h, r, put }) => { h.sheet.shift(h.sheet.tabs.get("Log"), "ROWS", r - 1, -1); put(`Log!C${r}`, "Corrected next"); put(`Log!AA${r}`, "Corrected next"); }, ({ row, r, q }) => check("CONTROL the row was deleted and the next lift got a new name: the set waits", q > 0 && String(row(r)[8] || "") === "", [q, row(r).slice(0, 10)])),
    run("CONTROL a new plan without its mark", ({ put, read }) => read("Log!A5:C398").forEach((v, i) => { if (v[2]) { put(`Log!C${i + 5}`, "New lift " + i % 6); put(`Log!AA${i + 5}`, "New lift " + i % 6); } }), ({ row, r, q }) => check("CONTROL all lifts have new names: the set waits", q > 0 && String(row(r)[8] || "") === "", [q, row(r).slice(0, 10)])),
    run("CONTROL an added lift moves up", async ({ h, r, put }) => { h.sheet.write("Log!A399:C399", [["2", "D1", "Extra lift"]], "RAW"); await h.ev("loadAll().then(() => 1)"); put(`Log!C${r}`, "Extra lift"); put(`Log!AA${r}`, "Extra lift"); }, ({ row, r, q }) => check("CONTROL the row now names an added lift that the phone knows: the set waits", q > 0 && String(row(r)[8] || "") === "", [q, row(r).slice(0, 10)])),
    run("CONTROL the same lift twice in a day", async ({ h, r, put, read }) => { const n = read(`Log!C${r}`)[0][0]; put(`Log!C${r + 1}`, n); put(`Log!AA${r + 1}`, n); await h.ev("loadAll().then(() => 1)"); put(`Log!C${r}`, "Replacement lift"); put(`Log!AA${r}`, "Replacement lift"); }, ({ row, r, q }) => check("CONTROL one of two rows with the same lift got another name: the set goes to the row that kept it", q === 0 && String(row(r)[8] || "") === "" && String(row(r + 1)[8]) === "9", [q, row(r).slice(0, 10), row(r + 1).slice(0, 10)])),
    badge(),
    run("CONTROL an added lift", ({ all }) => all("Lift of another phone"), ({ row, r, q }) => check("CONTROL another phone removed an added lift and put its own there: the set waits", q > 0 && r === 399 && String(row(r)[8] || "") === "", [q, row(r).slice(0, 10)]), false, true),
    run("CONTROL a new plan", ({ all, put }) => { all("Lift of the new plan"); put("Program!A3", "Plan saved 2026-12-21T09:30:00.000Z"); }, ({ row, r }) => check("CONTROL a set of the old plan does not go onto a lift of a new plan", String(row(r)[8] || "") === "", row(r).slice(0, 10)))]);
})();
