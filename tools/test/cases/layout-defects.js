// 24 Dec layout pass: text that was cut off or overlapped, and the shared rules behind it, at 390 px, largest text and PC width.
const { open, check } = require("../lib.js"), own = require("../friends.js").PROFILES.find(p => p.name === "owner").opt;
const go = async (h, r) => { await h.page.evaluate(r => { location.hash = "#" + r; }, r); await h.page.waitForTimeout(900); };
const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
(async () => {
  let h = await open({ hash: "#me", touch: true });
  check("Me menu: no short text ends in dots at 390 px", (await h.page.evaluate(() => [...document.querySelectorAll(".merow span")].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent))).length === 0);
  check("Me: no bottom tab is marked as open", await h.page.evaluate(() => getComputedStyle(document.querySelector(".tabs"), "::before").opacity === "0"));
  await go(h, "me/profile");
  check("Birth date box is wide enough for a full date", await h.page.evaluate(() => document.getElementById("pAge").offsetWidth >= 160));
  check("Muscle ranking: the header's orange stripe stays in the header", await h.page.evaluate(() => getComputedStyle(document.querySelector(".prk li.top"), "::before").content === "none"));
  await go(h, "me/quick");
  check("Shortcut links use the text style of the app", await h.page.evaluate(() => [...document.querySelectorAll("#view .f input.txt")].filter(e => e.offsetWidth).every(e => /^Inter/.test(getComputedStyle(e).fontFamily))));
  await go(h, "plan/program");
  await h.ev("openPlanEdit(D.prog.find(v=>v&&v[16])[0],D.prog.find(v=>v&&v[16])[16]);0"); await h.page.waitForTimeout(700);
  const box = await h.page.evaluate(() => [...document.querySelectorAll("#planedit .pegrid .row")].flatMap(r => [...r.children]).map(e => (({ left, right, top, bottom }) => ({ left, right, top, bottom }))(e.getBoundingClientRect())));
  check("Sets per block: buttons and boxes do not overlap", box.length === 15 && !box.some((a, i) => box.some((b, k) => k > i && hit(a, b))));
  check("The privacy note does not lie on an open sheet", await h.page.evaluate(() => { const p = document.createElement("div"); p.className = "privline pcard on"; document.body.append(p); const d = getComputedStyle(p).display; p.remove(); return d === "none"; }));
  await h.browser.close();

  h = await open({ ...own, hash: "#progress/strength", touch: true, settings: { ...own.settings, ts: "xl" } });
  await h.ev("openCompare();0"); await h.page.waitForTimeout(900);
  const over = await h.page.evaluate(() => [...document.querySelectorAll(".cmprow")].flatMap(r => { const w = [...r.children].map(e => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); }); return w.slice(1).filter((b, i) => i && b.left < w[i].right - 1 && b.top < w[i].bottom - 1 && w[i].top < b.bottom - 1).map(() => r.textContent); }));
  check("Baseline vs now, largest text: ranks do not run into each other", over.length === 0, over.slice(0, 3));
  await h.browser.close();

  h = await open({ ...own, vp: [1440, 900], hash: "#progress/overview" }); await h.page.waitForTimeout(900);
  const g = await h.page.evaluate(() => { const r = q => document.querySelector("#view>" + q).getBoundingClientRect(); return { strip: r(".recstrip"), score: r(".sscore"), win: r(".stwin") }; });
  check("PC overview: the strength card is on the left, below the records line", g.score.left < g.win.left && g.score.top >= g.strip.bottom && g.strip.width > g.score.width, g);
  await go(h, "plan/program");
  check("PC program: space between the week line and its buttons", await h.page.evaluate(() => { const [a, b] = document.querySelectorAll(".pgtools>*"); return b.getBoundingClientRect().left - a.getBoundingClientRect().right >= 8; }));
  await h.browser.close();
})();
