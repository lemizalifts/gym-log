/* #697: setup with the goals health then strength leaves styles ["power"] and trMode "str". Someone who never used Train › Strength
   (no settings.str, no Strength rows) gets the planned session on Train, not an empty Strength section. Their own tap on
   Strength still opens Strength, also after a reload. Someone who used Strength, or whose first goal is strength, opens as before. */
const { open, check, pass } = require("../lib.js");
const LS = { "gl.holdDone": 1, "gl.trHoldHint": 1, "gl.privacySeen": "2099-01-01" }, NOW = "2026-12-22T16:00:00";
const SET = x => Object.assign({ goals: ["health", "strength"], styles: ["power"], exp: "3plus", trMode: "str", gymSkip: "2099-01-01" }, x);
const wait = (h, t = 700) => pass(h, t);
const see = h => h.page.evaluate(() => ({ cards: document.querySelectorAll("#view .card[data-i]").length, strEmpty: /No strength lifts today/i.test(document.getElementById("view").innerText), st: !!document.querySelector("#view .stw, #view .st-c") }));
(async () => {
  for (const vp of [[390, 844], [1280, 900]]) {
    const pc = vp[0] > 900 ? "PC" : "phone";
    // the menu's Train tab, from Today
    const h = await open({ fast: true, now: NOW, hash: "#today", vp, ls: LS, settings: SET() }); await wait(h);
    await h.page.click(pc === "PC" ? "#side a[href='#train'], a[data-r=train]" : "#tabs a[data-r=train]"); await wait(h, 900);
    let v = await see(h);
    check(`${pc}: health then strength, Strength never used: Train opens the planned session with its cards`, v.cards > 0 && !v.strEmpty && !v.st, v);
    const kept = await h.page.evaluate(() => JSON.parse(localStorage.getItem("gl.settings") || "{}"));
    check(`${pc}: nothing is saved by opening Train`, kept.trMode === "str" && !kept.str && await h.ev("!settings.str"), [kept.trMode, kept.str]);
    // their own tap on Strength wins, also after a reload
    if (pc === "PC") await h.page.click("#trsw [data-trsw=str]"); else { await h.page.click("#top .trchip"); await wait(h, 300); await h.page.click(".holdm [data-trsw=str]"); }
    await wait(h, 900); v = await see(h);
    check(`${pc}: a tap on Strength opens the Strength section`, v.st && !v.cards, v);
    await h.page.reload(); await wait(h, 1200); v = await see(h);
    check(`${pc}: after a reload Train still opens on Strength`, v.st && !v.cards, v);
    // a fast double tap on Muscle then Strength ends on Strength
    await h.page.evaluate(() => { const m = document.querySelector("[data-trsw=lift]"); m && m.click(); const s = document.querySelector("[data-trsw=str]"); s && s.click(); }); await wait(h, 900); v = await see(h);
    check(`${pc}: Muscle then Strength in a fast double tap ends on Strength`, v.st && !v.cards, v);
    check(`${pc}: no page errors`, !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  }
  // no signal, signed in: the same, and the tap stays after a reload
  { const h = await open({ fast: true, now: NOW, hash: "#train", token: true, mode: "offline", ls: LS, settings: SET() }); await wait(h, 900);
    let v = await see(h); check("no signal: Train opens the planned session", v.cards > 0 && !v.st, v);
    await h.page.click("#top .trchip"); await wait(h, 300); await h.page.click(".holdm [data-trsw=str]"); await wait(h, 900);
    await h.page.reload(); await wait(h, 1200); v = await see(h); check("no signal: the tap on Strength stays after a reload", v.st && !v.cards, v);
    check("no page errors (no signal)", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); }
  // used Strength before (a lift added): opens where they left it
  { const h = await open({ fast: true, now: NOW, hash: "#train", ls: LS, settings: SET({ str: { today: { d: "2026-12-22", l: ["Bench press"] } } }) }); await wait(h, 900);
    const v = await see(h); check("used Strength before: Train opens on Strength", v.st && !v.cards, v);
    check("no page errors (used before)", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); }
  // goals strength then health: the plan itself, as before
  { const h = await open({ fast: true, now: NOW, hash: "#train", ls: LS, settings: SET({ goals: ["strength", "health"] }) }); await wait(h, 900);
    const v = await see(h); check("strength then health: the plan itself shows", v.cards > 0 && !v.st, v);
    check("no page errors (strength first)", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
