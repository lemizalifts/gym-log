// FR16 C (AF35, picked 22 Dec): the Felt pill. Each tap: Low, Mid, High, empty. It orders the swap lists and nothing else; two phones join lift by lift.
const { open, check } = require("../lib.js"), F = require("../fakesheet.js");
const seed = () => JSON.parse(JSON.stringify(require("../seed.json")));
const two = async (name, offlineB) => { const D = seed(), S = F.make(D), phone = async () => { const h = await open({ token: true, tz: "Europe/London", now: "2026-12-22T12:00:00Z", hash: "#today", mut: X => { for (const k in X) delete X[k]; Object.assign(X, JSON.parse(JSON.stringify(D))); }, google: (r, u) => S.handler(r, u) }); await h.page.waitForTimeout(4500); return h; };
  const tap = (h, k, v) => h.ev(`(() => { settings.felt = { ...feltMap(settings.felt), ${JSON.stringify(k)}: [${v}, Date.now()] }; saveSettings(); return 1; })()`);
  const a = await phone(), b = await phone(); if (offlineB) await b.page.context().setOffline(true);
  await Promise.all([tap(a, "Leg press", 3), tap(b, "Hack squat", 1)]); await a.page.waitForTimeout(4000);
  if (offlineB) { await b.page.context().setOffline(false); await b.ev(`flush()`).catch(() => {}); await b.page.waitForTimeout(4000); }
  for (const h of [a, b, a]) { await h.page.reload(); await h.page.waitForTimeout(4000); }
  const q = []; for (const h of [a, b]) q.push(await h.ev(`[feltAt("Leg press"), feltAt("Hack squat")].join()`)); const cell = S.tabs["App settings"].rows.filter(r => r && r[0] === "felt").map(r => r[1]);
  check(name, q[0] === "3,1" && q[1] === "3,1" && cell.length === 1 && /Leg press/.test(cell[0]) && /Hack squat/.test(cell[0]), { q, cell });
  await tap(a, "Leg press", 0); await a.page.waitForTimeout(4000); await b.page.reload(); await b.page.waitForTimeout(4500);
  check(name + ": an answer taken away is gone on the other phone too", (await b.ev(`feltAt("Leg press") + "," + feltAt("Hack squat")`)) === "0,1", await b.ev(`settings.felt`)); await a.browser.close(); await b.browser.close(); };
(async () => {
  for (const [vp, theme] of [[[390, 844], "light"], [[320, 640], "dark"], [[1440, 900], "light"]]) {
    const W = vp[0] + ": ", h = await open({ now: "2027-01-06T10:00:00", token: true, hash: "#train", vp, settings: { theme } }); await h.page.waitForSelector(".cp-felt"); await h.page.waitForTimeout(700);
    const P = ".tc .cp-felt", txt = () => h.ev(`document.querySelector("${P}").textContent.trim()`), co = () => h.ev(`document.querySelector(".tc .coach").innerText`), c0 = await co(), got = [];
    const top = () => h.ev(`document.querySelector(".tc .coach").getBoundingClientRect().top`), t0 = await top(), row = await h.ev(`(() => { const a = document.querySelector(".tc .cp-hist").getBoundingClientRect(), b = document.querySelector("${P}").getBoundingClientRect(); return [a.top, b.top, a.height, b.height]; })()`);
    check(W + "same row and size as History", row[0] === row[1] && row[2] === row[3], row);
    for (let i = 0; i < 4; i++) { await h.page.click(P); got.push(await txt()); if (i === 2 && process.env.SHOT) await h.page.screenshot({ path: process.env.SHOT + "/felt-" + vp[0] + ".png" }); if (i === 2) check(W + "the card below does not move", Math.abs(await top() - t0) < 1, [t0, await top()]); }
    check(W + "each tap: Low, Mid, High, empty", got.join("|") === "Felt · Low|Felt · Mid|Felt · High|＋Felt", got);
    await h.page.click(P); await h.ev(`render(); 1`); check(W + "it stays after a redraw, and the coach line is the same", (await txt()) === "Felt · Low" && (await co()) === c0);
    if (vp[0] === 390) {
      const r = await h.ev(`(() => { const x = rows.find(y => y.week === 4 && prog[y.plain] && prog[y.plain].alt1 && prog[y.plain].alt2 && libList().some(e => e.name === y.plain)), p = prog[x.plain]; const names = () => { const d = document.createElement("div"); d.innerHTML = card(x, rows.indexOf(x)); return [...d.querySelectorAll("[data-a=swap] option")].map(o => o.textContent).slice(1, 3); };
        settings.felt = {}; const a = names(); settings.felt = { [p.alt2]: [3, 1] }; const b = names(); pick = { mode: "swap", x, q: "", g: "", k: "" }; settings.felt = {}; const l0 = [...plistHTML().matchAll(/data-pick="([^"]+)"/g)].map(m => m[1]);
        settings.felt = { [l0[4]]: [3, 1], [l0[0]]: [1, 1] }; const h1 = plistHTML(), l1 = [...h1.matchAll(/data-pick="([^"]+)"/g)].map(m => m[1]); settings.felt = "bad"; const z = feltOf("x"); settings.felt = { k: 5, j: [9, 1] }; const z2 = feltOf("k") + feltOf("j"); pick = null;
        return { a, b, alt2: p.alt2, up: l1.indexOf(l0[4]), down: l1.indexOf(l0[0]), says: /Felt high/.test(h1), z, z2, vr: (settings.felt = { ["Leg press" + VSEP + "m1"]: [2, 1] }, [feltOf("Leg press"), feltAt("Leg press")]) }; })()`);
      check("a lift felt High comes first in the card's swap list", r.b[0] === r.alt2 && r.a[1] === r.alt2, r);
      check("the full list puts High up and Low down, and says why", r.up < 4 && r.down > 0 && r.says, r);
      check("each machine has its own answer", r.vr.join() === "2,0", r.vr); check("a damaged setting does no harm", r.z === 0 && r.z2 === 0);
      check("not in coach view: the lifts are the client's, the settings are the coach's", await h.ev(`(() => { settings.felt = { "Leg press": [3, 1] }; ls.set("gl.cview", { id: "client", name: "c", who: "Client A" }); render(); const r = !document.querySelector(".cp-felt") && feltOf("Leg press") === 0; ls.del("gl.cview"); render(); return r && !!document.querySelector(".cp-felt"); })()`));
    }
    const st = await h.ev(`(() => { const old = sessionsOf; sessionsOf = () => [{ notes: "Slow and clean", s: [], sets: [] }]; try { document.querySelector(".tc").outerHTML = card(rows[+document.querySelector(".tc").dataset.i], +document.querySelector(".tc").dataset.i); } finally { sessionsOf = old; } const c = document.querySelector(".tc"), o = []; c.querySelector(".cp-note").scrollIntoView({ block: "center" }); for (const q of c.querySelectorAll(".pr .cpill")) { const R = q.getBoundingClientRect(); for (let y = R.top + 1; y < R.bottom; y += 2) for (let x = R.left + 2; x < R.right - 2; x += 5) { const e = document.elementFromPoint(x, y); if (!e || e.closest("button") !== q) { o.push(q.className); y = 1e9; break; } } } return o; })()`);
    check(W + "with a last note each button gets the taps on its own face", !st.length, st); await h.ev("render(); 1");
    check(W + "no page errors, no sideways scroll", !h.errs.length && await h.ev(`document.documentElement.scrollWidth <= innerWidth`), h.errs); await h.browser.close();
  }
  await Promise.all([two("two phones answer for two lifts in the same moment: both stay"), two("one phone has no signal: both stay", true)]);
})();
