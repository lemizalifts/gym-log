// PX31 Night owl: a session whose last set is logged at 22:00 or later earns the badge; the earned badge has shooting stars behind its name.
const { open } = require("../lib.js");
let fail = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fail++; };
(async () => {
  const h = await open({ hash: "#progress" });
  await h.page.waitForTimeout(1000);
  const owl = async () => JSON.parse(await h.ev('JSON.stringify(badges().find(b => b[1] === "Night owl"))'));
  const setT = t => h.ev(`(() => { const r = D.daily[3] || (D.daily[3] = []); while (r.length <= colIdx("BO")) r.push(""); r[colIdx("BO")] = ${JSON.stringify(t)}; render(); return 1; })()`);
  let b = await owl();
  ok(b && b[0] === "Milestones" && b[2] === false, "Night owl is a Milestones badge and starts locked");
  ok(/22:00/.test(b[5]) && /so far: 0$/.test(b[5]), "the back gives the rule and the count (" + b[5] + ")");
  await setT("21:59"); ok((await owl())[2] === false, "a last set at 21:59 does not earn it");
  await setT("22:00"); ok((await owl())[2] === true, "a last set at 22:00 earns it");
  await setT("00:40"); ok((await owl())[2] === true, "a last set at 00:40 earns it");
  await h.ev('location.hash = "#today"; 1'); await h.page.waitForTimeout(500); await h.ev('location.hash = "#progress"; 1');   // effects start when a page opens
  await h.page.waitForTimeout(2000);
  const v = await h.page.evaluate(() => { const e = [...document.querySelectorAll(".badge.owl")]; const c = e[0] && e[0].querySelector("canvas.bdsky"); return { n: e.length, cv: !!c, w: c ? c.width : 0, on: c ? c.dataset.on : "", bg: e[0] ? getComputedStyle(e[0]).backgroundColor : "", others: document.querySelectorAll(".badge canvas").length }; });
  ok(v.n === 1 && v.cv && v.others === 1, "only the earned Night owl badge has the sky canvas");
  ok(v.w === 320 && v.on === "1", "the shooting stars effect runs in it (" + v.w + " px wide)");
  ok(v.bg === "rgb(20, 20, 40)", "the badge is night blue (" + v.bg + ")");
  ok(+(await h.ev("BADGE_VER")) >= 7, "badge version raised, so old logs get no pop-up");
  ok(!h.errs.length, "no page errors " + h.errs.join(" | "));
  await h.ev('document.querySelector(".bdall").open = true; document.querySelector(".badge.owl").scrollIntoView({ block: "center" }); 1'); await h.page.waitForTimeout(900);
  await h.page.screenshot({ path: "/tmp/owl.png" });
  await h.browser.close(); process.exit(fail ? 1 : 0);
})();
