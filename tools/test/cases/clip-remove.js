// Privacy audit (22 Dec): removing a demo clip closes its public link, and a clip that stays public is never shown as removed.
const { open, check } = require("../lib.js");
const { PROFILES } = require("../friends.js");
const f3 = PROFILES.find(p => p.name === "friend-3wk").opt;
const opt = Object.assign({}, f3, { token: true, ls: { "gl.onboarded": true }, settings: Object.assign({}, f3.settings, { age: 30, dob: "1996-06-01", ageOk: { band: "adult" }, coachOwn: "samcoach", drive: true }) });
const LIFT = "Bench press";
// run one removal: reply(url) gives the HTTP status, 0 = no signal; act = the button; taps = how many clicks
const run = (h, { act, rows, sheet = rows, status, taps = 1, inRow = "CLIPCLIPCLIPCLIPCLIP1", gone = "Permission not found: anyoneWithLink.", yes = false }) => h.ev(`(async () => {
  const log = [], of = window.fetch, st = ${status}; demoLibShow = () => {}; window.confirm = () => { log.push("ask"); return ${yes}; };   // no real Drive frame in the test
  window.fetch = async (u, o = {}) => { u = String(u);
    if (/gviz/.test(u)) throw new TypeError("Failed to fetch");
    if (/Demos!A2/.test(decodeURIComponent(u))) {   // the whole list: what the library holds now, which can be newer than the app's copy
      const s = st("list"), vals = []; if (!s) throw new TypeError("Failed to fetch");
      for (const v of ${JSON.stringify(sheet)}) vals[v.row - 2] = [v.owner, v.ex, v.mach, v.tier, v.clip];
      return new Response(s === 200 ? JSON.stringify({ values: Array.from(vals, v => v || []) }) : "{}", { status: s }); }
    if (!/permissions\\/anyoneWithLink|Demos!|Demos%21/.test(u)) return of(u, o);
    const what = /anyoneWithLink/.test(u) ? "link" : o.method === "POST" ? "row" : "read", s = st(what); log.push(what);
    await new Promise(r => setTimeout(r, 40)); if (!s) throw new TypeError("Failed to fetch");
    return new Response(s === 200 && what === "read" ? JSON.stringify({ values: [["${inRow}"]] }) : s === 404 ? JSON.stringify({ error: { code: 404, message: "${gone}" } }) : "{}", { status: s }); };
  demoLib = { at: Date.now(), rows: ${JSON.stringify(rows)} }; saveMach("${LIFT}", { 5: "drive:CLIPCLIPCLIPCLIPCLIP1" });
  const el = demoSheetEl(); el.classList.add("on");
  el.innerHTML = '<button data-act="${act}" data-hold="1" data-row="7" data-id="CLIPCLIPCLIPCLIPCLIP1" data-n="${LIFT}" data-vr="">Hold</button>';
  const b = el.querySelector("button");
  for (let i = 0; i < ${taps}; i++) b.click();   // detail 0, as the keyboard and a finished hold do
  await new Promise(r => setTimeout(r, 400));
  for (let i = 0; i < 80 && /…$/.test(b.textContent) && b.disabled && machOf("${LIFT}").demo; i++) await new Promise(r => setTimeout(r, 50));   // a loaded machine needs more than 0.4 s
  window.fetch = of;
  return { log, text: b.textContent, disabled: b.disabled, clip: machOf("${LIFT}").demo || "", left: demoLib.rows.length };
})()`);
const row = (n, o) => ({ row: n, owner: "samcoach", ex: "bench press", mach: "", tier: "setup", clip: "CLIPCLIPCLIPCLIPCLIP1", ...o });
(async () => {
  const h = await open(opt); await h.page.waitForTimeout(700);
  let r = await run(h, { act: "demoremove", rows: [row(7), row(8, { tier: "feel" }), row(9, { clip: "OTHER" })], status: `() => 200` });
  check("remove: the public link closes first, then both library rows go", r.log.join() === "link,read,row,read,row" && r.left === 1 && r.clip === "", r);
  r = await run(h, { act: "demoremove", rows: [row(7)], status: `() => 0` });
  check("remove with no signal: the clip stays and the app says it is not removed", r.clip !== "" && r.left === 1 && /^Not removed/.test(r.text) && !r.disabled, r);
  r = await run(h, { act: "demoremove", rows: [row(7)], status: `() => 500` });
  check("remove when Google refuses: the clip stays and the app says so", r.clip !== "" && /^Not removed/.test(r.text), r);
  r = await run(h, { act: "demoremove", rows: [row(7)], status: `w => w === "link" ? 404 : 200` });
  check("remove when the link is already closed: the clip goes", r.clip === "" && r.left === 0, r);
  r = await run(h, { act: "demoremove", rows: [row(7)], status: `() => 200`, taps: 2 });
  check("remove tapped twice fast: one request each", r.log.join() === "link,read,row", r);
  r = await run(h, { act: "demoremove", rows: [], status: `() => 0` });
  check("a clip the list does not know, no signal: it stays (a share that lost its signal leaves such a clip public)", r.clip !== "" && /^Not removed/.test(r.text), r);
  r = await run(h, { act: "demoremove", rows: [], status: `w => w === "link" ? 404 : 200` });
  check("a clip that was never shared goes with no question", r.clip === "" && r.log.join() === "link", r);
  r = await run(h, { act: "demoremove", rows: [], status: `() => 404`, gone: "File not found: CLIP." });
  check("Google cannot find the file and the person says no: the clip stays", r.clip !== "" && r.log.join() === "link,ask" && /^Not removed/.test(r.text), r);
  r = await run(h, { act: "demoremove", rows: [], status: `() => 404`, gone: "File not found: CLIP.", yes: true });
  check("Google cannot find the file and the person says yes: the clip goes", r.clip === "", r);
  r = await run(h, { act: "demoremove", rows: [row(7)], status: `() => 200`, inRow: "SOMEONE-ELSES-CLIP-00001" });
  check("the library row now holds another clip: that row is not emptied", r.log.join() === "link,read" && r.clip === "" && r.left === 0, r);
  r = await run(h, { act: "demoremove", rows: [row(7)], status: `w => w === "row" ? 0 : 200` });
  check("remove, signal lost after the link closed: the clip stays and the app says the library still lists it", r.clip !== "" && r.left === 1 && /library still lists/.test(r.text) && !r.disabled, r);
  r = await run(h, { act: "demoremove", rows: [row(7)], status: `w => w === "link" ? 200 : 403` });
  check("an account that can no longer edit the library can still remove its clip", r.clip === "", r);
  r = await run(h, { act: "demoremove", rows: [], sheet: [row(12)], status: `() => 200` });
  check("remove: a row added on another phone goes too", r.log.join() === "link,read,row" && r.left === 0 && r.clip === "", r);
  r = await run(h, { act: "demounpub", rows: [row(7)], sheet: [row(7), row(12, { tier: "feel" })], status: `() => 200` });
  check("take out of the library: a row added on another phone keeps the link open", r.log.join() === "read,row" && r.left === 1, r);
  r = await run(h, { act: "demounpub", rows: [row(7)], status: `() => 200`, taps: 2 });
  check("take out of the library tapped twice fast: one request each", r.log.join() === "link,read,row", r);
  r = await run(h, { act: "demounpub", rows: [row(7)], status: `() => 0` });
  check("take out of the library with no signal: the row stays, so it can be tried again", r.left === 1 && /^Not removed/.test(r.text) && !r.disabled, r);
  r = await run(h, { act: "demounpub", rows: [row(7)], status: `w => w === "link" ? 500 : 200` });
  check("take out of the library when the link does not close: the row stays", r.left === 1 && r.log.join() === "link", r);
  r = await run(h, { act: "demounpub", rows: [row(7), row(8, { tier: "feel" })], status: `() => 200` });
  check("take one of two rows out: the link stays open for the other row", r.log.join() === "read,row" && r.left === 1, r);
  // the real button carries the clip's id
  const id = await h.ev(`(async () => { const b = document.createElement("button"); b.dataset.demoplay = "CLIPX"; b.dataset.demoname = "${LIFT}"; document.body.append(b); b.click(); await new Promise(r => setTimeout(r, 200)); b.remove(); return demoSheetEl().querySelector("[data-act=demoremove]").dataset.id; })()`);
  check("the clip sheet's remove button knows which clip it removes", id === "CLIPX", id);
  check("no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
