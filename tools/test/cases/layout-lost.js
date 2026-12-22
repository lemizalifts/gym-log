/* T49 older sheet + new app: Google adds the columns but the answer is lost. The same start then runs the next column adder. */
const { open, check } = require("../lib.js");
(async () => {
  const h = await open({ hash: '#today', token: true });
  const r = JSON.parse(await h.ev(`(async () => { const cols = { Daily: 64, Log: 48, Machines: 14, Library: 38, "Weekly Review": 73 }; let n = 0;
    ["gl.grid65", "gl.grid66", "gl.grid68"].forEach(k => ls.del(k));
    api = async (m, p, b) => { if (m === "GET") return { sheets: Object.entries(cols).map(([title, c], i) => ({ properties: { sheetId: i + 1, title, gridProperties: { rowCount: 1000, columnCount: c } } })) };
      const reqs = (b && b.requests) || []; let add = false;
      for (const q of reqs) if (q.appendDimension) { const t = Object.keys(cols)[q.appendDimension.sheetId - 1]; cols[t] += q.appendDimension.length; add = true; }
      if (add && n++ === 0) throw { code: "offline" };   // the columns were added, the answer was lost
      return {}; };
    layoutP = null; await colAdders();
    layoutP = null; await colAdders();   // next start
    return JSON.stringify({ daily: cols.Daily }); })()`));
  check('older sheet, lost answer on a column add: Daily ends with 68 columns, none added twice', r.daily === 68, r);
  await h.browser.close();
})();
