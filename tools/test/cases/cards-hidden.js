// Kyle 20 Dec 23:51: every card piece he accepted in the Card Lab lives in the app now (cards/), hidden from users.
// This test checks the pieces are all there, render with real card data, load every image, stay scoped under .gcard,
// and that nothing in the app loads them yet.
const { chromium } = require("../no-net.js"); const fs = require("fs"), path = require("path");
const { check } = require("../lib.js");
const REPO = path.resolve(__dirname, "..", "..", ".."), C = path.join(REPO, "cards");
const TYPES = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg" };
const SAMPLE = { name: "IRON WILL", session: "Push A", date: "21 Dec 2026", serial: "IR-26-0001", level: 3, block: 2, week: 3, weeks: 6, mods: ["BFR", "RP"],
  moves: [{ name: "Top lift", value: "Bench 102.5 kg × 4" }, { name: "Long haul", value: "Bench, 4 × 6 paused" }, { name: "Finisher", value: "Flyes, 3 sets, +9 reps" }],
  nums: [{ label: "Top", value: "102.5 kg" }, { label: "Hard sets", value: "13" }, { label: "Work", value: "10.4 t" }, { label: "Recover", value: "48 h" }, { label: "Charge", value: "+9" }] };
const ARTS = { power: "PW98", pump: "PU02", grind: "GR197", engine: "EN45", iron: "IR218", body: "BO04" };
(async () => {
  // 1. hidden: the app does not load the card files
  for (const f of ["index.html", "sw.js", "app.js"]) check(`${f} does not load cards/`, !/cards\/(card\.js|cards\.css|pieces\.json)/.test(fs.readFileSync(path.join(REPO, f), "utf8")));
  check("the Deploy step leaves cards/ out of the live site", /notes-next\/\|cards\/\)/.test(fs.readFileSync(path.join(REPO, ".github/workflows/deploy.yml"), "utf8")));
  check("the Rollback step leaves cards/ out of the live site too", /notes-next\/\|cards\/\)/.test(fs.readFileSync(path.join(REPO, ".github/workflows/rollback.yml"), "utf8")));
  check("a merge that only changes cards/ does not stamp a new app version", /grep -vE '\^\(tools\/\|\\\.github\/\|cards\/\|/.test(fs.readFileSync(path.join(REPO, ".github/workflows/deploy.yml"), "utf8")));
  const D = JSON.parse(fs.readFileSync(path.join(C, "pieces.json"), "utf8"));
  const kinds = D.pieces.reduce((a, p) => (a[p.kind] = (a[p.kind] || 0) + 1, a), {});
  check("base card for all six types", ["PW", "PU", "GR", "EN", "IR", "BO"].every(k => D.pieces.some(p => p.id === "CL165~" + k)), kinds);
  const codes = k => [...new Set(D.pieces.filter(p => p.kind === k).map(p => p.code))];
  check("13 accepted misprints, each on all six types", codes("misprint").length === 13 && codes("misprint").filter(c => c !== "CL200").every(c => D.pieces.filter(p => p.code === c).length === 6), codes("misprint"));
  check("9 accepted wears, each on all six types", codes("wear").length === 9 && codes("wear").every(c => D.pieces.filter(p => p.code === c).length === 6), codes("wear"));
  check("Rest-pause, Superset, Drop set and Deep end effects", ["Rest-pause", "Superset", "Drop set", "Deep end"].every(n => D.pieces.some(p => p.kind === "effect" && p.name === n)));
  check("the decided binder idle (CL233 C) is stored", D.pieces.some(p => p.id === "CL233~C" && p.kind === "binder" && /cards\/fx\/binder\.html\?v=6/.test(p.html)));
  // Kyle 22 Dec: 8 to 11 base arts per type, exactly the ones he kept (Base Art Lab + CL234, CL236, CL237)
  const KEPT = { PW: "PW12a PW45 PW64 PW67 PW77 PW81 PW82 PW98 PW101 PW121 PW123", PU: "PU02 PU61 PU97 PU101 PU113 PU130 PU147 PU211",
    GR: "GR81 GR88 GR112 GR130 GR141 GR164 GR184 GR197", EN: "EN17 EN41 EN45 EN58 EN85 EN86 EN93 EN107 EN124",
    IR: "IR64 IR110 IR163 IR218 IR231 IR235 IR237 IR241 IR250 IR251", BO: "BO04 BO10 BO64 BO68 BO77 BO83 BO102 BO142 BO180 BO184 BO205" };
  const kept = Object.values(KEPT).join(" ").split(" ").sort(), files = fs.readdirSync(path.join(C, "art")).map(f => f.replace(/\.webp$/, "")).sort();
  check("the art list is exactly the arts Kyle kept", JSON.stringify([...D.arts].sort()) === JSON.stringify(kept), D.arts.filter(a => !kept.includes(a)).concat(kept.filter(a => !D.arts.includes(a))));
  check("cards/art holds only the kept arts", JSON.stringify(files) === JSON.stringify(kept), files.filter(a => !kept.includes(a)).concat(kept.filter(a => !files.includes(a))));
  check("no pencil misprint of a dropped art", D.pieces.filter(p => p.code === "CL200").every(p => kept.includes(p.key.slice(1))), D.pieces.filter(p => p.code === "CL200" && !kept.includes(p.key.slice(1))).map(p => p.id).slice(0, 4));
  const penImgs = fs.readdirSync(path.join(C, "img")).filter(f => /^(pen198|pc200a|pc200b)_/.test(f) && !kept.includes(f.replace(/^\w+?_|\.webp$/g, "")));
  check("no pencil drawing of a dropped art in cards/img", !penImgs.length, penImgs.slice(0, 4));
  check("8 to 11 arts for every type", Object.keys(KEPT).every(k => { const n = D.arts.filter(a => a.startsWith(k)).length; return n >= 8 && n <= 11; }));
  for (const f of ["fx/flood9.html", "fx/binder.html"]) check(`${f} loads nothing from outside the app`, !/https?:\/\//.test(fs.readFileSync(path.join(C, f), "utf8")));
  // 2. every file a piece or the CSS points at is in the repo
  const css = fs.readFileSync(path.join(C, "cards.css"), "utf8"), refs = new Set();
  for (const p of D.pieces) for (const m of p.html.matchAll(/(?:src|data-poster)="(cards\/[^"?#{]+)"/g)) refs.add(m[1]);
  for (const m of css.matchAll(/url\(["']?(img\/[^"')?#]+)/g)) refs.add("cards/" + m[1]);
  const missing = [...refs].filter(r => !fs.existsSync(path.join(REPO, r)));
  check("every image and effect file the pieces use is in cards/", !missing.length, missing.slice(0, 5));
  // Doodled (CL246): pirate, alien and pencil are placed on every kept art, every image exists, and none leaves the card by much
  const WHO = ["pirate", "alien", "pencil"], dd = D.doodles || {}, lays = kept.flatMap(a => WHO.map(w => ({ a, w, l: (dd[a] || {})[w] || [] })));
  check("all three doodles are placed on every kept art", lays.every(x => x.l.length >= 5) && Object.keys(dd).length === kept.length, lays.filter(x => x.l.length < 5).map(x => x.a + " " + x.w).slice(0, 4));
  check("every doodle image is in cards/img/doodle", lays.every(x => x.l.every(e => fs.existsSync(path.join(C, "img", "doodle", e[0] + ".webp")))));
  const off = lays.flatMap(x => x.l.filter(([, l, t, w, h]) => l + w / 2 < 0 || l + w / 2 > 100 || t < 0 || t + h > 70).map(e => x.a + " " + e.join(" ")));
  check("doodles stay on the picture, clear of the numbers", !off.length, off.slice(0, 5));
  const face = () => kept.filter(a => { const e = dd[a].alien.filter(x => x[0] === "alien1"), m = dd[a].alien.find(x => x[0] === "alien2"), mid = x => x[2] + x[4] / 2; return !(e.length && mid(m) > Math.max(...e.map(mid)) + 1); });
  check("the mouth is under the eyes on every art", !face().length, face());
  // 3. scoped: every rule of cards.css starts with .gcard, so it cannot change the app
  const sels = [...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/(?:^|})\s*([^{}@][^{}]*)\{/g)].map(m => m[1].trim()).filter(s => !/^(from|to|\d+%)/.test(s) && !/^@/.test(s));
  const loose = sels.flatMap(s => s.split(/,(?![^(]*\))/)).map(s => s.trim()).filter(s => s && !s.startsWith(".gcard"));
  check("cards.css rules are all scoped under .gcard", !loose.length, loose.slice(0, 5));
  // 4. render with real card data in a browser
  const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 390, height: 844 } }), errs = [];
  page.on("pageerror", e => errs.push(String(e)));
  const bad = [];
  page.on("response", r => { if (r.status() >= 400) bad.push(r.url()); });
  await page.route("**/*", route => {
    const u = new URL(route.request().url());
    if (u.hostname !== "gn.test") return route.abort();
    if (u.pathname === "/t.html") return route.fulfill({ status: 200, contentType: "text/html", body: '<!doctype html><link rel="stylesheet" href="cards/cards.css"><script src="cards/card.js"></script><body style="margin:0;background:#111"><div id="out" style="width:320px"></div>' });
    const f = path.join(REPO, decodeURIComponent(u.pathname));
    if (!f.startsWith(REPO) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: "" });
    route.fulfill({ status: 200, contentType: TYPES[path.extname(f)] || "application/octet-stream", body: fs.readFileSync(f) });
  });
  await page.goto("http://gn.test/t.html");
  const r = await page.evaluate(async ([S, ARTS]) => {
    await GymCards.load(); const out = document.getElementById("out"), res = [];
    const misprints = [...new Set(GymCards.list("misprint").map(p => p.code))], wears = [...new Set(GymCards.list("wear").map(p => p.code))];
    for (const t of GymCards.TYPES) {
      const d = Object.assign({}, S, { art: ARTS[t] });
      for (const o of [{}, { rarity: 5 }, ...misprints.map(m => ({ misprint: m, doodle: "alien" })), ...wears.map(w => ({ wear: w }))]) {
        const h = GymCards.render(t, d, o), pc = o.misprint || o.wear, fixed = !!pc && GymCards.list().some(p => p.code === pc && p.type === t && p.fixedText); res.push({ t, o, fixed, empty: !h, marks: /\{\{|§/.test(h), name: h.includes("IRON WILL"), bench: h.includes("Bench 102.5 kg"), gold: /fin136rg/.test(h) });
      }
    }
    out.innerHTML = GymCards.render("iron", Object.assign({}, S, { art: "IR218" })) + GymCards.render("power", Object.assign({}, S, { art: "PW98" }), { wear: "CL213" })
      + GymCards.render("body", Object.assign({}, S, { art: "BO142" }), { misprint: "CL246", doodle: "alien" }) + GymCards.render("grind", Object.assign({}, S, { art: "GR197" }), { wear: "CL244" });
    await new Promise(r => setTimeout(r, 800));
    const card = out.querySelector(".gcard .fin136").getBoundingClientRect(), imgs = [...out.querySelectorAll("img")];
    return { res, ratio: card.height / card.width, broken: imgs.filter(i => !i.complete || !i.naturalWidth).map(i => i.getAttribute("src")),
      text: out.innerText, defs: !!document.getElementById("gcard-defs"), fx: GymCards.effect("Rest-pause"),
      odd: GymCards.render("power", Object.assign({}, S, { art: "PW98", block: '"><img src=x onerror=alert(1)>', week: "<svg/onload=1>", weeks: 1e9, level: "abc" })),
      dood: ["pirate", "alien", "pencil", "constructor"].map(w => GymCards.render("body", Object.assign({}, S, { art: "BO142" }), { misprint: "CL246", doodle: w })),
      penNone: GymCards.render("body", Object.assign({}, S, { art: "BO10" }), { misprint: "CL200" }),
      penOther: GymCards.render("iron", Object.assign({}, S, { art: "PW98" }), { misprint: "CL200" }) };
  }, [SAMPLE, ARTS]);
  check("every piece renders on all six types", !r.res.some(x => x.empty), r.res.filter(x => x.empty).slice(0, 3));
  check("no {{ }} marks left after filling", !r.res.some(x => x.marks), r.res.filter(x => x.marks).slice(0, 3));
  check("the base card and the wears show the session's own text (Raindrops is a finished picture for now)", r.res.filter(x => !x.o.misprint && !x.fixed).every(x => x.name && x.bench));
  check("misprints show the session's text (Pied type scrambles it on purpose)", r.res.filter(x => x.o.misprint && !x.fixed).every(x => x.name && x.bench), r.res.filter(x => x.o.misprint && !x.fixed && !(x.name && x.bench)).map(x => x.o.misprint).slice(0, 4));
  check("rarity 5 is the gold border", r.res.filter(x => x.o.rarity === 5).every(x => x.gold));
  check("the card is 2:3", Math.abs(r.ratio - 1.5) < 0.03, r.ratio);
  check("every image on the rendered cards loads", !r.broken.length && !bad.length, { broken: r.broken.slice(0, 3), bad: bad.slice(0, 3) });
  check("a Doodled card draws the doodle it was locked with", !/doodle\//.test(r.dood[3]) && ["pirate", "alien", "pencil"].every((w, i) => { const im = r.dood[i].match(/doodle\/[a-z]+/g) || []; return im.length >= 6 && im.every(x => x === "doodle/" + w); }));
  check("the filters are added once", r.defs);
  check("the Rest-pause effect page is in the repo", !!r.fx && fs.existsSync(path.join(REPO, r.fx.split("?")[0])), r.fx);
  check("odd block, week and level values cannot add tags and still draw a card", !/onerror|<svg\/onload|<img src=x/.test(r.odd) && !/NaN/.test(r.odd) && ((r.odd.match(/fin136bw[\s\S]*?<\/em>/) || [""])[0].match(/<i class/g) || []).length === 52);
  check("the pencil misprint on an art with no drawing still gives a card of that type", /data-piece="CL200~/.test(r.penNone) && !/CL200~[AB](?!BO)/.test(r.penNone.match(/data-piece="[^"]+"/)[0]), r.penNone.slice(0, 80));
  check("the pencil misprint never puts another type's art on the card", /data-piece="CL200~[AB]IR/.test(r.penOther), (r.penOther.match(/data-piece="[^"]+"/) || [""])[0]);
  check("no page errors", !errs.length, errs.slice(0, 3));
  await browser.close();
})();
