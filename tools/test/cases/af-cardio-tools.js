/* AF batch 3, Cardio tools (cardio-tools.js): AF123 interval timer builder, AF125 incline walk presets,
   AF127 rower split tool, AF130 GPX import, and the card at 320 px. */
const { open, check } = require("../lib.js");
const S = { goals: ["fitness", "muscle"], age: "30", trMode: "cardio" }, LS = { "gl.practiceAsked": 1 };
const click = (h, sel) => h.page.evaluate(s => document.querySelector(s).click(), sel);
const val = (h, id) => h.ev(`($("${id}") || {}).value`);
const setIn = (h, id, v) => h.page.evaluate(([id, v]) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event("input", { bubbles: true })); }, [id, v]);
const gpx = (n, dt, step, climb, type) => `<?xml version="1.0"?><gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1" xmlns:gpxtpx="http://www.garmin.com/xmlschemas/TrackPointExtension/v1"><trk><name>Morning Run</name><type>${type}</type><trkseg>${
  [...Array(n)].map((_, i) => `<trkpt lat="${(51.5 + i * step).toFixed(6)}" lon="-0.1"><ele>${10 + Math.min(i, climb)}</ele><time>${new Date(Date.UTC(2027, 0, 26, 7, 0, i * dt)).toISOString()}</time><extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>150</gpxtpx:hr></gpxtpx:TrackPointExtension></extensions></trkpt>`).join("")}</trkseg></trk></gpx>`;
const openTools = async h => { await click(h, "[data-ctl]"); for (let k = 0; k < 30 && !(await h.ev("!!ctApi")); k++) await h.page.waitForTimeout(100); await h.page.waitForTimeout(100); };

