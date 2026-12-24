const { open, check } = require("../lib.js"), own = require("../friends.js").PROFILES.find(p => p.name === "owner").opt;
const go = async (h, r) => { await h.page.evaluate(r => { location.hash = "#" + r; }, r); await h.page.waitForTimeout(900); };
const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
(async () => {
  let h = await open({ hash: "#me", touch: true });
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

  const nf = require("../friends.js").PROFILES.find(p => p.name === "new-friend").opt, step = k => h.ev(`Object.assign(ob, { name: "Sam", gender: "male", age: 24, step: OB.indexOf("${k}") }); obShow(1); 0`).then(() => h.page.waitForTimeout(900));
  h = await open({ ...nf, touch: true }); await h.page.waitForTimeout(700); await step("age");
  const wheel = await h.page.evaluate(() => { const box = q => [...document.querySelectorAll(".obpage:not([class*=out]) " + q)].map(e => (({ left, right, top, bottom }) => ({ left, right, top, bottom }))(e.getBoundingClientRect())); return { on: box(".wi.on"), units: box(".whu") }; });
  check("Setup: day, month and year do not lie on the numbers", wheel.units.length === 3 && wheel.on.length === 3 && !wheel.units.some(u => wheel.on.some(b => hit(u, b))), wheel);
  await h.browser.close();

  h = await open({ ...nf, vp: [1440, 900] }); await h.page.waitForSelector("#onboard.obpc");
  await h.page.waitForTimeout(700); await h.page.click("#obpGo"); await h.page.waitForTimeout(700);
  const edge = await h.page.evaluate(() => ["#obpName", ".op-opts", ".op-foot"].map(q => Math.round(document.querySelector("#onboard .op-page:not(.leaving) " + q).getBoundingClientRect().right)));
  check("PC setup: name line, choices and buttons end on one line", edge.every(x => Math.abs(x - edge[0]) <= 1), edge);
  check("PC setup: the theme picture keeps its shape", await h.page.evaluate(() => { const d = document.createElement("div"); d.className = "op-row"; d.innerHTML = '<span class="obthsw th-nut"><span class="thbg"><span class="thcard"><b>Aa</b><i></i></span></span></span>'; document.querySelector("#onboard .op-q").append(d); const b = d.querySelector(".thbg").getBoundingClientRect(); d.remove(); return b.width === 44 && b.height === 52; }));
  const logo = t => h.page.evaluate(async t => { document.documentElement.dataset.theme = t; await new Promise(r => setTimeout(r, 300));
    const c = getComputedStyle(document.querySelector("#onboard .op-rail img")).content, i = new Image(), k = document.createElement("canvas").getContext("2d"); i.src = (c.match(/url\("(.*)"\)/) || [, "icons/lockup.svg"])[1]; await i.decode();
    k.canvas.width = k.canvas.height = 256; k.drawImage(i, 0, 0, 256, 256); const d = k.getImageData(0, 0, 256, 256).data, n = { squirrel: 0, white: 0, outline: 0 };
    for (let p = 0; p < d.length; p += 4) if (d[p + 3] > 250) { const low = p / 1024 > 168; n.squirrel += !low && d[p] > 240 && d[p + 1] < 110 && d[p + 2] < 60; n.white += low && d[p + 2] > 245; n.outline += low && d[p] < 40; } return n; }, t);
  const light = await logo("light"), dark = await logo("dark");
  check("PC setup: orange squirrel and white letters with a black outline, the same in both themes", light.squirrel > 5000 && light.white > 2000 && light.outline > 500 && JSON.stringify(light) === JSON.stringify(dark), { light, dark });
  await h.browser.close();
})();
