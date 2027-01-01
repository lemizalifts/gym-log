// A #log/ link with a bare % (31 Dec, fault 28): decodeURIComponent threw in go(), and the page stayed empty.
const { open, check } = require("../lib.js");
(async () => {
  const h = await open({ now: "2026-12-21T09:00:00", hash: "#log/80x10%2050%", token: true }), v = () => h.ev(`document.querySelector("#view").textContent.length`);
  check("the page is not empty", await v() > 50, await v()); check("the link is used up", !/^#log/.test(await h.ev("location.hash")), await h.ev("location.hash"));
  await h.ev(`(location.hash = "#log/80x10%402", 1)`); await h.page.waitForTimeout(500); const q = await h.ev(`[location.hash, document.body.innerText]`); check("CONTROL a link with %40 still holds a set", q[0] === "#train" && !/did not hold/.test(q[1]), q[0]);
  check("no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
