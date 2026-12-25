/* Kyle's colour and type picks (22 Dec, page "Colour and type picks DA1-DA4"): DA1 C small coloured labels are ink with
   a colour marker, DA2 B Sugar's tab bar is deep pink with white labels, DA3 A no Space Mono label under 11 px,
   DA4 B no Inter rule asks for a weight the app does not ship (700 or 800 render as 600). */
const fs = require("fs"), path = require("path");
const { open, check } = require("../lib.js"), { PROFILES } = require("../friends.js");
const owner = PROFILES.find(p => p.name === "owner");
const ratio = () => { const cv = document.createElement("canvas").getContext("2d"), L = c => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const v = [...cv.getImageData(0, 0, 1, 1).data].slice(0, 3).map(x => (x /= 255) <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
  window.__cr = (a, b) => { const x = L(a), y = L(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); }; };
// DA4: every rule whose font is Inter asks for 400, 500 or 600 only
const css = ["app.css", "desktop.css", "compact.css"].map(f => fs.readFileSync(path.join(__dirname, "../../..", f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "")).join("\n"), heavy = [];
for (const [, sel, d] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
  const fam = (d.match(/font-family:\s*([^;]*)/) || d.match(/font:\s*(?:\S+\s+)*?\d+(?:\.\d+)?px(?:\/\S+)?\s+([^;]*)/) || [])[1] || "";
  if (/^\s*"?Inter\b/.test(fam) && /(?:font-weight:\s*|font:\s*)(700|800|bold)\b/.test(d)) heavy.push(sel.trim().slice(0, 60));
}
check("DA4: no Inter rule asks for bold the app does not ship", !heavy.length, heavy);
// DA3: no rule outside a phone-width media block sets a mono label (Space Mono, or a known mono child) under 11 px
const top = css.replace(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, ""), small = [];
for (const [, sel, d] of top.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
  const px = (d.match(/font-size:\s*(\d+(?:\.\d+)?)px/) || d.match(/font:\s*(?:\S+\s+)*?(\d+(?:\.\d+)?)px/) || [])[1];
  if (px && +px < 11 && (/Space Mono/.test(d) || /\.pw\b|\.toolsbtn\b|\.sgt\b|\.cpill\b/.test(sel))) small.push(sel.trim().slice(0, 50) + " " + px);
}
check("DA3: no mono rule under 11 px (phone media blocks aside)", !small.length, small.slice(0, 8));
// DA1: up and down numbers are ink with a triangle, with a fallback for older Safari
check("DA1: down numbers are ink with a down triangle", /td\.n\.up,td\.n\.down[^{]*\{color:var\(--ink\)\}/.test(css) && /td\.n\.down::before\{content:"▼ ";content:"▼ " \/ ""/.test(css));
(async () => {
  for (const theme of ["light", "dark"]) {
    const h = await open(Object.assign({}, owner.opt, { hash: "#progress", settings: { theme } })); await h.page.emulateMedia({ reducedMotion: "reduce" }); await h.page.waitForTimeout(600);
    await h.page.evaluate(ratio);
    const lab = await h.page.evaluate(() => [...document.querySelectorAll(".nutlabel")].map(e => { const s = getComputedStyle(e), c = getComputedStyle(e.closest(".card") || document.body); return [e.textContent.trim().slice(0, 20), +__cr(s.color, c.backgroundColor).toFixed(2), s.textDecorationLine]; }));
    check(`DA1 ${theme}: Progress section labels are ink (4.5:1 or more) with an underline`, lab.length && lab.every(x => x[1] >= 4.5 && x[2] === "underline"), lab);
    const up = await h.page.evaluate(() => [...document.querySelectorAll(".ssnext .up")].map(e => [+__cr(getComputedStyle(e).color, getComputedStyle(e.closest(".card")).backgroundColor).toFixed(2), getComputedStyle(e, "::before").content]));
    check(`DA1 ${theme}: "since baseline" line is ink with a triangle`, up.length && up.every(x => x[0] >= 4.5 && x[1].includes("▲")), up);
    const mono = await h.page.evaluate(() => [...document.querySelectorAll("body *")].filter(e => e.children.length === 0 && e.textContent.trim() && /Space Mono/.test(getComputedStyle(e).fontFamily) && e.getBoundingClientRect().width > 0 && parseFloat(getComputedStyle(e).fontSize) < 11).map(e => e.className + " " + getComputedStyle(e).fontSize).slice(0, 8));
    check(`DA3 ${theme}: no Space Mono label under 11 px on Progress`, !mono.length, mono);
    await h.browser.close();
    const s = await open({ hash: "#today", settings: { theme, skin: "sugar" } }); await s.page.evaluate(ratio);
    const tabs = await s.page.evaluate(() => [...document.querySelectorAll(".tabs a span")].map(e => +__cr(getComputedStyle(e).color, getComputedStyle(document.querySelector(".tabs")).backgroundColor).toFixed(2)));
    check(`DA2 ${theme}: Sugar tab labels reach 4.5:1 on the bar`, tabs.length && tabs.every(x => x >= 4.5), tabs);
    check(`${theme}: no page errors`, !s.errs.length, s.errs.slice(0, 3)); await s.browser.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
