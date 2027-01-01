// A change that is on its way when the coach view or the practice starts is not lost: it waits, and then it goes to the person's own sheet.
const { open, rested, until, check } = require("../lib.js"), { FakeSheet } = require("../monkey-sheet.js");
const O = { now: "2026-12-21T09:00:00", hash: "#train", token: true, sheet: true }, ok = { status: 200, contentType: "application/json" };
// h.stop(re): the next request that fits waits until go(); reads and writes of the lifter's sheet go to a sheet of its own
const phone = async (own, other) => {
  const h = await open({ ...O, sheet: own || true }); await rested(h); const L = other || new FakeSheet(JSON.parse(await h.ev("JSON.stringify(D)"))); h.L = L; h.sentL = [];
  let held = null; h.stop = re => { held = { re }; held.hit = new Promise(r => held.in = r); held.go = new Promise(r => held.out = r); const x = held; return { hit: x.hit, go: () => x.out() }; };
  await h.page.route(/googleapis\.com|plan-tools\.js/, async route => {
    const q = route.request(), u = decodeURIComponent(q.url()); if (held && held.re.test(q.method() + " " + u)) { const x = held; held = null; x.in(); await x.go; }
    if (!/\/LIFTER/.test(u)) return route.fallback(); if (q.method() !== "GET") h.sentL.push(q.postData());
    if (h.no) return route.fulfill({ ...ok, status: h.no, body: "{}" }); const r = L.handle(q.method(), q.url(), q.postData()); return r ? route.fulfill({ ...ok, status: r.status, body: JSON.stringify(r.body) }) : route.abort(); });
  await h.ev(`(pickSheet = async () => "LIFTER", gfetch = async () => ({ json: async () => ({ name: "Log", owners: [{ displayName: "Alex Smith" }] }) }), 1)`);
  return h; };
