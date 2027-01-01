// A slow phone draws the next frame late: an exercise list that was closed before that frame must not open again.
const { open, check } = require("../lib.js");
(async () => {
  const h = await open({ fast: true, now: "2026-12-21T09:00:00", hash: "#train", token: true }), on = () => h.page.evaluate(() => !!document.querySelector("#picker.on")), wait = n => h.page.waitForTimeout(n);
  await h.page.evaluate(() => { window.requestAnimationFrame = f => setTimeout(() => f(performance.now()), 300); });
  await h.ev(`(openPicker("add"), 1)`); await wait(500); check("CONTROL the list opens with the late frame", await on());
  await h.ev(`(closePicker(), 1)`); await wait(100); check("CONTROL the list closes", !await on());
  await h.ev(`(openPicker("add"), closePicker(), 1)`); await wait(500); check("closed before the frame came: the list stays closed", !await on());
  check("no page errors", !h.errs.length, h.errs); await h.browser.close();
})();
