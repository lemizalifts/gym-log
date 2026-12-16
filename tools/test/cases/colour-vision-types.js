/* B13: a colour set for each type of colour blindness. The colours are checked with a simulation of each type
   (Machado, Oliveira, Fernandes 2009, full strength, on linear RGB). Distance = CIE76 delta E; about 2 is the smallest
   difference a person can see, and 20+ is "clearly another colour". */
const { open, check } = require("../lib.js");
const fs = require("fs"), path = require("path");
const M = { protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]], deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968881]], tritan: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.303900]] };
const lin = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const sim = (h, t) => { const [r, g, b] = hex(h).map(lin); return M[t] ? M[t].map(w => Math.min(1, Math.max(0, w[0] * r + w[1] * g + w[2] * b))) : [r, g, b]; };
const lab = ([r, g, b]) => { let x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047, y = 0.2126 * r + 0.7152 * g + 0.0722 * b, z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883; const f = v => v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116; [x, y, z] = [x, y, z].map(f); return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; };
const dE = (a, b, t) => { const p = lab(sim(a, t)), q = lab(sim(b, t)); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
const minPair = (L, t) => { let m = 1e9; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) m = Math.min(m, dE(L[i], L[j], t)); return Math.round(m); };
const minStep = (L, t) => Math.round(Math.min(...L.slice(1).map((c, i) => dE(L[i], c, t))));
const rising = (L, t) => L.every((c, i) => !i || lab(sim(c, t))[0] > lab(sim(L[i - 1], t))[0]);
const css = fs.readFileSync(path.join(__dirname, "../../../app.css"), "utf8"), ACC = "#FF5A1F";
const KS = ["ss", "lp", "sh", "ds", "rp", "bfr"];
const badge = (t, which) => KS.map(k => { const m = css.match(new RegExp(`html\\[data-cv=${t}\\] \\.mb-${k}\\{--c:(#[0-9a-fA-F]{6});--cl:(#[0-9a-fA-F]{6})\\}`)); return m ? m[which] : null; });
const status = t => { const m = css.match(new RegExp(`html\\[data-cv=${t}\\]\\{--grn:light-dark\\((#[0-9a-fA-F]{6}),(#[0-9a-fA-F]{6})\\);--blu:[^;]+;--amb:light-dark\\((#[0-9a-fA-F]{6}),(#[0-9a-fA-F]{6})\\)`)); return m ? { light: [ACC, m[1], m[3]], dark: [ACC, m[2], m[4]] } : null; };
(async () => {
  const stdL = ["#2F6FE0", "#D2551B", "#7A4CC2", "#A87A05", "#0F8C7A", "#B3122E"];
  for (const t of ["protan", "deutan", "tritan"]) {
    const bl = badge(t, 1), bd = badge(t, 2), st = status(t);
    check(`${t}: the standard badge colours fall close together (reason for the mode)`, minPair(stdL, t) < 20, minPair(stdL, t));
    check(`${t}: 6 badge colours stay apart, light theme`, bl.every(Boolean) && minPair(bl, t) >= 25 && minPair(bl, "none") >= 25, { seenByType: minPair(bl, t), normal: minPair(bl, "none") });
    check(`${t}: 6 badge colours stay apart, dark theme`, bd.every(Boolean) && minPair(bd, t) >= 25 && minPair(bd, "none") >= 25, { seenByType: minPair(bd, t), normal: minPair(bd, "none") });
    check(`${t}: good, watch and accent stay apart in both themes`, !!st && minPair(st.light, t) >= 40 && minPair(st.dark, t) >= 40, st && { light: minPair(st.light, t), dark: minPair(st.dark, t) });
  }
  const h = await open({ now: "2026-12-21T09:00:00", hash: "#me/access", token: true });
  const P = await h.ev("({ tri6: TIER_TRI, tri10: COMP_TRI, civ6: TIER_CVD, civ10: COMP_CVD })");
  for (const t of ["protan", "deutan"]) check(`${t}: ranks and levels get lighter step by step`, rising(P.civ6, t) && rising(P.civ10, t) && minStep(P.civ6, t) >= 12 && minStep(P.civ10, t) >= 8, { ranks: minStep(P.civ6, t), levels: minStep(P.civ10, t) });
  check("tritan: its own ramp, lighter step by step", rising(P.tri6, "tritan") && rising(P.tri10, "tritan") && minStep(P.tri6, "tritan") >= 15 && minStep(P.tri10, "tritan") >= 9, { ranks: minStep(P.tri6, "tritan"), levels: minStep(P.tri10, "tritan"), oldRampLevels: minStep(P.civ10, "tritan") });
  const t0 = await h.page.evaluate(() => document.querySelector("#ms-access").innerText.replace(/\s+/g, " ")); check("Accessibility lists every type", ["Red-weak", "Green-weak", "Blue-yellow", "All-round safe", "Greyscale"].every(l => new RegExp(l, "i").test(t0)), t0.slice(0, 260));
  for (const t of ["protan", "deutan", "tritan"]) {
    await h.page.evaluate(t => document.querySelector(`[data-set=cv] [data-v=${t}]`).click(), t); await h.page.waitForTimeout(300);
    const r = await h.page.evaluate(() => { const cs = getComputedStyle(document.documentElement); return { cv: document.documentElement.dataset.cv, mb: getComputedStyle(document.querySelector(".cvprev .mb-ss")).getPropertyValue("--c").trim(), prev: document.querySelectorAll(".cvprev i").length }; });
    const want = badge(t, 1)[0]; check(`${t}: one tap applies it, and the preview row shows its colours`, r.cv === t && r.mb.toLowerCase() === want.toLowerCase() && r.prev === 25 && await h.ev("settings.cv") === t, r);
  }
  check("tritan mode: ranks and levels use its ramp", await h.ev("TIERS[0][2] === TIER_TRI[0] && compBg(9) === COMP_TRI[9] && rarityCol(5) === TIER_TRI[5] && compInk(0) === '#fff' && compInk(9) === '#0D0D0F'"));
  await h.page.evaluate(() => document.querySelector(`[data-set=cv] [data-v=""]`).click()); await h.page.waitForTimeout(300);
  check("Standard puts the brand colours back", await h.ev("!document.documentElement.dataset.cv && TIERS[1][2] !== TIER_CVD[1] && compBg(2) === COMP_LV[2][1]"));
  check("no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
