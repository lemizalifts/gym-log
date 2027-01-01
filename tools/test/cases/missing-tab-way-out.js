// A missing or renamed tab, or a moved Log column (#746): the message had only Try again, so a person with the wrong file could not leave it.
const { open, check, until } = require("../lib.js"), F = require("../fakesheet.js"), { FakeSheet } = require("../monkey-sheet.js");
// In coach view the button would take the coach's own sheet and waiting sets off the phone. "Back to my sheet" is the way out there.
const coach = async () => { const h = await open({ now: "2026-12-21T09:00:00", hash: "#train", token: true, sheet: true }); await until(h, "D.sid === 'x' && !flushing", 15000);
  const ok = { status: 200, contentType: "application/json" }, L = new FakeSheet(JSON.parse(await h.ev("JSON.stringify(D)"))); let gone = false;
  await h.page.route(/googleapis\.com/, r => { const q = r.request(), u = decodeURIComponent(q.url()); if (!/\/LIFTER/.test(u)) return r.fallback();
    if (gone && /Log!/.test(u)) return r.fulfill({ ...ok, status: 400, body: JSON.stringify({ error: { code: 400, message: "Unable to parse range: Log!A5:AV700" } }) });
    const a = L.handle(q.method(), q.url(), q.postData()); return a ? r.fulfill({ ...ok, status: a.status, body: JSON.stringify(a.body) }) : r.abort(); });
  await h.ev(`(pickSheet = async () => "LIFTER", gfetch = async () => ({ json: async () => ({ name: "Log", owners: [{ displayName: "Alex Smith" }] }) }), 1)`);
  await h.ev("cvOpen().then(() => 1)"); gone = true; await h.ev("refresh(true).then(() => 1)");
  const b = await h.ev(`[...document.querySelectorAll("#banner button, .cvbar button")].map(x => x.textContent).sort().join()`); check("coach view, the lifter has no Log tab: Try again and Back to my sheet only", b === "Back to my sheet,Try again", b); await h.browser.close(); };
// The own sheet lost its tab first, then coach view opens: the old message is still there. The tap must not take the own sheet and the waiting set.
const stale = async () => { const S = F.make(JSON.parse(JSON.stringify(require("../seed.json")))), L = F.make(JSON.parse(JSON.stringify(require("../seed.json")))); delete S.tabs.Log;
  const h = await open({ now: "2026-12-21T09:00:00", hash: "#today", token: true, google: S.handler }); let asked = 0; h.page.on("dialog", d => { asked++; d.accept(); }); await until(h, `document.querySelector("#banner button")`, 12000);
  await h.page.route(/googleapis\.com.*LIFTER/, r => L.handler(r, new URL(r.request().url()))); await h.ev(`(queue.push({ id: "w", t: 1, data: [{ range: "Log!H5", values: [["8"]] }] }), 1)`);
  await h.ev(`(pickSheet = async () => "LIFTER", gfetch = async () => ({ json: async () => ({ name: "Log", owners: [{ displayName: "Alex Smith" }] }) }), 1)`); await h.ev("cvOpen().then(() => 1)");
  await h.ev(`(document.querySelector("#banner [data-act=othersheet]")?.click(), 1)`); await h.page.waitForTimeout(500);
  check("an old message in coach view: the own sheet and the waiting set stay, no question", await h.ev(`settings.sheetId === "x" && queue.some(q => q.id === "w") && !!document.querySelector(".cvbar")`) && !asked, [asked, await h.ev("settings.sheetId + queue.length")]); await h.browser.close(); };
// "Try again", then the button before Google answers: the late answer must not go over the setup page
const late = async next => { const S = F.make(JSON.parse(JSON.stringify(require("../seed.json")))); delete S.tabs.Log; let go, hold = null;
  const h = await open({ now: "2026-12-21T09:00:00", hash: "#today", token: true, google: async (r, u) => { if (hold && /values/.test(u.href)) await hold; return S.handler(r, u); }, ls: { "gl.cache": null } }); h.page.on("dialog", d => d.accept());
  await until(h, `document.querySelector("#banner button")`, 12000); hold = new Promise(r => go = r); await h.ev(`(window.late = refresh(true), 1)`); await h.page.click("#banner [data-act=othersheet]").catch(() => {}); await h.page.waitForTimeout(300);
  if (next) await h.ev(`(settings.sheetId = "NEW", 1)`); go(); await h.ev("window.late.then(() => 1)"); await h.page.waitForTimeout(300); const t = await h.ev(`document.querySelector("#view").innerText.slice(0, 40) + "|" + document.querySelector("#banner").innerText`); check(`a late answer leaves the setup page${next ? ", also when the next sheet is picked" : ""}`, /your training sheet/i.test(t) && t.endsWith("|"), t); await h.browser.close(); };
(async () => {
  const run = async (n, brk) => { const S = F.make(JSON.parse(JSON.stringify(require("../seed.json")))); brk(S); const h = await open({ now: "2026-12-21T09:00:00", hash: "#today", token: true, google: S.handler, ls: { "gl.cache": null } });
    await until(h, `document.querySelector("#banner button")`, 12000); const b = await h.ev(`[...document.querySelectorAll("#banner button")].map(x => x.textContent)`); check(`${n}: Try again and Use another sheet`, b.join() === "Try again,Use another sheet", [b, await h.ev(`document.querySelector("#banner").textContent`)]); await h.browser.close(); };
  await Promise.all([coach(), stale(), late(), late(true), run("no Log tab", S => { delete S.tabs.Log; }), run("no Program tab", S => { delete S.tabs.Program; }), run("a Log column is gone", S => S.tabs.Log.rows.forEach(r => r && r.splice(1, 1)))]);
})();
