// #360 (deep checks 21 Dec): the phone app stayed open while the PC added a row (an added exercise, a machine profile,
// a new exercise in the Library). A new row added on the phone must go to the next free row, not over the PC's row.
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ now: '2026-12-21T09:00:00', hash: '#train', token: true }); await h.page.waitForTimeout(500);
  // the sheet = this phone's copy plus one row the PC added in the first free row of each tab
  const free = await h.ev(`(() => { const f = (rs, base, from, to) => { let r = from; while (r <= to && rs[r - base] && rs[r - base][0]) r++; return r; };
    const fr = { Log: f(D.log, 5, ADD0, ADDN), Machines: f(D.mach, 2, 2, 200), Library: f(D.lib, LIB0, LIB0, LIBN) };
    const pc = { Log: Object.assign(Array(48).fill(""), { 0: String(week), 1: day, 2: "Cable fly (added)", 3: "3", 4: "10-12", 5: "1-2", 7: "20", 8: "12", 9: "1", 26: "Cable fly" }),
      Machines: ["Chest press @ PC gym", "1", "", "", "", "", "", "", "", "", "", ""], Library: ["PC curl", ...Array(37).fill("0")] };
    const gr = getRanges; getRanges = async q => { const m = q.length === 1 && /^(Log|Machines|Library)!A(\\d+):[A-Z]+(\\d+)$/.exec(q[0]); if (!m) return gr(q);
      const [, tab, a, b] = m, base = { Log: 5, Machines: 2, Library: LIB0 }[tab], rs = { Log: D.log, Machines: D.mach, Library: D.lib }[tab], out = [];
      for (let r = +a; r <= +b; r++) out.push(r === fr[tab] ? pc[tab] : (rs[r - base] || []).slice()); while (out.length && !(out[out.length - 1] || []).length) out.pop(); return [out]; };
    return fr; })()`);
  await h.ev(`addExercise("Lateral raise", 3, "12-15", "1-2")`); await h.page.waitForTimeout(400);
  await h.ev(`(async () => { document.body.insertAdjacentHTML("beforeend", '<div data-prof="Leg press @ Phone gym" id="tp"><input data-pf="1" value="0.5"></div>'); document.querySelector("#tp input").dispatchEvent(new Event("change", { bubbles: true })); })()`); await h.page.waitForTimeout(600);
  await h.ev(`ensureLibrary("Phone row", MUSC.map(() => 0))`); await h.page.waitForTimeout(400);
  const all = h.writes.join(' ');
  const at = (re) => (all.match(re) || []).map(x => +x.match(/\d+/)[0]);
  const logRows = at(/Log!A\d+:F\d+/g), machRows = at(/Machines!A\d+:L\d+/g), libRows = at(/Library!A\d+"/g);
  check('#360: an exercise added on the phone goes below the PC one, not over it', logRows.length === 1 && logRows[0] === free.Log + 1, { free: free.Log, logRows });
  check('#360: a new machine profile goes below the PC one', machRows.length === 1 && machRows[0] === free.Machines + 1, { free: free.Machines, machRows });
  check('#360: a new Library exercise goes below the PC one', libRows.length === 1 && libRows[0] === free.Library + 1, { free: free.Library, libRows });
  const kept = await h.ev(`[D.log[${free.Log} - 5][2], D.mach[${free.Machines} - 2][0], D.lib[${free.Library} - LIB0][0]]`);
  check('#360: the PC rows are in the phone copy', kept[0] === 'Cable fly (added)' && kept[1] === 'Chest press @ PC gym' && kept[2] === 'PC curl', kept);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
