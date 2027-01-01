// Finish time (31 Dec, fault 34): a gym that closes at 00:00 was read as this morning, so at 20:00 no set "will fit".
const { open, check } = require("../lib.js");
(async () => {
  const run = async (now, leave, close) => { const h = await open({ fast: true, now, hash: "#train", token: true });
    const v = await h.ev(`(() => { settings.gyms = [{ id: "g1", name: "City" }]; gymNow = () => settings.gyms[0]; settings.gymClose = { g1: "${close}" }; settings.leaveBy = ${leave ? `{ day: isoDay(today0()), t: "${leave}" }` : "null"};
      const x = dayRows(week, day)[0]; x.load = "60"; x.s[0] = { reps: "10", rir: "2", load: "60", split: "", part: "", side: "", v: "" }; ls.set("gl.sess", { [sessKey()]: { start: Date.now() - 3e5, end: Date.now() } }); return finishEst(week, day); })()`);
    await h.browser.close(); return v; };
  let v = await run("2026-12-21T20:00:00", "", "00:00"); check("20:00, the gym closes at 00:00: no warning", v && !v.warn, v);
  v = await run("2026-12-21T20:00:00", "00:30", ""); check("20:00, leave at 00:30: no warning", v && !v.warn, v);
  v = await run("2026-12-21T23:50:00", "", "00:00"); check("23:50, the gym closes at 00:00: a warning", v && /City closes at 00:00/.test(v.warn), v);
  v = await run("2026-12-21T20:00:00", "", "20:10"); check("CONTROL 20:00, the gym closes at 20:10: a warning", v && /closes at 20:10/.test(v.warn), v);
  v = await run("2026-12-21T20:00:00", "19:00", ""); check("CONTROL a leave time that is over still warns", v && /leave by 19:00/.test(v.warn), v);
  v = await run("2026-12-22T00:20:00", "", "00:30"); check("CONTROL 00:20, the gym closes at 00:30: a warning", v && /closes at 00:30/.test(v.warn), v);
})();
