// Bugs the monkey runs found (tools/test/monkey.js, 22 Dec). Each check failed before its fix.
const { open, check } = require("../lib.js");
const FRIEND = { sheetMode: "own", sheetId: "friend-sheet", sheetReady: true, ageOk: null };
const W = (h, ms) => h.page.waitForTimeout(ms || 400);

(async () => {
  // M1: setup started on a PC (wide setup, ob.pc) and reloaded on a narrow window or phone: the draft kept ob.pc, so every
  // button of the phone setup went to the PC setup's code, which was not loaded: "Cannot read properties of null (reading 'obpClick')"
  {
    const h = await open({ now: "2026-12-14T09:00:00", token: true, settings: FRIEND, ls: { "gl.onboarded": false, "gl.obDraft": { step: 0, pc: 2, name: "Sam" } } });
    await W(h, 600);
    const step0 = await h.ev("ob && ob.step");
    await h.page.evaluate(() => document.getElementById("obGo").click()); await W(h, 500);
    check("M1 phone setup after a PC draft: no page error", !h.errs.length, h.errs.slice(0, 2));
    check("M1 phone setup after a PC draft: Let's go moves to the next step", (await h.ev("ob && ob.step")) === step0 + 1, await h.ev("ob && ob.step"));
    await h.browser.close();
  }
  // M3: Send in the feedback sheet tapped again while it says "Sending…" (a slow network): each tap appended the same
  // note to the Feedback tab and posted it to the form again (rage tap, T21). The offline case is a guard: it passed before the fix too
  for (const mode of ["ok", "offline"]) {
    const h = await open({ now: "2026-12-14T09:00:00", token: true, sheet: true, hash: "#today", settings: FRIEND }), forms = [];
    h.page.on("request", q => { if (/docs\.google\.com\/forms/.test(q.url())) forms.push(q.url()); });
    await W(h, 1500); h.state.mode = mode;
    await h.page.evaluate(() => document.querySelector("[data-act=feedback]").click()); await W(h, 500);
    await h.page.fill("#fbtext", "The rest timer is too loud");
    await h.page.evaluate(() => { const b = document.querySelector("#fbsheet [data-act=fbsend]"); for (let i = 0; i < 6; i++) b.click(); }); await W(h, 2500);
    const rows = (h.sheet.read("Feedback!A1:E50") || []).filter(r => r[4] === "The rest timer is too loud").length, q = (await h.ev(`ls.get("gl.fbq", [])`)).length;
    if (mode === "ok") check("M3 six taps on Send: one row in the Feedback tab, one form post", rows === 1 && forms.length <= 1, { rows, forms: forms.length });
    else check("M3 six taps on Send offline: the note is queued once", q === 1, q);
    check(`M3 ${mode}: no page error`, !h.errs.length, h.errs.slice(0, 2));
    await h.browser.close();
  }
  // M4: a page of text pasted into a search box (C8, T3): Plan › Exercises searched 1 MB of text on every input and the
  // page did not answer for about 20 s (100 KB: 2.3 s)
  {
    const h = await open({ now: "2027-01-06T09:00:00", token: true, hash: "#plan/machines" }); await W(h, 1200);
    const r = await h.page.evaluate(() => { const el = document.getElementById("machSearch"), t0 = performance.now(); el.value = "War and Peace. ".repeat(70000); el.dispatchEvent(new InputEvent("input", { bubbles: true })); return { ms: Math.round(performance.now() - t0), len: el.value.length, max: el.maxLength }; });
    check("M4 1 MB pasted into the exercise search: the page answers within 1 s", r.ms < 1000, r);
    check("M4 the exercise search keeps at most 100 characters", r.len <= 100 && r.max === 100, r);
    await h.page.evaluate(() => { location.hash = "#me"; }); await W(h, 900);
    const m = await h.page.evaluate(() => { const el = document.getElementById("meQ"), t0 = performance.now(); el.value = "War and Peace. ".repeat(70000); el.dispatchEvent(new InputEvent("input", { bubbles: true })); return { ms: Math.round(performance.now() - t0), len: (document.getElementById("meQ") || el).value.length, max: el.maxLength }; });
    check("M4 1 MB pasted into the Me settings search: kept to 100 characters, answers within 1 s", m.len <= 100 && m.max === 100 && m.ms < 1000, m);
    check("M4 no page error", !h.errs.length, h.errs.slice(0, 2));
    await h.browser.close();
  }
  // M5: Plan › Edit plan: Swap opened on an exercise, then an exercise of the same day removed or moved before OK.
  // The swap kept the old place number: OK threw "reading 'name'" (the place was gone), or renamed the exercise that
  // had moved into that place (wrong data)
  for (const k of ["rm", "dn"]) {
    const h = await open({ now: "2026-12-14T09:00:00", token: true, hash: "#plan/program" }); await W(h, 800);
    await h.page.evaluate(() => document.querySelector("[data-act=pled]").click()); await W(h, 600);
    const n = await h.ev("ped.sessions[0].ex.length"), last = n - 1, names0 = await h.ev("ped.sessions[0].ex.map(x => x.name)");
    const at = k === "rm" ? last : 0;   // rm: Swap the last exercise, then remove the one before it; dn: Swap the first, then move it down
    await h.page.evaluate(x => document.querySelector(`#pled [data-ped=sw][data-s="0"][data-x="${x}"]`).click(), at); await W(h, 200);
    await h.page.evaluate(([k, x]) => document.querySelector(`#pled [data-ped=${k}][data-s="0"][data-x="${x}"]`).click(), [k, k === "rm" ? last - 1 : 0]); await W(h, 200);
    const inp = await h.page.$("#pedIn"); if (inp) { await inp.fill("Cable fly"); await h.page.evaluate(() => document.querySelector("#pled [data-ped=ok]")?.click()); await W(h, 300); }
    const names = await h.ev("ped.sessions[0].ex.map(x => x.name)");
    check(`M5 Swap open, then ${k === "rm" ? "an exercise removed" : "the exercise moved"}: no page error`, !h.errs.length, h.errs.slice(0, 2));
    // the exercise the person picked to swap is the one renamed, or nothing is renamed
    const picked = names0[at], ok = !names.includes("Cable fly") || !names.includes(picked) && names.filter(x => x === "Cable fly").length === 1 && names.length === (k === "rm" ? n - 1 : n);
    check(`M5 ${k}: OK never renames an exercise other than the one picked`, ok && (k !== "dn" || names.indexOf("Cable fly") !== 0 || picked === names0[1]), { picked, names });
    await h.browser.close();
  }
  // M2 (Me opened while a check-in answer saves: flatMap error) is the same bug as the date hunter's PR 385, tested in clock-chaos.js.
})();
