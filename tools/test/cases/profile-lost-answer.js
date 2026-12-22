/* T37, T38, T42 on "Profile save" (Me settings to the App settings tab): the first save gets a lost, broken, 429 or 500
   answer, both when the tab is first made and when rows are written. The setting must stay on the phone and reach the sheet
   on the next try (next change or next start), with no second App settings tab. */
const { open, check } = require('../lib.js');
const RUN = (fail, step) => `(async () => { const real = api, sheet = {}; let tab = false, tabs = 0, n = 0;
  const bad = () => { const f = ${JSON.stringify(fail)}; if (f === "lost") throw { code: "offline" }; if (f === "broken") throw new SyntaxError("Unexpected end of JSON input"); throw { code: "http", status: +f, msg: "HTTP " + f }; };
  const wrote = ${JSON.stringify(fail)} === "lost" || ${JSON.stringify(fail)} === "broken";   // lost or broken answer: Google did it
  api = async (m, p, b) => {
    if (m === "GET") { if (!tab) throw { code: "http", status: 400, msg: "Unable to parse range" }; return { valueRanges: [{ values: Object.entries(sheet).filter(([r]) => /A\\d/.test(r)).flatMap(([, v]) => JSON.parse(v)).slice(1) }, { values: [] }] }; }
    if (/addSheet/.test(JSON.stringify(b || {}))) { if (tab) throw { code: "http", status: 400, msg: "A sheet with the name already exists" }; if ("${step}" === "tab" && n++ === 0) { if (wrote) { tab = true; tabs++; } bad(); } tab = true; tabs++; return {}; }
    if (/values:batchUpdate/.test(p)) { if ("${step}" === "rows" && n++ === 0) { if (wrote) for (const d of b.data) sheet[d.range] = JSON.stringify(d.values); bad(); } for (const d of b.data) sheet[d.range] = JSON.stringify(d.values); return {}; }
    return {}; };
  setTab = null; settings.name = "Robin Test"; saveSettings(); await setSync(); await new Promise(r => setTimeout(r, 300)); await flush().catch(() => {});
  const kept = ls.get("gl.settings", {}).name;
  await loadSettingsTab(); await new Promise(r => setTimeout(r, 300)); await flush().catch(() => {}); await new Promise(r => setTimeout(r, 300)); await flush().catch(() => {});
  const rows = Object.values(sheet).flatMap(v => JSON.parse(v)); api = real;
  return JSON.stringify({ kept, tabs, onSheet: rows.some(r => r[0] === "name" && /Robin Test/.test(r[1])) }); })()`;
(async () => {
  for (const step of ['tab', 'rows']) for (const f of ['lost', 'broken', '429', '500']) {
    const h = await open({ hash: '#me', mode: 'ok', token: true });
    const r = JSON.parse(await h.ev(RUN(f, step)));
    check(`profile save, ${f} answer when ${step === 'tab' ? 'the App settings tab is made' : 'rows are written'}: kept on the phone, on the sheet after the next start, one tab`, r.kept === 'Robin Test' && r.onSheet && r.tabs === 1, r);
    check(`profile save, ${f} (${step}): no page error`, !h.errs.length, h.errs.slice(0, 2));
    await h.browser.close();
  }
})();
