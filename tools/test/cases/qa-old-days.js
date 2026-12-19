// A friend who finished setup before 1.200.0 picked Mon, Wed and Fri, but setup left the template's Mon..Sat in Program
// column B, so their plan ran Mon, Tue, Wed. On load the app puts their picked days in column B once (settings.wdFix).
// Days moved by hand (column B not the template's pattern) are never changed, and the fix does not run a second time.
const { open, check } = require("../lib.js");
const { PROFILES } = require("../friends.js");
const nf = PROFILES.find(p => p.name === "new-friend");
const DAYS = `["14","15","16","17","18","19","20"].map(d => (planFor(new Date("2026-12-" + d + "T12:00:00")) || {}).code || "rest").join(" ")`;
const progB = h => h.writes.map(w => { try { return JSON.parse(w); } catch (_) { return {}; } }).flatMap(j => (j.data || [])).filter(d => /^Program!B/.test(d.range)).map(d => d.range + "=" + d.values[0][0]);
// set up the old way: their days are in settings, column B still holds D1..D6 = Mon..Sat (or their own 3-day plan on Mon, Tue, Wed)
const OLD = Object.assign({}, nf.opt.settings, { wdays: [0, 2, 4], startDate: "2026-12-14", name: "Sam" });
const three = D => { D.prog = D.prog.filter(v => /^D[1-3]$/.test(v[0])); };
const run = async (tag, o) => { const h = await open(Object.assign({}, nf.opt, { settings: Object.assign({}, OLD, o.settings), ls: { "gl.onboarded": true }, mut: o.mut }));
  await h.page.waitForTimeout(1200); const r = { w: progB(h), days: await h.ev(DAYS), flag: await h.ev("settings.wdFix || 0"), q: await h.ev("queue.length"), errs: h.errs.slice(0, 3) }; await h.browser.close(); return r; };
(async () => {
  let r = await run("template", {});
  check("old setup, template plan: column B gets Mon, Wed, Fri for D1-D3 through the write queue", r.w.includes("Program!B5=Mon") && r.w.includes("Program!B12=Wed") && r.w.includes("Program!B18=Fri"), r.w.slice(0, 8));
  check("old setup, template plan: the plan now runs D1 rest D2 rest D3 rest rest", r.days === "D1 rest D2 rest D3 rest rest", r.days);
  check("old setup: the fix is marked done in the settings that follow the sheet", r.flag === 1 && !r.errs.length, r);
  r = await run("own 3-day plan", { mut: D => { three(D); D.prog.forEach(v => { v[1] = { D1: "Mon", D2: "Tue", D3: "Wed" }[v[0]]; }); } });
  check("old setup, their 3-day plan on Mon, Tue, Wed: it moves to Mon, Wed, Fri", r.days === "D1 rest D2 rest D3 rest rest" && r.w.includes("Program!B5=Mon") && r.w.some(x => /=Fri$/.test(x)), r);
  r = await run("moved by hand", { mut: D => { three(D); D.prog.forEach(v => { v[1] = { D1: "Tue", D2: "Thu", D3: "Sat" }[v[0]]; }); } });
  check("days moved by hand (Tue, Thu, Sat) are left alone", !r.w.length && r.days === "rest D1 rest D2 rest D3 rest", r);
  r = await run("done before", { settings: { wdFix: 1 } });
  check("the fix runs once: with the mark set, the template days are not written again", !r.w.length, r.w.slice(0, 3));
  // the owner (no picked days) is never touched
  const o = await open(PROFILES.find(p => p.name === "owner").opt); await o.page.waitForTimeout(1200);
  check("owner: no Program column B write", !progB(o).length && !(await o.ev("settings.wdFix")), progB(o).slice(0, 3)); await o.browser.close();
})();
