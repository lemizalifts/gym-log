const { open, until, check } = require("../lib.js");
// "Save session" waits for the sheet. A person who opened another page while it said "Saving…" lost the session: the form was read after the wait.
(async () => {
  const h = await open({ now: "2026-12-21T09:00:00", hash: "#plan/cardio", token: true, sheet: true }), P = h.page; await until(h, "D && !queue.length", 9000); await h.ev("cardioTab().then(() => 1)");
  let hold = 0, bad = 0; await P.route(/values:batchGet|:batchUpdate/, async r => { const u = decodeURIComponent(r.request().url()); if (hold && /Cardio!/.test(u)) await new Promise(f => setTimeout(f, 1200)); if (bad && /\/[^/]*:batchUpdate/.test(u) && !/values:/.test(u)) { await new Promise(f => setTimeout(f, 600)); return r.fulfill({ status: 403, contentType: "application/json", body: '{"error":{"code":403,"message":"no"}}' }); } return r.fallback(); });
  const form = m => P.evaluate(m => { const q = s => document.querySelector(s); q('[data-cd="t"] [data-v="Bike"]').click(); q("#cdMin").value = m; q("#cdMin").dispatchEvent(new Event("input", { bubbles: true })); q("#cdTime").value = "07:15"; q("#cdWork").value = "180"; q("#cdWorkU").value = "W"; q("#cdHot").checked = true; q("#cdDet").value = "hill"; q("[data-act=cdsave]").click(); }, m);
  const go = async to => { await P.evaluate(to => { location.hash = to; }, to); await P.waitForTimeout(300); }, list = () => (h.sheet.read("Cardio!A2:J9") || []).filter(v => v && v[0]).map(v => v.slice(0, 9).join(" ")).join(" | ");
  // the first visit of Train loads files and draws the page again when each one is there: wait for that first, so a new drawing below can only come from the save
  await go("#train"); await P.evaluate(() => new Promise(f => { let i, n = 0; const t = setInterval(() => { const j = document.querySelector("#view input[data-a=load]"); n = j && j === i ? n + 1 : 0; i = j; if (n > 14) { clearInterval(t); f(); } }, 100); })); await go("#plan/cardio");
  hold = 1; await form("37"); await P.waitForTimeout(150); await go("#train"); await P.evaluate(() => { const i = [...document.querySelectorAll("#view input[data-a=load]")].find(i => i.offsetParent); i.focus(); i.value = "42"; i.mine = 1; });
  await until(h, "D.cardio.length === 1 && !queue.length", 7000);
  check("the session is in the sheet with each field", list() === "2026-12-21 Bike 37 easy hill  07:15 180 W Hot", list());
  check("the box that the person types in on the new page is not drawn again", await P.evaluate(() => document.activeElement.mine === 1 && document.activeElement.value === "42"));
  await go("#plan/cardio"); await form("21"); await until(h, "D.cardio.length === 2 && !queue.length", 7000); await P.waitForTimeout(200);
  check("a save on the page itself works as before, and the form is empty again", /Bike 21/.test(list()) && await P.evaluate(() => document.querySelector("#cdMin").value !== "21"), list());
  await form("52"); await P.waitForTimeout(100); await go("#today"); await go("#plan/cardio"); await P.evaluate(() => { const i = document.querySelector("#cdMin"); i.focus(); i.value = "6"; }); await until(h, "D.cardio.length === 3 && !queue.length", 7000); await P.waitForTimeout(200);
  check("back on the page: the list shows the saved session, and the new minutes stay", await P.evaluate(() => /52 min/.test(document.querySelector("#view").innerText) && document.querySelector("#cdMin").value === "6"), await P.evaluate(() => document.querySelector("#cdMin").value));
  const own = await h.ev("settings.sheetId"), n = list(); await form("63"); await P.waitForTimeout(100); await h.ev('(settings.sheetId = "other", 1)'); await P.waitForTimeout(1900);
  check("another sheet is opened while it saves: nothing goes into it, and a message says so", list() === n && !await h.ev("queue.length") && /another sheet/.test(await P.evaluate(() => document.querySelector("#cdmsg").textContent)) && await P.evaluate(() => !document.querySelector("[data-act=cdsave]").disabled), list()); await h.ev(`(settings.sheetId = ${JSON.stringify(own)}, 1)`);
  await h.ev('(D.cardio = null, 1)'); bad = 1; await form("44"); await P.waitForTimeout(100); await go("#today"); await P.waitForTimeout(1500);
  const b = await P.evaluate(() => document.querySelector("#banner").innerText); check("the tab cannot be made: the message shows on the other page too", /tab could not be made/i.test(b), b);
  check("no page errors", !h.errs.length, h.errs); process.exit();
})();
