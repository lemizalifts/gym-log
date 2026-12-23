// PX31 Night owl: the earned badge has shooting stars behind its name. Since 22 Dec only people who already hold it see it.
const { open } = require("../lib.js");
let fail = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fail++; };
(async () => {
  // Rewards and Gamification book 3.4 (Kyle MR50, 22 Dec): no new Night owl badges; a person who already holds it keeps it.
  // How it is earned is tested in rewards-ethics.js; this file checks the kept badge still looks right.
  const h = await open({ hash: "#progress", ls: { "gl.badgesSeen": ["Night owl", "First session"], "gl.badgeVer": 7 } });
  await h.page.waitForTimeout(1000);
  const b = JSON.parse(await h.ev('JSON.stringify(badges().find(b => b[1] === "Night owl") || null)'));
  ok(b && b[0] === "Milestones" && b[2] === true, "a held Night owl stays a Milestones badge, earned");
  ok(b && /no longer gives badges for late sessions/.test(b[5]), "the back says why no new ones are given (" + (b && b[5]) + ")");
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