(async () => {
  const h = await open({ now: "2027-01-27T10:00:00", hash: "#train", settings: S, ls: LS, token: true });
  await h.page.waitForTimeout(600);
  check("Train › Cardio shows a Cardio tools entry under the quick log, and the file is not loaded yet", await h.ev(`!!document.querySelector("#view [data-ctl]") && !window.GN_CT && !document.querySelector('script[src^="cardio-tools.js"]')`));
  await openTools(h);
  check("tapping it loads cardio-tools.js and opens the card with 4 tools", await h.ev(`document.querySelectorAll("#ctcard [data-ctt]").length === 4 && /Interval timer/.test($("ctcard").innerText)`));

  // AF127 rower split
  const F = JSON.parse(await h.ev(`JSON.stringify([ctApi.W(120), ctApi.SP(202.55), ctApi.W(100), ctApi.spTxt(105.96), ctApi.spTxt(119.94)])`));
  check("AF127 Concept2 formula: 2:00 per 500 m is 203 W, and back; 1:40 is 350 W", Math.round(F[0]) === 203 && Math.abs(F[1] - 120) < 0.01 && Math.round(F[2]) === 350 && F[3] === "1:46.0" && F[4] === "1:59.9", F);
  await click(h, '[data-ctt="row"]'); await setIn(h, "ctWt", "300");
  const R = [await val(h, "ctSp"), await val(h, "ctKh"), await val(h, "ctK2")];
  check("AF127 typing 300 W fills the split 1:45.3, the speed 17.1 km/h and the 2 km time 7:01", R[0] === "1:45.3" && R[1] === "17.1" && R[2] === "7:01", R);
  await setIn(h, "ctSp", "2:00.0");
  check("AF127 typing a 2:00 split gives 203 W", (await val(h, "ctWt")) === "203");
  await click(h, '[data-ct="rfill"]'); await h.page.waitForTimeout(100);
  const RF = [await h.ev("cdForm.t"), await val(h, "cdWork"), await val(h, "cdWorkU"), await val(h, "cdDet")];
  check("AF127 the watts go into the quick log as a Rower session", RF[0] === "Rower" && RF[1] === "203" && RF[2] === "W" && /Rower, 2:00\.0 per 500 m/.test(RF[3]), RF);

  // AF125 incline walk presets
  await click(h, '[data-ctt="walk"]');
  check("AF125 the starter preset is the 12-3-30 walk", /12% incline · 4\.8 km\/h · 30 min/.test(await h.ev(`$("ctcard").textContent`)));
  await click(h, '[data-ctw="0"]'); await h.page.waitForTimeout(100);
  const W = [await h.ev("cdForm.t"), await val(h, "cdMin"), await val(h, "cdWork"), await val(h, "cdWorkU"), await val(h, "cdDet")];
  check("AF125 one tap fills the quick log: Incline walk, 30 min, 4.8 km/h", W[0] === "Incline walk" && W[1] === "30" && W[2] === "4.8" && W[3] === "km/h" && /Incline 12%/.test(W[4]), W);
  let n0 = h.writes.length; await click(h, '[data-act="cdsave"]'); await h.page.waitForTimeout(800);
  check("AF125 saving it writes an Incline walk row with the speed", /Incline walk[^\]]*30[^\]]*4\.8 km\/h/.test(h.writes.slice(n0).join(" ")), h.writes.slice(n0).join(" ").slice(0, 300));
  await h.page.evaluate(() => { document.querySelector("#ctcard details.more").open = true; });
  await setIn(h, "ctWi", "8"); await setIn(h, "ctWv", "5.5"); await setIn(h, "ctWm", "25"); await click(h, '[data-ct="wadd"]');
  check("AF125 a new preset is saved in settings", JSON.stringify(await h.ev("settings.ctWalk")) === "[[12,4.8,30],[8,5.5,25]]", await h.ev("settings.ctWalk"));
  await click(h, '[data-ctwdel="0"]');
  check("AF125 a preset can be deleted", JSON.stringify(await h.ev("settings.ctWalk")) === "[[8,5.5,25]]");

  // AF123 interval timer builder on the Conditioning timer from tt.js
  await click(h, '[data-ctt="int"]'); await click(h, '[data-ctp="1"]');
  check("AF123 the 10 × 1 min preset gives a 19 min total plus warm-up", /Total 19:00 plus 8 min/.test(await h.ev(`$("ctSum").textContent`)), await h.ev(`$("ctSum").textContent`));
  await h.page.evaluate(() => { document.getElementById("ctWarm").click(); });
  check("AF123 the total updates as the numbers change", /^Total 19:00\.$/.test(await h.ev(`$("ctSum").textContent`)));
  await click(h, '[data-ctk="fmt"] [data-v="emom"]');
  check("AF123 EMOM shows the period and the count", await h.ev(`!!$("ctEv") && !!$("ctRn") && !$("ctW")`));
  await click(h, '[data-ctk="fmt"] [data-v="rnd"]');
  check("AF123 Rounds shows bouts per round, rounds and the rest between rounds", await h.ev(`!!$("ctSets") && !!$("ctSR")`));
  await click(h, '[data-ctk="fmt"] [data-v="int"]');
  await h.page.evaluate(() => { const b = document.querySelector('[data-ct="istart"]'); b.click(); b.click(); }); await h.page.waitForTimeout(400);   // a double tap while tt.js loads starts one clock
  for (let k = 0; k < 20 && !(await h.ev(`!!$("tttimer") && !$("tttimer").hidden`)); k++) await h.page.waitForTimeout(100);
  check("AF123 Start opens the round timer from tt.js (the same big clock)", await h.ev(`!!ttApi && !$("tttimer").hidden && /Get ready/.test($("tttimer").innerText)`));
  await h.page.clock.runFor(10000 + 3 * 120000 + 5000); await h.page.waitForTimeout(100);
  check("AF123 the timer counts bouts: Round 4 of 10 after 3 bouts", /Round 4 of 10/.test(await h.ev(`$("tttimer").innerText`)), await h.ev(`$("tttimer").innerText.slice(0, 80)`));
  await click(h, '[data-tt="tend"]'); await h.page.waitForTimeout(200);
  check("AF123 End shows the result in the Cardio tools card, not the Conditioning form", await h.ev(`$("tttimer").hidden && $("ctRd").value === "3" && !$("tt-legs")`), await h.ev(`($("ctRd") || {}).value`));
  const under = await h.page.evaluate(() => { const b = document.querySelector('[data-ct="isave"]'); b.scrollIntoView({ block: "center" }); const r = b.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return e === b || b.contains(e) || (e && (e.id || e.className)); });
  check("AF123 after the timer ends, a tap on Save session reaches the button (no blank page over it)", under === true, under);
  check("AF123 short bouts: the talk test is not used", /under 2 minutes the talk test does not work/.test(await h.ev(`$("ctcard").innerText`)));
  n0 = h.writes.length; await click(h, '[data-ct="isave"]'); await h.page.waitForTimeout(1200);
  const iw = h.writes.slice(n0).join(" ");
  check("AF123 saving writes a Bike row with bouts, bout time, rest and effort in column K", /Cardio!A\d+:K\d+/.test(iw) && /\\"Bike\\"|"Bike"/.test(iw) && /src\\*":\\*"ct/.test(iw) && /pl\\*":10/.test(iw) && /dn\\*":3/.test(iw) && /\\*"w\\*":60/.test(iw), iw.slice(0, 500));

  // AF130 GPX import
  await click(h, '[data-ctt="gpx"]');
  await h.page.setInputFiles("#ctGpx", { name: "bad.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from("<gpx></gpx>") }); await h.page.waitForTimeout(300);
  check("AF130 a file with no track says so", /No track with times was found/.test(await h.ev(`$("ctcard").innerText`)));
  await h.page.setInputFiles("#ctGpx", { name: "run.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from(gpx(181, 10, 0.00027, 30, "running")) }); await h.page.waitForTimeout(400);
  const G = await h.ev(`$("ctcard").innerText.replace(/\\n+/g, " | ")`);
  check("AF130 the file shows distance, moving time, climb, pace and a route line with no map tiles", /5\.40 \| km/.test(G) && /30:00 \| Moving time/.test(G) && /30 \| m climb/.test(G) && /5:33 per km/.test(G) && await h.ev(`!!document.querySelector("#ctcard svg.ct-map polyline") && !document.querySelector("#ctcard img")`), G.slice(0, 300));
  check("AF130 the type comes from the file (running)", await h.ev(`document.querySelector('[data-ctk="gk"] .on').dataset.v === "Run"`));
  n0 = h.writes.length; await click(h, '[data-ct="gsave"]'); await h.page.waitForTimeout(1200);
  const gw = h.writes.slice(n0).join(" ");
  check("AF130 saving writes a Run row on the file's date with km, time and climb in column K", /2027-01-26/.test(gw) && /Run/.test(gw) && /src\\*":\\*"gpx/.test(gw) && /km\\*":5\.4/.test(gw) && /up\\*":30/.test(gw), gw.slice(0, 400));
  check("AF130 the run counts in tt.js's runs (km and seconds)", await h.ev(`D.cardio.some(r => r[1] === "Run" && JSON.parse(r[10] || "{}").km === 5.4 && JSON.parse(r[10]).s === 1800)`));
  check("no page errors", !h.errs.length, h.errs);
  await h.browser.close();

  // Plan › Cardio on the lifting type has the entry too; 320 px: no sideways scroll, tap targets 44 px
  const p = await open({ now: "2027-01-27T10:00:00", hash: "#plan/cardio", settings: { goals: ["fitness", "muscle"], age: "30", trMode: "lift" }, ls: LS, vp: [320, 700] });
  await p.page.waitForTimeout(600);
  check("Plan › Cardio shows the Cardio tools entry", await p.ev(`!!document.querySelector("#view [data-ctl]")`));
  await openTools(p);
  const bad = [];
  for (const t of ["int", "walk", "row", "gpx"]) { await click(p, `[data-ctt="${t}"]`); await p.page.waitForTimeout(150);
    const m = await p.ev(`(() => { const c = $("ctcard"), hit = e => { e.scrollIntoView({ block: "center" }); const b = e.getBoundingClientRect(); let n = 0; for (let y = Math.ceil(b.top) - 22; y < b.bottom + 22; y++) n += e.contains(document.elementFromPoint(b.left + b.width / 2, y)); return n; }, r = c.getBoundingClientRect(); return { sw: document.documentElement.scrollWidth, right: Math.round(r.right), small: [...c.querySelectorAll("button,input,select,label.btn")].filter(e => e.offsetParent && e.type !== "checkbox" && e.type !== "file" && e.offsetHeight < 44 && hit(e) < 43).map(e => e.dataset.ct || e.dataset.ctt || e.id || e.textContent.slice(0, 20)), over: [...c.querySelectorAll("*")].filter(e => e.offsetParent && e.getBoundingClientRect().right > 321).length }; })()`);
    if (m.sw > 320 || m.right > 320 || m.small.length || m.over) bad.push([t, m]); }
  check("320 px: every tool fits, nothing sideways, every control has a tap area at least 44 px high", !bad.length, bad);
  check("no page errors at 320 px", !p.errs.length, p.errs);
  await p.browser.close();
})();
