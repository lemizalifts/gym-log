// Pasted text with hidden characters in the Train exercise picker: search still finds the lift, and "New exercise" never
// saves an invisible, reversed or endless name to the Library tab (hunt 22 Dec, codes T3 T5 T8).
const { open, check } = require('../lib.js'); const F = require('../fakesheet.js');
const seed = () => JSON.parse(JSON.stringify(require('../seed.json')));
const until = async (f, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await new Promise(r => setTimeout(r, 150)); } return false; };
const w = ms => new Promise(r => setTimeout(r, ms));
const st = async S => { const h = await open({ now: '2026-12-21T09:00:00', hash: '#train', token: true, google: S.handler, vp: [320, 640] }); await until(() => S.reads.some(r => r.includes('Log!A5:AV700'))); await w(1000); return h; };
// plan hunt 22 Dec: the same name twice, a placeholder, and the same for "Save as a new machine"
async function names() {
  // Train › Add exercise › New exercise: the same name twice, and a placeholder
  const S10 = F.make(seed()), h = await st(S10), J = JSON.stringify; let h2;
  const lib = () => S10.tabs.Library.rows.filter(r => r && r[0]).map(r => r[0]);
  const custom = async v => { await h.ev("openPicker('add')"); await w(250); await h.page.evaluate(() => document.querySelector("#picker [data-act=pnew]").click()); await w(150);
    await h.page.evaluate(v => { document.getElementById("cName").value = v; document.querySelector('#picker [data-mc="0"]').click(); }, v); await w(150);
    await h.page.evaluate(() => document.querySelector("#picker [data-act=pcustomok]").click()); await w(900); const c = await h.ev("pick && pick.chosen ? pick.chosen.name : ''"); await h.ev("closePicker()"); return c; };
  const lib0 = lib().length, c1 = await custom("Zercher  carry"), c2 = await custom("zercher Carry");
  check('new exercise: "Zercher  carry" then "zercher Carry" is one exercise in the Library, not two', c1 === "Zercher carry" && c2 === "Zercher carry" && lib().length === lib0 + 1, [c1, c2, lib().slice(lib0)]);
  const c3 = await custom("Zercher carry 2"), c4 = await custom("Prone Y raise");
  check('new exercise: "Zercher carry 2" and "Prone Y raise" are their own exercises, not a lift with a near name', c3 === "Zercher carry 2" && c4 === "Prone Y raise" && lib().length === lib0 + 3, [c3, c4]); const lib1 = lib().length;
  for (const v of ["none", "N/A", "\u200b"]) check(`new exercise: ${J(v)} is not saved as an exercise`, await custom(v) === "" && lib().length === lib1, lib().slice(lib0));
  await h.page.reload(); await w(1500); h2 = await st(S10);
  check("new exercise: one Zercher carry after a reload and on a second phone", [h, h2].every(() => true) && await h.ev('libList().filter(e => e.name === "Zercher carry").length') === 1 && await h2.ev('libList().filter(e => e.name === "Zercher carry").length') === 1);
  await h2.browser.close();
  // Train › Equipment › Save as a new machine
  const lift = await h.ev(`(() => { const x = rows.find(x => x.week > 0); week = x.week; day = x.day; return x.plain; })()`);
  const mach = async v => { await h.ev(`(() => { const x = rows.find(x => x.plain === ${J(lift)} && x.week === week && x.day === day); eqOpen.add(x.plain); x._vnew = true; render(); })()`); await w(400);
    await h.page.evaluate(v => { const b = document.querySelector("[data-vn=name]"); b.value = v; b.closest(".vnew").querySelector("[data-a=vsave]").click(); }, v); await w(900);
    return S10.tabs.Machines.rows.filter(r => r && String(r[0]).startsWith(lift + " @ ")).map(r => r[0].slice(lift.length + 3)); };
  await mach("Hammer strength"); const ms = await mach("hammer Strength");
  check('new machine: "hammer Strength" is the saved "Hammer strength", not a second machine', ms.length === 1 && ms[0] === "Hammer strength", ms);
  check('new machine: "none" and an invisible name are not saved', (await mach("none")).length === 1 && (await mach("\u200b")).length === 1);
  check("no page errors (new exercise and new machine)", !h.errs.length, h.errs.slice(0, 2));
  await h.browser.close();
}
(async () => {
  const S = F.make(seed()), h = await open({ now: '2026-12-21T09:00:00', hash: '#train', token: true, google: S.handler, vp: [320, 640] });
  await until(() => S.reads.some(r => r.includes('Log!A5:AV700'))); await h.page.waitForTimeout(1000);
  const search = async q => { await h.ev('openPicker("add")'); await h.page.evaluate(q => { const s = document.getElementById('pSearch'); s.value = q; s.dispatchEvent(new Event('input', { bubbles: true })); }, q); await h.page.waitForTimeout(400); };
  const hits = () => h.page.evaluate(() => document.querySelectorAll('#plist [data-pick]').length);
  await search('press'); const plain = await hits();
  for (const q of ['\u200bpress\ufeff', 'pre\u200bss', '\u202epress\u202c', 'pre\u200dss']) { await search(q); check('search finds the same lifts with hidden characters ' + JSON.stringify(q), plain > 0 && await hits() === plain, { plain, got: await hits() }); }
  const add = async q => { const n = S.writes.length; await search(q);
    await h.page.evaluate(() => { document.querySelector('[data-act=pnew]').click(); document.querySelector('[data-mc="0"]').click(); document.querySelector('[data-act=pcustomok]').click(); }); await h.page.waitForTimeout(1000);
    const w = S.writes.slice(n).flat().find(w => /^Library!A/.test(w.range)); await h.ev('closePicker()'); return w ? w.values[0][0] : null; };
  check('an invisible name is not saved', await add('\u200b') === null);
  check('a right-to-left override is taken out of the name', await add('\u202eCable twist') === 'Cable twist');
  const long = await add('Press '.repeat(2000)); check('a pasted essay is cut to 80 letters', !!long && long.length <= 80, long && long.length);
  check('a normal new name is saved as typed', await add('Zercher good morning 💪🏽') === 'Zercher good morning 💪🏽');
  check('no errors', !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
  await names();
})();
