// BS91-BS93 (17 Dec brainstorm, code-confirmed): credit migration per device, two devices on one row, UTC date keys.
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ now: '2026-12-14T09:00:00', hash: '#train' }); await h.page.waitForTimeout(400);
  const mig = async (mark, ah) => h.ev(`(async () => { const sid = settings.sheetId; ls.set("gl.migCred2", {}); ls.set("gl.eq5cols", { [sid]: 1 });
    D.lib.forEach(v => { if (v) for (let k = 33; k <= 37; k++) v[k] = ""; }); if (${ah}) D.lib.find(v => v && v[0] && catMatch(v[0]))[33] = "1";
    const r0 = D.lib.findIndex(v => v && v[0] && catMatch(v[0])); if (r0 >= 0) { const v = D.lib[r0]; for (let k = 1; k <= 19; k++) v[k] = "0"; }
    const got = []; getRanges = async () => [[[${JSON.stringify(mark)}]]]; enqueue = async d => { got.push(...d.map(z => z.range)); return true; };
    await migCred(); await new Promise(r => setTimeout(r, 50)); return { done: !!ls.get("gl.migCred2", {})[sid], got, hadRow: r0 >= 0 }; })()`);
  let m = await mig('credits v2', false);
  check('BS91: the sheet mark says done: nothing is written, this device marks it done', m.done && m.got.length === 0, m);
  m = await mig('', true);
  check('BS91: no mark but EQ5 credits already in the sheet: only the mark is written, no credit is reset', m.done && m.got.length === 1 && m.got[0] === 'Library!AL3', m);
  m = await mig('', false);
  check('BS91: a sheet never migrated: credits are written once, with the mark', m.hadRow && m.got.includes('Library!AL3') && m.got.some(r => /^Library!B\d+:T\d+$/.test(r)), m.got.slice(0, 4));
  const g = await h.ev(`(async () => { const x = dayRows(week, day)[0]; x.s.forEach(z => { z.reps = ""; z.rir = ""; }); const v = D.log[x.r - 5]; for (let k = 8; k <= 17; k++) v[k] = "";
    ls.set(AUTH, { token: "t", exp: Date.now() + 1e8 }); getRanges = async () => [[["100", "10", "2"]], [["100"]]];
    x.s[0] = { reps: "8", rir: "1", load: "100", part: "", side: "", v: "" };
    const merged = await mergeRemote(x); return { merged, s0: x.s[0].reps + "/" + x.s[0].rir, s1: x.s[1].reps + "/" + x.s[1].rir }; })()`);
  check('BS92: the other device saved set 1 (10 reps); this device saved 8 reps in the same slot: both kept, mine moves to set 2', g.merged && g.s0 === '10/2' && g.s1 === '8/1', g);
  const g2 = await h.ev(`(async () => { const x = dayRows(week, day)[1]; x.s.forEach(z => { z.reps = ""; z.rir = ""; }); const v = D.log[x.r - 5]; for (let k = 8; k <= 17; k++) v[k] = "8";
    getRanges = async () => [[["100", "9", "2"]], [["100"]]]; x.s[0] = { reps: "7", rir: "0", load: "100", part: "", side: "", v: "" };
    return { merged: await mergeRemote(x), s0: x.s[0].reps }; })()`);
  check('BS92: a set this device already knew is not taken back (an edit on this device wins)', !g2.merged && g2.s0 === '7', g2);
  const h3 = await open({ now: '2026-12-14T09:00:00', hash: '#train', mode: 'hang' }); await h3.page.waitForTimeout(400);   // own page: BS91 above stubs enqueue; hang = weak signal, writes do not reach the sheet yet
  const g3 = await h3.ev(`(async () => { const x = dayRows(week, day)[2]; x.s.forEach(z => { z.reps = ""; z.rir = ""; }); const v = D.log[x.r - 5]; for (let k = 8; k <= 17; k++) v[k] = "";
    ls.set(AUTH, { token: "t", exp: Date.now() + 1e8 }); x.s[0] = { reps: "10", rir: "2", load: "100", part: "", side: "", v: "" }; cacheLog(x);
    getRanges = async () => [[["100", "10", "2"]], [["100"]]];   // the sheet still holds set 1
    x.s[0] = { reps: "", rir: "", load: "100", part: "", side: "", v: "" }; writeLog(x, "sets"); await new Promise(r => setTimeout(r, 100));
    x.s[1] = { reps: "9", rir: "1", load: "100", part: "", side: "", v: "" }; writeLog(x, "sets"); await new Promise(r => setTimeout(r, 300));
    return { s0: x.s[0].reps, s1: x.s[1].reps, cached: D.log[x.r - 5][8] }; })()`);
  check('no errors on the weak-signal page', !h3.errs.length, h3.errs.slice(0, 3)); await h3.browser.close();
  check('BS92: a set cleared on this phone while its write is still waiting does not come back when the next set is saved', g3.s0 === '' && g3.cached === '' && g3.s1 === '9', g3);
  const src = await h.ev(`[saveTapeLocal.toString(), (typeof uploadPhoto === "function" ? uploadPhoto.toString() : "")].join("\\n")`);
  check('BS93: tape measurements use the local day, not the UTC day', /isoDay\((new Date\(\)|today0\(\))\)/.test(src) && !/toISOString\(\)\.slice\(0, 10\)/.test(src), '');
  const all = ['app.js', 'setup.js', 'plan.js', 'cardio.js', 'me.js', 'progress.js', 'tap-sheets.js'].map(f => require('fs').readFileSync(require('path').join(__dirname, '../../..', f), 'utf8')).join('\n');
  check('BS93: no date key in the app comes from new Date().toISOString()', !/new Date\(\)\.toISOString\(\)\.slice\(0, 10\)/.test(all), '');
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
