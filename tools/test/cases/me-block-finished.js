/* #534: after the last week of a block, Me said "Week 10 of 9" (or "Week 4 of 1" when the later weeks were deleted from the Log tab by hand). */
const { open, check } = require('../lib.js');
const run = async (now, name, want) => {
  const h = await open({ now, token: true, sheet: true, hash: '#me' });
  await h.ev('render()');
  const got = await h.ev(`(document.querySelector('.mcb span:last-child') || {}).textContent`), at = await h.ev('[(planFor(today0()) || {}).week, maxWeek()]');
  check(name, got === want(at), [got, at]);
  await h.browser.close();
};
(async () => {
  await run('2026-12-22T09:00:00', 'inside the block: the week and the length', ([w, n]) => `Week ${w} of ${n}`);
  await run('2027-02-16T09:00:00', 'after its last week: Finished', () => 'Finished');
})();
