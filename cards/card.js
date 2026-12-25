/* Card pieces in the app, hidden (Kyle 20 Dec 23:51: move every accepted card, misprint and wear into the app now so nothing
   gets lost; do not show them to users yet). Nothing in index.html loads this file.
   cards/pieces.json holds every piece Kyle accepted in the Card Lab, made from the lab build, as HTML with {{x}} marks. A phone
   never loads it: tools/cards/split.js cuts it and cards.css into one small json and css file per look (cards/p/).
   await GymCards.load(opts) loads the two files of one look. Then GymCards.render(type, data, opts) fills a piece with the data a
   card is locked with (CARD DATA rule: a card never changes after it is made) and returns HTML, scoped under .gcard.p-<look>.
   data: { name, session, date, serial, level 1-6, block, week, weeks, mods: ["RP", ...], art: "PW98",
           moves: [{ name, value } x3], nums: [{ label, value } x5] }
   opts: { misprint: "CL140", lettering: "A"|"B" (pencil CL200), doodle: "pirate"|"alien"|"pencil" (Doodled CL246), wear: "CL167", rarity: 1-6 }
   Pieces with fixedText keep the lab's sample text: Pied type (CL145) scrambles its letters, Raindrops (CL208) is a picture. */
(function () {
  "use strict";
  const MODN = { BFR: "Blood flow restriction", RP: "Rest-pause", DS: "Drop set", SS: "Superset", LP: "Lengthened partials", SH: "Stretch hold" };
  const RAR = { 1: ["rp", "Paper"], 2: ["rt", "Tone line"], 3: ["rs", "Silver"], 4: ["rh", "Holo"], 5: ["rg", "Gold"], 6: ["rb", "Black prism"] };
  const TYPES = ["power", "pump", "grind", "engine", "iron", "body"];
  const BASE = { power: "PW", pump: "PU", grind: "GR", engine: "EN", iron: "IR", body: "BO" };
  const FX = { "Drop set": "dsx.html?a=card_DS.webp&v=13&bx=334&by=361&bw=27", "Rest-pause": "rpx.html?a=card_pu.webp&v=33&bx=334&by=361&bw=27",
    "Superset": "ghost3d.html?a=card_fin_SS2.webp&v=15&bx=342&by=369&bw=30", "Deep end": "flood9.html?a=card_fin_LP.webp&v=3&bx=342&by=367&bw=30" };
  const LOOKS = {}, busy = {};   // look code -> its templates, filters and doodle places
  const codeOf = o => (o && (o.misprint || o.wear)) || "CL165";
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  function use(code, d) { LOOKS[code] = Object.assign({ byId: new Map(d.pieces.map(p => [p.id, p])) }, d); }
  const style = code => new Promise((ok, no) => { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "cards/p/" + code + ".css"; l.onload = ok; l.onerror = () => { l.remove(); no(new Error("cards: no styles for " + code)); }; document.head.append(l); });
  // both files, once; after a failure the next call tries again
  function load(opts) {
    const code = codeOf(opts); if (!/^CL\d+$/.test(code)) return Promise.reject(new Error("cards: no such look")); if (LOOKS[code]) return Promise.resolve();
    return busy[code] || (busy[code] = Promise.all([fetch("cards/p/" + code + ".json").then(r => { if (!r.ok) throw new Error("cards: no file for " + code); return r.json(); }), style(code)])
      .then(([d]) => use(code, d)).finally(() => { delete busy[code]; }));
  }
  // block and week mark: B3, one tick per week of the block (done = inked, this week = raised), W4
  function bw(b, w, n) {
    const num = (x, lo, hi, dflt) => Math.max(lo, Math.min(hi, Math.round(+x) || dflt));
    b = num(b, 1, 99, 1); w = num(w, 1, 52, 1); n = num(n, 1, 52, 6); let t = "";
    for (let i = 0; i < n; i++) t += '<i class="' + (i < w - 1 ? "on" : i === w - 1 ? "now" : "") + '"></i>';
    return '<span class="fin136bw" aria-label="Block ' + b + ", week " + w + " of " + n + '"><b>B' + b + "</b><span>" + t + "</span><em>W" + w + "</em></span>";
  }
  // modifier badges in the name plate, BFR always last
  function mods(list) {
    const m = (list || []).filter(k => MODN[k] && k !== "BFR").concat((list || []).filter(k => k === "BFR"));
    return '<div class="mods mc n' + m.length + '">' + m.map(k => '<img src="cards/img/mod_' + k + '.png" alt="' + MODN[k] + '">').join("") + "</div>";
  }
  // Doodled (CL246): wax scribbles placed for the face and body of this art. doodles[art][who] = [[image, left, top, width, height, turn], ...] in % of the card
  function doodle(art, who) {
    const a = (LOOKS.CL246.doodles || {})[art] || {};
    return '<div class="dd246" aria-hidden="true">' + (Object.hasOwn(a, who) ? a[who] : []).map(([n, x, y, w, h, r]) =>
      '<img alt="" src="cards/img/doodle/' + n + '.webp" style="left:' + x + "%;top:" + y + "%;width:" + w + "%;height:" + h + "%;transform:rotate(" + r + 'deg)">').join("") + "</div>";
  }
  function fill(html, d, opts) {
    const mv = d.moves || [], nm = d.nums || [];
    const v = { name: d.name, session: d.session, date: d.date, serial: d.serial, art: d.art, art2: splice(d), level: Math.max(1, Math.min(6, Math.round(+d.level) || 1)) };
    for (let i = 0; i < 3; i++) { v["m" + (i + 1) + "n"] = (mv[i] || {}).name; v["m" + (i + 1) + "v"] = (mv[i] || {}).value; }
    for (let i = 0; i < 5; i++) { v["n" + (i + 1) + "k"] = (nm[i] || {}).label; v["n" + (i + 1) + "v"] = (nm[i] || {}).value; v["n" + (i + 1) + "x"] = wrong((nm[i] || {}).value); }
    return html.replace(/\{\{(\w+)\}\}/g, (_, k) => k === "bw" ? bw(d.block || 1, d.week || 1, d.weeks || 6) : k === "mods" ? mods(d.mods) : k === "doodle" ? doodle(d.art, opts.doodle) : esc(v[k]));
  }
  // Splice: the other half is a card of another type (the same pairs as the frames in the pieces), with a picture that stays the same for this card
  const OTHER = { PW: "EN", PU: "IR", GR: "PU", EN: "PW", IR: "PU", BO: "PU" }, ARTS = { PW: "PW101 PW121 PW123 PW12a PW45 PW64 PW67 PW77 PW81 PW82 PW98", PU: "PU02 PU101 PU113 PU130 PU147 PU211 PU61 PU97", EN: "EN107 EN124 EN17 EN41 EN45 EN58 EN85 EN86 EN93", IR: "IR110 IR163 IR218 IR231 IR235 IR237 IR241 IR250 IR251 IR64" };
  const splice = d => { const l = (ARTS[OTHER[String(d.art).slice(0, 2)]] || ARTS.PU).split(" "); return l[[...(d.serial + d.art)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7) % l.length]; };
  /* Ink starved and Colour bleed are different on each card (Kyle, 25 Dec): the numbers come from the card's own serial and
     picture, so one card always looks the same. The filters stand in the card with a name of their own. */
  const chance = s => { let a = 2166136261; for (const c of s) a = Math.imul(a ^ c.charCodeAt(0), 16777619); return () => { a = a + 0x6d2b79f5 | 0; let x = Math.imul(a ^ a >>> 15, 1 | a); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; }; };
  const between = (r, a, b) => +(a + r() * (b - a)).toFixed(3), LAYER = 'aria-hidden="true" class="mp137is" preserveAspectRatio="none" viewBox="0 0 200 300"';
  function starved(r, id) {   // the ink runs out from any side or corner, from two sides, or in a band; the streaks run any way
    const a = r() * 2 * Math.PI, x = Math.cos(a), y = Math.sin(a), len = 100 * Math.abs(x) + 150 * Math.abs(y), kind = r(), e = between(r, 0.5, 0.85), p = v => +v.toFixed(1);
    const stops = kind < 0.7 ? [[0, 1], [e * 0.62, 0.4], [e, 0]] : kind < 0.85 ? [[0, 1], [e * 0.55, 0], [1 - e * 0.35, 0], [1, 0.9]] : [[0.5 - e * 0.45, 0], [0.5, 1], [0.5 + e * 0.45, 0]];
    return `<svg ${LAYER}><defs><linearGradient id="${id}g" gradientUnits="userSpaceOnUse" x1="${p(100 - x * len)}" y1="${p(150 - y * len)}" x2="${p(100 + x * len)}" y2="${p(150 + y * len)}">` + stops.map(([o, v]) => `<stop offset="${o.toFixed(3)}" stop-color="#fff" stop-opacity="${v}"/>`).join("")
      + `</linearGradient><mask id="${id}m" maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="300"><rect width="200" height="300" fill="url(#${id}g)"/></mask><filter id="${id}f" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="${between(r, 0.4, 0.8)} ${between(r, 0.03, 0.07)}" numOctaves="2" seed="${Math.floor(r() * 900) + 1}"/><feColorMatrix values="0 0 0 0 .937 0 0 0 0 .914 0 0 0 0 .863 6 0 0 0 -1.6"/></filter></defs>`
      + `<g mask="url(#${id}m)"><rect x="-100" y="-50" width="400" height="400" transform="rotate(${Math.round(r() * 180)} 100 150)" filter="url(#${id}f)"/></g></svg>`;
  }
  function bled(r, id) {   // [the layer with the ink spots and runs, the filter for the parts of the card]
    const n = (a, b) => between(r, a, b), long = n(5, 11), thin = n(1.5, 3.5), flat = r() < 0.5, way = Math.floor(r() * 4) * 90 + n(-14, 14), seed = () => Math.floor(r() * 900) + 1;
    const edge = () => { const k = r() * 1000; return k < 200 ? [k, 0] : k < 500 ? [200, k - 200] : k < 700 ? [k - 500, 300] : [0, k - 700]; };
    const ink = () => ' style="fill:var(--' + ["ac", "ac", "ac", "fb", "nm"][Math.floor(r() * 5)] + ',var(--ac))"';
    const spots = Array.from({ length: 5 + Math.floor(r() * 9) }, () => { const [x, y] = edge(); return `<ellipse${ink()} cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" rx="${n(8, 46)}" ry="${n(8, 46)}" opacity="${n(0.5, 0.95)}"/>`; }).join("");
    const runs = Array.from({ length: 4 + Math.floor(r() * 10) }, () => { const w = n(2, 11), l = n(50, 250); return `<rect${ink()} x="${n(-60, 250)}" y="-60" width="${w}" height="${(60 + l).toFixed(1)}" rx="${(w / 2).toFixed(1)}" opacity="${n(0.5, 0.95)}"/>`; }).join("");
    const css = 'style="position:absolute;inset:0;width:100%;height:100%;z-index:7;pointer-events:none;border-radius:18px;';   // ink on the pale panel is transparent, so the numbers stay; on the picture it covers
    return [`<svg ${LAYER} ${css}clip-path:polygon(0 0,82% 0,82% 10%,100% 10%,100% 100%,0 100%);mix-blend-mode:multiply"><defs><filter id="${id}s" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="${n(0.02, 0.06)}" numOctaves="3" seed="${seed()}" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="${n(16, 34)}" xChannelSelector="R" yChannelSelector="G" result="d"/><feGaussianBlur in="d" stdDeviation="${n(0.8, 2.2)}"/></filter>`
      + `<filter id="${id}b" x="-8%" y="-8%" width="116%" height="116%" color-interpolation-filters="sRGB"><feColorMatrix in="SourceGraphic" type="saturate" values="2.6" result="s"/><feGaussianBlur in="s" stdDeviation="${flat ? long : thin} ${flat ? thin : long}" result="b"/><feTurbulence type="fractalNoise" baseFrequency="${n(0.012, 0.04)}" numOctaves="3" seed="${seed()}" result="n"/><feDisplacementMap in="b" in2="n" scale="${n(14, 42)}" xChannelSelector="R" yChannelSelector="G" result="d"/><feBlend in="SourceGraphic" in2="d" mode="multiply" result="m"/><feComposite in="m" in2="SourceGraphic" operator="arithmetic" k1="0" k2="${n(0.55, 0.85)}" k3="${n(0.2, 0.35)}" k4="0"/></filter></defs>`
      + `<g id="${id}i" filter="url(#${id}s)">${spots}<g transform="rotate(${way.toFixed(0)} 100 150) translate(0 ${way % 180 > 45 && way % 180 < 135 ? 50 : 0})">${runs}</g></g></svg><svg ${LAYER} ${css}clip-path:inset(11.5% 4.5% 40% 4.5%);opacity:${n(0.55, 0.85)}"><use href="#${id}i"/></svg>`, `style="filter:url(#${id}b)"`];
  }
  // Struck proof crosses out this wrong number; the right one is written above it
  const wrong = v => /\d/.test(v) ? String(v).replace(/\d(?=\D|$)/, x => (+x + 3) % 10) : "0";
  function piece(type, opts, d) {
    const L = "ABCDEF"[TYPES.indexOf(type)], S = LOOKS[codeOf(opts)], find = (code, key) => S.byId.get(code + "~" + key);
    if (opts.misprint === "CL200") {   // pencil: drawn per art; an art with no drawing (or another type's art) uses a drawing of this type
      const lt = opts.lettering === "B" ? "B" : "A", own = find("CL200", lt + d.art);
      return own && own.type === type ? own : S.pieces.find(p => p.type === type && p.key[0] === lt);
    }
    if (opts.misprint) return find(opts.misprint, L);
    if (opts.wear) return find(opts.wear, L) || S.pieces.find(p => p.type === type);
    return find("CL165", BASE[type]);
  }
  // the SVG filters this look points at (ink, chalk, plates), each added to the page once
  function defs(d) {
    if (typeof document === "undefined") return; let s = document.getElementById("gcard-defs");
    if (!s) { s = document.createElement("div"); s.id = "gcard-defs"; s.setAttribute("aria-hidden", "true"); s.style.cssText = "position:absolute;width:0;height:0;overflow:hidden"; document.body.appendChild(s); }
    const add = Object.keys(d).filter(id => !document.getElementById(id)); if (add.length) s.insertAdjacentHTML("beforeend", '<svg width="0" height="0" style="position:absolute">' + add.map(id => d[id]).join("") + "</svg>");
  }
  function render(type, d, opts) {
    opts = opts || {}; const code = codeOf(opts); if (!LOOKS[code]) throw new Error("GymCards.load(opts) first");
    const p = piece(type, opts, d); if (!p) return "";
    // a mask picture kept in a style value (Burn) is looked up from the css file, not from the page: give it the full address
    // the role sits after the type's name; a card with no level (under 18, or nothing to rank) has no chalk tab
    const src = p.html.replace(/<\/b>(<span class="fin136lt">.*?<\/span>)/, (_, tab) => (d.role ? '<i class="role">' + esc(d.role) + "</i>" : "") + "</b>" + (d.level === 0 ? "" : tab));
    let h = fill(src.replace(/url\(cards\//g, "url(" + (typeof document === "undefined" ? "" : document.baseURI.replace(/[?#].*$/, "").replace(/[^/]*$/, "")) + "cards/"), d, opts);
    const r = opts.misprint ? null : RAR[opts.rarity];   // a misprint is always a base card, with the Paper border (Kyle, 25 Dec)
    if (r) h = h.replace(/\bfin136rp\b/, "fin136" + r[0]).replace('data-rarity="Paper"', 'data-rarity="' + r[1] + '"');
    if (code === "CL140" || code === "CL196") {
      const key = String(d.serial) + d.art, r = chance(code + key), id = "gc" + Math.floor(chance(key)() * 1e9).toString(36) + code.slice(2) + "-";
      if (code === "CL140") h = h.replace(/<svg[^>]*class="mp137is"[\s\S]*?<\/svg>/, () => starved(r, id));
      else { const [layer, flt] = bled(r, id); h = h.replace('<div class="mp137lb">', () => layer + '<div class="mp137lb">').replace(/(<div class="(?:win|tb|fin136bot)")|(<i aria-hidden="true" class="fin136r")/g, m => m + " " + flt); }
    }
    defs(LOOKS[code].defs || {});
    return '<div class="gcard t-' + type + ' p-' + code + '" data-piece="' + p.id + '"><section class="it"><div class="wvc">' + h + "</div></section></div>";
  }
  // effects play once when the card is revealed; each is its own page, shown in a frame
  // the back of a card: one finished picture per type (CL138 K, tools/cards/backs.py), nothing to load first
  const back = type => TYPES.includes(type) ? '<img class="gback" src="cards/img/back_' + type + '.webp" alt="Card back" style="display:block;width:100%;aspect-ratio:2/3">' : "";
  const effect = name => Object.hasOwn(FX, name) ? "cards/fx/" + FX[name] : "";
  /* A saved row (cardmaker.js cardOf) -> what render() takes: GymCards.render(f.type, f.data, f.opts). It reads the row only, so a card
     looks the same for ever. The row at the bottom: Top, Hard sets, Work, Recover, Merit (Kyle, 25 Dec). */
  const ROLE = { power: "Strike", pump: "Gather", grind: "Outlast", engine: "Outrun", iron: "Protect", body: "Evade" };   // Kyle, 24 Dec
  const MIS = { starved: 140, inverted: 141, dropped: 142, hostile: 144, pied: 145, black: 148, splice: 149, struck: 176, notes: 177, register: 186, bleed: 196, pencil: 200, doodled: 246 };
  const WEAR = { dusty: 215, chalk: 219, early: 244, knurl: 213, rain: 208, bag: 214, owl: 218, coffee: 167, burn: 169 };
  const NONE = "\u2013", n1 = v => String(Math.round(v * 10) / 10);
  // 10 for the full plan (wear on the card takes nothing off), and up to 5 for the share of lifts within 5% of the own best before.
  // A light week is part of the plan, so its lifts count as near. With nothing to compare yet: the plan points only
  function merit(c) {
    if (c.grade === "" || c.grade == null) return null; const l = (c.text.lifts || []).filter(x => x.deload || (x.own && x.own.best > 0));
    const plan = Math.min(10, +c.grade + (c.wear && !c.signed ? 1 : 0)), near = l.filter(x => x.deload || x.own.now >= 0.95 * x.own.best).length;
    return Math.round(plan + (l.length ? 5 * near / l.length : 0));
  }
  function setOf(l) {   // "240 kg × 12", "pin 8 × 10", "+10 kg × 8", "12 reps", "60 s"
    const r = l.sec ? l.reps + " s" : l.reps + " reps", w = l.load == null ? "" : l.unit === "pin" ? "pin " + n1(l.load) : l.unit === "num" ? n1(l.load) : (l.as ? "\u2212" : l.bw ? "+" : "") + n1(Math.abs(l.load)) + " " + (l.unit || "kg");
    return !w || ((l.bw || l.as) && !l.load) ? r : w + " \u00d7 " + (l.sec ? r : l.reps);
  }
  // whole words that fit in the row, so a long name never pushes out the date or the load
  const cut = (s, max) => { const w = String(s || "").split(/\s+/); while (w.length > 1 && w.join(" ").length > max) w.pop(); return w.join(" ").replace(/\s+(and|or|with|to|the|of|&|\+)$/i, "").slice(0, max); };
  function face(c) {
    const t = c.text || {}, L = t.lifts || [], nm = String(t.name || c.day || ""), session = cut(nm.split(" - ")[0].trim(), 18), [y, m, d] = String(c.date).split("-"), [mis, doodle] = String(c.misprint || "").split("-");
    const kg = L.filter(l => l.load > 0 && !l.unit && !l.as && !l.bw), lb = L.filter(l => l.load > 0 && l.unit === "lb"), top = kg.length ? kg : lb, bw = L.filter(l => l.bw && !l.sec), add = bw.filter(l => l.load > 0), mr = merit(c);
    const v = (label, value) => ({ label, value }), mv = (name, value) => ({ name, value });
    const data = { name: (session.replace(/\s+[A-Z0-9]$/, "") || session).toUpperCase(), session, date: +d + " " + "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ")[m - 1] + " " + y, serial: c.serial, art: c.art, mods: c.mods, role: ROLE[c.type],
      level: t.level || 0, block: t.block, week: t.week, weeks: t.weeks };
    // a base card with no weights (typed in later, or a lift that cannot be true) shows only what the app timed itself
    if (!L.length) Object.assign(data, { moves: [mv("Started", t.start || NONE), mv("Finished", t.end || NONE), mv("Time", t.min ? t.min + " min" : NONE)], nums: [v("Session", String(t.nth || c.n)), v("Block", String(t.block || 1)), v("Week", String(t.week ?? NONE)), v("Recover", NONE), v("Merit", NONE)] });
    else Object.assign(data, { moves: L.slice(0, 3).map(l => mv(cut(l.name, 26), l.load === null && !l.bw && !l.as ? l.sets + (l.sets === 1 ? " set" : " sets") : setOf(l))),
      nums: [v("Top", top.length ? n1(Math.max(...top.map(l => l.load))) + (top === lb ? " lb" : " kg") : add.length ? "+" + n1(Math.max(...add.map(l => l.load))) + " " + (add[0].unit || "kg") : bw.length ? Math.max(...bw.map(l => l.reps)) + " reps" : NONE), v("Hard sets", n1(t.hard || 0)), v("Work", t.kg >= 1000 ? n1(t.kg / 1000) + " t" : t.kg ? t.kg + " kg" : NONE), v("Recover", (t.rest || 48) + " h"), v("Merit", mr == null ? NONE : "+" + mr)] });
    const code = n => n ? "CL" + n : undefined;
    return { type: c.type, data, opts: { rarity: c.rarity, misprint: code(MIS[mis]), wear: code(WEAR[c.wear]), doodle, lettering: c.n % 2 ? "A" : "B" } };
  }
  (typeof window !== "undefined" ? window : globalThis).GymCards = { load, use, render, face, merit, back, effect, TYPES };
})();
