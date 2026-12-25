// Kyle 20 Dec 23:51: every card piece he accepted in the Card Lab lives in the app now (cards/), hidden from users.
// This test checks the pieces are all there, render with real card data, load every image, stay scoped under .gcard,
// and that nothing in the app loads them yet.
const { chromium } = require("../no-net.js"); const fs = require("fs"), path = require("path");
const { check } = require("../lib.js");
const REPO = path.resolve(__dirname, "..", "..", ".."), C = path.join(REPO, "cards");
const TYPES = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".woff2": "font/woff2" };
const SAMPLE = { name: "IRON WILL", session: "Push A", date: "21 Dec 2026", serial: "IR-26-0001", level: 3, block: 2, week: 3, weeks: 6, mods: ["BFR", "RP"],
  moves: [{ name: "Top lift", value: "Bench 102.5 kg × 4" }, { name: "Long haul", value: "Bench, 4 × 6 paused" }, { name: "Finisher", value: "Flyes, 3 sets, +9 reps" }],
  nums: [{ label: "Top", value: "102.5 kg" }, { label: "Hard sets", value: "13" }, { label: "Work", value: "10.4 t" }, { label: "Recover", value: "48 h" }, { label: "Charge", value: "+9" }] };
const ARTS = { power: "PW98", pump: "PU02", grind: "GR197", engine: "EN45", iron: "IR218", body: "BO04" };
(async () => {
  // 1. hidden: the app does not load the card files
  for (const f of ["index.html", "sw.js", "app.js"]) check(`${f} does not load cards/`, !/cards\/(card\.js|cards\.css|pieces\.json|p\/)/.test(fs.readFileSync(path.join(REPO, f), "utf8")));
  check("the Deploy step leaves cards/ out of the live site", /notes-next\/\|cards\/\)/.test(fs.readFileSync(path.join(REPO, ".github/workflows/deploy.yml"), "utf8")));
  check("the Rollback step leaves cards/ out of the live site too", /notes-next\/\|cards\/\)/.test(fs.readFileSync(path.join(REPO, ".github/workflows/rollback.yml"), "utf8")));
  check("a merge that only changes cards/ does not stamp a new app version", /grep -vE '\^\(tools\/\|\\\.github\/\|cards\/\|/.test(fs.readFileSync(path.join(REPO, ".github/workflows/deploy.yml"), "utf8")));
  const D = JSON.parse(fs.readFileSync(path.join(C, "pieces.json"), "utf8"));
  const kinds = D.pieces.reduce((a, p) => (a[p.kind] = (a[p.kind] || 0) + 1, a), {});
  check("base card for all six types", ["PW", "PU", "GR", "EN", "IR", "BO"].every(k => D.pieces.some(p => p.id === "CL165~" + k)), kinds);
  const codes = k => [...new Set(D.pieces.filter(p => p.kind === k).map(p => p.code))];
  check("15 accepted misprints, each on all six types", codes("misprint").length === 15 && codes("misprint").every(c => D.pieces.filter(p => p.code === c).length === (c === "CL200" ? 12 : 6)), codes("misprint"));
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
  const drawn = k => fs.readdirSync(path.join(C, "img")).filter(f => f.startsWith(k)).map(f => f.slice(k.length, -5)).sort();
  check("each kept art, and no other, has a pencil drawing and a plan drawing", ["pen198_", "plan_"].every(k => JSON.stringify(drawn(k)) === JSON.stringify(kept)), ["pen198_", "plan_"].map(k => kept.filter(a => !drawn(k).includes(a))));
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
  // the back (CL138 K) and the drawings that pieces point at: the lab export once left both behind
  const backs = D.pieces.filter(p => p.kind === "back"); check("the card back is a picture for each of the six types", backs.map(p => p.type).join() === "power,pump,grind,engine,iron,body" && backs.every(p => /src="cards\/img\/back_\w+\.webp"/.test(p.html)), backs.map(p => p.type));
  const ids = s => [...s.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]), all = new Set(ids(D.defs)), lost = D.pieces.flatMap(p => { const own = new Set(ids(p.html)); return [...(p.html + D.defs).matchAll(/(?:url\(["']?|href=["'])#([\w-]+)/g)].filter(m => !own.has(m[1]) && !all.has(m[1])).map(m => p.id + " #" + m[1]); });
  check("no piece points at a drawing that is not here", !lost.length, lost.slice(0, 5));
  // 3. scoped: every rule of cards.css starts with .gcard, so it cannot change the app
  const sels = [...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/(?:^|})\s*([^{}@][^{}]*)\{/g)].map(m => m[1].trim()).filter(s => !/^(from|to|\d+%)/.test(s) && !/^@/.test(s));
  const loose = sels.flatMap(s => s.split(/,(?![^(]*\))/)).map(s => s.trim()).filter(s => s && !s.startsWith(".gcard"));
  check("cards.css rules are all scoped under .gcard", !loose.length, loose.slice(0, 5));
  // 3b. the small files a phone loads: made from pieces.json and cards.css as they are now, and each one reaches only its own cards
  const P = path.join(C, "p"), look = fs.readdirSync(P).filter(f => f.endsWith(".css")).map(f => f.slice(0, -4));
  check("cards/p is up to date (if not: node tools/cards/split.js)", fs.readFileSync(path.join(P, "made-from.txt"), "utf8") === require("../../cards/split.js").madeFrom());
  check("one look for the base card, each misprint and each wear", JSON.stringify(look.slice().sort()) === JSON.stringify(["CL165", ...codes("misprint"), ...codes("wear")].sort()), look);
  const stray = look.flatMap(c => [...fs.readFileSync(path.join(P, c + ".css"), "utf8").matchAll(/\.gcard(\.p-CL\d+)?(?![\w-])/g)].filter(m => m[1] !== ".p-" + c).map(() => c));
  check("the styles of one look cannot reach another look", !stray.length, stray.slice(0, 5));
  // 4. render with real card data in a browser
  const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 390, height: 844 } }), errs = [];
  page.on("pageerror", e => errs.push(String(e)));
  const bad = [], got = [];
  page.on("response", r => { if (r.status() >= 400) bad.push(r.url()); });
  await page.route("**/*", route => {
    const u = new URL(route.request().url());
    if (u.hostname !== "gn.test") return route.abort(); got.push(u.pathname.slice(1));
    if (u.pathname === "/t.html") return route.fulfill({ status: 200, contentType: "text/html", body: '<!doctype html><link rel="stylesheet" href="app.css"><script src="cards/card.js"></script><body style="margin:0;background:#111"><div id="out" style="width:320px"></div>' });
    const f = path.join(REPO, decodeURIComponent(u.pathname));
    if (!f.startsWith(REPO) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: "" });
    route.fulfill({ status: 200, contentType: TYPES[path.extname(f)] || "application/octet-stream", body: fs.readFileSync(f) });
  });
  await page.goto("http://gn.test/t.html");
  const r = await page.evaluate(async ([S, ARTS, PC]) => {
    const out = document.getElementById("out"), res = [];
    const list = k => PC.filter(p => p.kind === k), misprints = [...new Set(list("misprint").map(p => p.code))], wears = [...new Set(list("wear").map(p => p.code))];
    let early = ""; try { GymCards.render("iron", S); } catch (e) { early = e.message; } await GymCards.load(); const first = performance.getEntriesByType("resource").map(e => e.name).filter(n => /cards\/(p\/|pieces|cards\.css)/.test(n)).map(n => n.split("/").pop()).sort();
    await Promise.all([...misprints.map(m => GymCards.load({ misprint: m })), ...wears.map(w => GymCards.load({ wear: w }))]); const wrong = await GymCards.load({ wear: "../card" }).then(() => "loaded", () => "refused");
    for (const t of GymCards.TYPES) {
      const d = Object.assign({}, S, { art: ARTS[t] });
      for (const o of [{}, { rarity: 5 }, ...misprints.map(m => ({ misprint: m, doodle: "alien" })), ...wears.map(w => ({ wear: w }))]) {
        const h = GymCards.render(t, d, o), said = o.misprint === "CL262" ? h.replace(/<\/?u[^>]*>/g, "").toLowerCase() : h, low = s => said === h ? s : s.toLowerCase(), pc = o.misprint || o.wear, fixed = !!pc && PC.some(p => p.code === pc && p.type === t && p.fixedText); res.push({ t, o, fixed, empty: !h, marks: /\{\{|§/.test(h), name: said.includes(low("IRON WILL")), bench: said.includes(low("Bench 102.5 kg")), gold: /fin136rg/.test(h) });
      }
    }
    out.innerHTML = GymCards.render("iron", Object.assign({}, S, { art: "IR218" })) + GymCards.render("power", Object.assign({}, S, { art: "PW98" }), { wear: "CL213" })
      + GymCards.render("body", Object.assign({}, S, { art: "BO142" }), { misprint: "CL246", doodle: "alien" }) + GymCards.render("grind", Object.assign({}, S, { art: "GR197" }), { wear: "CL244" }) + GymCards.render("body", Object.assign({}, S, { art: "BO04" }), { wear: "CL169" }) + GymCards.TYPES.map(GymCards.back).join("");
    await new Promise(r => setTimeout(r, 800));
    const card = out.querySelector(".gcard .fin136").getBoundingClientRect(), imgs = [...out.querySelectorAll("img")];
    const ticks = [...out.querySelector(".gcard .fin136bw").querySelectorAll("i")].map(i => getComputedStyle(i).backgroundColor), mask = getComputedStyle(out.querySelector(".wr167burn .wr167m")).maskImage;
    return { backs: GymCards.TYPES.map(GymCards.back), noBack: GymCards.back('"><b>'), backBox: (b => b.height / b.width)(out.querySelector(".gback").getBoundingClientRect()), res, early, first, wrong, ticks, mask, ratio: card.height / card.width, broken: imgs.filter(i => !i.complete || !i.naturalWidth).map(i => i.getAttribute("src")),
      text: out.innerText, defs: !!document.getElementById("gcard-defs"), fx: GymCards.effect("Rest-pause"),
      odd: GymCards.render("power", Object.assign({}, S, { art: "PW98", block: '"><img src=x onerror=alert(1)>', week: "<svg/onload=1>", weeks: 1e9, level: "abc" })),
      dood: ["pirate", "alien", "pencil", "constructor"].map(w => GymCards.render("body", Object.assign({}, S, { art: "BO142" }), { misprint: "CL246", doodle: w })),
      pen: GymCards.TYPES.map(t => ["A", "B"].map(l => GymCards.render(t, Object.assign({}, S, { art: "BO10" }), { misprint: "CL200", lettering: l }))) };
  }, [SAMPLE, ARTS, D.pieces.map(({ code, kind, type, fixedText }) => ({ code, kind, type, fixedText }))]);
  await page.waitForTimeout(300);
  const fxOf = await page.evaluate(() => Object.fromEntries(["Rest-pause", "Superset", "Drop set", "Deep end"].map(n => [n, GymCards.effect(n)])));
  check("every piece renders on all six types", !r.res.some(x => x.empty), r.res.filter(x => x.empty).slice(0, 3));
  check("no {{ }} marks left after filling", !r.res.some(x => x.marks), r.res.filter(x => x.marks).slice(0, 3));
  check("the base card and the wears show the session's own text (Raindrops is a finished picture for now)", r.res.filter(x => !x.o.misprint && !x.fixed).every(x => x.name && x.bench));
  check("misprints show the session's text (Pied type scrambles it on purpose)", r.res.filter(x => x.o.misprint && !x.fixed).every(x => x.name && x.bench), r.res.filter(x => x.o.misprint && !x.fixed && !(x.name && x.bench)).map(x => x.o.misprint).slice(0, 4));
  check("a plain card loads its own two files only, and asks for them first", JSON.stringify(r.first) === '["CL165.css","CL165.json"]' && /load/.test(r.early) && r.wrong === "refused", [r.first, r.early, r.wrong]);
  check("the full lists are never loaded", !got.some(f => /pieces\.json|cards\.css/.test(f)), got.filter(f => /pieces\.json|cards\.css/.test(f)));
  check("the week ticks show the weeks done", r.ticks.length === 6 && r.ticks[0] !== r.ticks[5], r.ticks);
  check("the burned edge finds its mask, so the card is not blank", got.includes("cards/img/wr167_burn_body_m.png") && !bad.length, [r.mask, bad]);
  // what a phone loads for one card, on top of the app's own files: files as they are, text as sent (zipped)
  const zip = f => { const d = fs.readFileSync(path.join(REPO, f)); return /\.(js|css|json)$/.test(f) ? require("zlib").gzipSync(d).length : d.length; }, sizes = [];
  for (const [c, o] of [["CL165"], ...codes("misprint").map(c => [c, "misprint"]), ...codes("wear").map(c => [c, "wear"])]) { const q = await browser.newPage(); let n = 0; await q.route("**/*", route => { const f = new URL(route.request().url()).pathname.slice(1); if (f === "t.html") return route.fulfill({ contentType: "text/html", body: '<!doctype html><script src="cards/card.js"></script><body><div id="out" style="width:320px"></div>' });
      if (!fs.existsSync(path.join(REPO, f))) return route.fulfill({ status: 404, body: "" }); if (!f.startsWith("fonts/")) n += zip(f); route.fulfill({ contentType: TYPES[path.extname(f)], body: fs.readFileSync(path.join(REPO, f)) }); });
    await q.goto("http://gn.test/t.html"); await q.evaluate(async ([S, o]) => { await GymCards.load(o); document.getElementById("out").innerHTML = GymCards.render("iron", Object.assign({}, S, { art: "IR218" }), o); await Promise.all([...document.images].map(i => i.decode().catch(() => 0))); }, [SAMPLE, c === "CL165" ? {} : { [o]: c, doodle: "alien" }]); await q.waitForTimeout(100); sizes.push([c, Math.round(n / 1000)]); await q.close(); }
  check("a plain card is at most 110 KB, any card at most 450 KB", sizes[0][1] <= 110 && sizes.every(x => x[1] <= 450), sizes.map(x => x.join(" ")).join(", "));
  // the effect pages: the picture in the address must be one of the card pictures
  const pics = fs.readdirSync(path.join(C, "fx")).filter(f => /^card_\w+\.webp$/.test(f)), ownBad = [];
  for (const [n, own] of [["dsx", "card_DS"], ["flood9", "card_fin_LP"], ["ghost3d", "card_fin_SS2"], ["rpx", "card_pu"], ["veins", "card_r1"]]) for (const a of ["https://evil.test/x.webp", "//evil.test/x.webp", "../../icon-192.png", "card_r2.webp"]) {
    const q = await browser.newPage(), seen = []; await q.route("**/*", route => { const u = new URL(route.request().url()); seen.push(u.hostname === "gn.test" ? u.pathname.split("/").pop() : u.href); const f = path.join(REPO, u.pathname); u.hostname === "gn.test" && fs.existsSync(f) ? route.fulfill({ contentType: TYPES[path.extname(f)], body: fs.readFileSync(f) }) : route.abort(); });
    await q.goto("http://gn.test/cards/fx/" + n + ".html?a=" + encodeURIComponent(a) + "&b=" + encodeURIComponent(a)); await q.waitForTimeout(150); await q.close();
    const want = a === "card_r2.webp" ? a : own + ".webp"; if (!seen.includes(want) || seen.some(x => /evil|icon-192/.test(x)) || seen.filter(x => pics.includes(x)).length !== 1) ownBad.push(n + " " + a + ": " + seen.join(" ")); }
  check("an effect page opens only a card picture, never one from another site or folder", !ownBad.length, ownBad.slice(0, 4));
  check("the effects are the ones Kyle accepted", ["Rest-pause", "Superset", "Drop set", "Deep end"].every(n => { const m = D.pieces.find(p => p.kind === "effect" && p.name === n).html.match(/src="([^"]+)"/)[1].replace(/&amp;/g, "&"); return m === fxOf[n] && fs.existsSync(path.join(REPO, m.split("?")[0])); }), fxOf);
  check("the back in card.js is the stored one, 2:3, and an unknown type gives none", JSON.stringify(r.backs) === JSON.stringify(backs.map(p => p.html)) && r.noBack === "" && Math.abs(r.backBox - 1.5) < 0.01, [r.noBack, r.backBox]);
  // the two corner tabs are made of the border: same colour, paper and grain (22 Dec: the export lost these values and the tabs were lighter and darker)
  const tabs = await page.evaluate(([S, types]) => types.map(t => { const out = document.getElementById("out"); out.innerHTML = GymCards.render(t[0], Object.assign({}, S, { art: t[1] }), {});
    const look = e => { const c = getComputedStyle(e), b = getComputedStyle(e, "::before"); return [c.backgroundColor, c.backgroundImage, c.backgroundBlendMode, b.backgroundColor, b.opacity].join("|"); };
    return [t[0], look(out.querySelector(".fin136r")), look(out.querySelector(".tb b")), look(out.querySelector(".fin136lt"))]; }), [SAMPLE, [["power", "PW98"], ["pump", "PU02"], ["grind", "GR81"], ["engine", "EN45"], ["iron", "IR218"], ["body", "BO04"]]]);
  check("both corner tabs have the exact border colour and paper, on all six types", tabs.every(x => /url\(/.test(x[1]) && x[2] === x[1] && x[3] === x[1]), tabs.filter(x => x[2] !== x[1] || x[3] !== x[1] || !/url\(/.test(x[1])).map(x => x.map(y => y.slice(0, 60))));
  // a saved row becomes a card (GymCards.face)
  const fc = await page.evaluate(async () => {
    const li = (name, load, reps, now, o) => Object.assign({ name, sets: 3, hard: 3, reps, load, own: { now, best: 100, n: 5 } }, o);
    const c = { n: 2, date: "2026-12-21", day: "W2 D1", type: "power", art: "PW98", rarity: 1, mods: [], wear: "", misprint: "", signed: false, grade: 10, serial: "0002", text: { name: "Lower A - Quads", block: 1, week: 2, weeks: 9, hard: 20, kg: 27420, rest: 72, level: 6, lifts: [li("Leg press", 240, 12, 96), li("Pendulum squat", 160, 10, 101), li("Calf raise", 200, 12, 95)] } };
    const but = (o, t) => Object.assign({}, c, o, { text: Object.assign({}, c.text, t) }), F = GymCards.face, M = (o, t) => GymCards.merit(but(o, t)), mv = l => F(but({}, { lifts: [l] })).data.moves[0].value; await GymCards.load({});
    const f = F(c), draw = x => { const k = F(x), out = document.getElementById("out"); out.innerHTML = GymCards.render(k.type, k.data, k.opts); return { t: out.innerText, chalk: (out.querySelector(".fin136lt img") || {}).alt, role: (out.querySelector(".tb .role") || {}).innerText }; };
    const far = [li("A", 50, 8, 94), li("B", 50, 8, 100), li("C", 50, 8, 60, { own: { now: 60, n: 0 } })], row = F(but({ misprint: "doodled-alien", wear: "burn", n: 3 }));
    return { nums: f.data.nums.map(x => x.label + " " + x.value).join(", "), date: f.data.date, name: f.data.name, six: draw(c), teen: draw(but({}, { level: undefined })), opts: row.opts, odd: draw(but({}, { name: "<img src=x onerror=alert(1)>" })),
      merit: [M({}), M({}, { lifts: far }), M({ grade: 7.4 }, { lifts: [] }), M({ grade: 9, wear: "burn" }), M({ grade: 10, wear: "chalk", signed: true }), M({}, { lifts: [li("A", 30, 8, 60, { deload: 1 })] }), M({ grade: "" })],
      vals: [mv(li("A", 20, 12, 1, { unit: "pin" })), mv(li("A", 405, 10, 1, { unit: "lb" })), mv(li("A", 0, 22, 1, { bw: 1 })), mv(li("A", 10, 8, 1, { bw: 1 })), mv(li("A", 15, 8, 1, { as: 1 })), mv(li("A", null, 90, 1, { bw: 1, sec: 1 })), mv(li("A", null, 8, 1))],
      base: F(but({ grade: "" }, { lifts: undefined, kg: undefined, start: "17:00", end: "17:53", nth: 12 })).data, long: F(but({}, { name: "Overhead press and lateral raise specialisation - B", lifts: [li("Overhead cable triceps extension", 20, 12, 1)] })).data };
  });
  check("a saved row gives the five boxes, the date and the name", fc.nums === "Top 240 kg, Hard sets 20, Work 27.4 t, Recover 72 h, Merit +15" && fc.date === "21 Dec 2026" && fc.name === "LOWER", [fc.nums, fc.date, fc.name]);
  check("Merit: 10 for the plan and 5 for lifts within 5% of the best; a new lift is not counted, wear and a light week cost nothing, no weights give none", JSON.stringify(fc.merit) === "[15,13,7,15,15,15,null]", fc.merit);
  check("World Class shows six marks and the role; no level shows no chalk tab", fc.six.chalk === "Level 6" && /strike/i.test(fc.six.role) && fc.teen.chalk === undefined && /strike/i.test(fc.teen.role), [fc.six, fc.teen]);
  check("pins, pounds, bodyweight, help, seconds and a weight that was left out read right", fc.vals.join("|") === "pin 20 \u00d7 12|405 lb \u00d7 10|22 reps|+10 kg \u00d7 8|\u221215 kg \u00d7 8|90 s|3 sets", fc.vals);
  check("a card with no weights shows only what the app timed", fc.base.moves.map(m => m.value).join() === "17:00,17:53,\u2013" && fc.base.nums[4].value === "\u2013" && fc.base.nums[0].value === "12", fc.base);
  check("a long name is cut at a word, so the date and the load stay", fc.long.session === "Overhead press" && fc.long.moves[0].name === "Overhead cable triceps", fc.long);
  check("a misprint, its doodle and a wear find their look; a session name cannot add tags", fc.opts.misprint === "CL246" && fc.opts.doodle === "alien" && fc.opts.wear === "CL169" && /<IMG/i.test(fc.odd.t), [fc.opts, fc.odd.t.slice(0, 80)]);
  const rar = await page.evaluate(([S, L]) => ["", "CL144"].flatMap(misprint => (misprint ? [1] : [1, 2, 3, 4, 5, 6]).map(rarity => { const out = document.getElementById("out"); out.innerHTML = GymCards.render("pump", Object.assign({}, S, { art: "PU02" }), { rarity, misprint });
    const pic = (e, a) => { const c = getComputedStyle(e, a); return a && c.content === "none" ? "none" : c.backgroundImage + c.backgroundColor; }, all = [".fin136r", ".tb b", ".fin136lt"].map(q => out.querySelector(q)), one = a => new Set(all.map(e => pic(e, a).replace("nonergba(0, 0, 0, 0)", "none"))).size === 1;
    return one() && one("::before") ? "" : misprint + " " + rarity; })), [SAMPLE]).then(l => l.filter(Boolean));
  check("both corner tabs are the border's own material in all six borders, also on Hostile", !rar.length, rar);
  check("a misprint keeps the Paper border, also when an old row has a rarity", await page.evaluate(S => { const h = GymCards.render("pump", Object.assign({}, S, { art: "PU02" }), { rarity: 5, misprint: "CL144" }); return /fin136rp/.test(h) && !/fin136rg/.test(h); }, SAMPLE));
  const used = [...new Set((fs.readFileSync(path.join(C, "cards.css"), "utf8").replace(/@font-face[^}]*}/g, "").match(/(?:mp137|mp176)[^{]*{[^}]*(Caveat|Kalam|Nothing You Could Do)/g) || []).map(x => x.match(/(Caveat|Kalam|Nothing You Could Do)$/)[0]))];
  check("each pen font of a misprint is in the css that the card loads", used.length === 3 && used.every(f => new RegExp('font-family: "Card ' + f + '"; font-weight').test(fs.readFileSync(path.join(C, "p", f === "Caveat" ? "CL177.css" : "CL176.css"), "utf8"))), used);
  check("a Press note holds the person's own set, no sample lift", D.pieces.filter(p => p.code === "CL177").every(p => /\{\{m1v\}\} - get the/.test(p.html) && !/\d+ kg/.test(p.html)));
  check("a bodyweight session fills the Top box", await page.evaluate(() => { const f = l => GymCards.face({ type: "body", art: "BO04", date: "2026-12-21", n: 1, mods: [], grade: 10, text: { name: "A", lifts: l } }).data.nums[0].value, b = (load, reps, o) => Object.assign({ name: "x", sets: 3, load, reps, bw: 1 }, o); return f([b(10, 8), b(0, 22)]) === "+10 kg" && f([b(0, 12), b(0, 22)]) === "22 reps" && f([b(null, 90, { sec: 1 })]) === "\u2013"; }));
  check("Struck proof crosses out a wrong number and writes the right one", await page.evaluate(S => GymCards.TYPES.every(t => { const e = document.createElement("div"); e.innerHTML = GymCards.render(t, Object.assign({}, S, { art: "PU02" }), { misprint: "CL176" }); const u = [...e.querySelectorAll(".sr .mp137scx")]; return u.length > 1 && u.every(x => { const w = x.querySelector(".mp137hwp").textContent; return x.firstChild.textContent !== w && S.nums.some(n => n.value === w); }); }), SAMPLE));
  check("no misprint comments on a body", !D.pieces.filter(p => p.kind === "misprint").some(p => /too lean|scale photo|new low/i.test(p.html)));
  check("Splice joins a card of another type with its own picture, the same one each time, and every such art is a decided one", await page.evaluate(([S, arts]) => { const pic = (t, art, serial) => { const e = document.createElement("div"); e.innerHTML = GymCards.render(t, Object.assign({}, S, { art, serial }), { misprint: "CL149" }); return [...e.querySelectorAll(".win img")].map(i => i.getAttribute("src").match(/art\/(\w+)/)[1]); }, seen = new Set();
    const T = { PW: "power", PU: "pump", GR: "grind", EN: "engine", IR: "iron", BO: "body" }, ok = arts.every(a => ["0001", "0002", "0003", "0017"].every(n => { const t = T[a.slice(0, 2)], x = pic(t, a, n); seen.add(x[1]); return x[0] === a && x[2] === a && x[1].slice(0, 2) !== a.slice(0, 2) && arts.includes(x[1]) && pic(t, a, n)[1] === x[1]; })); return ok && seen.size > 25; }, [SAMPLE, D.arts]));
  check("the border of the first half stays under the second half of a Splice", await page.evaluate(S => { document.getElementById("out").innerHTML = GymCards.render("power", Object.assign({}, S, { art: "PW98" }), { misprint: "CL149" }); return getComputedStyle(document.querySelector(".mp137sa")).isolation === "isolate"; }, SAMPLE));
  const none = await page.evaluate(async ([S, looks]) => { const bad = [], T = { power: "PW98", pump: "PU02", grind: "GR81", engine: "EN17", iron: "IR110", body: "BO04" };
    for (const [misprint, wear] of looks) for (const type of GymCards.TYPES) { const row = { type, art: T[type], date: "2026-12-21", n: 1, rarity: 1, mods: [], misprint, wear, serial: "0003", grade: 10, text: { v: 1, name: "Upper A", lifts: [{ name: "Row", sets: 3, reps: 8, load: 60 }] } }, f = GymCards.face(row); await GymCards.load(f.opts);
      const h = GymCards.render(f.type, f.data, f.opts); if (!h || /chalk161|fin136lt|Level /.test(h) || f.data.nums[3].value !== "\u2013" || (!misprint && !/Recover<\/b>\u2013/.test(h))) bad.push([type, misprint, wear]); row.text.level = 2; const g = GymCards.face(row); await GymCards.load(g.opts); if (!/chalk161_2/.test(GymCards.render(g.type, g.data, g.opts))) bad.push([type, misprint, wear, "level 2 gone"]); }
    return bad; }, [SAMPLE, ["", ..."starved inverted dropped hostile pied black splice struck notes register bleed pencil doodled-alien crayon plan".split(" ")].map(m => [m, ""]).concat("dusty chalk early knurl rain bag owl coffee burn".split(" ").map(w => ["", w]))]);
  check("a card with no level shows no level mark in any misprint, wear or type; no saved recovery time shows a dash", !none.length, none);
  const rips = await page.evaluate(([S, arts]) => { const T = { PW: "power", PU: "pump", GR: "grind", EN: "engine", IR: "iron", BO: "body" }, out = document.getElementById("out"), g = document.createRange(), bad = [], ways = new Set(); let words = 0;
    const lifts = [["Incline dumbbell press", "Chest-supported row", "Bulgarian split squat"], ["Dip", "Overhead cable triceps", "Row"], ["Barbell bench press", "Plank", "Single-arm cable raise"]];
    arts.forEach((art, i) => { const d = Object.assign({}, S, { art, role: "Outlast", serial: String(i * 7).padStart(4, "0"), moves: lifts[i % 3].map((name, k) => ({ name, value: ["117.5 kg \u00d7 12", "90 s", "pin 8 \u00d7 10"][(i + k) % 3] })) });
      const html = GymCards.render(T[art.slice(0, 2)], d, { misprint: "CL149" }); if (html !== GymCards.render(T[art.slice(0, 2)], d, { misprint: "CL149" })) bad.push(art + " changes"); out.innerHTML = html;
      const half = out.querySelector(".mp137sb"), o = half.getBoundingClientRect(), way = half.style.clipPath.match(/[\d.]+% [\d.]+%/g).slice(0, -2).map(p => p.split(" ").map(parseFloat)).map(([x, y]) => [o.left + x * o.width / 100, o.top + y * o.height / 100]); ways.add(half.style.clipPath);
      way.push(...out.querySelector(".mp137fibo clipPath path").getAttribute("d").match(/[-\d.]+ [\d.]+/g).map(p => p.split(" ").map(Number)).map(([x, y]) => [o.left + x * o.width / 300, o.top + y * o.height / 450]));   // the torn strip too
      const role = out.querySelector(".mp137sa .role").getBoundingClientRect(); if (way.some(([x, y]) => y < role.bottom && x < role.right)) bad.push(art + ": role");
      for (const el of half.querySelectorAll("b, i, span, time, em")) for (const n of el.childNodes) if (n.nodeType === 3 && n.data.trim()) { g.selectNodeContents(n); const b = g.getBoundingClientRect(); words++; if (way.some(([x, y]) => y > b.top + 1 && y < b.bottom - 1 && x > b.left && x < b.right)) bad.push(art + ": " + n.data); } });
    return { bad: bad.slice(0, 12), ways: ways.size, words }; }, [SAMPLE, D.arts]);
  check("the rip and the torn strip of a Splice cover no word on any art, with long and short lifts, and each card has its own rip", !rips.bad.length && rips.ways === D.arts.length && rips.words > 800, rips);
  const ink = await page.evaluate(S => ["CL140", "CL196", "CL208"].map(m => { const one = (serial, art) => GymCards.render("pump", Object.assign({}, S, { art, serial }), m === "CL208" ? { wear: m } : { misprint: m }), svg = h => h.match(/<svg[^>]*class="(?:mp137is|wet208d)"[\s\S]*?<\/svg>/)[0], ids = h => [...h.matchAll(/ id="([^"]+)"/g)].map(x => x[1]);
    const h = Array.from({ length: 40 }, (_, i) => one(String(i).padStart(4, "0"), "PU02")), all = h.flatMap(ids), box = document.createElement("div"); box.innerHTML = h[3]; const used = [...h[3].matchAll(/url\(#([^)]+)\)|href="#([^"]+)"/g)].map(x => x[1] || x[2]);
    return { differ: new Set(h.map(x => svg(x).replace(/gc[a-z0-9]+-/g, ""))).size, same: one("0007", "PU02") === h[7], unique: new Set(all).size === all.length, found: used.length > 1 && used.every(u => box.querySelector("#" + u)), sides: new Set(h.map(x => (svg(x).match(/x1="(-?[\d.]+)"/) || [0, 0])[1] > 100)).size }; }), SAMPLE);
  check("Ink starved, Colour bleed and Raindrops: 40 cards, 40 different faults, the same card always the same, each filter found and named once", ink.every(x => x.differ === 40 && x.same && x.unique && x.found) && ink[0].sides === 2, ink);
  check("no style lost its value in the export", !/[\w-]+: ;/.test(fs.readFileSync(path.join(C, "cards.css"), "utf8")));
  check("rarity 5 is the gold border", r.res.filter(x => x.o.rarity === 5).every(x => x.gold));
  check("the card is 2:3", Math.abs(r.ratio - 1.5) < 0.03, r.ratio);
  check("every image on the rendered cards loads", !r.broken.length && !bad.length, { broken: r.broken.slice(0, 3), bad: bad.slice(0, 3) });
  check("a Doodled card draws the doodle it was locked with", !/doodle\//.test(r.dood[3]) && ["pirate", "alien", "pencil"].every((w, i) => { const im = r.dood[i].match(/doodle\/[a-z]+/g) || []; return im.length >= 6 && im.every(x => x === "doodle/" + w); }));
  check("the filters are added once", r.defs);
  check("the Rest-pause effect page is in the repo", !!r.fx && fs.existsSync(path.join(REPO, r.fx.split("?")[0])), r.fx);
  check("odd block, week and level values cannot add tags and still draw a card", !/onerror|<svg\/onload|<img src=x/.test(r.odd) && !/NaN/.test(r.odd) && ((r.odd.match(/fin136bw[\s\S]*?<\/em>/) || [""])[0].match(/<i class/g) || []).length === 52);
  check("Pencil has each handwriting on each type, with the drawing of the card's own art", r.pen.every((x, i) => x.every((h, k) => h.includes('data-piece="CL200~' + "AB"[k] + "ABCDEF"[i] + '"') && h.includes("pen198_BO10.webp"))));
  const fit = await page.evaluate(async S => { const bad = [], out = document.getElementById("out"), clash = (a, b) => a && b && a.right > b.left + 0.5 && a.bottom > b.top + 1 && b.bottom > a.top + 1, box = e => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); };
    const long = Object.assign({}, S, { name: "PUSH PULL LEGS FULL", mods: ["LP", "DS", "SS"], role: "Protect", level: 6, week: 12, weeks: 12, moves: ["Incline dumbbell bench press", "Single-arm cable raise", "Chest-supported row"].map(name => ({ name: name.slice(0, 26), value: "117.5 kg \u00d7 12" })), nums: [["Top", "237.5 kg"], ["Hard sets", "24"], ["Work", "27.4 t"], ["Recover", "72 h"], ["Merit", "+15"]].map(([label, value]) => ({ label, value })) });
    for (const [misprint, lettering] of [["CL200", "A"], ["CL200", "B"], ["CL262"], ["CL263"]]) { await GymCards.load({ misprint }); for (const t of GymCards.TYPES) { out.innerHTML = '<div style="width:300px">' + GymCards.render(t, Object.assign({}, long, { art: "PU02" }), { misprint, lettering }) + "</div>"; await document.fonts.ready;
      const card = out.querySelector(".gcard").getBoundingClientRect(), rows = [...out.querySelectorAll(".mh, .mvs p")].map(r => [...r.querySelectorAll("b, i:not(.dot)")].slice(-2).map(box)), cells = [...out.querySelectorAll(".sr > span")].map(box), val = [...out.querySelectorAll(".mh > i")];
      if (rows.length !== 3 || rows.some(([a, b]) => clash(a, b) || b.right > card.right - 8)) bad.push([misprint, lettering, t, "row"]); if (cells.some((c, i) => clash(c, cells[i + 1]))) bad.push([misprint, lettering, t, "boxes"]); if (val.some(v => v.scrollWidth > v.clientWidth + 1)) bad.push([misprint, lettering, t, "load cut off"]); } }
    return bad; }, SAMPLE);
  const lostFx = []; page.on("response", r => { if (r.status() >= 400) lostFx.push(r.url()); });
  const own = await page.evaluate(async S => { const out = document.getElementById("out"), bad = [], look = [["Drop set", "DS", {}], ["Rest-pause", "RP", { misprint: "CL262" }], ["Superset", "SS", { wear: "CL208" }], ["Deep end", "LP", { rarity: 4 }], ["Blood flow", "BFR", { misprint: "CL149" }]];
    const pix = async (src, y0, y1) => { const i = new Image(); i.src = src; await i.decode(); const c = document.createElement("canvas"); c.width = 768; c.height = 1152; const g = c.getContext("2d"); g.drawImage(i, 0, 0, 768, 1152); return g.getImageData(0, y0, 768, y1 - y0).data; };
    for (const [name, mod, opts] of look) { const f = { type: "iron", data: Object.assign({}, S, { art: "IR110", mods: [mod], role: "Protect" }), opts }, u = await GymCards.effectOn(name, f), shot = GymCards.shot; if (!/a=own/.test(u) || !/^blob:/.test(shot)) { bad.push([name, "no picture"]); continue; }
      const one = await pix(shot, 0, 1152), used = new Set(); let full = 0; for (let i = 0; i < one.length; i += 404) { if (one[i + 3] > 200) full++; used.add((one[i] >> 4) + "," + (one[i + 1] >> 4) + "," + (one[i + 2] >> 4)); } if (full < one.length / 404 * 0.9 || used.size < 60) bad.push([name, "empty picture", full, used.size]);
      f.data = Object.assign({}, f.data, { moves: f.data.moves.map(m => ({ name: m.name, value: "1 kg" })) }); await GymCards.effectOn(name, f); const two = await pix(GymCards.shot, 760, 980), a = one.slice(760 * 768 * 4, 980 * 768 * 4); if (!two.some((v, i) => Math.abs(v - a[i]) > 60)) bad.push([name, "not this session's text"]);
      const fr = document.createElement("iframe"); fr.src = u; out.append(fr); await new Promise(ok => { fr.onload = ok; }); if (fr.contentWindow.eval("cardPic('own','x')") !== GymCards.shot || fr.contentWindow.eval("cardPic('https://a.b/c.png','x')") !== "x") bad.push([name, "frame"]); fr.remove(); }
    if (await GymCards.effectOn("Drop set", { type: "iron", data: Object.assign({}, S, { art: "IR110", mods: [] }), opts: {} }) !== "" || await GymCards.effectOn("constructor", {}) !== "") bad.push("an effect the session has not earned"); return bad; }, SAMPLE);
  const asked = []; page.on("request", q => { if (/evil/.test(q.url())) asked.push(q.url()); });
  check("a lift named like a web address keeps its effect and asks no other site", await page.evaluate(async S => /a=own/.test(await GymCards.effectOn("Drop set", { type: "iron", data: Object.assign({}, S, { art: "IR110", mods: ["DS"], moves: [{ name: "Row url(//evil.co/x)", value: "60 kg" }] }), opts: { wear: "CL169" } })), SAMPLE) && !asked.length, asked);
  const read = await page.evaluate(async S => { const out = document.getElementById("out"), bad = [], lum = c => c.match(/[\d.]+/g).slice(0, 3).reduce((a, v) => a + +v / 3, 0);
    for (const o of [{ misprint: "CL200", lettering: "A" }, { misprint: "CL200", lettering: "B" }, { misprint: "CL262" }, { misprint: "CL263" }]) for (const t of GymCards.TYPES) { await GymCards.load(o); out.innerHTML = GymCards.render(t, Object.assign({}, S, { art: "PU02" }), o);
      const b = out.querySelector(".sr > span:last-child b"), dark = o.misprint !== "CL263", l = lum(getComputedStyle(b).color); if (dark ? l > 120 : l < 180) bad.push([o.misprint, t, l]); } return bad; }, SAMPLE);
  check("the word Merit can be read on Pencil, Crayon Shift and Plan print of each type", !read.length, read);
  check("each effect plays on the person's own card, also a misprint or a worn one; no badge, no effect", !own.length, own);
  check("the effects find all their files", !lostFx.length, lostFx.slice(0, 3));
  check("Pencil, Crayon Shift and Plan print hold long names and loads: no row or box runs into the next", !fit.length, fit);
  const kid = await page.evaluate(S => ["0001", "0001", "0002"].map(serial => { const e = document.createElement("div"); e.innerHTML = GymCards.render("pump", Object.assign({}, S, { serial }), { misprint: "CL262" }); return [e.innerHTML, [...e.querySelectorAll(".num")].slice(0, 8).map(x => x.textContent).join("|")]; }), SAMPLE);
  check("Crayon Shift writes each card another way, one card always the same, and never changes a number", kid[0][0] === kid[1][0] && kid[0][0] !== kid[2][0] && SAMPLE.nums.every(n => kid[0][1].includes(n.value)), kid[0][1]);
  check("no page errors", !errs.length, errs.slice(0, 3));
  await browser.close();
})();
