// Kyle 19 Dec 18:56: every training-day pattern, 1 to 7 days on any weekdays (127 patterns), gives a plan whose sessions land on
// those days only. For each pattern: a new friend's week 1 start, a built block put in with the app's own writePlan(), then
// planFor() for 3 weeks, the Train day buttons and the Plan week rows are checked. 7 days: the app plans 6 sessions (one rest day).
const { open, check } = require("../lib.js");
const { PROFILES } = require("../friends.js");
const nf = PROFILES.find(p => p.name === "new-friend").opt;
const W = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
(async () => {
  const h = await open(Object.assign({}, nf, { ls: { "gl.onboarded": true }, settings: Object.assign({}, nf.settings, { ageOk: { band: "adult" }, name: "Sam", goals: ["muscle"], exp: "1to3" }) }));
  const pats = []; for (let m = 1; m < 128; m++) pats.push([0, 1, 2, 3, 4, 5, 6].filter(d => m & (1 << d)));
  const res = await h.ev(`(async () => {
    const W = ${JSON.stringify(W)}, out = [], real = api, D0 = JSON.parse(JSON.stringify(D));
    const col = s => [...s].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
    const put = (tab, r0, c0, vals) => { const k = { Program: "prog", Log: "log", Daily: "daily", Library: "lib" }[tab]; if (!k) return; const off = { prog: 5, log: 5, daily: 6, lib: 5 }[k];
      vals.forEach((v, i) => { const row = D[k][r0 - off + i] || (D[k][r0 - off + i] = []); v.forEach((x, j) => { while (row.length <= c0 + j) row.push(""); row[c0 + j] = x === "" || x == null ? "" : String(x); }); }); };
    const realApi = api; api = async (m, p, b) => { if (m === "GET") return realApi(m, p, b); for (const d of (b && b.data) || []) { const g = /^'?(\\w+)'?!([A-Z]+)(\\d+)/.exec(d.range); if (g) put(g[1], +g[3], col(g[2]), d.values); } return {}; };
    try {
      for (const S of ${JSON.stringify(pats)}) {
        D = JSON.parse(JSON.stringify(D0)); cdCache = null; delete settings.planDays;
        const n = Math.min(S.length, 6), days = spreadDays(S, n), t0 = today0();
        let st = new Date(t0); while (!days.includes((st.getDay() + 6) % 7)) st = new Date(st.getTime() + 86400000);
        settings.wdays = S.slice(); settings.startDate = isoDay(st); const tr = tgtRow("Week 1 start"); D.targets[tr - 1][1] = isoDay(st); digest();
        pb = { o: Object.assign(pbDefaults(), { days: n, mins: 60, kit: "full", pri: [] }), plan: null }; pb.plan = pbBuild(pb.o);
        let err = ""; try { await writePlan(pb.plan); } catch (e) { if (e.code !== "offline") err = String(e.msg || e.code || e); }
        cdCache = null; digest();
        const to = trainOrder() || [], bad = [];
        if (err) bad.push("writePlan: " + err);
        if (to.length !== n) bad.push("trainOrder has " + to.length + " days, want " + n);
        if (to.some(d => !S.includes(d))) bad.push("a session on a day not picked: " + to.map(d => W[d]));
        if (new Set(to).size !== to.length) bad.push("two sessions on one day");
        for (let wk = 0; wk < 3; wk++) { const codes = [];
          for (let k = 0; k < 7; k++) { const dt = new Date(st.getTime() + (wk * 7 + k) * 86400000), p = planFor(dt), wd = (dt.getDay() + 6) % 7;
            if (!p || p.week !== wk + 1) { bad.push("week " + (wk + 1) + " " + W[wd] + ": planFor gives week " + (p && p.week)); continue; }
            if (p.code && !to.includes(wd)) bad.push("week " + (wk + 1) + ": " + p.code + " on " + W[wd] + ", not a training day");
            if (!p.code && to.includes(wd)) bad.push("week " + (wk + 1) + ": no session on " + W[wd]);
            if (p.code) { codes.push(p.code); if (!rows.some(r => r.week === wk + 1 && r.day === p.code)) bad.push("week " + (wk + 1) + " " + p.code + " has no exercises"); } }
          if (codes.length !== n || new Set(codes).size !== n) bad.push("week " + (wk + 1) + " codes " + codes.join()); }
        if (!planFor(st)?.code) bad.push("the first day (" + W[(st.getDay() + 6) % 7] + ") is not a session");
        week = 1; route = "train"; subRoute = ""; render();
        const btn = [...document.querySelectorAll("#top .days button")].map(b => b.textContent.trim());
        if (btn.length !== n || btn.some(t => !W.includes(t)) || btn.some(t => !S.includes(W.indexOf(t)))) bad.push("Train day buttons: " + btn.join(" ") + " (picked " + S.map(d => W[d]).join(" ") + ")");
        route = "plan"; subRoute = "week"; render();
        const dr = [...document.querySelectorAll("#view .plist .dayrow")], tr2 = dr.filter(r => !r.classList.contains("rest"));
        if (dr.length && tr2.length !== n) bad.push("Plan week shows " + tr2.length + " session days, want " + n);
        out.push({ S: S.map(d => W[d]).join(" "), n, to: to.map(d => W[d]).join(" "), btn: btn.join(" "), bad });
      }
    } finally { api = real; }
    return out; })()`);
  const by = {}; for (const r of res) (by[r.S.split(" ").length] = by[r.S.split(" ").length] || []).push(r);
  for (const k of Object.keys(by)) { const b = by[k].filter(r => r.bad.length);
    check(`${k} day${k > 1 ? "s" : ""} a week: all ${by[k].length} weekday patterns plan their sessions on the picked days only`, !b.length, b.slice(0, 4).map(r => [r.S, r.bad.slice(0, 3)])); }
  check("127 patterns checked", res.length === 127, res.length);
  if (process.env.SHOW) for (const r of res) console.log(r.S.padEnd(28), "→", r.to.padEnd(26), "Train:", r.btn);
  check("no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
