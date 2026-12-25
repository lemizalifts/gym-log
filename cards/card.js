/* Card pieces in the app, hidden (Kyle 20 Dec 23:51: move every accepted card, misprint and wear into the app now so nothing
   gets lost; do not show them to users yet). Nothing in index.html loads this file.
   cards/pieces.json holds every piece Kyle accepted in the Card Lab, made from the lab build, as HTML with {{x}} marks. A phone
   never loads it: tools/cards/split.js cuts it and cards.css into one small json and css file per look (cards/p/).
   await GymCards.load(opts) loads the two files of one look. Then GymCards.render(type, data, opts) fills a piece with the data a
   card is locked with (CARD DATA rule: a card never changes after it is made) and returns HTML, scoped under .gcard.p-<look>.
   data: { name, session, date, serial, level 1-6, block, week, weeks, mods: ["RP", ...], art: "PW98",
           moves: [{ name, value } x3], nums: [{ label, value } x5] }
   opts: { misprint: "CL140", lettering: "A"|"B" (pencil CL200), doodle: "pirate"|"alien"|"pencil" (Doodled CL246), wear: "CL167", rarity: 1-6, width: 300 (px it is drawn at) }
   Pieces with fixedText keep the lab's sample text: Pied type (CL145) scrambles its letters. */