const H = h => h.sheet.read("Log!H5:H5")?.[0]?.[0] ?? "", set = (h, v) => h.ev(`(enqueue([{ range: "Log!H5", values: [["${v}"]] }]), 1)`);
const waits = h => h.ev(`queue.filter(q => q.data[0].range === "Log!H5").length`);   // the app can have a settings save of its own
const back = async h => { await h.ev("cvExit().then(() => 1)"); await until(h, `!queue.some(q => q.data[0].range === "Log!H5")`, 15000).catch(() => {}); };
(async () => {
  const h = await phone(), was = JSON.stringify(h.L.read("Log!A5:AV60"));
  // the row names of the change are read, and then the coach view opens. The row is another lift in the sheet of the lifter
  let s = h.stop(/^GET .*Log!A5:C5/); await set(h, 41); await s.hit; const o = h.ev("cvOpen().then(() => 1)"); await until(h, "!!CV()", 9000); s.go(); await o;
  check("coach view opens in the middle of a send: the change still waits", await waits(h) === 1 && H(h) !== "41", [await waits(h), H(h)]);
  check("no red message in coach view", !(await h.ev('document.querySelector("#banner").innerText')), await h.ev('document.querySelector("#banner").innerText'));
  check("the coach view shows the sheet of the lifter", await h.ev("D.sid") === "LIFTER"); await back(h);
  check("after the coach view the change is in the own sheet", H(h) === "41", H(h));
  // the write is on its way: it arrives in the own sheet, once
  s = h.stop(/^POST /); await set(h, 42); await s.hit; const o3 = h.ev("cvOpen().then(() => 1)"); await o3; check("a write with no answer yet does not hold up the coach view", await h.ev("D.sid") === "LIFTER"); s.go(); await until(h, "!flushing", 9000);
  check("a write that is on its way arrives in the own sheet", H(h) === "42" && await waits(h) === 0, [H(h), await waits(h)]);
  // a direct write (a plan, an import) says that nothing was saved
  check("a direct write in coach view is refused", await h.ev(`api("POST", "/values:batchUpdate", { data: [] }).then(() => "saved", e => errSay(e, "Could not save."))`) === "Could not save. You are in coach view, which changes no sheet. Tap Back to my sheet, then try again.");
  await back(h); check("nothing was sent to the sheet of the lifter", !h.sentL.length && JSON.stringify(h.L.read("Log!A5:AV60")) === was, h.sentL);
  // another window of the app opens the coach view: this one sends nothing to, and reads no row from, the sheet of the lifter
  s = h.stop(/^GET .*Log!A5:C5/); await set(h, 43); await s.hit; await h.ev(`(localStorage.setItem("gl.cview", JSON.stringify({ id: "LIFTER", who: "Alex Smith", at: 1 })), 1)`); s.go(); await until(h, "!flushing", 9000);
  check("coach view in another window: the change waits", await waits(h) === 1 && !h.sentL.length, h.sentL); await back(h); check("and then goes to the own sheet", H(h) === "43", H(h));
  // it waited with no signal, and its answer comes in coach view: the bar goes away
  h.state.mode = "offline"; await set(h, 46); await until(h, 'document.querySelector("#banner").innerText.includes("waiting")', 9000); h.state.mode = "ok"; s = h.stop(/^POST /); h.ev("flush().then(() => 1)"); await s.hit; await h.ev("cvOpen().then(() => 1)"); s.go(); await until(h, "!flushing", 9000);
  check("no bar says that a saved change waits", await until(h, '!document.querySelector("#banner").innerText', 4000), await h.ev('document.querySelector("#banner").innerText')); await back(h);
  // another window sent the same change while this one was in coach view, and then another phone changed the cell
  s = h.stop(/^GET .*Log!A5:C5/); await set(h, 47); await s.hit; await h.ev("cvOpen().then(() => 1)"); s.go(); await until(h, "!flushing", 9000); await h.ev(`(localStorage.setItem("gl.qSent", JSON.stringify(queue.map(q => q.id))), localStorage.setItem("gl.queue", "[]"), 1)`); h.sheet.write("Log!H5", [["50"]], "RAW"); await back(h); await rested(h);
  check("a change that another window sent does not go out again", H(h) === "50" && await h.ev("D.log[0][7]") === "50", [H(h), await h.ev("D.log[0][7]")]);
  // the window that did not open coach view: it kept the change, the other window sent it, and then the signal comes back here
  await h.ev(`(queue.push({ id: "w1", data: [{ range: "Log!H5", values: [["49"]] }], t: 1 }), localStorage.setItem("gl.qSent", '["w1"]'), dispatchEvent(new Event("online")), 1)`); await rested(h); check("nor from the other window", H(h) === "50", H(h));
  s = h.stop(/^GET .*LIFTER/); await set(h, 48); await until(h, "flushing", 9000); const o4 = h.ev("cvOpen().then(() => 1)"); await s.hit; await until(h, "!flushing", 9000); await h.ev(`(queue.length || (queue.push({ id: "w2", data: [{ range: "Log!H5", values: [["48"]] }], t: 1 })), localStorage.setItem("gl.qSent", JSON.stringify(queue.map(q => q.id))), localStorage.setItem("gl.queue", "[]"), 1)`); h.sheet.write("Log!H5", [["51"]], "RAW"); h.no = 403; s.go(); await o4; await rested(h);
  check("nor when the sheet of the lifter is refused", H(h) === "51" && !(await h.ev("!!CV()")), H(h)); h.no = 0;
  check("no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  // practice starts while the file that the send needs still loads
  const p = await phone(); await p.ev(`(ptApi = null, ptLoad.p = null, 1)`); s = p.stop(/plan-tools\.js/); await set(p, 44); await s.hit; await p.ev("(startPractice(), 1)"); s.go(); await until(p, "!flushing", 9000);
  // the end of the practice loads the page again, and only the new page sends the change
  await p.ev("(endPractice(), 1)").catch(() => {}); for (const end = Date.now() + 20000; H(p) !== "44" && Date.now() < end;) await p.page.waitForTimeout(100);
  check("practice starts in the middle of a send: the change is in the sheet after it", H(p) === "44", H(p)); await p.browser.close();
})().catch(e => { console.error(e); process.exit(1); });
