/* Card pieces in the app, hidden (Kyle 20 Dec 23:51: move every accepted card, misprint and wear into the app now so nothing
   gets lost; do not show them to users yet). Nothing in index.html loads this file.
   cards/pieces.json holds every piece Kyle accepted in the Card Lab, made from the lab build, as HTML with {{x}} marks.
   GymCards.render(type, data, opts) fills a piece with the data a card is locked with (CARD DATA rule: a card never changes
   after it is made) and returns HTML that cards.css styles (all of it scoped under .gcard).
   data: { name, session, date, serial, level 1-5, block, week, weeks, mods: ["RP", ...], art: "PW98",
           moves: [{ name, value } x3], nums: [{ label, value } x5] }
   opts: { misprint: "CL140", lettering: "A"|"B" (pencil CL200), doodle: "pirate"|"alien"|"pencil" (Doodled CL246), wear: "CL167", rarity: 1-6 }
   Pieces with fixedText keep the lab's sample text: Pied type (CL145) scrambles its letters, Raindrops (CL208) is a picture. */
(function () {
  "use strict";
  const MODN = { BFR: "Blood flow restriction", RP: "Rest-pause", DS: "Drop set", SS: "Superset", LP: "Lengthened partials", SH: "Stretch hold" };
  const RAR = { 1: ["rp", "Paper"], 2: ["rt", "Tone line"], 3: ["rs", "Silver"], 4: ["rh", "Holo"], 5: ["rg", "Gold"], 6: ["rb", "Black prism"] };
  const TYPES = ["power", "pump", "grind", "engine", "iron", "body"];
  const BASE = { power: "PW", pump: "PU", grind: "GR", engine: "EN", iron: "IR", body: "BO" };
  let DATA = null, byId = null;
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  function use(d) { DATA = d; byId = new Map(d.pieces.map(p => [p.id, p])); return d; }
  async function load() { return DATA || use(await fetch("cards/pieces.json").then(r => r.json())); }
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
    const a = (DATA.doodles || {})[art] || {};
    return '<div class="dd246" aria-hidden="true">' + (Object.hasOwn(a, who) ? a[who] : []).map(([n, x, y, w, h, r]) =>
      '<img alt="" src="cards/img/doodle/' + n + '.webp" style="left:' + x + "%;top:" + y + "%;width:" + w + "%;height:" + h + "%;transform:rotate(" + r + 'deg)">').join("") + "</div>";
  }
  function fill(html, d, opts) {
    const mv = d.moves || [], nm = d.nums || [];
    const v = { name: d.name, session: d.session, date: d.date, serial: d.serial, art: d.art, level: Math.max(1, Math.min(5, Math.round(+d.level) || 1)) };
    for (let i = 0; i < 3; i++) { v["m" + (i + 1) + "n"] = (mv[i] || {}).name; v["m" + (i + 1) + "v"] = (mv[i] || {}).value; }
    for (let i = 0; i < 5; i++) { v["n" + (i + 1) + "k"] = (nm[i] || {}).label; v["n" + (i + 1) + "v"] = (nm[i] || {}).value; }
    return html.replace(/\{\{(\w+)\}\}/g, (_, k) => k === "bw" ? bw(d.block || 1, d.week || 1, d.weeks || 6) : k === "mods" ? mods(d.mods) : k === "doodle" ? doodle(d.art, opts.doodle) : esc(v[k]));
  }
  function piece(type, opts, d) {
    const L = "ABCDEF"[TYPES.indexOf(type)], find = (code, key) => byId.get(code + "~" + key);
    if (opts.misprint === "CL200") {   // pencil: drawn per art; an art with no drawing (or another type's art) uses a drawing of this type
      const lt = opts.lettering === "B" ? "B" : "A", own = find("CL200", lt + d.art);
      return own && own.type === type ? own : DATA.pieces.find(p => p.code === "CL200" && p.type === type && p.key[0] === lt);
    }
    if (opts.misprint) return find(opts.misprint, L);
    if (opts.wear) return find(opts.wear, L) || DATA.pieces.find(p => p.code === opts.wear && p.type === type);
    return find("CL165", BASE[type]);
  }
  // the SVG filters the pieces point at (ink, chalk, plates), added to the page once
  function defs() {
    if (typeof document === "undefined" || document.getElementById("gcard-defs")) return;
    const s = document.createElement("div"); s.id = "gcard-defs"; s.setAttribute("aria-hidden", "true");
    s.style.cssText = "position:absolute;width:0;height:0;overflow:hidden"; s.innerHTML = DATA.defs; document.body.appendChild(s);
  }
  function render(type, d, opts) {
    opts = opts || {}; if (!DATA) throw new Error("GymCards.load() first");
    const p = piece(type, opts, d); if (!p) return "";
    let h = fill(p.html, d, opts);
    const r = RAR[opts.rarity]; if (r) h = h.replace(/\bfin136rp\b/, "fin136" + r[0]).replace('data-rarity="Paper"', 'data-rarity="' + r[1] + '"');
    defs();
    return '<div class="gcard" data-piece="' + p.id + '"><section class="it"><div class="wvc">' + h + "</div></section></div>";
  }
  // effects play once when the card is revealed; each is its own page, shown in a frame
  function effect(name) { const p = DATA.pieces.find(x => x.kind === "effect" && x.name === name), m = p && p.html.match(/src="(cards\/fx\/[^"]+)"/); return m ? m[1].replace(/&amp;/g, "&") : ""; }
  const list = kind => DATA.pieces.filter(p => !kind || p.kind === kind).map(p => ({ id: p.id, code: p.code, kind: p.kind, name: p.name, type: p.type, fixedText: !!p.fixedText }));
  (typeof window !== "undefined" ? window : globalThis).GymCards = { load, use, render, effect, list, TYPES };
})();
