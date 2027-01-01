/* The Machines tab sorted on a PC while the phone holds the old order (verifier, 22 Dec).
   A machine save writes the whole row, name included, so the sorted-row check (SH1) skipped it and the save went over
   another machine's row. Rows after 200 had no check at all. Now such a save goes to the row that holds its own name;
   when the name is nowhere it goes to the first free row, never over another machine. A rename has the same protection.
   Uses the sheet kept in memory (tools/test/years.js). */
const { open, check } = require("../lib.js"), Y = require("../years.js");
const pad = r => [...(r || []), ...Array(14)].slice(0, 14).map(v => String(v ?? ""));
const start = async (n, more = {}) => { let S;
  const h = await open({ token: true, hash: "#today", now: "2026-12-16T09:00:00", ls: { "gl.practiceAsked": 1 }, ...more,
    mut: D => { D.mach = Array.from({ length: n }, (_, i) => pad(["Mach " + String(i + 1).padStart(3, "0"), "1", "", "5", "", "note " + (i + 1)])); S = Y.fake(D); if (n > 199) { S.tabs.Machines.rows = n + 1; } }, route: (page, ctx) => S.route(ctx) });
  await h.page.waitForTimeout(2500);
  const all = () => S.get("Machines!A2:N" + S.tabs.Machines.rows).map(pad), row = nm => all().filter(r => r[0] === nm);
  const sort = () => S.write([{ range: "Machines!A2", values: all().filter(r => r[0]).reverse() }]);   // Z to A, on the PC
  const names = () => all().map(r => r[0]).filter(Boolean).sort().join();
  const settle = async () => { await h.page.waitForFunction(() => window.__ev("queue.length === 0 && !flushing"), null, { timeout: 8000 }).catch(() => {}); await h.page.waitForTimeout(400); };
  return { h, S, all, row, sort, names, settle }; };

