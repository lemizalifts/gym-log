/* A fake Google Sheet for the year run. Every tab is a grid from A1, so any range the app reads or writes works,
   new tabs included (Next block, Block N copies, App settings, Cardio, Gyms). It starts from the phone copy (D),
   answers the Sheets reads, applies the writes, and counts requests it does not know (S.unknown). */
const colN = s => [...s].reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0) - 1;
const ORG = { Log: ["log", 5], Program: ["prog", 5], Daily: ["daily", 6], Targets: ["targets", 1], "Weekly Review": ["review", 7], Machines: ["mach", 2], Library: ["lib", 5], Tape: ["tape", 5] };
const parse = rg => {
  const m = String(rg).match(/^(?:'((?:[^']|'')+)'|([^'!]+))!([A-Z]+)(\d+)?(?::([A-Z]+)(\d+)?)?$/); if (!m) return null;
  return { tab: (m[1] || m[2]).replace(/''/g, "'"), c0: colN(m[3]), r0: +(m[4] || 1) - 1, c1: m[5] ? colN(m[5]) : null, r1: m[6] ? +m[6] - 1 : null };
};
exports.fakeSheet = async h => {
  const S = { tabs: {}, ids: {}, unknown: [], writes: 0, reads: 0, nextId: 50 };
  const tab = t => S.tabs[t] || (S.ids[t] = S.nextId++, S.tabs[t] = []);
  const D = JSON.parse(await h.ev("JSON.stringify(D)"));
  for (const [t, [k, org]] of Object.entries(ORG)) { const g = tab(t); (D[k] || []).forEach((r, i) => { g[org - 1 + i] = (r || []).map(c => String(c ?? "")); }); }
  if (D.rvHead) D.rvHead.forEach((r, i) => { tab("Weekly Review")[2 + i] = (r || []).map(c => String(c ?? "")); });
  tab("Log")[3] = tab("Log")[3] || []; const hd = tab("Log")[3]; hd[2] = hd[2] || "Exercise"; hd[7] = hd[7] || "Load"; hd[26] = hd[26] || "Plain name";
  const read = rg => { const p = parse(rg); if (!p || !S.tabs[p.tab]) return null; const g = S.tabs[p.tab], r1 = p.r1 == null ? g.length - 1 : p.r1, out = [];
    for (let r = p.r0; r <= Math.min(r1, g.length - 1); r++) { const row = (g[r] || []).slice(p.c0, p.c1 == null ? undefined : p.c1 + 1).map(c => c ?? ""); while (row.length && row[row.length - 1] === "") row.pop(); out.push(row); }
    while (out.length && !out[out.length - 1].length) out.pop(); return out; };
  const write = (rg, values) => { const p = parse(rg); if (!p) return S.unknown.push("range " + rg); const g = tab(p.tab);
    (values || []).forEach((row, i) => { const r = p.r0 + i; g[r] = g[r] || []; (row || []).forEach((c, j) => { while (g[r].length < p.c0 + j) g[r].push(""); g[r][p.c0 + j] = c == null ? "" : String(c).replace(/^'/, ""); }); }); S.writes++; };   // a leading ' only marks text in Google Sheets; it is never read back
  const clear = rg => { const p = parse(rg); if (!p || !S.tabs[p.tab]) return; const g = S.tabs[p.tab], r1 = p.r1 == null ? g.length - 1 : p.r1;
    for (let r = p.r0; r <= Math.min(r1, g.length - 1); r++) if (g[r]) for (let c = p.c0; c <= (p.c1 == null ? g[r].length - 1 : p.c1); c++) if (c < g[r].length) g[r][c] = ""; };
  await h.page.route(/sheets\.googleapis\.com/, async route => {
    const rq = route.request(), u = new URL(rq.url()), ok = b => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(b) });
    const path = decodeURIComponent(u.pathname.replace(/^\/v4\/spreadsheets\/[^/:]+/, ""));
    if (S.fail) return route.abort();
    if (rq.method() === "GET") { S.reads++;
      if (/^\/values:batchGet/.test(path)) return ok({ valueRanges: u.searchParams.getAll("ranges").map(r => { const v = read(r); if (v == null) return {}; return { values: v }; }) });
      if (/^\/values\//.test(path)) { const v = read(path.slice(8)); return v == null ? route.fulfill({ status: 400, contentType: "application/json", body: '{"error":{"message":"Unable to parse range"}}' }) : ok({ values: v }); }
      return ok({ sheets: Object.keys(S.tabs).map(t => ({ properties: { sheetId: S.ids[t], title: t, gridProperties: { rowCount: 2000, columnCount: 80 } } })) });
    }
    let body = {}; try { body = JSON.parse(rq.postData() || "{}"); } catch (_) {}
    if (/^\/values:batchUpdate/.test(path)) { (body.data || []).forEach(d => write(d.range, d.values)); return ok({}); }
    if (/^\/values:batchClear/.test(path)) { (body.ranges || []).forEach(clear); return ok({}); }
    if (/^\/values\/.+:clear$/.test(path)) { clear(path.slice(8, -6)); return ok({}); }
    if (/^\/values\/.+:append$/.test(path)) { const p = parse(path.slice(8, -7)); if (p) { const g = tab(p.tab); let r = g.length; while (r > 0 && !(g[r - 1] || []).some(c => c !== "" && c != null)) r--; (body.values || []).forEach((row, i) => { g[r + i] = []; row.forEach((c, j) => { while (g[r + i].length < p.c0 + j) g[r + i].push(""); g[r + i][p.c0 + j] = String(c ?? "").replace(/^'/, ""); }); }); S.writes++; } return ok({ updates: {} }); }
    if (/^\/values\//.test(path) && rq.method() === "PUT") { write(path.slice(8), body.values); return ok({}); }
    if (/^:batchUpdate$/.test(path)) { const replies = [];
      for (const r of body.requests || []) {
        if (r.duplicateSheet) { const src = Object.keys(S.ids).find(t => S.ids[t] === r.duplicateSheet.sourceSheetId); S.tabs[r.duplicateSheet.newSheetName] = JSON.parse(JSON.stringify(S.tabs[src] || [])); S.ids[r.duplicateSheet.newSheetName] = r.duplicateSheet.newSheetId || S.nextId++; replies.push({ duplicateSheet: { properties: { sheetId: S.ids[r.duplicateSheet.newSheetName], title: r.duplicateSheet.newSheetName } } }); }
        else if (r.addSheet) { const t = r.addSheet.properties.title; tab(t); if (r.addSheet.properties.sheetId) S.ids[t] = r.addSheet.properties.sheetId; replies.push({ addSheet: { properties: { sheetId: S.ids[t], title: t } } }); }
        else if (r.deleteSheet) { const t = Object.keys(S.ids).find(t => S.ids[t] === r.deleteSheet.sheetId); delete S.tabs[t]; delete S.ids[t]; replies.push({}); }
        else { const k = Object.keys(r)[0]; if (!["copyPaste", "appendDimension", "updateSheetProperties", "repeatCell", "updateDimensionProperties", "setDataValidation", "addConditionalFormatRule", "updateCells", "updateBorders", "mergeCells", "addProtectedRange", "insertDimension", "setBasicFilter", "autoResizeDimensions"].includes(k)) S.unknown.push("request " + k); replies.push({}); }
      }
      return ok({ replies }); }
    S.unknown.push(rq.method() + " " + path.slice(0, 60)); return ok({});
  });
  S.read = read; S.write = write;
  return S;
};
