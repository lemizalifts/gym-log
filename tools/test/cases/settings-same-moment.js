/* Two phones save a setting in the same moment: phone A reads the App settings tab, phone B writes, then A writes. Each phone changed another
   setting, so both changes must be in the sheet. And a clock 11 years ahead must not write an attendance record too long for the app to read back. */
const { open, check } = require("../lib.js"), F = require("../fakesheet.js");
const seed = () => JSON.parse(JSON.stringify(require("../seed.json"))), REAL = "2026-12-22T12:00:00Z";
const isWrite = d => (d || []).some(w => /^'App settings'!A(?!1:)/.test(w.range));
const phone = async (S, D, now, hold) => { const h = await open({ token: true, tz: "Europe/London", now, hash: "#today", mut: X => { for (const k in X) delete X[k]; Object.assign(X, JSON.parse(JSON.stringify(D))); },
    google: (route, u) => { const one = /values:batchGet/.test(u.pathname) && u.searchParams.getAll("ranges").join() === "'App settings'!A2:C300";
      if (!one || !hold || !hold.on) return S.handler(route, u);
      hold.read = 1; return S.handler(new Proxy(route, { get: (t, k) => k === "fulfill" ? async x => { await hold.gate; return t.fulfill(x); } : typeof t[k] === "function" ? t[k].bind(t) : t[k] }), u); } });
  await h.page.waitForTimeout(4500); return h; };
const until = async (h, f) => { for (let t = 0; t < 60 && !f(); t++) await h.page.waitForTimeout(150); return f(); };
const rowsOf = S => S.tabs["App settings"].rows.slice(1).filter(r => r && r[0]), val = (S, k) => rowsOf(S).filter(r => r[0] === k).map(r => String(r[1]).replace(/^'/, "")).join("+");
const same = async (name, a1, b1, prep) => { const D = seed(), S = F.make(D), hold = {}; let open1; hold.gate = new Promise(r => open1 = r);
  const a = await phone(S, D, REAL, hold); await a.ev("settings.stepGoal = 7000; settings.waterMl = 2000; saveSettings()"); await until(a, () => val(S, "waterMl") === "2000"); await a.page.waitForTimeout(500);
  if (prep) prep(S); const b = await phone(S, D, REAL); hold.on = 1; await a.ev(`${a1[0]}; saveSettings()`); await until(a, () => hold.read);
  await b.ev(`${b1[0]}; saveSettings()`); await until(b, () => val(S, b1[1]).split("+").includes(b1[2])); const n = S.writes.length; hold.on = 0; open1(); await until(a, () => S.writes.slice(n).some(isWrite)); await a.page.waitForTimeout(400);
  const r = [val(S, a1[1]), val(S, b1[1])]; for (const h of [a, b]) { await h.page.reload(); await h.page.waitForTimeout(3500); }
  const q = []; for (const h of [a, b]) q.push(await h.ev(`[${a1[3]}, ${b1[3]}].join()`));
  const keys = rowsOf(S).map(x => x[0]), dup = keys.filter((k, i) => keys.indexOf(k) !== i);
  check(name, r.every((x, i) => x.split("+").every(y => y === [a1, b1][i][2])) && q.every(x => x === `${a1[2]},${b1[2]}`) && (prep || !dup.length), { r, q, dup });
  await a.browser.close(); await b.browser.close(); };
const A = ["settings.waterMl = 2500", "waterMl", "2500", "settings.waterMl"], B = ["settings.stepGoal = 12000", "stepGoal", "12000", "settings.stepGoal"];
// phone B has just opened on a sheet that did not change (no full read), phone A saves, then B saves another setting at once
const justOpened = async () => { const D = seed(), S = F.make(D), a = await phone(S, D, REAL); await a.ev("settings.stepGoal = 7000; settings.waterMl = 2000; saveSettings()"); await until(a, () => val(S, "waterMl") === "2000"); await a.page.waitForTimeout(500);
  const b = await phone(S, D, REAL); await b.page.waitForTimeout(1500); await b.ev("lastWrite = 0; loadAll()"); await b.page.waitForTimeout(1500); await b.ev("lastWrite = 0; D.s1 = true"); const n = S.reads.length; await b.ev("loadAll(true)"); await b.page.waitForTimeout(300); const skipped = S.reads.length === n;
  await a.ev("settings.waterMl = 2500; saveSettings(); setSync()"); await until(a, () => val(S, "waterMl") === "2500"); await b.ev("settings.stepGoal = 12000; saveSettings(); setSync()"); await until(b, () => val(S, "stepGoal") === "12000"); await b.page.waitForTimeout(500);
  const r = { skipped, water: val(S, "waterMl"), steps: val(S, "stepGoal") }; check("a save right after opening on an unchanged sheet keeps the other phone's change", skipped && r.water === "2500" && r.steps === "12000", r); await a.browser.close(); await b.browser.close(); };
const ahead = async () => { const D = seed(), S = F.make(D), b = await phone(S, D, REAL); await until(b, () => /d0/.test(val(S, "att"))); const was = val(S, "att"); await b.browser.close();
  const h = await phone(S, D, "2037-12-22T12:00:00Z"); await h.ev("settings.stepGoal = 9000; saveSettings()"); await until(h, () => val(S, "stepGoal") === "9000"); await h.page.waitForTimeout(3000); const now = val(S, "att");
  check("a phone with its clock 11 years ahead does not put an 11-year attendance record in the sheet", /d0/.test(was) && now === was && !h.errs.length, { was: was.length, now: now.length, errs: h.errs.slice(0, 2) }); await h.browser.close(); };
(async () => { await Promise.all([same("two phones save another setting in the same moment: both changes are in the sheet and on both phones", A, B),
  same("the same, with the rows of the tab in another order and one setting twice", A, B, S => { const t = S.tabs["App settings"], b = t.rows.splice(1); b.reverse(); b.push([...b.find(r => r[0] === "waterMl")]); t.rows.push(...b); }),
  same("the same, when phone A's setting is new in the tab", ["settings.zzNew = 5", "zzNew", "5", "settings.zzNew"], B), ahead(), justOpened()]); })();