(function () {
  "use strict";
  const MODN = { BFR: "Blood flow restriction", RP: "Rest-pause", DS: "Drop set", SS: "Superset", LP: "Lengthened partials", SH: "Stretch hold" };
  const RAR = { 1: ["rp", "Paper"], 2: ["rt", "Tone line"], 3: ["rs", "Silver"], 4: ["rh", "Holo"], 5: ["rg", "Gold"], 6: ["rb", "Black prism"] };
  const TYPES = ["power", "pump", "grind", "engine", "iron", "body"];
  const BASE = { power: "PW", pump: "PU", grind: "GR", engine: "EN", iron: "IR", body: "BO" };
  const FX = { "Drop set": "dsx.html?a=card_DS.webp&v=13&bx=334&by=361&bw=27", "Rest-pause": "rpx.html?a=card_pu.webp&v=33&bx=334&by=361&bw=27",
    "Blood flow": "veins.html?a=card_r1.webp&bx=334&by=361&bw=27",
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
      .then(async ([d]) => { if (code === "CL149") await Promise.allSettled([...document.fonts].filter(f => /^"?Card /.test(f.family)).map(f => f.load())); use(code, d); }).finally(() => { delete busy[code]; }));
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
    const v = { name: d.name, session: d.session, date: d.date, serial: d.serial, art: d.art, art2: splice(d), level: Math.max(1, Math.min(6, Math.round(+d.level) || 1)), role: d.role, week: d.week || 1 };
    for (let i = 0; i < 3; i++) { v["m" + (i + 1) + "n"] = (mv[i] || {}).name; v["m" + (i + 1) + "v"] = (mv[i] || {}).value; }
    for (let i = 0; i < 5; i++) { v["n" + (i + 1) + "k"] = (nm[i] || {}).label; v["n" + (i + 1) + "v"] = (nm[i] || {}).value; v["n" + (i + 1) + "x"] = wrong((nm[i] || {}).value); }
    return html.replace(/\{\{(\w+)\}\}/g, (_, k) => k === "bw" ? bw(d.block || 1, d.week || 1, d.weeks || 6) : k === "mods" ? mods(d.mods) : k === "letters" ? (d.mods || []).filter(m => MODN[m]).map(m => '<i title="' + MODN[m] + '">' + m + "</i>").join("") : k === "doodle" ? doodle(d.art, opts.doodle) : esc(v[k]));
  }
  // Splice: the other half is a card of another type (the same pairs as the frames in the pieces), with a picture that stays the same for this card
  const OTHER = { PW: "EN", PU: "IR", GR: "PU", EN: "PW", IR: "PU", BO: "PU" }, ARTS = { PW: "PW101 PW121 PW123 PW12a PW45 PW64 PW67 PW77 PW81 PW82 PW98", PU: "PU02 PU101 PU113 PU130 PU147 PU211 PU61 PU97", EN: "EN107 EN124 EN17 EN41 EN45 EN58 EN85 EN86 EN93", IR: "IR110 IR163 IR218 IR231 IR235 IR237 IR241 IR250 IR251 IR64" };
  const splice = d => { const l = (ARTS[OTHER[String(d.art).slice(0, 2)]] || ARTS.PU).split(" "); return l[[...(d.serial + d.art)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7) % l.length]; };
  /* Ink starved and Colour bleed are different on each card (Kyle, 25 Dec): the numbers come from the card's own serial and
     picture, so one card always looks the same. The filters stand in the card with a name of their own. */
  const chance = s => { let a = 2166136261; for (const c of s) a = Math.imul(a ^ c.charCodeAt(0), 16777619); return () => { a = a + 0x6d2b79f5 | 0; let x = Math.imul(a ^ a >>> 15, 1 | a); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; }; };
  const between = (r, a, b) => +(a + r() * (b - a)).toFixed(3), LAYER = 'aria-hidden="true" class="mp137is" preserveAspectRatio="none" viewBox="0 0 200 300"';
  // Crayon Shift: a child wrote it. Each letter leans, jumps and changes size, some words mix capitals; a number keeps its form, so the card stays true
  const child = (r, s, num) => s.replace(/&[^;]+;|[^ ]/g, c => `<u style="${c === "+" ? "margin-right:.2em;" : ""}transform:translateY(${between(r, -9, 9)}%) rotate(${between(r, -11, 11)}deg) scale(${!num && /[a-z]/i.test(c) ? between(r, 0.86, 1.16) : 1})">${!num && /^[a-z]$/i.test(c) ? r() < 0.4 ? c.toUpperCase() : c.toLowerCase() : c}</u>`);
  function starved(r, id) {   // the ink runs out from any side or corner, from two sides, or in a band; the streaks run any way
    const a = r() * 2 * Math.PI, x = Math.cos(a), y = Math.sin(a), len = 100 * Math.abs(x) + 150 * Math.abs(y), kind = r(), e = between(r, 0.5, 0.85), p = v => +v.toFixed(1);
    const stops = kind < 0.7 ? [[0, 1], [e * 0.62, 0.4], [e, 0]] : kind < 0.85 ? [[0, 1], [e * 0.55, 0], [1 - e * 0.35, 0], [1, 0.9]] : [[0.5 - e * 0.45, 0], [0.5, 1], [0.5 + e * 0.45, 0]];
    return `<svg ${LAYER}><defs><linearGradient id="${id}g" gradientUnits="userSpaceOnUse" x1="${p(100 - x * len)}" y1="${p(150 - y * len)}" x2="${p(100 + x * len)}" y2="${p(150 + y * len)}">` + stops.map(([o, v]) => `<stop offset="${o.toFixed(3)}" stop-color="#fff" stop-opacity="${v}"/>`).join("")
      + `</linearGradient><linearGradient id="${id}k" x1="0" y1="0" x2="0" y2="1">` + [[0, 0.5], [0.065, 0.5], [0.1, 0], [0.6, 0], [0.65, 0.5], [1, 0.5]].map(([o, v]) => `<stop offset="${o}" stop-color="#000" stop-opacity="${v}"/>`).join("")   // over the type's name and the text panel the ink fades by half at most, so each word stays
      + `</linearGradient><mask id="${id}m" maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="300"><rect width="200" height="300" fill="url(#${id}g)"/><rect width="200" height="300" fill="url(#${id}k)"/></mask><filter id="${id}f" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="${between(r, 0.4, 0.8)} ${between(r, 0.03, 0.07)}" numOctaves="2" seed="${Math.floor(r() * 900) + 1}"/><feColorMatrix values="0 0 0 0 .937 0 0 0 0 .914 0 0 0 0 .863 6 0 0 0 -1.6"/></filter></defs>`
      + `<g mask="url(#${id}m)"><rect x="-100" y="-50" width="400" height="400" transform="rotate(${Math.round(r() * 180)} 100 150)" filter="url(#${id}f)"/></g></svg>`;
  }
  function bled(r, id, size) {   // [the layer with the ink spots and runs, the filter for the parts of the card]
    const n = (a, b) => between(r, a, b), long = n(5, 11), thin = n(1.5, 3.5), flat = r() < 0.5, way = Math.floor(r() * 4) * 90 + n(-14, 14), seed = () => Math.floor(r() * 900) + 1;
    const edge = () => { const k = r() * 1000; return k < 200 ? [k, 0] : k < 500 ? [200, k - 200] : k < 700 ? [k - 500, 300] : [0, k - 700]; };
    const ink = () => ' style="fill:var(--' + ["ac", "ac", "ac", "fb", "nm"][Math.floor(r() * 5)] + ',var(--ac))"';
    const spots = Array.from({ length: 5 + Math.floor(r() * 9) }, () => { const [x, y] = edge(); return `<ellipse${ink()} cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" rx="${n(8, 46)}" ry="${n(8, 46)}" opacity="${n(0.5, 0.95)}"/>`; }).join("");
    const runs = Array.from({ length: 4 + Math.floor(r() * 10) }, () => { const w = n(2, 11), l = n(50, 250); return `<rect${ink()} x="${n(-60, 250)}" y="-60" width="${w}" height="${(60 + l).toFixed(1)}" rx="${(w / 2).toFixed(1)}" opacity="${n(0.5, 0.95)}"/>`; }).join("");
    const css = 'style="position:absolute;inset:0;width:100%;height:100%;z-index:7;pointer-events:none;border-radius:18px;';   // ink on the pale panel is transparent, so the numbers stay; on the picture it covers
    return [`<svg ${LAYER} ${css}clip-path:polygon(0 0,82% 0,82% 10%,100% 10%,100% 100%,0 100%);mix-blend-mode:multiply"><defs><filter id="${id}s" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="${n(0.02, 0.06)}" numOctaves="3" seed="${seed()}" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="${n(16, 34)}" xChannelSelector="R" yChannelSelector="G" result="d"/><feGaussianBlur in="d" stdDeviation="${n(0.8, 2.2)}"/></filter>`
      + `<filter id="${id}b" x="-8%" y="-8%" width="116%" height="116%" color-interpolation-filters="sRGB"><feColorMatrix in="SourceGraphic" type="saturate" values="2.6" result="s"/><feGaussianBlur in="s" stdDeviation="${(flat ? long : thin) * size} ${(flat ? thin : long) * size}" result="b"/><feTurbulence type="fractalNoise" baseFrequency="${n(0.012, 0.04) / size}" numOctaves="3" seed="${seed()}" result="n"/><feDisplacementMap in="b" in2="n" scale="${n(14, 42) * size}" xChannelSelector="R" yChannelSelector="G" result="d"/><feBlend in="SourceGraphic" in2="d" mode="multiply" result="m"/><feComposite in="m" in2="SourceGraphic" operator="arithmetic" k1="0" k2="${n(0.55, 0.85)}" k3="${n(0.2, 0.35)}" k4="0"/></filter></defs>`
      + `<g id="${id}i" filter="url(#${id}s)">${spots}<g transform="rotate(${way.toFixed(0)} 100 150) translate(0 ${way % 180 > 45 && way % 180 < 135 ? 50 : 0})">${runs}</g></g></svg><svg ${LAYER} ${css}clip-path:inset(11.5% 4.5% 40% 4.5%);opacity:${n(0.55, 0.85)}"><use href="#${id}i"/></svg>`, `style="filter:url(#${id}b)"`];
  }
  /* Raindrops (CL208 B): water makes the card wavy, washes its colours and leaves drops with a thin brown ring. It lies on the person's own
     card, with other drops and waves on each. The outline of the card stays straight. k = drawn width / 300, so a small card has the same waves. */
  function wet(r, id, k) {   // [the filter for the card, the layer with the drops]
    const n = (a, b) => between(r, a, b), seed = Math.floor(n(1, 900)), f = v => +(v / k).toFixed(4), s = v => +(v * k).toFixed(2), mid = (a, b) => ((a[0] + b[0]) / 2).toFixed(1) + " " + ((a[1] + b[1]) / 2).toFixed(1);
    const drops = Array.from({ length: Math.floor(n(10, 16)) }, () => {
      const x = n(24, 276), y = n(28, 415), q = n(7, 21), m = 9 + Math.floor(r() * 5), p = Array.from({ length: m }, (_, i) => { const a = i / m * 6.283, z = q * n(0.82, 1.14); return [x + z * Math.cos(a), y + z * 0.95 * Math.sin(a)]; });
      const d = "M" + mid(p[m - 1], p[0]) + p.map((c, i) => "Q" + c[0].toFixed(1) + " " + c[1].toFixed(1) + " " + mid(c, p[(i + 1) % m])).join("") + "Z";
      return `<path d="M${(x - q * 0.7).toFixed(1)} ${y}h${(q * 1.4).toFixed(1)}l${(-q * 0.35).toFixed(1)} ${(q * n(2, 4)).toFixed(1)}h${(-q * 0.7).toFixed(1)}Z" fill="#fff" fill-opacity=".09" filter="url(#${id}t)"/><path d="${d}" fill="#fff" fill-opacity="${n(0.14, 0.24)}"/><path d="${d}" fill="none" stroke="#6b4f2e" stroke-opacity="${n(0.4, 0.7)}" stroke-width="${n(0.6, 1.1)}"/>`;
    }).join("");
    return [`filter:url(#${id}w);`, `<svg aria-hidden="true" class="wet208d" viewBox="0 0 300 450"><defs><filter id="${id}t" x="-60%" y="-20%" width="220%" height="140%"><feGaussianBlur stdDeviation="3"/></filter><filter id="${id}w" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">`
      + `<feTurbulence type="fractalNoise" baseFrequency="${f(0.015)} ${f(0.018)}" numOctaves="1" seed="${seed}" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="${s(12)}" xChannelSelector="R" yChannelSelector="G" result="d"/><feMerge result="all"><feMergeNode in="SourceGraphic"/><feMergeNode in="d"/></feMerge>`
      + `<feGaussianBlur in="all" stdDeviation="${s(0.4)} ${s(5)}" result="run"/><feComposite in="all" in2="run" operator="arithmetic" k1="0" k2=".84" k3=".16" k4="0" result="soft"/><feColorMatrix in="n" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0" result="h0"/><feGaussianBlur in="h0" stdDeviation="${s(2.5)}" result="h"/><feDiffuseLighting in="h" surfaceScale="${s(14)}" diffuseConstant="1.05" lighting-color="#fff" result="lit"><feDistantLight azimuth="235" elevation="52"/></feDiffuseLighting>`
      + `<feComposite in="soft" in2="lit" operator="arithmetic" k1=".9" k2=".26" k3="0" k4=".012" result="out"/><feComposite in="out" in2="SourceGraphic" operator="in"/></filter></defs>${drops}</svg>`];
  }
  /* Splice: the rip of each card finds its own way between that card's words (Kyle, 25 Dec), so no word is cut and each half can be read.
     The words are measured on a hidden copy of the first half, 300 px wide. The path with the least bends that touches no word wins
     (row by row, from the top), around a line that comes from the card's own serial and picture. */
  function words(half) {   // [left, top, right, bottom] of each word group, badge and mark, in units of 1/300 of the card's width
    if (typeof document === "undefined") return [];
    const e = document.createElement("div"), g = document.createRange(); e.style.cssText = "position:absolute;left:-9999px;top:0;width:300px;visibility:hidden";
    try {
      e.innerHTML = '<div class="gcard p-CL149"><section class="it"><div class="wvc">' + half + "</div></section></div>"; document.body.append(e);
      const c = e.querySelector(".wv"), o = c.getBoundingClientRect(), k = 300 / o.width, all = q => [...c.querySelectorAll(q)];
      const box = all(".bn > b, .tyl > span, .mh > b, .mh > i, .sr > span, .fin150sn").flatMap(x => { const l = [], w = document.createTreeWalker(x, 4); while (w.nextNode()) { g.selectNodeContents(w.currentNode); l.push(g.getBoundingClientRect()); } return l; }).concat(all(".tb > b, .fin136lt, .mods img, .mc .dot").map(x => x.getBoundingClientRect()));
      return box.filter(b => b.width).map(b => [(b.left - o.left) * k, (b.top - o.top) * k, (b.right - o.left) * k, (b.bottom - o.top) * k]);
    } finally { e.remove(); }
  }
  function rip(r, box, id) {   // [the outline of the second half, the torn paper edge, the place of the tape]
    const W = 300, H = 450, DY = 3, N = H / DY + 1, X0 = 45, X1 = 262, FAR = 14, SHUT = 1e4, n = (a, b) => between(r, a, b);
    const top = n(110, 205), end = n(95, 205), w1 = n(6, 22), w2 = n(3, 9), p1 = n(0, 6), p2 = n(0, 6), f1 = n(5, 12), f2 = n(19, 38);
    const want = i => { const y = i / (N - 1); return top + (end - top) * y + w1 * Math.sin(p1 + f1 * y) + w2 * Math.sin(p2 + f2 * y); };
    const shut = Array.from({ length: N }, (_, i) => { const y = i * DY, a = new Int32Array(W + 2); for (let x = 0; x <= W; x++) a[x + 1] = a[x] + (box.some(b => y > b[1] - 2 && y < b[3] + 2 && x > b[0] - 4 && x < b[2] + 4) ? 1 : 0); return a; });   // running count of the closed points
    let cost = new Float64Array(W + 1).fill(1e9); const from = [];
    for (let x = X0; x <= X1; x++) cost[x] = Math.abs(x - want(0)) + SHUT * (shut[0][x + 1] - shut[0][x]);
    for (let i = 1; i < N; i++) {
      const next = new Float64Array(W + 1).fill(1e9), back = new Int16Array(W + 1), s = shut[i], t = want(i);
      for (let x = X0; x <= X1; x++) {
        for (let q = Math.max(X0, x - FAR); q <= Math.min(X1, x + FAR); q++) { const v = cost[q] + (x - q) ** 2 * 0.35 + SHUT * (s[Math.max(x, q) + 1] - s[Math.min(x, q)]); if (v < next[x]) { next[x] = v; back[x] = q; } }
        next[x] += Math.abs(x - t) * 0.5;
      }
      from.push(back); cost = next;
    }
    let x = cost.indexOf(Math.min(...cost)); const way = [x]; for (let i = N - 2; i >= 0; i--) way.unshift(x = from[i][x]);
    /* The look comes from photos of torn paper (Kyle, 25 Dec): the print lets go before the paper does, so a strip of the white core shows.
       It is wide where the tear runs at a slant and a hairline where it runs straight, it changes from one half to the other, its plies
       end in a step, and it gets no wider than the words beside it let it. */
    const edge = [], lip = [], out = [], ply = []; let j = 0, k = 0, w = 6, u = 0; const a1 = n(0, 6), a2 = n(9, 17), wide = n(15, 24);
    for (let y = 0; y <= H; y += 1.5) {
      const i = Math.floor(y / DY), a = way[i], b = way[Math.min(N - 1, i + 1)], slant = Math.abs(way[Math.min(N - 1, i + 5)] - way[Math.max(0, i - 5)]) / 30;
      j = j * 0.6 + n(-0.95, 0.95); k = k * 0.7 + n(-1.3, 1.3); const x = a + (b - a) * (y % DY) / DY + j, room = Math.min(40, ...box.filter(b => y > b[1] - 3 && y < b[3] + 3 && b[2] > x).map(b => b[0] - x - 2.5));
      w += (Math.max(0, wide * (0.12 + 0.75 * Math.sin(a1 + a2 * y / H) + slant * 0.55)) - w) * 0.22; w = Math.min(w, Math.max(0.8, room));
      const free = Math.min(40, ...box.filter(b => y > b[1] - 3 && y < b[3] + 3 && b[0] < x).map(b => x - b[2] - 2.5));
      u += (Math.max(0, wide * (-0.45 - 0.9 * Math.sin(a1 + a2 * y / H))) - u) * 0.22; u = Math.min(u, Math.max(0, free));
      out.push([+(x - Math.max(0, Math.min(u + (u > 1 ? k : 0), free))).toFixed(1), y]); ply.push([+(x + w * 0.45 - u * 0.5 + j * 1.6).toFixed(1), y]);
      edge.push([+x.toFixed(1), y]); lip.push([+(x + Math.max(0.8, Math.min(w + k, room))).toFixed(1), y]);
    }
    const pts = l => l.map(p => p.join(" ")).join("L"), core = "M" + pts(out) + "L" + pts([...lip].reverse()) + "Z", seed = Math.floor(n(1, 900)), mid = way.reduce((a, b) => a + b, 0) / N, far = i => i * DY - H / 2, lean = way.reduce((a, v, i) => a + (v - mid) * far(i), 0) / way.reduce((a, _, i) => a + far(i) ** 2, 0);
    return ["polygon(" + edge.map(([x, y]) => +(x / 3).toFixed(2) + "% " + +(y / 4.5).toFixed(2) + "%").join(",") + ",100% 100%,100% 0)",
      `<svg aria-hidden="true" class="mp137fibo" viewBox="0 0 300 450"><defs><clipPath id="${id}c"><path d="${core}"/></clipPath><filter id="${id}s" filterUnits="userSpaceOnUse" x="0" y="0" width="300" height="450"><feGaussianBlur stdDeviation="2.6"/></filter><filter id="${id}t" filterUnits="userSpaceOnUse" x="0" y="0" width="300" height="450"><feGaussianBlur stdDeviation=".8"/></filter>`
      // fine grain eats the outline into fibres; two sizes of bumps, lit from the top left, give the rough torn core
      + `<filter id="${id}f" filterUnits="userSpaceOnUse" x="0" y="0" width="300" height="450" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".42 .85" numOctaves="3" seed="${seed}" result="fine"/><feTurbulence type="fractalNoise" baseFrequency=".055 .11" numOctaves="4" seed="${seed + 1}" result="big"/>`
      + `<feDisplacementMap in="SourceAlpha" in2="big" scale="5" xChannelSelector="R" yChannelSelector="G" result="d"/><feGaussianBlur in="d" stdDeviation="1.15" result="soft"/><feColorMatrix in="fine" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0" result="grain"/><feComposite in="soft" in2="grain" operator="arithmetic" k1="0" k2="2.7" k3="1.5" k4="-1.6" result="e"/><feComponentTransfer in="e" result="shape"><feFuncA type="linear" slope="2.6" intercept="0"/></feComponentTransfer>`
      + `<feColorMatrix in="big" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0" result="h"/><feComposite in="h" in2="grain" operator="arithmetic" k1="0" k2="1" k3=".16" k4="0" result="bumps"/><feDiffuseLighting in="bumps" surfaceScale="2" diffuseConstant="1.17" lighting-color="#fbf8f1" result="lit"><feDistantLight azimuth="225" elevation="56"/></feDiffuseLighting><feComposite in="lit" in2="shape" operator="in"/></filter></defs>`
      + `<path d="M${pts(out)}" fill="none" stroke="#000" stroke-opacity=".6" stroke-width="5" transform="translate(-1.5 1.5)" filter="url(#${id}s)"/><path d="${core}" filter="url(#${id}f)"/><g clip-path="url(#${id}c)"><path d="M${pts(lip)}M${pts(out)}" fill="none" stroke="#3a342c" stroke-opacity=".42" stroke-width="2.2" filter="url(#${id}t)"/><path d="M${pts(out)}L${pts([...ply].reverse())}Z" fill="#7d766a" fill-opacity=".2"/><path d="M${pts(ply)}" fill="none" stroke="#4a4238" stroke-opacity=".38" stroke-width="1.5" filter="url(#${id}t)"/><path d="M${pts(ply)}" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width=".7" transform="translate(.9 -.4)"/></g></svg>`,
      `left:${(mid / 3 - 80.75).toFixed(1)}%;top:39.6%;width:161.5%;transform:rotate(${(90 - Math.atan(lean) * 57.3).toFixed(1)}deg)`];
  }
  // Struck proof crosses out this wrong number; the right one is written above it
  const wrong = v => /\d/.test(v) ? String(v).replace(/\d(?=\D|$)/, x => (+x + 3) % 10) : "0";
  function piece(type, opts, d) {
    const L = "ABCDEF"[TYPES.indexOf(type)], S = LOOKS[codeOf(opts)], find = (code, key) => S.byId.get(code + "~" + key);
    if (opts.misprint === "CL200") return find("CL200", (opts.lettering === "B" ? "B" : "A") + L);   // Pencil has two handwritings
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
    // the role sits after the type's name; a card with no level (an old row) has no chalk tab, also not in the second layer of a misprint
    const src = p.html.replace(/<\/b><span class="fin136lt">/, m => (d.role ? '<i class="role">' + esc(d.role) + "</i>" : "") + m).replace(/<span class="fin136lt">.*?<\/span>/g, tab => d.level === 0 ? "" : tab);
    let h = fill(src.replace(/url\(cards\//g, "url(" + (typeof document === "undefined" ? "" : document.baseURI.replace(/[?#].*$/, "").replace(/[^/]*$/, "")) + "cards/"), d, opts);
    const r = opts.misprint ? null : RAR[opts.rarity];   // a misprint is always a base card, with the Paper border (Kyle, 25 Dec)
    if (r) h = h.replace(/\bfin136rp\b/, "fin136" + r[0]).replace('data-rarity="Paper"', 'data-rarity="' + r[1] + '"');
    const key = String(d.serial) + d.art, id = "gc" + Math.floor(chance(key)() * 1e9).toString(36) + code.slice(2) + "-", size = (opts.width || 300) / 300;   // names of this card's own filters
    if (code === "CL140" || code === "CL196") {
      const r = chance(code + key);
      if (code === "CL140") h = h.replace(/<svg[^>]*class="mp137is"[\s\S]*?<\/svg>/, () => starved(r, id));
      else { const [layer, flt] = bled(r, id, size); h = h.replace('<div class="mp137lb">', () => layer + '<div class="mp137lb">').replace(/(<div class="(?:win|tb|fin136bot)")|(<i aria-hidden="true" class="fin136r")/g, m => m + " " + flt); }
    }
    const room = { CL200: opts.lettering === "B" ? [44, 8] : [38, 6.4], CL262: [30, 5.6], CL263: [35, 7] }[code];   // these letters are wide: letters that fit in a row and in a box, then the text gets smaller
    if (room) { const long = (l, f) => Math.max(1, ...(l || []).map(x => String(f(x)).length)), k = [long(d.moves, x => x.name + x.value), long(d.nums, x => x.value)].map((n, i) => Math.min(1, room[i] / n).toFixed(3)); h = h.replace('class="mp137one"', 'class="mp137one" style="--fr:' + k[0] + ";--fx:" + k[1] + '"'); }
    if (code === "CL262") { const r = chance(code + key); h = h.replace(/(<(?:i|b|time) class="kid[^>]*>)([^<]*)/g, (_, tag, s) => tag + child(r, s, / num"/.test(tag))); }
    if (code === "CL208") { const [flt, drops] = wet(chance(code + key), id, size); h = h.replace(/(<div class="wet208"><div [^>]*style=")/, "$1" + flt).replace('<svg class="wet208d"></svg>', drops); }
    if (code === "CL149") {
      const [half, edge, tape] = rip(chance(code + key), words(h.match(/<div class="mp137sa">([\s\S]*?)<\/div><div class="mp137sb">/)[1]), id);
      h = h.replace('<div class="mp137sb">', '<div class="mp137sb" style="clip-path:' + half + '">').replace('<svg class="mp137fibo"></svg>', edge).replace(/(class="mp137tape"[^>]*style=")[^"]*/, "$1" + tape);
    }
    defs(LOOKS[code].defs || {});
    return '<div class="gcard t-' + type + ' p-' + code + '" data-piece="' + p.id + '"><section class="it"><div class="wvc">' + h + "</div></section></div>";
  }
  // effects play once when the card is revealed; each is its own page, shown in a frame
  // the back of a card: one finished picture per type (CL138 K, tools/cards/backs.py), nothing to load first
  const back = type => TYPES.includes(type) ? '<img class="gback" src="cards/img/back_' + type + '.webp" alt="Card back" style="display:block;width:100%;aspect-ratio:2/3">' : "";
  const effect = name => Object.hasOwn(FX, name) ? "cards/fx/" + FX[name] : "";
  /* The same effect on this person's own card: resolves to the address for the frame. The effect pages bend and light a flat picture,
     so the card is drawn into one first, without the badge that the effect puts in place itself. "" = no picture on this phone: show the card with no effect. */
  const FXMOD = { "Drop set": "DS", "Rest-pause": "RP", "Superset": "SS", "Deep end": "LP", "Blood flow": "BFR" };
  const asData = u => (asData[u] = asData[u] || fetch(u).then(r => { if (!r.ok) throw new Error("cards: no file " + u); return r.blob(); }).then(b => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = no; f.readAsDataURL(b); }))
    .catch(e => { delete asData[u]; throw e; }));
  async function inData(s, base) {   // every file address in this css becomes the file itself: a picture made from HTML may not load anything. Never give it the person's own words
    const own = u => new URL(u, base).origin === location.origin, urls = [...new Set([...s.matchAll(/url\((?:&quot;|["'])?((?!data:|#|%23|&quot;|["'])[^"')&]+)/g)].map(m => m[1]).filter(own))], d = await Promise.all(urls.map(u => asData(new URL(u, base).href)));
    urls.forEach((u, i) => { s = s.split(u).join(d[i]); }); return s;
  }
  async function picture(f, mod) {
    await load(f.opts); const code = codeOf(f.opts), box = document.createElement("div"), at = new URL("cards/p/" + code + ".css", document.baseURI).href;
    box.style.cssText = "position:fixed;left:-9999px;top:0;width:300px;height:450px"; box.setAttribute("aria-hidden", "true"); box.innerHTML = render(f.type, f.data, Object.assign({}, f.opts, { width: 300 })); document.body.append(box);
    try {
      const badge = [...box.querySelectorAll(".mods img, .ck i")].filter(i => (i.alt || i.title) === MODN[mod]).pop(), o = box.getBoundingClientRect(), e = box.querySelector(".fin136r, .cr262").getBoundingClientRect(), r = badge && badge.getBoundingClientRect(); if (!r || !r.width) return null;
      badge.style.visibility = "hidden"; const k = 384 / e.width, spot = [(r.left + r.width / 2 - e.left) * k, (r.top + r.height / 2 - e.top) * 576 / e.height, r.width * k].map(n => Math.round(n));
      await Promise.all([...box.querySelectorAll("img")].map(async i => { i.removeAttribute("loading"); i.src = await asData(i.src); }));
      await Promise.all([...box.querySelectorAll("[style*='url(']")].map(async e => e.setAttribute("style", await inData(e.getAttribute("style"), document.baseURI))));
      const css = await fetch(at).then(x => x.text()).then(s => inData(s, at)), defs = await inData(Object.values(LOOKS[code].defs || {}).join(""), at);
      box.style.cssText = "width:300px;height:450px"; const x = new XMLSerializer(), html = x.serializeToString(box), holder = document.createElement("div"); holder.innerHTML = '<svg width="0" height="0" style="position:absolute">' + defs + "</svg>";
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="768" height="1152" viewBox="' + [e.left - o.left, e.top - o.top, e.width, e.height].join(" ") + '" preserveAspectRatio="none"><foreignObject width="300" height="460" style="overflow:visible"><div xmlns="http://www.w3.org/1999/xhtml"><style>' + css.replace(/&/g, "&amp;").replace(/</g, "&lt;") + "</style>" + x.serializeToString(holder) + html + "</div></foreignObject></svg>";
      const img = new Image(), c = document.createElement("canvas"), g = c.getContext("2d"); c.width = 768; c.height = 1152; img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg); await img.decode();
      // Safari shows the pictures and fonts inside such a file only some moments later: draw until two drawings are the same
      let last = ""; for (let n = 0; n < 8; n++) { g.clearRect(0, 0, 768, 1152); g.drawImage(img, 0, 0, 768, 1152); const now = c.toDataURL("image/jpeg", 0.3); if (now === last && n > 1) break; last = now; await new Promise(ok => setTimeout(ok, 60)); }
      return { blob: await new Promise(ok => c.toBlob(ok, "image/png")), spot };
    } finally { box.remove(); }
  }
  async function effectOn(name, f) {
    if (!Object.hasOwn(FXMOD, name)) return ""; const p = await picture(f, FXMOD[name]).catch(() => null); if (!p || !p.blob) return "";
    if (window.GymCards.shot) URL.revokeObjectURL(window.GymCards.shot); window.GymCards.shot = URL.createObjectURL(p.blob);
    const u = new URL(effect(name), document.baseURI); u.searchParams.set("a", "own"); ["bx", "by", "bw"].forEach((q, i) => u.searchParams.set(q, p.spot[i])); return u.href;
  }
  /* A saved row (cardmaker.js cardOf) -> what render() takes: GymCards.render(f.type, f.data, f.opts). It reads the row only, so a card
     looks the same for ever. The row at the bottom: Top, Hard sets, Work, Recover, Merit (Kyle, 25 Dec). */
  const ROLE = { power: "Strike", pump: "Gather", grind: "Outlast", engine: "Outrun", iron: "Protect", body: "Evade" };   // Kyle, 24 Dec
  const MIS = { starved: 140, inverted: 141, dropped: 142, hostile: 144, pied: 145, black: 148, splice: 149, struck: 176, notes: 177, register: 186, bleed: 196, pencil: 200, doodled: 246, crayon: 262, plan: 263 };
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
    const t = c.text || {}, L = t.lifts || [], nm = String(t.name || c.day || ""), session = cut(nm.split(" - ")[0].trim(), 18), [y, m, d] = String(c.date).split("-"), doodle = String(c.misprint || "").split("-")[1]; let mis = String(c.misprint || "").split("-")[0];
    const kg = L.filter(l => l.load > 0 && !l.unit && !l.as && !l.bw), lb = L.filter(l => l.load > 0 && l.unit === "lb"), top = kg.length ? kg : lb, bw = L.filter(l => l.bw && !l.sec), add = bw.filter(l => l.load > 0), mr = merit(c);
    const v = (label, value) => ({ label, value }), mv = (name, value) => ({ name, value });
    const data = { name: (session.replace(/\s+[A-Z0-9]$/, "") || session).toUpperCase(), session, date: +d + " " + "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ")[m - 1] + " " + y, serial: c.serial, art: c.art, mods: c.mods, role: ROLE[c.type],
      level: t.level || 0, block: t.block, week: t.week, weeks: t.weeks };
    // a base card with no weights (typed in later, or a lift that cannot be true) shows only what the app timed itself
    if (!L.length) Object.assign(data, { moves: [mv("Started", t.start || NONE), mv("Finished", t.end || NONE), mv("Time", t.min ? t.min + " min" : NONE)], nums: [v("Session", String(t.nth || c.n)), v("Block", String(t.block || 1)), v("Week", String(t.week ?? NONE)), v("Recover", NONE), v("Merit", NONE)] });
    else Object.assign(data, { moves: L.slice(0, 3).map(l => mv(cut(l.name, 26), l.load === null && !l.bw && !l.as ? l.sets + (l.sets === 1 ? " set" : " sets") : setOf(l))),
      nums: [v("Top", top.length ? n1(Math.max(...top.map(l => l.load))) + (top === lb ? " lb" : " kg") : add.length ? "+" + n1(Math.max(...add.map(l => l.load))) + " " + (add[0].unit || "kg") : bw.length ? Math.max(...bw.map(l => l.reps)) + " reps" : NONE), v("Hard sets", n1(t.hard || 0)), v("Work", t.kg >= 1000 ? n1(t.kg / 1000) + " t" : t.kg ? t.kg + " kg" : NONE), v("Recover", t.rest ? t.rest + " h" : NONE), v("Merit", mr == null ? NONE : "+" + mr)] });
    const code = n => n ? "CL" + n : undefined;
    return { type: c.type, data, opts: { rarity: c.rarity, misprint: code(MIS[mis]), wear: code(WEAR[c.wear]), doodle, lettering: c.n % 2 ? "A" : "B" } };
  }
  (typeof window !== "undefined" ? window : globalThis).GymCards = { load, use, render, face, merit, back, effect, effectOn, TYPES };
})();
