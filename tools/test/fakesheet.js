/* A fake Google Sheet for tests that need the sheet to answer: reads come from a model in Node, writes change it, and the
   test can change the sheet by hand between steps (sort a tab, delete rows, rename or delete a tab, type junk), as a
   person on a PC would. Pass sheet.handler as open({ google }) and token: true.
   sheet.tabs[name] = { r0: first row number, rows: [[cell, ...], ...] }; sheet.get(tab, row) / sheet.set(tab, row, col, v);
   sheet.mode: "ok", "offline" (every Google request fails), "status:NNN" (every Sheets request answers NNN),
   "html" (a Wi-Fi login page answers 200 with HTML), "empty" (200 with no body), "elevator" (writes reach the sheet but the answer is lost). sheet.onAppend runs just before a row is appended, sheet.onWrite just before cells are written. sheet.calc(formula) gives the shown value of a formula cell ("" without it). sheet.reads / sheet.writes record traffic. */
const fs = require("fs"), path = require("path");
const colIdx = c => [...c].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
const LOGH = (() => { const s = fs.readFileSync(path.join(__dirname, "..", "..", "SHEET.md"), "utf8").split("## Log")[1].split("\n## ")[0];
  return [...s.matchAll(/^\| ([A-Z]+) \| (.*?) \|/gm)].map(m => m[2]); })();
