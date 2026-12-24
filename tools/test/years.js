/* Long-life test tools: a Google Sheet kept in memory, and made-up data for years of use.
   The plain harness (lib.js) lets every read fail, so the app runs from its phone copy. These tests need the other half:
   a sheet that answers reads, takes writes, refuses a write outside its grid (as Google does), and can fail on purpose.

   fake(D, opt)  -> a sheet built from a phone copy D (seed.json shape). opt.blocks = [{n, start, log}] adds "Block n" tabs.
     .tabs[title] = { id, rows, cols, v: [[...]] }      v[r][c], r and c from 0
     .get("Log!A5:C6")                                  values, trailing empty cells and rows cut (as Google does)
     .fail = req => "abort" | "lost" | "hang" | 500 | undefined  "lost" = Google applies the write, the answer never arrives
     .calls = [{ method, path, at }]                    every request the app sent
     .backups = [{ id, name, createdTime, src }]        Drive copies the app made
     .route(ctx)                                        plug it into a Playwright context (call before the app starts)
   years(D, opt) -> { hist, cardio }                    opt.blocks past blocks of logged sets, opt.cardio sessions */
const fs = require("fs"), path = require("path");
const colIdx = c => [...c].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
const colName = i => { let s = ""; for (i++; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s; };
const SID = "x";

function parseRange(a1) {
  const all = /^'([^'!]+)'$/.exec(a1); if (all) return { tab: all[1], c0: 0, r0: 0, c1: null, r1: null };   // a tab name alone = the whole tab
  const m = /^(?:'((?:[^']|'')+)'|([^!]+))!([A-Z]+)(\d+)?(?::([A-Z]+)(\d+)?)?$/.exec(a1); if (!m) return null;
  return { tab: (m[1] || m[2]).replace(/''/g, "'"), c0: colIdx(m[3]), r0: m[4] ? +m[4] - 1 : 0, c1: m[5] ? colIdx(m[5]) : (m[4] ? colIdx(m[3]) : null), r1: m[6] ? +m[6] - 1 : (m[5] ? null : (m[4] ? +m[4] - 1 : null)) };
}

