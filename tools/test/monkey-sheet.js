/* A fake Google Sheet for the test harness, so a test can read back what the app wrote and open a second phone on it.
   Tabs and headers come from template.json; the read ranges are filled from the seed (the same values the phone copy
   starts with). It answers the Sheets calls the app makes (values batchGet / get / batchUpdate / update / append / clear,
   the tab list and the spreadsheet batchUpdate for new tabs and rows) and the Drive "modifiedTime" read.
   Use: lib.js open({ sheet: true }) or open({ sheet: <a FakeSheet to share between two phones> }); h.sheet is the sheet.
   sheet.read("Log!A5:AV700") gives the rows as the app would read them. sheet.formulas lists cells written as =formulas
   with valueInputOption USER_ENTERED (Google would run them). */
const fs = require("fs"), path = require("path");
const REPO = path.resolve(__dirname, "..", "..");
// read range of each phone copy key: [tab, first row] (every range starts at column A)
const PLACES = { mach: ["Machines", 2], log: ["Log", 5], prog: ["Program", 5], targets: ["Targets", 1], daily: ["Daily", 6], review: ["Weekly Review", 7], rvHead: ["Weekly Review", 3], lib: ["Library", 5], tape: ["Tape", 5] };
const colN = s => [...s.toUpperCase()].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
const colA = n => { let s = ""; n++; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
const cellStr = x => x == null ? "" : typeof x === "boolean" ? (x ? "TRUE" : "FALSE") : typeof x === "number" ? (Number.isInteger(x) ? String(x) : String(+x.toFixed(10))) : String(x);
class FakeSheet {
  constructor(seed) {
    this.tabs = new Map(); this.id = 0; this.modified = new Date("2026-12-01T00:00:00Z").toISOString(); this.formulas = []; this.log = []; this.unknown = [];
    const t = JSON.parse(fs.readFileSync(path.join(REPO, "template.json"), "utf8"));
    for (const s of t.sheets) { const g = this.add(s.properties.title);
      for (const d of s.data || []) (d.rowData || []).forEach((r, ri) => (r.values || []).forEach((c, ci) => { const u = (c || {}).userEnteredValue; if (!u) return;
        const v = u.stringValue ?? u.numberValue ?? u.boolValue; if (v !== undefined) this.set(g, (d.startRow || 0) + ri, (d.startColumn || 0) + ci, cellStr(v)); })); }
    if (seed) this.load(seed);
  }
  load(copy) {   // put a phone copy's tabs into the sheet (the read ranges are cleared first)
    for (const k in PLACES) { const [tab, r0] = PLACES[k], g = this.tabs.get(tab); if (!g || !Array.isArray(copy[k])) continue;
      const n = { log: 696, prog: 41, targets: 24, daily: 172, review: 25, rvHead: 4, lib: 396, tape: 196, mach: 199 }[k] || 0;
      for (let r = r0 - 1; r < r0 - 1 + n; r++) for (let c = 0; c < 80; c++) g.cells.delete(r * 1000 + c);
      copy[k].forEach((row, i) => (row || []).forEach((v, j) => this.set(g, r0 - 1 + i, j, v == null ? "" : String(v)))); }
  }
  add(title, id) { this.id++; const g = { id: id != null && !this.byId(id) ? id : this.id * 1000, title, cells: new Map(), rows: 1000, cols: 80 }; this.tabs.set(title, g); return g; }
  byId(id) { return [...this.tabs.values()].find(g => g.id === id); }
  set(g, r, c, v) { const k = r * 1000 + c; if (v === "" || v == null) g.cells.delete(k); else g.cells.set(k, v); if (r >= g.rows) g.rows = r + 1; if (c >= g.cols) g.cols = c + 1; }
  get(g, r, c) { return g.cells.get(r * 1000 + c) ?? ""; }
  // "'Weekly Review'!A7:BU31" -> { g, r0, c0, r1, c1 } (0-based, inclusive)
  parse(a1) { const m = /^(?:'((?:[^']|'')+)'|([^!]+))(?:!(.*))?$/.exec(a1); if (!m) throw { status: 400, msg: "Unable to parse range: " + a1 };
    const title = (m[1] || m[2]).replace(/''/g, "'"), g = this.tabs.get(title); if (!g) return { missing: title };
    const ref = m[3] || "", p = /^([A-Z]*)(\d*)(?::([A-Z]*)(\d*))?$/i.exec(ref); if (!p) throw { status: 400, msg: "Unable to parse range: " + a1 };
    const r0 = p[2] ? +p[2] - 1 : 0, c0 = p[1] ? colN(p[1]) : 0, r1 = p[4] ? +p[4] - 1 : (p[3] !== undefined || !p[2] ? g.rows - 1 : r0), c1 = p[3] ? colN(p[3]) : (p[3] === undefined && p[1] && p[2] ? c0 : g.cols - 1);
    return { g, r0, c0, r1, c1, endR: !!p[4], endC: !!p[3] }; }
  read(a1) { const q = this.parse(a1); if (q.missing) return null; const out = [];
    for (let r = q.r0; r <= q.r1; r++) { const row = []; for (let c = q.c0; c <= q.c1; c++) row.push(this.get(q.g, r, c)); while (row.length && row[row.length - 1] === "") row.pop(); out.push(row); }
    while (out.length && !out[out.length - 1].length) out.pop(); return out; }
  write(a1, values, how) { const q = this.parse(a1); if (q.missing) throw { status: 400, msg: "Unable to parse range: " + a1 };
    // Google refuses values that run past a range with an end ("Requested writing within range ..."); a range with no end grows
    const rows = (values || []).length, cols = Math.max(0, ...(values || []).map(r => (r || []).length));
    if ((q.endR && rows > q.r1 - q.r0 + 1) || (q.endC && cols > q.c1 - q.c0 + 1)) throw { status: 400, msg: `Requested writing within range [${a1}], but tried writing ${rows} rows x ${cols} columns` };
    (values || []).forEach((row, i) => (row || []).forEach((v, j) => { if (v === null) return; let s = cellStr(v);
      if (how === "USER_ENTERED" && s.startsWith("'")) s = s.slice(1);   // a leading ' keeps text as text; Google does not store the '
      if (how === "USER_ENTERED" && typeof v === "string" && /^[=]/.test(v) && v.length > 1) this.formulas.push({ range: `${q.g.title}!${colA(q.c0 + j)}${q.r0 + i + 1}`, v });
      this.set(q.g, q.r0 + i, q.c0 + j, s); }));
    this.touch(); return { updatedRange: a1, updatedRows: (values || []).length }; }
  touch() { this.modified = new Date(Date.now() + this.log.length).toISOString(); }
  append(a1, values, how) { const q = this.parse(a1); if (q.missing) throw { status: 400, msg: "Unable to parse range: " + a1 };
    let last = q.r0 - 1; for (const k of q.g.cells.keys()) { const r = Math.floor(k / 1000), c = k % 1000; if (r >= q.r0 && c >= q.c0 && c <= Math.max(q.c1, q.c0 + 30) && r > last) last = r; }
    const at = `'${q.g.title.replace(/'/g, "''")}'!${colA(q.c0)}${last + 2}`; this.write(at, values, how); return { updates: { updatedRange: at, updatedRows: values.length } }; }
  clear(a1) { const q = this.parse(a1); if (q.missing) return; for (let r = q.r0; r <= q.r1; r++) for (let c = q.c0; c <= q.c1; c++) q.g.cells.delete(r * 1000 + c); this.touch(); }
  meta() { return { properties: { title: "Gym Nut test sheet" }, sheets: [...this.tabs.values()].map(g => ({ properties: { sheetId: g.id, title: g.title, index: 0, gridProperties: { rowCount: g.rows, columnCount: g.cols } } })) }; }
  shift(g, dim, at, n) {   // insert (n > 0) or delete (n < 0) rows or columns at a 0-based index
    const m = new Map(); for (const [k, v] of g.cells) { let r = Math.floor(k / 1000), c = k % 1000;
      if (dim === "ROWS") { if (r >= at) { if (n < 0 && r < at - n) continue; r += n; } } else { if (c >= at) { if (n < 0 && c < at - n) continue; c += n; } }
      m.set(r * 1000 + c, v); } g.cells = m; if (dim === "ROWS") g.rows = Math.max(1, g.rows + n); else g.cols = Math.max(1, g.cols + n); }
  batch(reqs) { const byId = id => { const g = this.byId(id); if (!g) throw { status: 400, msg: "No grid with id: " + id }; return g; };
    return (reqs || []).map(q => { const k = Object.keys(q)[0], a = q[k];
      if (k === "addSheet") { const t = a.properties.title; if (this.tabs.has(t)) throw { status: 400, msg: `A sheet with the name "${t}" already exists.` }; const g = this.add(t, a.properties.sheetId); this.touch(); return { addSheet: { properties: { sheetId: g.id, title: t } } }; }
      if (k === "duplicateSheet") { const s = byId(a.sourceSheetId), g = this.add(a.newSheetName, a.newSheetId); g.cells = new Map(s.cells); g.rows = s.rows; g.cols = s.cols; this.touch(); return { duplicateSheet: { properties: { sheetId: g.id, title: g.title } } }; }
      if (k === "deleteSheet") { const g = byId(a.sheetId); this.tabs.delete(g.title); this.touch(); return {}; }
      if (k === "updateSheetProperties") { const g = byId(a.properties.sheetId); if (a.properties.title) { this.tabs.delete(g.title); g.title = a.properties.title; this.tabs.set(g.title, g); } return {}; }
      if (k === "insertDimension") { const g = byId(a.range.sheetId); this.shift(g, a.range.dimension, a.range.startIndex, a.range.endIndex - a.range.startIndex); this.touch(); return {}; }
      if (k === "deleteDimension") { const g = byId(a.range.sheetId); this.shift(g, a.range.dimension, a.range.startIndex, -(a.range.endIndex - a.range.startIndex)); this.touch(); return {}; }
      if (k === "appendDimension") { const g = byId(a.sheetId); { if (a.dimension === "ROWS") g.rows += a.length; else g.cols += a.length; } return {}; }
      if (k === "updateCells" && a.rows && a.start) { const g = byId(a.start.sheetId); a.rows.forEach((r, i) => (r.values || []).forEach((c, j) => { const u = (c || {}).userEnteredValue; if (u) this.set(g, (a.start.rowIndex || 0) + i, (a.start.columnIndex || 0) + j, cellStr(u.stringValue ?? u.numberValue ?? u.boolValue ?? u.formulaValue)); })); this.touch(); return {}; }
      return {}; }); }   // formats, protections, data validation: nothing to store
  // Answer one request. Returns { status, body } or null when the URL is not a Sheets/Drive call this fake knows.
  handle(method, url, body) {
    const u = new URL(url), p = decodeURIComponent(u.pathname); let j = {}; try { j = body ? JSON.parse(body) : {}; } catch (_) {}
    const ok = b => ({ status: 200, body: b }); this.log.push(method + " " + p);
    try {
      if (u.hostname === "openidconnect.googleapis.com") return ok({ email: "tester@example.com", sub: "1" });
      if (u.hostname === "www.googleapis.com" && /^\/drive\/v3\/files\/[^/]+$/.test(p) && method === "GET") return ok({ id: p.split("/").pop(), name: "Gym Nut test sheet", modifiedTime: this.modified, mimeType: "application/vnd.google-apps.spreadsheet", owners: [{ displayName: "Tester" }] });
      if (u.hostname !== "sheets.googleapis.com") return null;
      const m = /^\/v4\/spreadsheets\/([^/:]+)(.*)$/.exec(p); if (!m) return null; const rest = m[2], how = u.searchParams.get("valueInputOption");
      if (rest === "" && method === "GET") return ok(this.meta());
      if (rest === ":batchUpdate") return ok({ replies: this.batch(j.requests) });
      if (rest === "/values:batchGet") return ok({ valueRanges: u.searchParams.getAll("ranges").map(r => { const v = this.read(r); if (v === null) throw { status: 400, msg: "Unable to parse range: " + r }; return { range: r, values: v }; }) });
      if (rest === "/values:batchUpdate") { (j.data || []).forEach(d => this.write(d.range, d.values, j.valueInputOption)); return ok({ totalUpdatedCells: 1 }); }
      if (rest === "/values:batchClear") { (j.ranges || []).forEach(r => this.clear(r)); return ok({}); }
      let v = /^\/values\/(.+?)(:append|:clear)?$/.exec(rest);
      if (v && v[2] === ":append") return ok(this.append(v[1], j.values, how));
      if (v && v[2] === ":clear") { this.clear(v[1]); return ok({}); }
      if (v && method === "GET") { const r = this.read(v[1]); if (r === null) throw { status: 400, msg: "Unable to parse range: " + v[1] }; return ok({ range: v[1], values: r }); }
      if (v && method === "PUT") return ok(this.write(v[1], j.values, how));
      this.unknown.push(method + " " + p); return { status: 400, body: { error: { message: "fake sheet: not handled " + p } } };
    } catch (e) { if (e && e.status) return { status: e.status, body: { error: { message: e.msg } } };
      this.unknown.push("fake sheet error: " + (e && e.message)); return { status: 500, body: { error: { message: String(e && e.message) } } }; }
  }
}
module.exports = { FakeSheet, colA, colN };