exports.make = (D) => {
  const tabs = {}, put = (name, r0, rows) => tabs[name] = { r0, rows: JSON.parse(JSON.stringify(rows || [])) };
  put("Machines", 2, D.mach); put("Log", 4, [LOGH, ...D.log]); put("Program", 5, D.prog); put("Targets", 1, D.targets); put("Daily", 6, D.daily);
  put("Weekly Review", 3, [...(D.rvHead || []), ...(D.review || [])]); put("Library", 5, D.lib); put("Tape", 5, D.tape); put("Cardio", 2, D.cardio || []);
  put("App settings", 1, []); put("Gyms", 1, []); put("Feedback", 1, [["Date", "Version", "Where", "Kind", "Note"]]);
  const S = { tabs, mode: "ok", reads: [], writes: [], cols: {}, modified: "2026-12-21T08:00:00.000Z" };   // cols: { tab: number of columns }, 80 when not set
  S.get = (tab, r) => { const t = tabs[tab]; return t ? (t.rows[r - t.r0] || []) : null; };
  S.set = (tab, r, c, v) => { const t = tabs[tab]; while (t.rows.length <= r - t.r0) t.rows.push([]); const row = t.rows[r - t.r0] || (t.rows[r - t.r0] = []); while (row.length <= c) row.push(""); row[c] = v; };
  const parse = rg => { const m = /^(?:'((?:[^']|'')+)'|([^!]+))!([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/.exec(rg); if (!m) return null;
    return { tab: (m[1] || m[2]).replace(/''/g, "'"), c0: colIdx(m[3]), r0: +m[4], c1: m[5] ? colIdx(m[5]) : colIdx(m[3]), r1: m[6] ? +m[6] : +m[4] }; };
  const shown = v => { v = v == null ? "" : String(v); return v[0] === "=" ? (S.calc ? String(S.calc(v)) : "") : v[0] === "'" ? v.slice(1) : v; };
  const read = (rg, raw) => { const p = parse(rg); if (!p || !tabs[p.tab]) throw rg; const out = [];
    for (let r = p.r0; r <= p.r1; r++) { const row = (S.get(p.tab, r) || []).slice(p.c0, p.c1 + 1).map(raw ? v => v == null ? "" : String(v) : shown); while (row.length && row[row.length - 1] === "") row.pop(); out.push(row); }
    while (out.length && !out[out.length - 1].length) out.pop(); return { range: rg, values: out }; };
  // a null value leaves the cell as it is, as in the real API
  const write = d => { const p = parse(d.range); if (!p || !tabs[p.tab]) throw d.range;
    if (/:/.test(d.range) && (d.values || []).some(v => (v || []).length > p.c1 - p.c0 + 1)) throw d.range + " (more columns than the range)";   // as the real API
    if (p.c1 >= (S.cols[p.tab] || 80)) throw d.range + " (exceeds grid limits)";
    (d.values || []).forEach((vs, i) => (vs || []).forEach((v, j) => { if (v != null) S.set(p.tab, p.r0 + i, p.c0 + j, String(v)); })); };
  /* values:append as Google does it: a table is a block of cells with an empty row and column around it. The last table that touches the range is
     taken, and the new row goes under it, from ITS first column. No table: from the first cell of the range. */
  const colName = c => (c > 25 ? String.fromCharCode(64 + Math.floor(c / 26)) : "") + String.fromCharCode(65 + c % 26);
  const tableAt = (t, rg) => { const m = /^([A-Z]+)(\d*)(?::([A-Z]+)(\d*))?$/.exec(rg) || [0, "A", "", "ZZ", ""], c0 = colIdx(m[1]), c1 = m[3] ? colIdx(m[3]) : c0, r0 = m[2] ? +m[2] - t.r0 : 0, r1 = m[4] ? +m[4] - t.r0 : m[3] || !m[2] ? 1e9 : r0;
    const has = (r, c) => String((t.rows[r] || [])[c] ?? "") !== "", any = (a, b, c, d) => { for (let r = Math.max(0, a); r <= b; r++) for (let k = Math.max(0, c); k <= d; k++) if (has(r, k)) return true; return false; };
    let best = null; for (let r = Math.max(0, r0); r <= Math.min(r1, t.rows.length - 1); r++) for (let c = c0; c <= Math.min(c1, (t.rows[r] || []).length - 1); c++) { if (!has(r, c) || best && r >= best[0] && r <= best[1] && c >= best[2] && c <= best[3]) continue;
      let [a, b, k, l] = [r, r, c, c]; for (let go = true; go;) { go = false; if (a && any(a - 1, a - 1, k - 1, l + 1)) { a--; go = true; } if (any(b + 1, b + 1, k - 1, l + 1)) { b++; go = true; } if (k && any(a - 1, b + 1, k - 1, k - 1)) { k--; go = true; } if (any(a - 1, b + 1, l + 1, l + 1)) { l++; go = true; } }
      best = [a, b, k, l]; }
    return best ? { r: best[1] + 1, c: best[2] } : { r: Math.max(0, r0), c: c0 }; };
  const json = (route, status, body) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
  S.handler = (route, u) => {
    const host = u.hostname, m = route.request().method();
    if (S.mode === "offline") return route.abort();
    if (host === "www.googleapis.com" && /\/drive\/v3\/files\/[^/]+$/.test(u.pathname) && m === "GET") return json(route, 200, { modifiedTime: S.modified });
    if (!/sheets\.googleapis/.test(host)) return route.abort();
    if (S.mode === "html") return route.fulfill({ status: 200, contentType: "text/html", body: "<html><body>Sign in to the Wi-Fi</body></html>" });
    if (S.mode === "empty") return route.fulfill({ status: 204, body: "" });
    const st = /^status:(\d+)$/.exec(S.mode); if (st) return json(route, +st[1], { error: { message: +st[1] === 403 ? "The caller does not have permission" : "Backend Error" } });
    try {
      if (m === "GET" && /values:batchGet/.test(u.pathname)) { const rs = u.searchParams.getAll("ranges"); S.reads.push(rs); return json(route, 200, { valueRanges: rs.map(rg => read(rg, u.searchParams.get("valueRenderOption") === "FORMULA")) }); }   // FORMULA: the cell as typed, formulas included
      if (m === "GET") return json(route, 200, { sheets: Object.keys(tabs).map((title, i) => ({ properties: { sheetId: i + 1, title, gridProperties: { rowCount: 1000, columnCount: S.cols[title] || 80 } } })) });
      const b = JSON.parse(route.request().postData() || "{}");
      if (/values:batchUpdate/.test(u.pathname) && S.onWrite && (S.onWrite(), S.mode === "offline")) return route.abort();
      if (/values:batchUpdate/.test(u.pathname)) { S.writes.push(b.data); (b.data || []).forEach(write); S.modified = new Date(Date.now() + S.writes.length).toISOString(); return S.mode === "elevator" ? route.abort() : json(route, 200, b.includeValuesInResponse && !S.noValues ? { responses: b.data.map(d => ({ updatedRange: d.range, updatedData: S.noNames && /^Log!A\d/.test(d.range) ? { range: d.range } : read(d.range) })) } : {}); }
      const ap = /\/values\/([^/]+):append$/.exec(u.pathname);
      if (ap) { const tab = decodeURIComponent(ap[1]).split("!")[0].replace(/^'|'$/g, ""), t = tabs[tab]; if (!t) throw decodeURIComponent(ap[1]); if (S.onAppend) S.onAppend(); S.writes.push([{ range: tab + "!append", values: b.values }]);
        const at = tableAt(t, decodeURIComponent(ap[1]).split("!")[1] || ""), vs = b.values || []; while (t.rows.length < at.r) t.rows.push([]);
        t.rows.splice(at.r, 0, ...vs.map(v => [...Array(at.c).fill(""), ...v.map(x => String(x ?? ""))])); const L = colName(at.c), Z = colName(at.c + Math.max(1, ...vs.map(v => v.length)) - 1), n = at.r + t.r0;
        return S.mode === "elevator" ? route.abort() : json(route, 200, { updates: { updatedRange: `${/\W/.test(tab) ? `'${tab}'` : tab}!${L}${n}:${Z}${n + vs.length - 1}` } }); }
      for (const q of b.requests || []) { const a = q.appendDimension, tab = a && a.dimension === "COLUMNS" && Object.keys(tabs)[a.sheetId - 1]; if (tab && S.cols[tab]) S.cols[tab] += a.length; }
      for (const q of b.requests || []) { const t = q.addSheet && q.addSheet.properties.title; if (!t) continue;   // Google refuses a second tab with the same name
        if (tabs[t]) return json(route, 400, { error: { message: "A sheet with the name " + t + " already exists" } }); put(t, 1, []); }
      return json(route, 200, { replies: [] });
    } catch (bad) { return json(route, 400, { error: { message: "Unable to parse range: " + bad } }); }
  };
  // a person sorts a tab by hand in Google Sheets: the data rows (from row `from`) move, A to Z by column c
  S.sort = (tab, from, c) => { const t = tabs[tab], k = from - t.r0, head = t.rows.slice(0, k), body = t.rows.slice(k).filter(r => r && r.some(v => v !== ""));
    body.sort((a, b) => String(a[c] || "").localeCompare(String(b[c] || ""))); t.rows = head.concat(body); };
  S.deleteRows = (tab, r, n) => { const t = tabs[tab]; t.rows.splice(r - t.r0, n); };
  S.insertRows = (tab, r, n) => { const t = tabs[tab]; t.rows.splice(r - t.r0, 0, ...Array.from({ length: n }, () => [])); };
  return S;
};
