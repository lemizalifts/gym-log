// Kyle 20 Dec 19:04 (and RW114 note): no orange ring on a hold-menu circle when a finger opens the menu; a key press brings it back.
const { open, check } = require("../lib.js");
const { PROFILES } = require("../friends.js");
const OWNER = PROFILES.find(p => p.name === "owner").opt;
const LS = { "gl.holdDone": 1, "gl.holdHint": 1, "gl.privacySeen": "2099-01-01", "gl.gymAsk": "2027-01-06", "gl.trHoldHint": 1 };
(async () => {
  const h = await open(Object.assign({}, OWNER, { ls: LS }));
  const ring = () => h.page.evaluate(() => { const b = document.activeElement?.closest(".holdm a")?.querySelector("b"); return b ? getComputedStyle(b).outlineStyle : "no focus"; });
  await h.ev(`holdOpen(document.querySelector("#tabs a[data-r=today]"))`); await h.page.waitForTimeout(400);
  check("finger open: the menu is marked data-ptr", await h.page.evaluate(() => document.querySelector(".holdm").hasAttribute("data-ptr")));
  check("finger open: no outline on the focused circle", (await ring()) === "none", await ring());
  check("the shadow sits straight under the circle, not to one side", await h.page.evaluate(() => /\) 0px 4px 0px/.test(getComputedStyle(document.querySelector(".holdm a b")).boxShadow)), await h.page.evaluate(() => getComputedStyle(document.querySelector(".holdm a b")).boxShadow));
  await h.page.keyboard.press("ArrowRight"); await h.page.keyboard.press("Tab");
  check("a key press brings the keyboard ring back", await h.page.evaluate(() => !document.querySelector(".holdm").hasAttribute("data-ptr")));
  await h.ev(`holdClose(); holdOpen(document.querySelector("#tabs a[data-r=today]"), true)`); await h.page.waitForTimeout(400);
  check("keyboard open: no data-ptr, so focus-visible shows the ring", await h.page.evaluate(() => !document.querySelector(".holdm").hasAttribute("data-ptr")));
  check("no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
