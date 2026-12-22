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
  // note to the Feedback tab and posted it to the form again (rage tap, T21); offline, each tap queued it again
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
    check("M4 every search box keeps at most 100 characters", r.len <= 100 && r.max === 100, r);
    check("M4 no page error", !h.errs.length, h.errs.slice(0, 2));
    await h.browser.close();
  }
  // M2 (Me opened while a check-in answer saves: flatMap error) is the same bug as the date hunter's PR 385, tested in clock-chaos.js.
})();
