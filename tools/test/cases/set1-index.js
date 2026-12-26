// Log column V (set-1 index) must use the load of set 1, not the row's load: bench 120, 140, 160 gave 186.7 and "+14.3%".
const { open, check, logSet } = require('../lib.js'); const FS = require('../fakesheet.js');
const fs = require('fs'), path = require('path');
const T = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', '..', 'template.json'))).sheets.find(s => s.properties.title === 'Log');
const F = {}; T.data.forEach(b => { const f = (b.rowData[0].values || [])[21 - (b.startColumn || 0)]?.userEnteredValue?.formulaValue; if (f) F[b.startRow + 1] = f; });
// a small reader for this one formula: IF, OR, AND, ROUND, N, =, <> and arithmetic
const calc = (f, r, c) => Function('IF', 'OR', 'AND', 'ROUND', 'N', 'c', 'return ' + f.slice(1).replace(/\$([A-Z]+)(\d+)/g, (_, k, n) => { if (+n !== r) throw new Error(`row ${n} in row ${r}`); return `c.${k}`; }).replace(/<>/g, '!==').replace(/(?<![!=])=(?!=)/g, '===')
)((a, b, d) => a ? b : d, (...a) => a.some(Boolean), (...a) => a.every(Boolean), (v, d) => Math.round(v * 10 ** d) / 10 ** d, v => +v || 0, { H: '', I: '', J: '', AD: '', ...c });
const all = (f, r, n) => {
  check(`${n}: 120 x 1 @ RIR 4, then 140 and 160 = 140, not 186.7`, calc(f, r, { H: 160, AD: 120, I: 1, J: 4 }) === 140, calc(f, r, { H: 160, AD: 120, I: 1, J: 4 }));
  check(`${n}: same load on every set does not change (60 x 8 @ 2 = 80)`, calc(f, r, { H: 60, AD: 60, I: 8, J: 2 }) === 80);
  check(`${n}: an old row with no per-set load keeps the row's load`, calc(f, r, { H: 60, I: 8, J: 2 }) === 80);
  check(`${n}: an empty row stays empty`, calc(f, r, {}) === '' && calc(f, r, { H: 60 }) === '');
  check(`${n}: bodyweight (0) stays 0`, calc(f, r, { H: 0, AD: 0, I: 8, J: 2 }) === 0);
  // PR 468: 0 in a set's own cell = no kg load on this exercise, and H can hold a pin number (12)
  check(`${n}: set 1 with no load after a swap (0, box says 12) shows nothing`, calc(f, r, { H: 12, AD: 0, I: 8, J: 2 }) === '', calc(f, r, { H: 12, AD: 0, I: 8, J: 2 }));
  check(`${n}: bodyweight on an old row with no per-set load stays 0`, calc(f, r, { H: 0, I: 8, J: 2 }) === 0);
};
const until = async (f, ms = 12000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await new Promise(r => setTimeout(r, 200)); } return false; };
const isV = d => d.some(w => w.range === 'Log!V5:W700'), OLD = r => `=IF(OR($H${r}="",$I${r}=""),"",ROUND($H${r}*(1+($I${r}+N($J${r}))/30),1))`;
// a sheet made from an older template (every version so far has the OLD formula in V), with logged rows; the fake sheet keeps formulas as text
const oldSheet = () => { const D = JSON.parse(JSON.stringify(require('../seed.json'))), S = FS.make(D); for (let r = 5; r <= 700; r++) { S.set('Log', r, 47, (S.get('Log', r) || [])[47] || ''); S.set('Log', r, 21, OLD(r)); }
  S.set('Log', 5, 7, '160'); S.set('Log', 5, 8, '1'); S.set('Log', 5, 29, '120'); S.set('Log', 6, 7, '60'); S.set('Log', 6, 8, '8'); return S; };
