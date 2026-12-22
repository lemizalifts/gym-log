/* Unsent sets and answers are never lost on this phone (the two-window queue itself is PR 393, sync-hunt-22dec.js):
   2 storage is full when a set is saved offline: the set still survives a reload (the sheet copy makes room by moving to IndexedDB);
   4, 7 a check-in answer typed, then the app closed (back button or swipe away) before it saved: the answer is kept;
   3 IndexedDB does not work (some private modes): a big sheet copy is not deleted from localStorage, so the app still opens offline. */
const { open, check } = require('../lib.js');
const W = (r, v) => `[{ "range": "Log!F${r}", "values": [[${v}]] }]`;
(async () => {
  { // 2 storage full
    const h = await open({ hash: '#today', mode: 'offline', token: true });
    const filled = await h.page.evaluate(() => { const s = 'x'.repeat(250000); let i = 0; try { for (; i < 400; i++) localStorage.setItem('gl.zfill' + i, s); } catch (_) {} for (const n of [10000, 1000, 100, 10, 1]) try { for (let j = 0; j < 2000; j++) localStorage.setItem('gl.zf' + n + '_' + j, 'y'.repeat(n)); } catch (_) {} return i; });
    await h.ev(`enqueue(${W(7, 103)})`); await h.page.waitForTimeout(800);
    await h.page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('gl.zf')) localStorage.removeItem(k); });
    await h.page.reload(); await h.page.waitForTimeout(1200);
    const q = JSON.parse(await h.ev('JSON.stringify(queue.map(x => x.data[0].values[0][0]))'));
    check('storage full: the set saved offline survives a reload', q.includes(103), { q, filled });
    const n = await h.ev('D && D.log && D.log.length'); check('storage full: the sheet copy is still there', n > 5, n);
    // ls.set tells the caller whether the value was kept (PR 393's SH4 banner reads this): true once room was made, false when nothing can be freed
    const ok = await h.ev('ls.set("gl.zcheck", 1)'); check('ls.set returns true when the value is kept', ok === true, ok);
    await h.page.evaluate(() => { const s = 'x'.repeat(250000); try { for (let i = 0; i < 400; i++) localStorage.setItem('gl.zfillB' + i, s); } catch (_) {} for (const n of [10000, 1000, 100, 10, 1]) try { for (let j = 0; j < 2000; j++) localStorage.setItem('gl.zg' + n + '_' + j, 'y'.repeat(n)); } catch (_) {} });
    const no = await h.ev('ls.set("gl.zcheck2", "z".repeat(5000))'); check('ls.set returns false when storage is full and nothing can be freed', no === false, no);
    await h.browser.close();
  }
  { // 4 check-in answer, then the app is closed at once
    const h = await open({ hash: '#today', mode: 'offline', token: true, now: '2026-12-16T09:00:00' });
    await h.ev('queueCell("C", "81.5")'); await h.page.evaluate(() => { dispatchEvent(new PageTransitionEvent('pagehide', { persisted: false })); });
    await h.page.reload(); await h.page.waitForTimeout(600);
    const r = JSON.parse(await h.ev('JSON.stringify([D.daily[tDay] && D.daily[tDay][colIdx("C")], queue.some(q => q.data.some(d => /^Daily!C/.test(d.range) && d.values[0][0] === "81.5"))])'));
    check('closed in the 0.5 s wait: the check-in answer is on the phone and waiting for the sheet', r[0] === '81.5' && r[1], r);
    await h.browser.close();
  }
  { // 7 typed into a check-in field and closed 0.3 s later (the field waits 1.2 s before it counts as changed)
    const h = await open({ hash: '#today', mode: 'offline', token: true, now: '2026-12-16T09:00:00' });
    const sel = "I";
    if (sel) {
      await h.page.evaluate(c => { const el = document.querySelector(`#view .f[data-col="${c}"] input`); el.focus(); for (const t of ['8', '81', '81.', '81.5']) { el.value = t; el.dispatchEvent(new Event('input', { bubbles: true })); } }, sel); await h.page.waitForTimeout(300);
      await h.page.reload(); await h.page.waitForTimeout(600);
      const r = JSON.parse(await h.ev(`JSON.stringify([D.daily[tDay] && D.daily[tDay][colIdx("${sel}")], queue.some(q => q.data.some(d => d.range.startsWith("Daily!${sel}")))])`));
      check(`typed into check-in ${sel}, closed after 0.3 s: the answer is kept and waits for the sheet`, r[0] === '81.5' && r[1], r);
    } else check('typed check-in field found on Today', false);
    await h.browser.close();
  }
  { // 3 IndexedDB broken
    const h = await open({ hash: '#today', mode: 'offline', token: true });
    await h.page.addInitScript(() => { indexedDB.open = () => { const r = {}; setTimeout(() => { r.error = new Error('no idb'); r.onerror && r.onerror(); }, 0); return r; }; });
    await h.page.reload(); await h.page.waitForTimeout(500);
    await h.ev('D.pad = "x".repeat(2e6); ls.set("gl.cache", D)'); await h.page.waitForTimeout(500);
    await h.page.reload(); await h.page.waitForTimeout(1200);
    const n = JSON.parse(await h.ev('JSON.stringify([D && D.log && D.log.length, D && D.pad && D.pad.length])'));
    check('no IndexedDB: the big sheet copy is kept and read back', n[0] > 5 && n[1] === 2e6, n);
    check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  }
})();
