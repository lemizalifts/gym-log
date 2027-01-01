// Behind the setup, Tab went through the hidden app: on a PC 90 presses did not reach "Let's go" (1 Jan).
const { open, check } = require("../lib.js");
const where = () => { const a = document.activeElement; return a === document.body ? "page" : a.closest("#agegate") ? "AGE" : !a.closest("#onboard") ? "APP " + a.className : a.closest(".op-rail") ? "RAIL" : a.textContent.trim(); };
const tabs = async (p, n = 8) => { const l = []; for (let i = 0; i < n; i++) { await p.keyboard.press("Tab"); l.push(await p.evaluate(where)); } return l; };
(async () => { await Promise.all([["PC", [1400, 900]], ["phone", [390, 844]]].map(async ([name, vp]) => {
  const h = await open({ ls: { "gl.onboarded": false }, vp, now: "2026-12-21T09:00:00" }), p = h.page;
  await p.waitForSelector("#onboard.on :is(#obpGo, #obGo)"); await p.waitForTimeout(600);
  let s = await tabs(p); check(name + ": Tab reaches Let's go first, never the app or the hidden step list", s[0] === "Let's go" && !s.some(x => /^(APP|RAIL)/.test(x)), s);
  const back = await p.evaluate(() => document.querySelector("#view").innerText.trim().length); check(name + ": the page behind keeps its text", back > 20, back);
  // a part of the app that is drawn after the setup opened (a wider window, the first answer of the sheet)
  if (name === "phone") { await p.setViewportSize({ width: 1400, height: 900 }); await p.waitForSelector("#side", { state: "attached" }); await p.waitForTimeout(600); s = await tabs(p); check("a window that grows: the new side bar is no Tab stop", !s.some(x => /^APP/.test(x)), s); await p.setViewportSize({ width: 390, height: 844 }); }
  // the bar of the new-user preview lies above the setup
  await h.ev(`document.body.insertAdjacentHTML("beforeend", '<div class="pvbar" id="pvbar"><button type="button" id="pvx">Exit</button></div>'); document.getElementById("pvx").addEventListener("click", () => { window.pvHit = 1; }); 1`); await p.click("#pvx", { timeout: 3000 }).catch(() => {});
  check(name + ": the Exit button of the preview works", await p.evaluate(() => window.pvHit === 1)); await p.evaluate(() => document.getElementById("pvbar").remove());
  await h.ev(`settings.ageOk = { band: "adult", at: "2026-12-21" }`); await h.ev("obApi.obFinish(true)"); await p.waitForSelector("#onboard", { state: "detached" }); s = await tabs(p, 3);
  check(name + ": after the setup Tab reaches the app again", s.some(x => /^APP/.test(x)), s);
  // setup skipped with no age answer: the age check then locks the same parts, and the end of the setup does not open them
  await h.ev(`settings.ageOk = null, ls.set("gl.onboarded", false), obApiLoad().then(() => showOnboarding())`); await p.waitForSelector("#onboard.on"); await p.waitForTimeout(300); await h.ev("obApi.obFinish(true)"); await p.waitForSelector("#agegate"); await p.waitForSelector("#onboard", { state: "detached" }); s = await tabs(p, 6);
  check(name + ": the age check after the setup stays locked", s.includes("AGE") && !s.some(x => /^APP/.test(x)) && await p.evaluate(() => document.querySelector("#app").inert), s);
  check(name + ": no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); })); })();
