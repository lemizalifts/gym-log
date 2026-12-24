// RW119 look B (Kyle 20 Dec): the hold menus on the tab bar are compact. 44 px circles (were 58), the circle row 12 px nearer
// the held tab, the orange shadow still 3px 3px down and to the right (Kyle 19:15), a tap area of at least 44 x 44, and no name
// running into another name, a circle or the screen edge. Every menu: Today, Progress, Plan (one, two or three shortcuts), adult
// and under 18, and the six Train types, at 390 and 320 px.
const { open, check, settle } = require("../lib.js");
const { PROFILES } = require("../friends.js");
const OWNER = PROFILES.find(p => p.name === "owner").opt;
const LS = { "gl.holdDone": 1, "gl.holdHint": 1, "gl.privacySeen": "2099-01-01", "gl.gymAsk": "2027-01-06", "gl.trHoldHint": 1 };
const who = (age, w) => Object.assign({}, OWNER, { ls: LS, vp: [w, 844], settings: Object.assign({}, OWNER.settings || {}, age < 18 ? { age, dob: `${2026 - age}-06-01`, ageOk: { band: "teen", guardian: true } } : { age, ageOk: { band: "adult" } }) });
(async () => {
  for (const w of [390, 320]) for (const age of [30, 16]) {
    const h = await open(who(age, w)), tag = `${w} px, ${age < 18 ? "under 18" : "adult"}`; await h.page.waitForTimeout(800);
    for (const r of ["today", "progress", "plan", "train"]) {
      await h.ev(`(holdOpen(document.querySelector("#tabs a[data-r=${r}]")), 1)`); await h.page.waitForTimeout(600); await settle(h.page, ".holdm a, .holdm b");
      const g = await h.page.evaluate(() => {
        const R = e => e.getBoundingClientRect(), tab = R(document.querySelector("#tabs a.held")), links = [...document.querySelectorAll(".holdm a")];
        const b = links.map(a => R(a.querySelector("b"))), s = links.map(a => R(a.querySelector("span") || a)), pill = links.every(a => a.querySelector("span") && getComputedStyle(a.querySelector("span")).backgroundColor !== "rgba(0, 0, 0, 0)"), a = links.map(R);
        const hit = (p, q) => p.left < q.right + 2 && q.left < p.right + 2 && p.top < q.bottom + 2 && q.top < p.bottom + 2;   // closer than 2 px
        const clash = []; s.forEach((p, i) => { s.forEach((q, j) => { if (j > i && hit(p, q)) clash.push(links[i].textContent + " / " + links[j].textContent); });
          b.forEach((q, j) => { if (j !== i && hit(p, q)) clash.push(links[i].textContent + " / circle " + links[j].textContent); }); });
        const rows = [...new Set(b.map(q => Math.round(q.bottom)))].sort((x, y) => y - x);
        const sh = links.filter(x => !x.classList.contains("on")).map(x => getComputedStyle(x.querySelector("b")).boxShadow), pi = document.querySelector(".holdm svg.hi-protein");
        return { n: links.length, pill, size: b.every(q => Math.round(q.width) === 44 && Math.round(q.height) === 44), tap: a.every(q => q.width >= 44 && q.height >= 44),
          gap: rows.map(y => Math.round(tab.top - y)), clash, inside: s.every(q => q.left >= 0 && q.right <= innerWidth) && a.every(q => q.left >= 0 && q.right <= innerWidth),
          aboveTabs: s.every(q => q.bottom <= tab.top), shadow: sh.every(v => /\) 3px 3px 0px/.test(v)), sh: sh[0],
          protein: pi ? Math.round(R(pi).width) : null, proteinIn: pi ? (p => (q => p.left >= q.left && p.right <= q.right && p.top >= q.top && p.bottom <= q.bottom)(R(pi.closest("b"))))(R(pi)) : null };
      });
      check(`${tag}, ${r}: the circles are 44 px`, g.n > 0 && g.size, g);
      check(`${tag}, ${r}: every shortcut is a tap area of at least 44 x 44`, g.tap, g);
      // before RW119 the circle row's bottom was 52 px over the held tab (menu at tab top - 26, circles 84 up, 58 tall): now 40
      check(`${tag}, ${r}: the circle row sits 12 px nearer the tab bar than before (40 px over the held tab, was 52)`, g.gap[0] === 40 && (r !== "train" || (g.gap.length === 2 && g.gap[1] === 112)), g.gap);
      check(`${tag}, ${r}: every name sits on a dark pill, so page text behind the shade does not run into it`, g.pill, g);
      check(`${tag}, ${r}: no name runs into another name or another circle`, !g.clash.length, g.clash);
      check(`${tag}, ${r}: every name and button is inside the screen and above the tab bar`, g.inside && g.aboveTabs, g);
      check(`${tag}, ${r}: the shadow is 3px 3px, down and to the right`, g.shadow, g.sh);
      if (g.protein !== null) check(`${tag}: the Log protein shaker is 28 px, inside its 44 px circle`, g.protein === 28 && g.proteinIn, g.protein);
      await h.ev("(holdClose(), 1)"); await h.page.waitForTimeout(150);
    }
    check(`${tag}: no page errors`, !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  }
})();