exports.fake = (D, opt = {}) => {
  const S = { tabs: {}, calls: [], backups: [], fail: null, mod: 1, nextId: 1000, sid: SID, gone: false, clock: null, restored: [] };
  const add = (title, rows = 1000, cols = 26) => (S.tabs[title] = { id: S.nextId++, rows, cols, v: [] });
  const put = (title, r0, c0, vals) => { const t = S.tabs[title]; (vals || []).forEach((row, i) => { const R = t.v[r0 + i] || (t.v[r0 + i] = []); (row || []).forEach((x, j) => { if (x != null) R[c0 + j] = String(x); }); }); };   // null leaves the cell as it is, as in the real API
  // the template's own grid sizes (template.json): the app adds its later columns itself
  const tpl = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "..", "template.json")));
  for (const sh of tpl.sheets) { const p = sh.properties; add(p.title, p.gridProperties.rowCount, p.gridProperties.columnCount).ice = [p.gridProperties.frozenRowCount || 0, p.gridProperties.frozenColumnCount || 0];
    for (const d of sh.data || []) (d.rowData || []).forEach((r, ri) => (r.values || []).forEach((c, ci) => { const u = c && c.userEnteredValue; if (u && typeof u.stringValue === "string") put(p.title, (d.startRow || 0) + ri, (d.startColumn || 0) + ci, [[u.stringValue]]); })); }
  const MAP = { mach: ["Machines", 1], log: ["Log", 4], prog: ["Program", 4], targets: ["Targets", 0], daily: ["Daily", 5], review: ["Weekly Review", 6], rvHead: ["Weekly Review", 2], lib: ["Library", 4], tape: ["Tape", 4] };
  const grow = (title, rows) => { const t = S.tabs[title]; for (const r of rows || []) t.cols = Math.max(t.cols, (r || []).length); };
  for (const k in MAP) if (D[k]) { grow(MAP[k][0], D[k]); put(MAP[k][0], MAP[k][1], 0, D[k]); }
  if (D.cardio) { add("Cardio"); put("Cardio", 0, 0, [["Date", "Type", "Minutes", "Effort", "Details", "Avg HR", "Time", "Workload", "Conditions", "Legs", "More"]]); put("Cardio", 1, 0, D.cardio); }
  for (const b of opt.blocks || []) for (const t of ["Log", "Program", "Daily", "Weekly Review"]) { const src = S.tabs[t], c = add(`Block ${b.n} ${t}`, src.rows, Math.max(src.cols, 48)); c.v = src.v.map(r => (r || []).slice());
    if (t === "Log") { c.v.length = 4; put(`Block ${b.n} Log`, 4, 0, b.log); }
    if (t === "Daily") { const d = new Date(b.start + "T00:00:00"); d.setDate(d.getDate() - 4); put(`Block ${b.n} Daily`, 5, 0, [[d.toISOString().slice(0, 10)]]); } }

  S.get = a1 => { const g = parseRange(a1), t = g && S.tabs[g.tab]; if (!t) throw { status: 400, message: `Unable to parse range: ${a1}` };
    const r1 = Math.min(g.r1 == null ? t.rows - 1 : g.r1, t.rows - 1), c1 = Math.min(g.c1 == null ? t.cols - 1 : g.c1, t.cols - 1), out = [];
    for (let r = g.r0; r <= r1; r++) { const row = []; for (let c = g.c0; c <= c1; c++) { const x = (t.v[r] || [])[c]; row.push(x == null || String(x)[0] === "=" ? "" : x); } while (row.length && row[row.length - 1] === "") row.pop(); out.push(row); }
    while (out.length && !out[out.length - 1].length) out.pop(); return out; };
  // a write: every range is checked first, so one bad range refuses the whole request (as Google does)
  S.write = data => { for (const w of data) { const g = parseRange(w.range), t = g && S.tabs[g.tab]; if (!t) throw { status: 400, message: `Unable to parse range: ${w.range}` };
      const rN = g.r0 + (w.values || []).length, cN = g.c0 + Math.max(0, ...(w.values || []).map(r => (r || []).length));
      if (rN > t.rows || cN > t.cols) throw { status: 400, message: `Range (${w.range}) exceeds grid limits. Max rows: ${t.rows}, max columns: ${t.cols}` }; }
    for (const w of data) { const g = parseRange(w.range); put(g.tab, g.r0, g.c0, (w.values || []).map(r => (r || []).map(x => typeof x === "string" && x[0] === "'" ? x.slice(1) : x))); }
    S.mod++; };
  const byId = id => Object.keys(S.tabs).find(k => S.tabs[k].id === id);
  S.batch = reqs => { for (const q of reqs) {
      if (q.addSheet) { const p = q.addSheet.properties, g = p.gridProperties || {}; if (S.tabs[p.title]) throw { status: 400, message: `A sheet with the name "${p.title}" already exists.` }; add(p.title, g.rowCount || 1000, g.columnCount || 26); }
      else if (q.appendDimension) { const t = S.tabs[byId(q.appendDimension.sheetId)]; if (!t) throw { status: 400, message: "No grid with that id." }; if (q.appendDimension.dimension === "ROWS") t.rows += q.appendDimension.length; else t.cols += q.appendDimension.length; }
      else if (q.deleteDimension) { const g = q.deleteDimension.range, t = S.tabs[byId(g.sheetId)], rows = g.dimension === "ROWS", all = t && (rows ? t.rows : t.cols); if (!t || g.startIndex < 0 || g.endIndex > all || g.startIndex >= g.endIndex) throw { status: 400, message: "deleteDimension: bad range." };
        const ice = (t.ice || [0, 0])[rows ? 0 : 1]; if (g.startIndex <= ice && g.endIndex >= all) throw { status: 400, message: "You can't delete all the rows or columns that are not frozen." };
        if (rows) { t.v.splice(g.startIndex, g.endIndex - g.startIndex); t.rows -= g.endIndex - g.startIndex; } else { t.v.forEach(r => r && r.splice(g.startIndex, g.endIndex - g.startIndex)); t.cols -= g.endIndex - g.startIndex; } }
      else if (q.duplicateSheet) { const src = S.tabs[byId(q.duplicateSheet.sourceSheetId)], n = q.duplicateSheet.newSheetName; if (!src || S.tabs[n]) throw { status: 400, message: "duplicateSheet: bad source or name." }; const t = add(n, src.rows, src.cols); t.id = q.duplicateSheet.newSheetId || t.id; t.ice = src.ice; t.v = src.v.map(r => (r || []).slice()); }
      else if (q.deleteSheet) { const k = byId(q.deleteSheet.sheetId); if (!k) throw { status: 400, message: "No sheet with that id." }; delete S.tabs[k]; }
    } S.mod++; };
  const meta = () => ({ sheets: Object.entries(S.tabs).map(([title, t]) => ({ properties: { sheetId: t.id, title, gridProperties: Object.assign({ rowCount: t.rows, columnCount: t.cols }, t.ice && t.ice[0] ? { frozenRowCount: t.ice[0] } : {}, t.ice && t.ice[1] ? { frozenColumnCount: t.ice[1] } : {}) } })) });

  S.route = ctx => ctx.route(/googleapis\.com/, async route => {
    const req = route.request(), u = new URL(req.url()), method = req.method(), p = decodeURIComponent(u.pathname);
    const json = (o, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(o) });
    const body = () => { try { return JSON.parse(req.postData() || "{}"); } catch (_) { return {}; } };
    S.calls.push({ method, path: p + u.search, at: Date.now() });
    const f = S.fail && S.fail({ method, path: p, url: req.url(), body: method === "GET" ? null : body() });
    if (f === "hang") return;   // no answer ever: a test closes the app at this moment
    if (f === "abort") return route.abort(); if (typeof f === "number") return json({ error: { message: "HTTP " + f } }, f);
    const done = o => f === "lost" ? route.abort() : json(o);
    try {
      if (u.hostname === "sheets.googleapis.com") {
        const m = /^\/v4\/spreadsheets\/([^/:]+)(.*)$/.exec(p); if (!m || m[1] !== S.sid || S.gone) return json({ error: { message: "Requested entity was not found." } }, 404);
        const rest = m[2];
        if (method === "GET" && rest === "/values:batchGet") return json({ valueRanges: u.searchParams.getAll("ranges").map(r => ({ range: r, values: S.get(r) })) });
        if (method === "GET" && rest === "") return json(meta());
        if (method === "POST" && rest === "/values:batchUpdate") { S.write(body().data || []); return done({}); }
        if (method === "POST" && rest === ":batchUpdate") { S.batch(body().requests || []); return done({}); }
        const ap = /^\/values\/(.+):append$/.exec(rest);
        if (method === "POST" && ap) { const g = parseRange(ap[1]) || { tab: ap[1].split("!")[0] }, t = S.tabs[g.tab]; if (!t) throw { status: 400, message: `Unable to parse range: ${ap[1]}` };
          let last = t.v.length; while (last > 0 && !(t.v[last - 1] || []).some(x => x !== "" && x != null)) last--; const vals = body().values || []; t.rows = Math.max(t.rows, last + vals.length); put(g.tab, last, 0, vals); S.mod++; return done({}); }
        const up = /^\/values\/(.+)$/.exec(rest);
        if (method === "PUT" && up) { S.write([{ range: up[1], values: body().values }]); return done({}); }
        return json({ error: { message: "fake sheet: no handler for " + method + " " + rest } }, 501);
      }
      if (/\/drive\/v3\/files/.test(p)) {
        const id = (/\/files\/([^/]+)/.exec(p) || [])[1];
        if (method === "POST" && /\/copy$/.test(p)) { const b = body(), from = S.backups.find(z => z.id === id);
          if (from) { if (!from.tabs) return json({ error: { message: "File not found." } }, 404);   // a copy of a backup = a restore: it becomes a new sheet, the backup stays
            S.sid = "restored" + (S.restored.length + 1); S.tabs = JSON.parse(JSON.stringify(from.tabs)); S.gone = false; S.mod++; S.restored.push({ id: S.sid, from: from.id, name: b.name, appProperties: b.appProperties || null }); return done({ id: S.sid }); }
          if (id !== S.sid || S.gone) return json({ error: { message: "File not found." } }, 404);
          const f2 = { id: "bak" + (S.nextId++), name: b.name, createdTime: (S.clock ? new Date(S.clock) : new Date()).toISOString(), src: (b.appProperties || {}).src, tabs: JSON.parse(JSON.stringify(S.tabs)) }; S.backups.unshift(f2); return done({ id: f2.id, createdTime: f2.createdTime }); }
        if (method === "POST" && !id) return done({ id: "folder1" });
        if (method === "PATCH" && id) { const k = S.backups.findIndex(z => z.id === id); if (k >= 0 && body().trashed) S.backups.splice(k, 1); return done({}); }
        if (method === "GET" && !id) { const q = u.searchParams.get("q") || ""; const src = (/key='src' and value='([^']*)'/.exec(q) || [])[1];
          return json({ files: /bakfolder/.test(q) ? [] : S.backups.filter(z => src == null || z.src === src).sort((a, b) => a.createdTime < b.createdTime ? 1 : -1).map(({ id, name, createdTime, src }) => ({ id, name, createdTime, appProperties: { gn: "backup", src } })) }); }
        const bk = method === "GET" && S.backups.find(z => z.id === id); if (bk) return json({ appProperties: { gn: "backup", src: bk.src } });
        if (method === "GET" && id === S.sid && !S.gone) return json({ modifiedTime: "t" + S.mod, name: "Training sheet" });
        return json({}, 404);
      }
      return route.abort();
    } catch (e) { return json({ error: { message: e.message || String(e) } }, e.status || 500); }
  });
  return S;
};

