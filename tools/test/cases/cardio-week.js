// D24 = DC3 (Kyle 16 Dec, phone 18 Dec): Plan > Cardio opens with the plan and this week day by day; hard cardio stays off leg days and the day before.
const { open, check, lines } = require('../lib.js');
const iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const add = (s, n) => { const d = new Date(s + "T12:00:00"); d.setDate(d.getDate() + n); return iso(d); };
const rows = []; for (let k = 0; k < 16; k++) [[0, 60], [1, 60], [3, 70], [5, 60]].forEach(([o, m]) => rows.push([add("2026-10-05", k * 7 + o), "Run", String(m), "mod", "", "", "07:30"]));
rows.push(["2027-01-25", "Run", "40", "hard", "", "", "07:30"], ["2027-01-26", "Bike", "60", "mod", "", "", "07:30"]);
(async () => { const h = await open({ now: '2027-01-27T18:00:00', hash: '#plan/cardio', token: true, settings: { goals: ["cardio", "muscle"], age: "34", cplan: { start: "2026-10-05", goal: "cardio", novice: false } }, mut: D => { D.cardio = rows; } });
  await h.page.setViewportSize({ width: 390, height: 844 }); await h.page.waitForTimeout(700); await lines(h);
  const r = await h.ev(`(() => { const v = [...document.getElementById("view").children]; const c = cardioPlan(); return { log: v[0].classList.contains("cdsay"), week: v[1].classList.contains("cdwks"), plan: !!document.querySelector('[data-cdl=plan] .cpl'),
    cells: [...document.querySelectorAll(".cpd")].map(e => ({ cl: e.className, t: e.querySelector("span").textContent, n: +((e.querySelector("span").textContent.match(/(\\d+) min/) || [])[1] || 0) })), left: c.lvl - c.cur.min }; })()`);
  check('phone (US37): the log sentence first, this week second, the plan in its line', r.log && r.week && r.plan, r);
  check('7 days, Mon and Tue done', r.cells.length === 7 && /done/.test(r.cells[0].cl) && /done/.test(r.cells[1].cl), r.cells);
  const leg = r.cells.map(c => /Leg day/.test(c.t)), hard = r.cells.map(c => /Hard intervals/.test(c.t));
  check('leg days show no cardio', leg.some(Boolean), r.cells);
  check('no hard session on a leg day or the day before', hard.every((x, k) => !x || (!leg[k] && !leg[k + 1])), r.cells);
  check('planned minutes cover what is left', r.cells.filter(c => !/done/.test(c.cl)).reduce((a, c) => a + c.n, 0) >= r.left, r);
  await h.page.setViewportSize({ width: 1440, height: 900 }); await h.page.waitForTimeout(700);
  const w = await h.page.evaluate(() => ({ cols: getComputedStyle(document.getElementById('view')).gridTemplateColumns.split(' ').length, wk: getComputedStyle(document.querySelector('.cplw')).gridTemplateColumns.split(' ').length, span: document.querySelector('.cpl').getBoundingClientRect().width > 1000 }));
  check('web: plan full width, week in 7 columns, 3 columns below', w.cols === 3 && w.wk === 7 && w.span, w);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); })();
