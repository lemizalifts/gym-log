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
(async () => {
  const run = async (n, brk) => { const S = F.make(JSON.parse(JSON.stringify(require("../seed.json")))); brk(S); const h = await open({ now: "2026-12-21T09:00:00", hash: "#today", token: true, google: S.handler, ls: { "gl.cache": null } });
    await until(h, `document.querySelector("#banner button")`, 12000); const b = await h.ev(`[...document.querySelectorAll("#banner button")].map(x => x.textContent)`); check(`${n}: Try again and Use another sheet`, b.join() === "Try again,Use another sheet", [b, await h.ev(`document.querySelector("#banner").textContent`)]); await h.browser.close(); };
  await Promise.all([coach(), run("no Log tab", S => { delete S.tabs.Log; }), run("no Program tab", S => { delete S.tabs.Program; }), run("a Log column is gone", S => S.tabs.Log.rows.forEach(r => r && r.splice(1, 1)))]);
})();
