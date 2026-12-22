// Privacy audit (22 Dec): removing a demo clip closes its public link, and a clip that stays public is never shown as removed.
const { open, check } = require("../lib.js");
const { PROFILES } = require("../friends.js");
const f3 = PROFILES.find(p => p.name === "friend-3wk").opt;
const opt = Object.assign({}, f3, { token: true, ls: { "gl.onboarded": true }, settings: Object.assign({}, f3.settings, { age: 30, dob: "1996-06-01", ageOk: { band: "adult" }, coachOwn: "samcoach", drive: true }) });
const LIFT = "Bench press";
// run one removal: reply(url) gives the HTTP status, 0 = no signal; act = the button; taps = how many clicks
const run = (h, { act, rows, status, taps = 1 }) => h.ev(`(async () => {
  const log = [], of = window.fetch, st = ${status}; demoLibShow = () => {};   // no real Drive frame in the test
  window.fetch = async (u, o = {}) => { u = String(u);
    if (!/permissions\\/anyoneWithLink|Demos!|Demos%21/.test(u)) return of(u, o);
    const what = /anyoneWithLink/.test(u) ? "link" : "row", s = st(what); log.push(what);
    await new Promise(r => setTimeout(r, 40)); if (!s) throw new TypeError("Failed to fetch");
    return new Response(s === 204 ? null : "{}", { status: s }); };
  demoLib = { at: Date.now(), rows: ${JSON.stringify(rows)} }; saveMach("${LIFT}", { 5: "drive:CLIPCLIPCLIPCLIPCLIP1" });
  const el = demoSheetEl(); el.classList.add("on");
  el.innerHTML = '<button data-act="${act}" data-hold="1" data-row="7" data-id="CLIPCLIPCLIPCLIPCLIP1" data-n="${LIFT}" data-vr="">Hold</button>';
  const b = el.querySelector("button");
  for (let i = 0; i < ${taps}; i++) b.click();   // detail 0, as the keyboard and a finished hold do
  await new Promise(r => setTimeout(r, 400)); window.fetch = of;
  return { log, text: b.textContent, disabled: b.disabled, clip: machOf("${LIFT}").demo || "", left: demoLib.rows.length };
})()`);
const row = (n, o) => ({ row: n, owner: "samcoach", ex: "bench press", mach: "", tier: "setup", clip: "CLIPCLIPCLIPCLIPCLIP1", ...o });
(async () => {
  const h = await open(opt); await h.page.waitForTimeout(700);
  let r = await run(h, { act: "demoremove", rows: [row(7), row(8, { tier: "feel" }), row(9, { clip: "OTHER" })], status: `() => 200` });
  check("remove: the public link closes first, then both library rows go", r.log.join() === "link,row,row" && r.left === 1 && r.clip === "", r);
  r = await run(h, { act: "demoremove", rows: [row(7)], status: `() => 0` });
  check("remove with no signal: the clip stays and the app says it is still public", r.clip !== "" && r.left === 1 && /still public/.test(r.text) && !r.disabled, r);
  r = await run(h, { act: "demoremove", rows: [row(7)], status: `() => 500` });
  check("remove when Google refuses: the clip stays and the app says so", r.clip !== "" && /still public/.test(r.text), r);
  r = await run(h, { act: "demoremove", rows: [row(7)], status: `w => w === "link" ? 404 : 200` });
  check("remove when the link is already closed: the clip goes", r.clip === "" && r.left === 0, r);
  r = await run(h, { act: "demoremove", rows: [row(7)], status: `() => 200`, taps: 2 });
  check("remove tapped twice fast: one request each", r.log.join() === "link,row", r);
  r = await run(h, { act: "demoremove", rows: [], status: `() => 0` });
  check("a clip that was never shared can be removed with no signal", r.clip === "", r);
  r = await run(h, { act: "demounpub", rows: [row(7)], status: `() => 0` });
  check("take out of the library with no signal: the row stays, so it can be tried again", r.left === 1 && /still public/.test(r.text) && !r.disabled, r);
  r = await run(h, { act: "demounpub", rows: [row(7)], status: `w => w === "link" ? 500 : 200` });
  check("take out of the library when the link does not close: the row stays", r.left === 1 && r.log.join() === "link", r);
  r = await run(h, { act: "demounpub", rows: [row(7), row(8, { tier: "feel" })], status: `() => 200` });
  check("take one of two rows out: the link stays open for the other row", r.log.join() === "row" && r.left === 1, r);
  // the real button carries the clip's id
  const id = await h.ev(`(async () => { const b = document.createElement("button"); b.dataset.demoplay = "CLIPX"; b.dataset.demoname = "${LIFT}"; document.body.append(b); b.click(); await new Promise(r => setTimeout(r, 200)); b.remove(); return demoSheetEl().querySelector("[data-act=demoremove]").dataset.id; })()`);
  check("the clip sheet's remove button knows which clip it removes", id === "CLIPX", id);
  check("no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
