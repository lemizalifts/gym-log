// Kyle 20 Dec: his phone ran 1.239.0 while 1.242.0 was live. A new version now loads when he leaves Train or the app goes
// to the background, never while a Train screen is open, and never twice in 30 seconds.
const { open, check } = require("../lib.js");
(async () => {
  const h = await open({ hash: "#train" }); await h.page.waitForTimeout(800);
  let loads = 0; h.page.on("load", () => loads++);
  check("the update check runs without errors", await h.ev(`(swCheck(), typeof swCheck.at === "number")`));
  await h.ev(`swReload.wait = true; 1`); await h.page.waitForTimeout(300);
  check("on Train a waiting update does not reload", loads === 0, loads);
  await h.page.evaluate(() => { location.hash = "#today"; }); for (let t = 0; t < 75 && !loads; t++) await h.page.waitForTimeout(200); await h.page.waitForTimeout(800);   // a busy machine needs more than 1.2 s for the reload
  check("leaving Train loads the new version", loads === 1, loads);
  await h.ev(`swReload(); 1`).catch(() => {}); await h.page.waitForTimeout(800);
  check("a second reload within 30 seconds does not happen", loads === 1, loads);
  check("no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
