// #749: no empty column on Progress, Body
const { open, check } = require("../lib.js");
(async () => {
  let h = await open({ now: "2026-12-30T09:00:00", hash: "#progress/body", token: true, vp: [320, 568], settings: { source: "None", age: "16", dob: "2010-05-01", ageOk: { band: "teen", guardian: true } } });
  await h.page.waitForSelector(".bogrid:not(.two)", { state: "attached" }); const g = await h.ev(`(() => { const e = document.querySelector(".bogrid:not(.two)"); return [e.children.length, getComputedStyle(e).gridTemplateColumns.split(" ").length, Math.round(e.getBoundingClientRect().right - e.lastElementChild.getBoundingClientRect().right)]; })()`);
  check("#749 the food grid has as many columns as cells", g[0] === 3 && g[1] === 3 && g[2] <= 1, g); await h.browser.close();
  h = await open({ now: "2026-12-30T09:00:00", hash: "#progress/body", token: true, vp: [390, 844], settings: { source: "None", age: "30" } }); await h.page.waitForSelector(".bogrid:not(.two)", { state: "attached" }); check("CONTROL an adult has four cells in four columns", await h.ev(`(() => { const e = document.querySelector(".bogrid:not(.two)"); return e.children.length === 4 && getComputedStyle(e).gridTemplateColumns.split(" ").length === 4; })()`)); await h.browser.close();
})();
