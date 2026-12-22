/* T37, T38, T42 on "Plan or data import" (workout history from a file): Google adds the rows but the answer is lost or
   broken, or a proxy turns it into 429/500. The person imports the same file again. History must end with each set once. */
const { open, check } = require('../lib.js');
const ROWS = [['2026-11-02', '18:00', 'Strong', 'Push', 'Bench Press', '1', '', '80', '8', '', '', '', '', '', ''],
  ['2026-11-02', '18:00', 'Strong', 'Push', 'Bench Press', '2', '', '80', '7', '', '', '', '', '', ''],
  ['2026-11-04', '18:10', 'Strong', 'Legs', 'Squat', '1', '', '100', '5', '', '', '', '', '', '']];
const RUN = fail => `(async () => { const real = api, hist = []; let tab = false, n = 0;
  api = async (m, p, b) => {
    if (m === "GET" && /fields=sheets/.test(p)) return { sheets: tab ? [{ properties: { title: "History" } }] : [] };
    if (m === "GET") return { valueRanges: [{ values: hist.map(r => r.slice(0, 6)) }] };
    if (/addSheet/.test(JSON.stringify(b || {}))) { tab = true; return {}; }
    if (/:append/.test(p)) { const f = ${JSON.stringify(fail)}; const first = n++ === 0;
      if (first && (f === "429" || f === "500")) throw { code: "http", status: +f, msg: "HTTP " + f };   // refused: nothing added
      hist.push(...b.values.map(r => r.slice()));
      if (first && f === "lost") throw { code: "offline" }; if (first && f === "broken") throw new SyntaxError("Unexpected end of JSON input"); }
    return {}; };
  impApi = null; impApiLoad.p = null; await impApiLoad();   // import.js reads this api
  const out = [];
  for (let k = 0; k < 2; k++) { try { out.push(await __imp("saveHistory")(${JSON.stringify(ROWS)}.map(r => r.slice()), "Strong", () => {})); } catch (e) { out.push("err " + (e.code || e.name)); } }
  api = real; return JSON.stringify({ out, n: hist.length }); })()`;
(async () => {
  for (const f of ['lost', 'broken', '429', '500']) {
    const h = await open({ hash: '#me', token: true });
    const r = JSON.parse(await h.ev(RUN(f)));
    check(`history import, ${f} answer then the same file again: each set is in History once`, r.n === ROWS.length, r);
    check(`history import, ${f}: no page error`, !h.errs.length, h.errs.slice(0, 2));
    await h.browser.close();
  }
})();
