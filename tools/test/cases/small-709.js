// #709: a clear name for one number on the screen
const { open, check } = require("../lib.js");
(async () => {
  const at = async (o, f) => { const h = await open({ fast: true, token: true, ...o }); await f(h); check("no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); };
  await at({ now: "2026-12-23T09:00:00", hash: "#progress/overview" }, async h => {
    const t = await h.ev(`(() => { const d = document.createElement("div"); d.innerHTML = statusCard(1); return d.querySelector(".ststrip b").textContent; })()`);
    check("#709 the strip names the muscle credit All muscles, not hard sets", /^Week 1 · All muscles [\d.]+ of [\d.]+$/.test(t), t);
    const p = await h.ev(`document.querySelector(".ovsum") && document.querySelector(".ovsum").textContent`); check("CONTROL the phone page still has the All muscles line", /All muscles[\d.]+\/[\d.]+/.test(p), p);
  });
})();
