/* T38, T37, T42 on "Plan save" and "Plan import": Google writes the plan but the answer is lost, broken, or a 429/500.
   The person saves again. The sheet must end the same as one clean save (no shifted or doubled Library rows), and a failed
   save must leave the phone's plan as it was. */
const { open, check } = require('../lib.js');
const { OWN_PLAN } = require('../friends.js');
const RUN = fail => `(async () => { const real = api, sheet = {}; let n = 0;
  api = async (m, p, b) => { if (m === "GET" && /Log!A5:R700/.test(decodeURIComponent(p))) return { valueRanges: [{}] }; if (m === "GET") throw { code: "offline" };
    for (const d of (b && b.data) || []) sheet[d.range] = JSON.stringify(d.values);
    if (n++ === 0 && ${JSON.stringify(fail)}) { const f = ${JSON.stringify(fail)}; if (f === "lost") throw { code: "offline" }; if (f === "broken") throw new SyntaxError("Unexpected end of JSON input"); throw { code: "http", status: +f, msg: "HTTP " + f }; }
    return {}; };
  const pd = settings.planDays, out = [], la = loadAll; loadAll = async () => {};   // the read-back after a save is not part of this check
  for (let k = 0; k < 2; k++) { try { await writePlan(${JSON.stringify(OWN_PLAN)}); out.push("ok"); } catch (e) { out.push(e.code || e.name); if (k === 0) out.push("days " + (settings.planDays === pd)); } }
  api = real; loadAll = la; return JSON.stringify({ out, sheet }); })()`;
(async () => {
  const h0 = await open({ hash: '#plan', token: true });
  const clean = JSON.parse(await h0.ev(RUN(null).replace('for (let k = 0; k < 2; k++)', 'for (let k = 0; k < 1; k++)')));
  await h0.browser.close();
  for (const f of ['lost', 'broken', '429', '500']) {
    const h = await open({ hash: '#plan', token: true });
    const r = JSON.parse(await h.ev(RUN(f)));
    delete r.sheet['Program!A3']; delete clean.sheet['Program!A3'];   // the time of the save
    const same = JSON.stringify(Object.keys(r.sheet).sort().map(k => [k, r.sheet[k]])) === JSON.stringify(Object.keys(clean.sheet).sort().map(k => [k, clean.sheet[k]]));
    check(`plan save, ${f} answer then saved again: the sheet ends the same as one clean save`, r.out[r.out.length - 1] === 'ok' && same, r.out);
    check(`plan save, ${f} answer: the failed save leaves the phone's plan days as they were`, r.out.includes('days true'), r.out);
    check(`plan save, ${f}: no page error`, !h.errs.length, h.errs.slice(0, 2));
    await h.browser.close();
  }
})();
