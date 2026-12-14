/* The block builder's Equipment question, the kit filter and eqOf read the tags the person saved (Machines col K) first. */
const { open, check } = require("../lib.js");
(async () => {
  const h = await open({ now: "2026-12-14T09:00:00", hash: "#plan/build", token: true });
  const base = await h.ev(`(() => { const o = Object.assign(pbDefaults(), { kit: "db" }); const b = pbBuild(o); return { names: [...new Set(b.ses.flatMap(s => s.ex.map(x => x.name)))], lib: libList().map(e => [e.name, eqOf(e.name)]) }; })()`);
  const mach = base.lib.find(([n, e]) => e === "machine" && !base.names.includes(n))[0];
  check("a machine lift is not in a dumbbell-only block", !base.names.includes(mach), mach);
  check("without saved tags the guess stays", (await h.ev(`eqSaved(${JSON.stringify(mach)})`)) === "", mach);
  // the person says: I do this one with dumbbells
  const tag = t => h.ev(`(() => { const n = ${JSON.stringify(mach)}; let i = machRow(n); if (i < 0) { D.mach.push([n]); i = D.mach.length - 1; } const v = D.mach[i]; while (v.length < 13) v.push(""); v[10] = ${JSON.stringify(t)}; return eqOf(n); })()`);
  check("saved tag free -> dumbbell work", (await tag("free,uni")) === "db");
  const pool = k => h.ev(`(() => { const o = Object.assign(pbDefaults(), { kit: "${k}" }); return kitHas(o.kit, eqOf(${JSON.stringify(mach)})); })()`);
  check("dumbbell-only block may now use it", (await pool("db")) === true); check("machines-and-cables block may not", (await pool("mc")) === false);
  check("kit filter: free weights yes, machine no", (await h.ev(`[inKit(${JSON.stringify(mach)}, "free"), inKit(${JSON.stringify(mach)}, "machine")]`)).join() === "true,false");
  check("saved tag cable", (await tag("cable")) === "cable"); check("saved tag pin + uni = machine", (await tag("pin,uni")) === "machine");
  check("saved tag bw", (await tag("bw")) === "bw"); check("only uni saved: falls back to the guess", (await tag("uni")) === "machine");
  const b2 = await h.ev(`(() => { const b = pbBuild(Object.assign(pbDefaults(), { kit: "full" })); return b.ses.length; })()`); check("builder still builds", b2 > 0, b2);
  check("no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
