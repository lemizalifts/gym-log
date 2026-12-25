// FR2 (AF8, picked 22 Dec): the tempo in a lift's cue shows in the card's plan line; a tap explains it. No tempo in the cue = nothing.
const { open, check } = require("../lib.js");
(async () => {
  for (const [vp, theme] of [[[390, 844], "light"], [[320, 640], "dark"], [[1440, 900], "light"]]) {
    const h = await open({ now: "2027-01-06T10:00:00", token: true, hash: "#train", vp, settings: { theme } }); await h.page.waitForSelector(".tc .meta");
    if (vp[0] === 390) {
      const T = c => h.ev(`(t => t ? tempoTxt(t) : "")(tempoOf(${JSON.stringify(c)}))`);
      for (const [c, want] of [["Tempo 3-1-1.", "3-1-1"], ["Tempo: 3-1-x-0 bar on chest", "3-1-X-0"], ["tempo 4-2-1-0", "4-2-1-0"], ["Tempo 0-0-0", ""], ["Pin 3-2-x", ""], ["Keep tempo. Reps 8-6-4", ""], ["No tempo, sets 5-3-1", ""], ["2 s down, no bounce, drive up hard.", "2 s down"], ["Full depth. 2 s down. Lower back stays on the pad.", "2 s down"], ["3 sec lower. 1 s pause at the bottom.", "3 s down, 1 s pause"], ["3 s down, 2 s up", "3 s down, 2 s up"], ["3 s down, 1 s pause, 2 s up", "3-1-2"], ["2 s down. 2 s hold at peak contraction.", "2 s down"], ["2 s down. 1 s hold when contracted", "2 s down"], ["3 s down. 5 s pause between clusters", "3 s down"], ["2 s down, 1 s pause at the bottom then drive to the top", "2 s down, 1 s pause"], ["3 seconds down, 1 second pause at the bottom, 3 seconds up", "3-1-3"], ["3 s lowering", "3 s down"], ["1.5 s down", ""], ["2,5 s down", ""], ["2-3 s down", ""], ["12 s down", ""], ["0 s down", ""], ["4 s lower body stretch", ""], ["Hold 5 s lower back flat", ""], ["Do not count 3 s down", ""], ["Go 3 s down on the last set only", ""], ["2 s down, 1 s hold at the top, full stretch", "2 s down"], ["Full stretch at the bottom. 1 s hold at the top.", ""], ["Reps 8-6-4", ""], ["Run 5-3-1", ""], ["Since 2026-12-22", ""], ["Call 555-1-2-34", ""], ["", ""]])
        { const g = await T(c); check(`cue "${c}" gives "${want}"`, g === want, g); }
    }
    const names = await h.ev(`[...document.querySelectorAll(".tc")].map(c => rows[+c.dataset.i].plain)`);
    check(vp[0] + ": a lift with no tempo shows none", (await h.ev(`document.querySelectorAll(".tpo").length`)) === (await h.ev(`[...document.querySelectorAll(".tc")].filter(c => tempoOf(planOf(rows[+c.dataset.i]).cue)).length`)));
    const h0 = await h.ev(`document.querySelector(".tc .meta").offsetHeight`);
    await h.ev(`prog[${JSON.stringify(names[0])}].cue = "Tempo 3-1-1. Elbows tucked."; render(); 1`); await h.page.waitForSelector(".tpo");
    check(vp[0] + ": shows 3-1-1 in the plan line", await h.ev(`document.querySelector(".tc .meta .tpo").innerText.replace(/\\s+/g, " ")`).then(t => /^Tempo 3-1-1/i.test(t)));
    check(vp[0] + ": the plan line grows by one line at most", (await h.ev(`document.querySelector(".tc .meta").offsetHeight`)) - h0 <= 30, [h0, await h.ev(`document.querySelector(".tc .meta").offsetHeight`)]);
    check(vp[0] + ": the box is closed first", await h.ev(`document.querySelector(".tpobox").hidden && document.querySelector(".tpobox").offsetHeight === 0`));
    await h.page.click(".tpo"); 
    check(vp[0] + ": a tap opens the box", await h.ev(`(b => b.offsetHeight > 0 && /for 3 seconds, pause for 1 second at the bottom, then lift it in 1 second/.test(b.textContent) && document.querySelector(".tpo").getAttribute("aria-expanded") === "true")(document.querySelector(".tpobox"))`));
    check(vp[0] + ": the tap area does not cover History", await h.ev(`(() => { document.querySelector(".cp-hist").scrollIntoView({block:"center"}); const r = document.querySelector(".cp-hist").getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + 4); return !e || !!e.closest(".cp-hist"); })()`));
    for (const [nm, rir] of [["Curl", "2"], ["Incline press machine (30 deg)", "2"], ["Incline press machine (30 deg)", "1, last set F"], ["Lat pulldown - neutral close grip", "1"], ["Bench press", "1, last set F"], ["Cable rope hammer curl", "2"]]) {
      const [hit, steal] = await h.ev(`(() => { const c = document.querySelector(".tc"), x = rows[+c.dataset.i], o = [x.plain, x.rir, x.rirBase]; x.plain = ${JSON.stringify(nm)}; x.rir = x.rirBase = ${JSON.stringify(rir)}; prog[x.plain] = { ...prog[x.plain], cue: "Tempo 3-1-1." }; render(); const b = document.querySelector(".tpo"); b.scrollIntoView({ block: "center" }); const r = b.getBoundingClientRect(), on = (X, y) => document.elementFromPoint(X, y)?.closest(".tpo") === b; let n = 0, s = 0; for (let y = r.top; y < r.bottom; y++) n += on(r.left + r.width / 2, y);
        for (const q of document.querySelector(".tc").querySelectorAll("button:not(.tpo),input")) { const R = q.getBoundingClientRect(); for (let y = R.top + 1; y < R.bottom; y += 2) for (let X = R.left + 1; X < R.right; X += 6) s += on(X, y); } [x.plain, x.rir, x.rirBase] = o; return [n, s]; })()`);
      check(vp[0] + ": the tap area is 44 px high and takes nothing from another button: " + nm + ", " + rir, hit >= 44 && !steal, [hit, steal]);
    }
    await h.ev("render(); 1"); await h.page.click(".tpo");
    if (process.env.SHOT) await h.page.screenshot({ path: process.env.SHOT + "/tempo-" + vp[0] + ".png" });
    await h.page.click(".tpo"); check(vp[0] + ": a second tap closes it", await h.ev(`document.querySelector(".tpobox").hidden`));
    check(vp[0] + ": no page errors, no sideways scroll", !h.errs.length && await h.ev(`document.documentElement.scrollWidth <= innerWidth`), h.errs); await h.browser.close();
  }
})();
