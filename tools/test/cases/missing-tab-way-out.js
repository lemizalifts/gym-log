// A missing or renamed tab, or a moved Log column (#746): the message had only Try again, so a person with the wrong file could not leave it.
const { open, check, until } = require("../lib.js"), F = require("../fakesheet.js");
(async () => {
  const run = async (n, brk) => { const S = F.make(JSON.parse(JSON.stringify(require("../seed.json")))); brk(S); const h = await open({ now: "2026-12-21T09:00:00", hash: "#today", token: true, google: S.handler, ls: { "gl.cache": null } });
    await until(h, `document.querySelector("#banner button")`, 12000); const b = await h.ev(`[...document.querySelectorAll("#banner button")].map(x => x.textContent)`); check(`${n}: Try again and Use another sheet`, b.join() === "Try again,Use another sheet", [b, await h.ev(`document.querySelector("#banner").textContent`)]); await h.browser.close(); };
  await Promise.all([run("no Log tab", S => { delete S.tabs.Log; }), run("no Program tab", S => { delete S.tabs.Program; }), run("a Log column is gone", S => S.tabs.Log.rows.forEach(r => r && r.splice(1, 1)))]);
})();