const rest = S => JSON.stringify(S.tabs.Log.rows.slice(1).map(r => (r || []).slice(0, 48).map((v, c) => c === 21 || c === 22 ? '' : v)));   // all but V and W (both are rewritten)
const live = async (S, o = {}) => open({ now: '2026-12-21T09:00:00', hash: '#train', token: true, google: S.handler, mut: D => { D.s1 = false; }, ...o, ls: { 'gl.migVW': {}, ...o.ls } });
const flag = h => h.ev(`!!ls.get("gl.migVW", {})[settings.sheetId]`);
(async () => {
  { const S = oldSheet(), was = rest(S), h = await live(S); await until(() => flag(h));
    const V = Array.from({ length: 696 }, (_, k) => S.get('Log', k + 5)[21]);
    check('older sheet: all 696 V cells get the new formula', V.every((f, k) => /AD/.test(f) && f.includes('$H' + (k + 5) + ',')), V[0]);
    check('older sheet: no other Log cell changes', rest(S) === was);
    check('older sheet: one write', S.writes.filter(isV).length === 1, S.writes.filter(isV).length);
    await h.ev('refresh(true)'); await h.page.waitForTimeout(1200); check('run again: no second write', S.writes.filter(isV).length === 1);
    await h.ev('ls.del("gl.migVW"); refresh(true)'); await until(() => flag(h)); check('a second phone writes the same formulas again: same sheet', S.writes.filter(isV).length === 2 && rest(S) === was && S.get('Log', 700)[21] === V[695]);
    check('older sheet: no errors', !h.errs.length, h.errs); await h.browser.close(); }
  { // the signal goes before the rewrite, a set is logged with no signal, then it comes back
    const S = oldSheet(), h = await live(S, { ls: { 'gl.migVW': { off: 1 } } }); await until(() => S.reads.some(r => r.includes('Log!A5:AV700'))); await until(() => flag(h));
    S.writes.length = 0; for (let r = 5; r <= 700; r++) S.set('Log', r, 21, OLD(r));
    S.mode = 'offline'; await h.ev('ls.del("gl.migVW"); migVW(); migVW();'); await h.page.waitForTimeout(500); await h.ev('migVW()'); await h.page.waitForTimeout(500);
    check('no signal: the rewrite does not wait in the queue in front of a set', !(await h.ev('JSON.stringify(queue)')).includes('V5:W700')); check('no signal: not marked as done', !(await flag(h)));
    const ci = await h.ev(`+document.querySelector(".card[data-i]").dataset.i`), r = await h.ev(`rows[${ci}].r`); await logSet(h, ci, 0, 9, 2, 50); await h.page.waitForTimeout(500);
    S.mode = 'ok'; await h.ev('flush()'); await until(async () => !(await h.ev('queue.length'))); await h.ev('refresh(true)'); await until(() => flag(h));
    check('signal back: the formulas and the set logged meanwhile are both in the sheet', /AD/.test(S.get('Log', 700)[21]) && S.get('Log', r)[8] === '9' && S.get('Log', r)[7] === '50', S.get('Log', r).slice(7, 10)); await h.browser.close(); }
  { // Google got the write but the answer was lost
    const S = oldSheet(), h = await live(S, { hash: '#today' }); await until(() => flag(h)); S.mode = 'elevator'; await h.ev('ls.del("gl.migVW"); migVW();'); await h.page.waitForTimeout(800); const f0 = await flag(h);
    S.mode = 'ok'; await h.ev('flush()'); await h.ev('migVW()'); await until(() => flag(h)); check('lost answer: sent again, same formulas, then done', !f0 && await flag(h) && /AD/.test(S.get('Log', 5)[21]) && !(await h.ev('queue.length'))); await h.browser.close(); }
  { // Monday after a week with no Sunday decision: the auto review must not save a decision made from the old index
    const S = oldSheet(), c = k => [...k].reduce((a, x) => a * 26 + x.charCodeAt(0) - 64, 0) - 1, put = v => ['BB', 'BG', 'BL'].forEach(k => S.set('Weekly Review', 10, c(k), v)); S.set('Weekly Review', 10, 0, '3'); put('CUT'); const dec = [];
    S.tabs.Log.rows.forEach((r, i) => { if (i && r && r[0] === '3' && r[26]) { S.set('Log', 4 + i, 7, '100'); S.set('Log', 4 + i, 8, '5'); } });
    const google = (rt, u) => { const n = S.writes.length, x = S.handler(rt, u); S.writes.slice(n).flat().forEach(d => { if (d.range === 'Log!V5:W700') put('ADD'); if (/^'Weekly Review'!(BC|BH|BM)10/.test(d.range)) dec.push(d.values[0][0]); }); return x; };   // the sheet works the suggestion out again after the rewrite
    const h = await open({ now: '2027-01-04T05:00:00', hash: '#today', token: true, google, mut: D => { D.s1 = false; }, ls: { 'gl.migVW': {} } }); await until(() => dec.length); await h.page.waitForTimeout(500);
    check('Monday auto review: one week on a load is no evidence, so HOLD, never the CUT of the old index', dec.length > 0 && dec.every(v => v === 'HOLD'), dec); check('Monday auto review: no errors', !h.errs.length, h.errs); await h.browser.close(); }
  { // protected columns: Google refuses the rewrite; sets still save and the Monday review is not stopped
    const S = oldSheet(), google = (rt, u) => /Log!V5:W700/.test(rt.request().postData() || '') ? rt.fulfill({ status: 400, contentType: 'application/json', body: '{"error":{"message":"You are trying to edit a protected cell or object."}}' }) : S.handler(rt, u);
    const h = await live(S, { google }); await until(() => h.ev('!!D.s1')); const ci = await h.ev(`+document.querySelector(".card[data-i]").dataset.i`), r = await h.ev(`rows[${ci}].r`); await logSet(h, ci, 0, 9, 2, 50); await until(async () => S.get('Log', r)[8] === '9' && await h.ev('!queue.length'));   // the sheet has the set a moment before the app reads the answer
    check('refused rewrite: a set still saves, the review is free to run, not marked as done', S.get('Log', r)[8] === '9' && await h.ev('D.s1 === true && !queue.length') && !(await flag(h)) && /ROUND\(\$H5\*/.test(S.get('Log', 5)[21])); await h.browser.close(); }
  { // a coach who looks at another person's sheet, or practice mode: enqueue answers "done" without a write
    const h = await open({ now: '2026-12-21T09:00:00', hash: '#today' });
    const v = await h.ev(`(() => { ls.del("gl.migVW"); ls.set("gl.cview", { id: "x", name: "x" }); migVW(); const a = queue.length; ls.del("gl.cview"); PRACTICE = true; migVW(); const b = !!ls.get("gl.migVW"); PRACTICE = false; return [a, b]; })()`); await h.page.waitForTimeout(300);
    const NB = await h.ev(`(() => { const r = (v, n) => ["1", "D1", "Bench", ...Array(17).fill(""), n, v, "3"]; const z = r("186.7", "0.14"); z[22] = "2"; return [nbSame([r("140", "0.2")], [z]), nbSame([r("140", "0.2")], [["1", "D1", "Row", ...r("140", "0.2").slice(3)]])]; })()`); check('next block: a copy that differs only in the calculated U, V and W is the same block', NB[0] === true && NB[1] === false, NB);
    check('coach view and practice: not marked as done', !v[0] && !v[1] && !(await flag(h)), v); await h.browser.close(); }
  { // a missed rep: 0 reps at 0 in reserve is not a hard set (it was 1), on the phone and in the sheet formula; a set with reps still is
    const h = await open({ now: '2026-12-21T09:00:00', hash: '#today' }); const X = (s, flag = '') => ({ flag, s: s.map(([reps, rir, v]) => ({ reps, rir, v: v || '' })) });
    const miss = X([['1', '4'], ['1', '1'], ['0', '0']]), got = await h.ev(`[${[miss, X([['0', '0']]), X([['8', '0'], ['8', '3'], ['8', '4']]), X([['0', '0']], 'G'), X([['0', '', 'str']])].map(x => `hardLocal(${JSON.stringify(x)})`).join(',')}]`);
    check('missed rep: hard sets on the phone (120 x 1, 140 x 1, 160 x 0 = 1, not 2)', JSON.stringify(got) === '[1,0,2,0,0]', got);
    const f = await h.ev('HARDW(403)'), part = f.match(/AND\([^)]*\)[^)]*\)/g) || []; const T7 = JSON.stringify(T);
    check('missed rep: every set in the formula asks for more than 0 reps', ['I', 'K', 'M', 'O', 'Q'].every(c => f.includes(`$${c}403<>"",$${c}403<>0,`)), part.length);
    check('missed rep: the template has the same formula in every row', (await Promise.all([5, 6, 399, 700].map(r => h.ev(`HARDW(${r})`)))).every(g => T7.includes(JSON.stringify(g).slice(1, -1)))); await h.browser.close(); }
  all(F[5], 5, 'template row 5'); const bad = Object.keys(F).filter(r => calc(F[r], +r, { H: 160, AD: 120, I: 1, J: 4 }) !== 140);
  check('template: all 696 Log rows (5 to 700) use set 1', Object.keys(F).length === 696 && !bad.length, bad.length);
  const h = await open({ now: '2026-12-21T09:00:00', hash: '#today' });
  const m = await h.ev(`(async () => { ls.del("gl.migVW"); const a0 = api, r0 = refresh, sent = []; let ok = false; refresh = async () => {}; api = async (me, p, b) => { sent.push(b.data); if (!ok) throw { code: "offline" }; return {}; };
    try { await migVW(); const n1 = sent.length; ok = true; await Promise.all([migVW(), migVW()]); await migVW(); return { n1, n: sent.length, range: sent[0][0].range, len: sent[0][0].values.length, first: sent[0][0].values[0][0], last: sent[0][0].values[695][0], one: sent.every(d => d.length === 1) }; } finally { api = a0; refresh = r0; } })()`);
  check('an existing sheet gets the formula in V5:W700 only', !!m && m.range === 'Log!V5:W700' && m.len === 696 && m.one, m);
  check('a failed write is tried again, then it runs once per sheet', !!m && m.n1 === 1 && m.n === 2, m);
  if (m) { all(m.first, 5, 'existing sheet row 5'); check('existing sheet: the last row points at row 700', calc(m.last, 700, { H: 160, AD: 120, I: 1, J: 4 }) === 140); }
  check('no errors', !h.errs.length, h.errs); await h.browser.close();
})();
