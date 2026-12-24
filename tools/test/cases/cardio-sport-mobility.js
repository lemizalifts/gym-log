/* C2 part 2 (Conditioning 23.2): plan cards for Sport and Mobility on Plan > Cardio.
   Sport: fast work, 1 hard (game or practice) session, 2 heavy lower sessions, 2 x 20 min. Mobility: full range, 5 long-position
   lifts, 10 min holds, reach test every 4 weeks; cardio follows the second goal. */
const { open, check, lines } = require("../lib.js");
const NOW = "2027-01-27T18:00:00";   // a Wednesday
const run = async (goals, rows, shot) => { const h = await open({ now: NOW, hash: "#plan/cardio", settings: { goals, age: "34" }, mut: D => { D.cardio = rows; } });
  await h.page.waitForTimeout(400);
  await lines(h); const o = await h.ev(`({ cards: [...document.querySelectorAll(".cpl")].map(c => c.innerText.replace(/\\s+/g, " ")), c: cardioPlan(), ms: settings.mstart || "" })`); o.errs = h.errs;
  if (shot) { await h.page.addStyleTag({ content: "#top,#tabs{display:none!important}" }); const el = await h.page.$(".cpl"); if (el) await el.screenshot({ path: shot }); }
  await h.browser.close(); return o; };
(async () => {
  const rows = [["2027-01-25", "Run", "25", "hard", "", "", "07:30"], ["2027-01-26", "Bike", "15", "mod", "", "", "07:30"]];
  let a = await run(["sport", "muscle"], rows, process.env.SHOT && "/tmp/sport.png");
  const s = a.cards[0] || "";
  check("Sport first: a sport plan card shows", /Your sport plan/i.test(s), s.slice(0, 120));
  check("the game or practice session counts as the hard session (1 of 1)", /Hard session 1 of 1/i.test(s), s);
  check("2 sessions of 20 min: one of them so far (the 15 min one does not count)", /Cardio sessions 1 of 2/i.test(s), s);
  check("asks for 2 heavy lower-body sessions", /Heavy lower body \d of 2/i.test(s), s);
  check("no minutes ladder for Sport", a.c === null && a.cards.length === 1, a.cards.length);
  check("no errors (sport)", !a.errs.length, a.errs.slice(0, 2));
  a = await run(["mobility", "fitness"], rows, process.env.SHOT && "/tmp/mobility.png");
  const m = a.cards[0] || "";
  check("Mobility first: a mobility plan card shows", /Your mobility plan/i.test(m), m.slice(0, 120));
  check("full range, 5 long-position lifts, 10 min holds, reach test this week", /Full range/i.test(m) && /5 a week/i.test(m) && /10 min a week/i.test(m) && /Reach test This week/i.test(m), m);
  check("cardio follows the second goal: Get fitter minutes plan shows under it", /As Get fitter/i.test(m) && a.c && a.c.P.n === "Get fitter" && a.cards.length === 2, a.cards.length);
  check("the reach-test clock is stored", a.ms === "2027-01-27", a.ms);
  a = await run(["mobility", "muscle"], [], null);
  check("Mobility with a lifting second goal: no minutes plan, 2 x 20 min floor", a.c === null && /At least 2 × 20 min/i.test(a.cards[0] || ""), a.cards);
  a = await run(["fitness", "mobility"], [], null);
  // goals have no order (Kyle 19 Dec): Get fitter + Mobility shows both plans, whatever the pick order
  check("Get fitter + Mobility: the mobility card and the Get fitter minutes plan", a.cards.length === 2 && a.cards.some(c => /Your mobility plan/i.test(c)) && a.c && a.c.P.n === "Get fitter", a.cards.map(c => c.slice(0, 30)));
  check("no errors", !a.errs.length, a.errs.slice(0, 2));
})();
