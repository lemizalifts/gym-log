/* Kyle 28 Dec, "Build all three": a tap on 3 already chose Mon, Wed and Fri, and the text then said "tap the days", so new people switched them off. */
const { open, check } = require("../lib.js");
const picked = /We picked Mon, Wed and Fri\. (Tap|Click) a day to change it\./;
(async () => {
  const phone = async () => { const h = await open({ ls: { "gl.onboarded": false }, vp: [320, 568] }), txt = () => h.page.$eval("#obDays", e => e.textContent);
    await h.ev("showOnboarding()"); await h.page.waitForTimeout(700); await h.ev(`ob.wdays = []; ob.step = OB.indexOf("sched"); obShow(true); 1`); await h.page.waitForTimeout(500);
    const top = () => h.page.$eval("[data-obwd]", e => Math.round(e.getBoundingClientRect().top)), t0 = await top();
    check("phone, nothing chosen: the text asks for the days", /tap the days you can train/i.test(await txt()), await txt());
    await h.page.click('[data-obwd] [data-v="0"]'); check("phone, Mon chosen by hand: not \"we picked\"", !/picked/.test(await txt()), await txt());
    await h.page.click('[data-obn=days] [data-v="3"]'); check("phone, a tap on 3: the text names the days that are on", picked.test(await txt()), await txt());
    check("phone: the day buttons did not move", await top() === t0, [t0, await top()]);
    check("phone: the week line is in view at 320 x 568", await h.page.evaluate(() => { const b = document.getElementById("obSched").getBoundingClientRect(); return document.elementFromPoint(160, b.bottom - 3)?.closest("#obSched") !== null; }));
    await h.page.click('[data-obwd] [data-v="2"]'); check("phone, a day changed by hand: no longer \"we picked\"", !/picked/.test(await txt()), await txt());
    await h.page.click('[data-obn=days] [data-v="1"]'); check("phone, 1 day", /We picked Mon\. Tap/.test(await txt()), await txt());
    check("phone: no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); };
  const pc = async () => { const h = await open({ ls: { "gl.onboarded": false }, vp: [1440, 900] }), txt = () => h.page.$eval("#obpDays", e => e.textContent);
    await h.page.waitForSelector("#onboard.obpc .op-rail", { timeout: 8000 }); await h.ev(`ob.wdays = []; ob.pc = 5; obpApi.obpShow(true); 1`); await h.page.waitForSelector("[data-nd]", { timeout: 8000 });
    check("PC, nothing chosen: the text asks for the days", /pick the days you can train/i.test(await txt()), await txt());
    await h.page.click('[data-nd="3"]'); check("PC, a click on 3: the text names the days that are on", picked.test(await txt()), await txt());
    await h.page.click('[data-day="2"]'); check("PC, a day changed by hand: no longer \"we picked\"", !/picked/.test(await txt()), await txt());
    check("PC: no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); };
  await Promise.all([phone(), pc()]);
})().catch(e => { console.log("FAIL " + e.message.split("\n")[0]); process.exit(1); });
