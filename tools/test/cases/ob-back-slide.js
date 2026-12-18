// Setup, Back (RW22): the page leaves to the right in 0.2 s, the last page comes from the left, and the answer given there flashes once.
const { open } = require("../lib.js");
let fail = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fail++; };
(async () => {
  const h = await open({ ls: { "gl.onboarded": false } });
  await h.ev('ob.name = "Kyle Test"; ob.gender = "male"; ob.dir = 1; ob.step = OB.indexOf("age"); obShow(); 1');
  await h.page.waitForTimeout(600);
  await h.page.click(".obback");
  const st = await h.page.evaluate(() => { const out = document.querySelector(".obpage.out-b"), inn = document.querySelector(".obpage.in-b"); const cs = e => e ? getComputedStyle(e) : null;
    return { out: !!out, outDur: out && cs(out).animationDuration, outName: out && cs(out).animationName, inn: !!inn, innName: inn && cs(inn).animationName, innDelay: inn && cs(inn).animationDelay, innDur: inn && cs(inn).animationDuration,
      ans: inn && (a => a ? cs(a).animationName : "")(inn.querySelector(".obopt.on")) }; });
  ok(st.out && st.outName === "obOutB" && st.outDur === "0.2s", "the page you leave slides out in 0.2 s (" + st.outDur + ")");
  ok(st.inn && st.innName === "obInB" && st.innDelay === "0.2s" && st.innDur === "0.24s", "the last page comes in after it, in 0.24 s");
  ok(st.ans === "obAns", "the answer you gave on that page flashes once (" + st.ans + ")");
  await h.page.waitForTimeout(320);
  ok(await h.page.evaluate(() => document.querySelectorAll("#obStage .obpage").length) === 1, "the old page is removed after the slide");
  ok(await h.ev('OB[ob.step]') === "gender", "Back went one page back");
  await h.ev('ob.dir = 1; ob.step++; obShow(); 1'); await h.page.waitForTimeout(100);
  ok(await h.page.evaluate(() => { const p = document.querySelector(".obpage.in-f"), a = p && p.querySelector(".obopt.on,.obbig"); return !!p && (!a || getComputedStyle(a).animationName !== "obAns"); }), "going forward does not flash the answer");
  ok(!h.errs.length, "no page errors " + h.errs.join(" | "));
  await h.browser.close(); process.exit(fail ? 1 : 0);
})();
