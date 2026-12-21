/* Friend preview (not part of the live app). Loaded before config.js in the preview copy of index.html.
   1. localStorage is swapped for an in-memory store filled with the picked profile, so no real phone data is read.
      The preview page keeps the store for each frame, so a reload or the sign-in round trip keeps it, the same as a phone.
      "Start again" on the preview page makes a new frame, which starts the profile fresh.
   2. The clock runs from the profile's date (the test data is built for that date), and moves on in real time.
      The "new visitor" profile has no date: it runs on the real date, as the live app does.
   3. No request reaches Google, so no real account or sheet can be read or written. Most profiles: every Google request
      is refused, and Google sign-in does nothing. The "new visitor" profile (p.fake): a fake Google answers instead. Sign in returns at once with a fake
      token, Google's file window is a small stand-in, and a fake sheet in memory answers the Sheets and Drive calls.
      Its cells start as the app's own template (the test seed) and keep the values the app writes. */
(() => {
  const all = window.GN_PREVIEW || { profiles: {} }, [head, saved] = (window.name || "").split("\n"), [name, theme, scr] = head.replace(/^gnp:/, "").split("|"), p = all.profiles[name] || all.profiles[all.first];
  // the preview page (same address) holds each frame's store, so it outlives the frame's reloads
  // (where the page cannot reach the frame, the store goes in window.name, written at once: Chrome keeps a name set before a
  // reload, not one set while the page unloads)
  const hold = (() => { try { const w = window.parent; return w !== window && w.document ? (w.__gnp = w.__gnp || {}) : null; } catch (_) { return null; } })();
  let keep = hold ? hold[head] : null; if (!hold && saved) try { keep = JSON.parse(saved); } catch (_) {}
  const mem = new Map(Object.entries(keep ? keep.ls : p.ls));
  if (!keep && theme && theme !== "device") { const st = JSON.parse(mem.get("gl.settings") || "{}"); st.theme = theme; mem.set("gl.settings", JSON.stringify(st)); }
  const book = keep && keep.book || {};   // the fake sheets by id: { id, tabs: { title: { row: [cells] } }, props }
  let sheet = null;
  const save = () => { if (hold) hold[head] = { ls: Object.fromEntries(mem), book: JSON.parse(JSON.stringify(book)) };
    else try { window.name = head + "\n" + JSON.stringify({ ls: Object.fromEntries(mem), book }); } catch (_) {} };
  let saveT = 0; const later = () => { if (!hold) return save(); clearTimeout(saveT); saveT = setTimeout(save, 200); };
  addEventListener("pagehide", save);
  const store = {
    getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); later(); }, removeItem: k => { mem.delete(k); later(); },
    clear: () => { mem.clear(); later(); }, key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
  const keys = () => [...mem.keys()];
  const proxy = new Proxy(store, { ownKeys: () => keys(), getOwnPropertyDescriptor: (t, k) => (mem.has(k) ? { value: mem.get(k), enumerable: true, configurable: true } : Object.getOwnPropertyDescriptor(t, k)),
    get: (t, k) => (k in t ? t[k] : mem.get(k)) });
  Object.defineProperty(window, "localStorage", { value: proxy, configurable: true });
  Object.defineProperty(window, "sessionStorage", { value: proxy, configurable: true });
  if (p.now) { const Real = Date, off = new Real(p.now).getTime() - Real.now();
    class PDate extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + off); } static now() { return Real.now() + off; } }
    window.Date = PDate; }
  const isG = u => /google|gstatic|googleapis/.test(String(u && u.url || u));
  const f0 = window.fetch.bind(window);
  window.fetch = (u, o) => (!isG(u) ? f0(u, o) : p.fake ? fakeGoogle(String(u && u.url || u), o || {}) : Promise.reject(new TypeError("preview: no Google")));
  // 4. "Computer" screen: the PC layout shows even on a phone or tablet (the app's gate also needs a mouse).
  if (scr === "pc") { const mm = window.matchMedia.bind(window);
    window.matchMedia = q => (/pointer: fine|hover: hover/.test(q) ? ({ matches: true, media: q, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false }) : mm(q)); }
  try { delete Navigator.prototype.serviceWorker; } catch (_) {}   // no offline copy of the preview
  // Sign in with Google: Google's own pages cannot open inside the preview. Every sign-in path in the app (the Sign in
  // button, "sign in again", Connect Drive, the silent refresh) builds Google's address from URLSearchParams with a
  // client_id and then calls location.assign, which a page cannot replace. So the shim catches the address as it is
  // built: it throws there, so the frame never leaves, and (new visitor only) makes the round trip itself. The app gets
  // back the same kind of answer Google sends (#access_token=...&state=...) and reads it as usual.
  const toStr = URLSearchParams.prototype.toString;
  URLSearchParams.prototype.toString = function () {
    if (!(this.has("client_id") && this.get("response_type") === "token")) return toStr.call(this);
    if (p.fake) { const n = this.get("state"), st = JSON.parse(mem.get("gl.authstate") || "{}");
      setTimeout(() => { history.replaceState(null, "", location.pathname + "#access_token=preview-token&token_type=Bearer&expires_in=86400&state=" + encodeURIComponent(n)); save(); location.reload(); }, st.silent ? 0 : 900); }
    throw new Error("preview: Google sign-in " + (p.fake ? "is pretend here" : "is off for this profile"));
  };

  if (!p.fake) return;

  /* ---- fake Google for the "new visitor" profile ---- */
  const json = (o, status = 200) => Promise.resolve(new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } }));
  const TEMPLATE = ["Start Here", "Log", "Daily", "Weekly Review", "Program", "Insights", "Tape", "Tape Summary", "Targets", "Library", "Stages", "Machines", "Feedback"];
  // where each part of the seed sits in the sheet (the same ranges the app reads in loadAll)
  const SEED_AT = { mach: ["Machines", 2], log: ["Log", 5], prog: ["Program", 5], targets: ["Targets", 1], daily: ["Daily", 6], review: ["Weekly Review", 7], rvHead: ["Weekly Review", 3], lib: ["Library", 5], tape: ["Tape", 5] };
  const iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const nextMon = () => { const n = new Date(), x = new Date(n.getFullYear(), n.getMonth(), n.getDate()); x.setDate(x.getDate() + (((8 - x.getDay()) % 7) || 7)); return x; };
  const colN = s => [...s.toUpperCase()].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
  const parse = r => { const m = decodeURIComponent(r).match(/^'?(.*?)'?!([A-Z]+)?(\d+)?(?::([A-Z]+)?(\d+)?)?$/); if (!m) return null;
    const t = m[1].replace(/''/g, "'"); return { t, c0: m[2] ? colN(m[2]) : 0, r0: +m[3] || 1, c1: m[4] ? colN(m[4]) : m[2] && !m[4] && !m[5] ? colN(m[2]) : 200, r1: +m[5] || (m[4] || m[5] ? 5000 : +m[3] || 5000) }; };
  const newSheet = (id, own) => {
    const tabs = {}; (own || []).forEach(t => { tabs[t] = {}; });
    sheet = book[id] = { id, tabs, props: {} }; (own || []).forEach(t => addTab({ title: t })); later(); return sheet; };
  // a tab's sheetId and size, as Google keeps them (the app reads columnCount before it widens a tab)
  const addTab = pr => { sheet.tabs[pr.title] = sheet.tabs[pr.title] || {};
    return sheet.props[pr.title] = sheet.props[pr.title] || { sheetId: pr.sheetId != null ? pr.sheetId : 1000 + Object.keys(sheet.props).length, gridProperties: Object.assign({ rowCount: 1000, columnCount: 26 }, pr.gridProperties || {}) }; };
  const fillTemplate = () => { const S = all.seed || {};
    for (const t of TEMPLATE) sheet.tabs[t] = sheet.tabs[t] || {};
    for (const k in SEED_AT) { const [t, r0] = SEED_AT[k]; (S[k] || []).forEach((row, i) => { if (row && row.length) sheet.tabs[t][r0 + i] = row.slice(); }); }
    const tg = sheet.tabs.Targets; if (tg && tg[5]) tg[5][1] = iso(nextMon());   // B5 week 1 start: next Monday, as setupSheet writes it
    later(); };
  const read = r => { const a = parse(r); if (!a || !sheet || !sheet.tabs[a.t]) return null; const tab = sheet.tabs[a.t], out = [];
    for (let i = a.r0; i <= Math.min(a.r1, a.r0 + 5000); i++) { const row = (tab[i] || []).slice(a.c0, a.c1 + 1).map(v => (v == null ? "" : String(v))); while (row.length && row[row.length - 1] === "") row.pop(); out.push(row); }
    while (out.length && !out[out.length - 1].length) out.pop();
    return out.length ? { range: r, majorDimension: "ROWS", values: out } : { range: r, majorDimension: "ROWS" }; };
  const write = (r, values) => { const a = parse(r); if (!a || !sheet) return; const tab = sheet.tabs[a.t] = sheet.tabs[a.t] || {};
    (values || []).forEach((row, i) => { const cur = tab[a.r0 + i] = tab[a.r0 + i] || []; (row || []).forEach((v, j) => { if (v === null || (typeof v === "string" && v.startsWith("="))) return; cur[a.c0 + j] = v; }); }); };
  const append = (r, values) => { const a = parse(r); if (!a || !sheet) return; const tab = sheet.tabs[a.t] = sheet.tabs[a.t] || {};
    let last = Math.max(a.r0 - 1, ...Object.keys(tab).map(Number).filter(n => n >= a.r0 && (tab[n] || []).some(v => v !== "" && v != null)));
    (values || []).forEach(row => { last++; tab[last] = []; row.forEach((v, j) => { tab[last][a.c0 + j] = v; }); });
    return { updates: { updatedRange: `'${a.t}'!A${last - values.length + 1}:Z${last}`, updatedRows: values.length } }; };
  function fakeGoogle(url, o) {
    const m = (o.method || "GET").toUpperCase(), U = new URL(url), body = o.body ? (() => { try { return JSON.parse(o.body); } catch (_) { return {}; } })() : {};
    if (/openidconnect/.test(U.hostname)) return json({ email: "new.user@preview.test" });
    if (/docs\.google|drive\.google/.test(U.hostname)) return json({ error: { message: "preview: not faked" } }, 404);
    if (/drive|upload/.test(U.pathname)) {
      if (/\/copy$/.test(U.pathname)) return json({ id: "preview-excel-copy", mimeType: "application/vnd.google-apps.spreadsheet" });   // Excel file saved as a Google Sheet
      return json({ files: [], id: "preview-file", modifiedTime: new Date().toISOString() }); }
    if (!/sheets\.googleapis/.test(U.hostname)) return json({ error: { message: "preview: not faked" } }, 404);
    const path = U.pathname.replace(/^\/v4\/spreadsheets\/?/, ""), [sid, rest = ""] = [path.split(/[/:]/)[0], path.slice(path.split(/[/:]/)[0].length)];
    if (!sid && m === "POST") {   // new spreadsheet made by the app
      newSheet("preview-new-sheet"); (body.sheets || []).forEach(s => addTab(s.properties)); fillTemplate();
      return json({ spreadsheetId: sheet.id, sheets: (body.sheets || []).map(s => ({ properties: s.properties })) }); }
    const id = decodeURIComponent(sid); sheet = book[id] || null;
    if (!sheet && !/^preview-/.test(id)) return json({ error: { code: 404, message: "Requested entity was not found." } }, 404);   // other real sheets (the demo library) are out of reach here
    if (!sheet) newSheet(id, ["Sheet1"]);   // a sheet the person picked: one tab of their own
    if (m === "GET" && rest === "") return json({ spreadsheetId: sheet.id, sheets: Object.keys(sheet.tabs).map(t => ({ properties: Object.assign({ title: t }, sheet.props[t] || addTab({ title: t })) })) });
    if (m === "GET" && rest === "/values:batchGet") {
      const out = U.searchParams.getAll("ranges").map(read);
      const bad = U.searchParams.getAll("ranges").find((r, i) => !out[i]);
      return bad ? json({ error: { code: 400, message: "Unable to parse range: " + bad } }, 400) : json({ spreadsheetId: sheet.id, valueRanges: out }); }
    if (m === "GET" && rest.startsWith("/values/")) { const v = read(decodeURIComponent(rest.slice(8))); return v ? json(v) : json({ error: { code: 400, message: "Unable to parse range" } }, 400); }
    if (m === "POST" && rest === ":batchUpdate") {
      const replies = (body.requests || []).map(q => {
        if (q.addSheet) return { addSheet: { properties: Object.assign({ title: q.addSheet.properties.title }, addTab(q.addSheet.properties)) } };
        if (q.appendDimension) { const t = Object.keys(sheet.props).find(k => sheet.props[k].sheetId === q.appendDimension.sheetId); if (t) sheet.props[t].gridProperties[q.appendDimension.dimension === "ROWS" ? "rowCount" : "columnCount"] += q.appendDimension.length || 0; }
        return {}; });
      if ((body.requests || []).some(q => q.addSheet && q.addSheet.properties.title === "Log")) fillTemplate();   // the template tabs were added to a picked sheet
      later(); return json({ spreadsheetId: sheet.id, replies }); }
    if (m === "POST" && rest === "/values:batchUpdate") { (body.data || []).forEach(d => write(d.range, d.values)); later(); return json({ spreadsheetId: sheet.id, totalUpdatedCells: 1 }); }
    if ((m === "PUT" || m === "POST") && rest.startsWith("/values/")) {
      const r = decodeURIComponent(rest.slice(8).replace(/:(append|clear)$/, "")), act = (rest.match(/:(append|clear)$/) || [])[1];
      if (act === "append") { const x = append(r, body.values); later(); return json(Object.assign({ spreadsheetId: sheet.id }, x)); }
      if (act === "clear") { const a = parse(r); if (a && sheet.tabs[a.t]) for (let i = a.r0; i <= Math.min(a.r1, a.r0 + 5000); i++) delete sheet.tabs[a.t][i]; later(); return json({ spreadsheetId: sheet.id }); }
      write(r, body.values); later(); return json({ spreadsheetId: sheet.id, updatedRange: r }); }
    return json({ spreadsheetId: sheet.id });
  }

  // Google's file window ("Pick my sheet"): a stand-in with four made-up files (Google Sheet, Excel,
  // .ods, CSV) and, when the app asks for it, an Upload tab for a file on this device.
  const fakeDoc = [{ id: "preview-picked-sheet", name: "My training", mimeType: "application/vnd.google-apps.spreadsheet", kind: "Google Sheet" },
    { id: "preview-picked-excel", name: "My training.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", kind: "Excel file" },
    { id: "preview-picked-ods", name: "My training.ods", mimeType: "application/vnd.oasis.opendocument.spreadsheet", kind: "OpenDocument file" },
    { id: "preview-picked-csv", name: "My training.csv", mimeType: "text/csv", kind: "CSV file" }];
  const MIME = { xlsx: fakeDoc[1].mimeType, xlsm: "application/vnd.ms-excel.sheet.macroEnabled.12", xls: "application/vnd.ms-excel", ods: fakeDoc[2].mimeType, csv: "text/csv", tsv: "text/tab-separated-values", numbers: "application/x-iwork-numbers-sffnumbers" };
  function Builder() { this.cb = () => {}; }
  ["setOAuthToken", "setDeveloperKey", "setAppId", "setTitle", "setOrigin", "enableFeature", "setLocale", "setSelectableMimeTypes"].forEach(k => { Builder.prototype[k] = function () { return this; }; });
  Builder.prototype.setCallback = function (f) { this.cb = f; return this; };
  Builder.prototype.addView = function (v) { if (v instanceof Upload) this.up = true; return this; };
  Builder.prototype.build = function () { const cb = this.cb, up = this.up; return { setVisible() {
    const d = document.createElement("div"); d.id = "gnpPick";
    d.setAttribute("style", "position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.55);display:grid;place-items:center;font:15px/1.4 system-ui,sans-serif");
    d.innerHTML = `<div role="dialog" aria-label="Google file window (preview stand-in)" style="background:#fff;color:#202124;border-radius:12px;max-width:420px;width:calc(100% - 32px);padding:18px">
      <p style="margin:0 0 4px;font-weight:700">Google's file window</p><p style="margin:0 0 12px;color:#5f6368;font-size:13px">Preview stand-in: on the real app Google shows your own files here.</p>
      ${fakeDoc.map((f, i) => `<button type="button" data-i="${i}" style="display:block;width:100%;text-align:left;padding:10px;margin:0 0 6px;border:1px solid #dadce0;border-radius:8px;background:#fff;color:inherit;font:inherit;cursor:pointer">${f.name}<br><small style="color:#5f6368">${f.kind}</small></button>`).join("")}
      ${up ? `<p style="margin:10px 0 4px;font-weight:700">Upload tab</p><label style="display:block;padding:10px;margin:0 0 6px;border:1px dashed #9aa0a6;border-radius:8px;cursor:pointer">Choose a file on this device<input type="file" hidden></label>` : ""}
      <button type="button" data-i="x" style="padding:8px 14px;border:0;background:none;color:#1a73e8;font:inherit;cursor:pointer">Cancel</button></div>`;
    d.addEventListener("click", ev => { const x = ev.target.closest("button"); if (!x) return; d.remove();
      cb(x.dataset.i === "x" ? { action: "cancel" } : { action: "picked", docs: [fakeDoc[+x.dataset.i]] }); });
    // Upload tab: Google would put the file in Drive first; here only its name and type go back, the file is not read
    d.addEventListener("change", ev => { const f = ev.target.files && ev.target.files[0]; if (!f) return; d.remove();
      cb({ action: "picked", docs: [{ id: "preview-uploaded", name: f.name, mimeType: MIME[(f.name.split(".").pop() || "").toLowerCase()] || f.type || "application/octet-stream" }] }); });
    document.body.append(d); } }; };
  function Upload() {}
  function View() {} ["setMode", "setFileIds", "setOwnedByMe", "setIncludeFolders", "setMimeTypes", "setQuery"].forEach(k => { View.prototype[k] = function () { return this; }; });
  window.google = { picker: { DocsView: View, DocsUploadView: Upload, PickerBuilder: Builder, ViewId: { SPREADSHEETS: "spreadsheets" }, DocsViewMode: { LIST: "list" }, Action: { PICKED: "picked", CANCEL: "cancel" }, Feature: {} } };
})();
