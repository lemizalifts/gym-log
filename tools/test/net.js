/* Network fault harness (T33-T36, T39). A fake Google Sheet that lives in this Node process, reached through a network
   whose faults a test can change while the app runs. Two phones can open the same fake sheet.
   const S = sheet()                 a sheet made from seed.json (S.tabs[tab][row][col], 1-based rows, 0-based cols)
   const h = await netOpen(S, opt)   open() from lib.js, with every Google request going to S through S.net
   S.net = { offline, portal, latency, kbps, loss, lostAfterWrite }   change it at any time:
     offline         every request fails (no signal; use h.page.context().setOffline too, so the browser fires its events)
     portal          a captive portal: every Google request gets an HTML login page (status portalStatus, default 200)
     latency         ms added to every request (half before Google reads or writes the sheet, half after)
     kbps            request and answer bytes are sent at this speed
     loss            share of requests (0-1) whose packets are lost: they wait 2-12 s, and half of those never answer
     lose            the next N requests are lost for sure (no answer)
     lostAfterWrite  (with loss or lose) a lost write may reach the sheet before its answer is lost (true = always, false = never)
   S.get(tab, a1) -> 2D values, S.writes = every write Google got (after the network), S.log = request lines. */
const fs = require("fs"), path = require("path");
const { open } = require("./lib.js");
const SEED = path.join(__dirname, "seed.json");
const BASE = { mach: ["Machines", 2], log: ["Log", 5], prog: ["Program", 5], targets: ["Targets", 1], daily: ["Daily", 6], review: ["Weekly Review", 7], lib: ["Library", 5], tape: ["Tape", 5], rvHead: ["Weekly Review", 3] };
const TABS = ["Log", "Program", "Targets", "Daily", "Weekly Review", "Library", "Machines", "Tape", "Cardio", "Feedback", "App settings", "Gyms"];
const col = c => [...c].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
function a1(r) {   // "'Weekly Review'!A7:BU31" -> { tab, r0, c0, r1, c1 }
  const m = /^(?:'([^']+)'|([^!]+))!([A-Z]+)(\d*)(?::([A-Z]+)(\d*))?$/.exec(r); if (!m) return null;
  return { tab: m[1] || m[2], c0: col(m[3]), r0: m[4] ? +m[4] : 1, c1: m[5] ? col(m[5]) : col(m[3]), r1: m[6] ? +m[6] : (m[5] ? 1e5 : +m[4] || 1e5) };
}
exports.sheet = (seed) => {
  const D = seed || JSON.parse(fs.readFileSync(SEED)), tabs = {}; TABS.forEach(t => tabs[t] = {});
  for (const [k, [t, b]] of Object.entries(BASE)) (D[k] || []).forEach((row, i) => { if (row && row.length) tabs[t][b + i] = row.map(v => v == null ? "" : String(v)); });
  const S = { tabs, writes: [], log: [], ver: 1, net: {}, rnd: mulberry(7) };
  S.get = (tab, r) => { const g = a1(tab + "!" + r) || a1(r); const out = [], rows = S.tabs[g.tab] || {};
    const last = Math.min(g.r1, Math.max(0, ...Object.keys(rows).map(Number)));
    for (let i = g.r0; i <= last; i++) { const row = rows[i] || []; const v = row.slice(g.c0, g.c1 + 1); while (v.length && v[v.length - 1] === "") v.pop(); out.push(v); }
    while (out.length && !out[out.length - 1].length) out.pop(); return out; };
  S.put = (range, values, user) => {   // user = USER_ENTERED: a leading ' only marks text, as in Google
    if (user) values = (values || []).map(vs => (vs || []).map(v => typeof v === "string" && v[0] === "'" ? v.slice(1) : v)); const g = a1(range); if (!g) return; const rows = S.tabs[g.tab] || (S.tabs[g.tab] = {});
    (values || []).forEach((vs, k) => { const row = rows[g.r0 + k] || (rows[g.r0 + k] = []); (vs || []).forEach((v, j) => { while (row.length <= g.c0 + j) row.push(""); row[g.c0 + j] = v == null ? "" : String(v); }); }); S.ver++; };
  S.append = (range, values) => { const g = a1(range), rows = S.tabs[g.tab] || (S.tabs[g.tab] = {}); let r = Math.max(0, ...Object.keys(rows).map(Number)) + 1;
    S.put(`'${g.tab}'!${String.fromCharCode(65 + g.c0)}${r}`, values); };
  return S;
};
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const wait = ms => new Promise(r => setTimeout(r, ms));
const PORTAL = "<!DOCTYPE html><html><head><title>Sign in to Station WiFi</title></head><body><form>Accept the terms to get online</form></body></html>";
exports.route = (S) => async (page) => {
  await page.route(/googleapis\.com|docs\.google\.com|accounts\.google\.com/, async route => {
    const q = route.request(), u = new URL(q.url()), body = q.postData() || "", n = S.net, method = q.method();
    S.log.push(method + " " + decodeURIComponent(u.pathname + u.search).slice(0, 160));
    if (n.offline) return route.abort("internetdisconnected").catch(() => {});
    if (n.portal) return route.fulfill({ status: n.portalStatus || 200, contentType: "text/html; charset=utf-8", body: PORTAL }).catch(() => {});
    let lost = false;
    if (n.lose > 0) { n.lose--; lost = true; }
    else if (n.loss && S.rnd() < n.loss) { await wait(2000 + S.rnd() * 10000); lost = S.rnd() < 0.5; }
    const lat = n.latency || 0; if (lat) await wait(lat / 2);   // half on the way to Google: the sheet is read or written then
    if (n.kbps) await wait(body.length * 8 / n.kbps);
    if (n.offline) return route.abort("internetdisconnected").catch(() => {});   // the signal went while the request was on its way (elevator)
    const isWrite = method !== "GET", lostWrite = lost && isWrite && (n.lostAfterWrite === true || (n.lostAfterWrite !== false && S.rnd() < 0.5));
    if (lost && !lostWrite) { await wait(20000); return route.abort("timedout").catch(() => {}); }
    let out = {};
    if (/drive\/v3\/files\/[^/]+$/.test(u.pathname) && method === "GET") out = { modifiedTime: "v" + S.ver };
    else if (/sheets\.googleapis/.test(u.hostname)) {
      const p = decodeURIComponent(u.pathname.replace(/^\/v4\/spreadsheets\/[^/:]+/, ""));
      if (method === "POST" && u.pathname === "/v4/spreadsheets") { S.created = (S.created || 0) + 1; out = { spreadsheetId: "x" }; }
      else if (method === "GET" && p === "/values:batchGet") out = { valueRanges: u.searchParams.getAll("ranges").map(r => ({ range: r, values: S.get("", r) })) };
      else if (method === "GET" && p === "") out = { sheets: Object.keys(S.tabs).map((t, i) => ({ properties: { sheetId: i, title: t, gridProperties: { rowCount: 2000, columnCount: 80 } } })) };
      else if (method === "GET" && p.startsWith("/values/")) out = { values: S.get("", p.slice(8)) };
      else if (p === "/values:batchUpdate") { const j = JSON.parse(body); (j.data || []).forEach(d => S.put(d.range, d.values, j.valueInputOption === "USER_ENTERED")); S.writes.push(j); }
      else if (/:append$/.test(p)) { const j = JSON.parse(body); S.append(p.slice(8).replace(/:append$/, ""), j.values); S.writes.push({ append: p, values: j.values }); }
      else if (method === "PUT" && p.startsWith("/values/")) { const j = JSON.parse(body); S.put(p.slice(8), j.values, /USER_ENTERED/.test(u.search)); S.writes.push(j); }
      else if (p === ":batchUpdate") { const j = JSON.parse(body); (j.requests || []).forEach(r => { if (r.addSheet) S.tabs[r.addSheet.properties.title] ||= {}; }); out = { replies: [] }; }
      else return route.abort().catch(() => {});
    } else return route.abort().catch(() => {});
    const txt = JSON.stringify(out);
    if (lostWrite) { await wait(20000); return route.abort("timedout").catch(() => {}); }   // it reached the sheet, the answer did not reach the phone
    if (lat) await wait(lat / 2);   // the other half on the way back
    if (n.kbps) await wait(txt.length * 8 / n.kbps);
    return route.fulfill({ status: 200, contentType: "application/json", body: txt }).catch(() => {});
  });
};
exports.netOpen = (S, opt = {}) => open(Object.assign({ token: true }, opt, { route: async (page, ctx) => { await exports.route(S)(page); if (opt.route) await opt.route(page, ctx); } }));