const cases = {
  async M1() { const { h, row, sort, names, settle } = await start(10), was = names(); sort();
    await h.ev(`saveMach("Mach 002", { 3: "2.5" })`); await settle();
    check("M1 after a sort, a saved machine changes only its own row", row("Mach 002").length === 1 && row("Mach 002")[0][3] === "2.5" && names() === was, [names(), row("Mach 002")]);
    check("M1 the machine that now sits in the old row keeps its values", (row("Mach 009")[0] || [])[5] === "note 9", row("Mach 009"));
    check("M1 nothing waits and no page errors", await h.ev("queue.length") === 0 && !h.errs.length, h.errs.slice(0, 2)); return h; },
  async M2() { const { h, S, row, names, settle } = await start(10), was = names();
    S.write([{ range: "Machines!A12:F12", values: [["PC machine", "1", "", "7", "", "from the PC"]] }]);   // the phone does not know this row is taken
    await h.ev(`saveMach("Phone machine A", { 3: "1" })`); await h.ev(`saveMach("Phone machine B", { 3: "2" })`); await h.ev(`saveMach("Phone machine A", { 4: "20" })`); await settle();
    check("M2 a new machine never goes over a row the PC filled", (row("PC machine")[0] || [])[5] === "from the PC", names());
    check("M2 both new machines are in the sheet once, with all their values", row("Phone machine A").length === 1 && row("Phone machine B").length === 1 && row("Phone machine A")[0][3] === "1" && row("Phone machine A")[0][4] === "20" && row("Phone machine B")[0][3] === "2", [row("Phone machine A"), row("Phone machine B")]);
    check("M2 every machine from before is still there", was.split(",").every(n => row(n).length === 1)); return h; },
  async M3() { const { h, row, sort, names, settle } = await start(300), was = names(); sort();
    await h.ev(`saveMach("Mach 290", { 3: "2.5" })`); await h.ev(`saveMach("Mach 004", { 3: "7.5" })`); await settle();
    check("M3 with 300 machines and a sort, rows after 200 are safe too", names() === was && row("Mach 290")[0][3] === "2.5" && row("Mach 004")[0][3] === "7.5", [row("Mach 290"), row("Mach 004"), row("Mach 011"), row("Mach 297")]);
    check("M3 the machines in the old rows keep their values", row("Mach 011")[0]?.[5] === "note 11" && row("Mach 297")[0]?.[5] === "note 297"); return h; },
  async M4() { const { h, row, sort, names, settle } = await start(10); sort();
    await h.ev(`renameLift("Mach 002", "New name", null)`).catch(() => {}); await h.ev(`saveMach("New name", { 3: "2.5" })`); await settle();
    check("M4 after a sort, a rename changes the machine's own row", row("New name").length === 1 && row("New name")[0][5] === "note 2" && row("Mach 002").length === 0, names());
    check("M4 a save after the rename goes to the same row, and no other machine is lost", row("New name")[0]?.[3] === "2.5" && row("Mach 009")[0]?.[5] === "note 9", [row("New name"), row("Mach 009")]); return h; },
  async M5() { const { h, S, row, names, settle } = await start(10), was = names();
    await h.ev(`saveMach("Mach 002", { 3: "2.5" })`); await h.ev(`saveMach("Added", { 3: "3" })`); await settle();
    check("M5 with no sort, a save and a new machine go where they went before", names() === [...was.split(","), "Added"].sort().join() && (S.get("Machines!A3:D3")[0] || [])[3] === "2.5" && (S.get("Machines!A12:A12")[0] || [])[0] === "Added", names()); return h; },
  async M6() { const { h, S, row, settle } = await start(10);
    S.write([{ range: "Machines!F3", values: [["changed on the PC"]] }, { range: "Machines!A12:F12", values: [["Both", "0.5", "", "7", "", "PC note"]] }]);
    await h.ev(`saveMach("Mach 002", { 3: "2.5" })`); await h.ev(`saveMach("Both", { 4: "20" })`); await settle();
    check("M6 a save changes only its own cells: a PC change in another cell stays", row("Mach 002")[0][3] === "2.5" && row("Mach 002")[0][5] === "changed on the PC", row("Mach 002"));
    check("M6 a machine made on the PC and on the phone is one row with both sets of values", row("Both").length === 1 && row("Both")[0].slice(1, 6).join() === "0.5,,7,20,PC note", row("Both"));
    await h.ev(`saveMach("Mach 003", { 5: "" })`); await settle();
    check("M6 a cell cleared on the phone is cleared in the sheet", row("Mach 003")[0][5] === "", row("Mach 003")); return h; },
  async M7() { const { h, S, row, sort, names, settle } = await start(10); let n = 0;
    S.fail = r => r.method === "POST" && /values:batchUpdate/.test(r.path) && JSON.stringify(r.body).includes("New name") && n++ === 0 ? "lost" : undefined;
    await h.ev(`renameLift("Mach 002", "New name", null)`).catch(() => {}); await settle(); sort(); await h.ev("flush()"); await settle();
    check("M7 a rename sent again after a lost answer (and a sort) makes no second row", n > 1 && row("New name").length === 1 && row("New name")[0][5] === "note 2" && names().split(",").length === 10, [n, names()]); return h; },
  async M8() { const { h, S, row, sort, names, settle } = await start(10);
    await h.ev("plApiLoad()"); S.fail = () => "abort"; for (const s of [`saveMach("Mach 002", { 3: "2.5" })`, `renameLift("Mach 002", "New name", null)`, `saveMach("New name", { 4: "20" })`, `saveMach("Added", { 3: "3" })`]) h.ev(s).catch(() => {});
    await h.page.waitForTimeout(1500); const waits = await h.ev("queue.length"); sort(); S.write([{ range: "Machines!A12:F12", values: [["PC machine", "1", "", "7", "", "PC"]] }]); S.fail = null; await h.ev("flush()"); await settle();
    check("M8 changes made with no signal, then a sort: each goes to its own machine", waits >= 4 && await h.ev("queue.length") === 0 && row("New name").length === 1 && row("New name")[0].slice(3, 6).join() === "2.5,20,note 2" && row("Mach 009")[0]?.[5] === "note 9" && row("PC machine")[0]?.[5] === "PC" && row("Added")[0]?.[3] === "3" && row("Mach 002").length === 0, [waits, names(), row("New name")]); return h; },
  async M9() { const { h, S, row, names, settle } = await start(10);
    S.write([{ range: "Machines!A3:A11", values: S.get("Machines!A4:A11").map(r => [r[0]]).concat([[""]]) }, { range: "Machines!F3:F11", values: S.get("Machines!F4:F11").map(r => [r[0]]).concat([["left over"]]) }]);   // Mach 002 deleted on the PC; row 11 keeps a cell but no name
    await h.ev(`saveMach("Mach 002", { 3: "2.5" })`); await settle();
    check("M9 a machine deleted on the PC comes back whole on an empty row, not over the next one", row("Mach 003")[0]?.[5] === "note 3" && row("Mach 002").length === 1 && row("Mach 002")[0].slice(3, 6).join() === "2.5,,note 2" && names().split(",").length === 10, [names(), row("Mach 002")]); return h; },
  async N1() { const { h, S, row, settle } = await start(10);
    S.write([{ range: "Machines!A3:F3", values: [["Mach 002 (left)", "0.5", "", "5", "20", "PC note"]] }]); await h.ev(`saveMach("Mach 002", { 3: "2.5" })`); await settle();
    check("N1 a machine renamed on the PC: both names keep all their settings", row("Mach 002 (left)")[0]?.slice(1, 6).join() === "0.5,,5,20,PC note" && row("Mach 002")[0]?.slice(1, 6).join() === "1,,2.5,,note 2", [row("Mach 002 (left)"), row("Mach 002")]);
    S.write([{ range: "Machines!A4", values: [["Mach three"]] }]); await h.ev(`renameLift("Mach 003", "Third", null)`).catch(() => {}); await settle();
    check("N1 a machine renamed on both devices keeps its settings under both names", row("Mach three")[0]?.[5] === "note 3" && row("Third")[0]?.[5] === "note 3", [row("Mach three"), row("Third")]); return h; },
  async N2() { const { h, S, row, sort, names, settle } = await start(10), was = names(); sort(); let n = 0;
    S.fail = r => r.method === "GET" && /Machines!A2:N/.test(decodeURIComponent(r.url)) && !/Log!/.test(decodeURIComponent(r.url)) && n++ === 0 ? "abort" : undefined;
    await h.ev(`saveMach("Mach 002", { 3: "2.5" })`); await h.page.waitForTimeout(2500); await h.ev("flush()"); await settle();
    check("N2 when the tab cannot be read, the save waits and does not go to the old row", n > 1 && names() === was && row("Mach 002")[0][3] === "2.5" && row("Mach 009")[0]?.[5] === "note 9", [n, names()]); return h; },
  async N3() { const { h, S, row, settle } = await start(10);
    S.fail = () => "abort"; h.ev(`enqueue([{ range: "Log!T5", values: [["a note"]] }])`).catch(() => {}); h.ev(`saveMach("Mach 002", { 3: "2.5" })`).catch(() => {}); await h.page.waitForTimeout(1500);
    S.fail = r => /Machines!/.test(decodeURIComponent(r.url) + JSON.stringify(r.body || "")) ? 400 : undefined; await h.ev("flush()"); await h.page.waitForTimeout(600);
    const waits = () => h.ev(`queue.map(q => q.data.map(d => d.range).join())`), note = () => (S.get("Log!T5:T5")[0] || [])[0], on = (w, tab) => w.filter(x => x.includes(tab + "!")).length; let w = await waits();   // the app can save its own settings in this time, so the check names the writes and does not count them
    check("N3 a machine save that Google refuses does not hold back the note before it", note() === "a note" && !on(w, "Log") && on(w, "Machines") === 1, [note(), w]);
    await h.ev("skipChange()"); await settle(); w = await waits(); check("N3 Skip drops the machine save, not another change", note() === "a note" && !on(w, "Log") && !on(w, "Machines") && row("Mach 002")[0][3] === "5", [note(), w, row("Mach 002")]); return h; },
};
(async () => { await Promise.all(Object.values(cases).map(async f => { const h = await f(); await h.browser.close(); })); })();
