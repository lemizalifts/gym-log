/* BS7: the block remembers the coach version it started with; ruleOn(N) is false for a block that started before N. */
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ hash: '#today' });
  const r = JSON.parse(await h.ev('JSON.stringify([blockRulesV(), ruleOn(1), ruleOn(2), ls.get("gl.blockRules")])'));
  check('a block marks the version it started with', r[0] === 1 && Object.values(r[3] || {}).includes(1), r);
  check('advice up to that version is on, newer advice waits', r[1] === true && r[2] === false, r);
  const r2 = JSON.parse(await h.ev('ls.set("gl.blockRules", {}); start = new Date(2027, 2, 1); blockRulesMark(); JSON.stringify([blockRulesV(), Object.keys(ls.get("gl.blockRules"))])'));
  check('a new block start gets its own mark', r2[0] === 1 && r2[1].some(k => /2027-03-01$/.test(k)), r2);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