/* Made-up years. Each past block is the seed's own plan with every set logged: load and reps move a little each week, so
   records, charts and the coach have real numbers to work on. Fixed numbers, no random: every run gives the same data. */
exports.years = (D, opt = {}) => {
  const plan = D.log.filter(r => r && r[1] && r[26]), nb = opt.blocks || 0, hist = [];
  const first = new Date((opt.from || "2023-12-11") + "T00:00:00");
  for (let n = 1; n <= nb; n++) {
    const st = new Date(first); st.setDate(st.getDate() + (n - 1) * 168);
    const log = plan.map((r, i) => { const v = r.slice(); while (v.length < 48) v.push(""); const w = +v[0] || 0, sets = Math.min(5, parseInt(v[3]) || 3), base = 20 + (i * 7) % 60 + n * 2.5 + w * 0.5;
      v[7] = String(base); for (let k = 0; k < sets; k++) { v[8 + 2 * k] = String(8 + (i + k + w) % 5); v[9 + 2 * k] = String((i + k) % 3); v[29 + k] = String(base); } return v; });
    hist.push({ n, start: st.toISOString().slice(0, 10), log });
  }
  const cardio = [], T = ["Incline walk", "Bike", "Run", "Rower", "Stair climber"];
  for (let i = 0; i < (opt.cardio || 0); i++) { const d = new Date(first); d.setDate(d.getDate() + i); cardio.push([d.toISOString().slice(0, 10), T[i % 5], String(20 + i % 40), ["easy", "mod", "hard"][i % 3], "", "", "07:30", "", "", ""]); }
  return { hist, cardio };
};
exports.colIdx = colIdx; exports.colName = colName;
