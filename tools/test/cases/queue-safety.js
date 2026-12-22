/* Unsent sets are never lost on this phone:
   1 two tabs (or a tab and the installed app) each save a set while offline: both sets stay in the write queue;
   2 storage is full when a set is saved offline: the set still survives a reload (the sheet copy makes room by moving to IndexedDB);
   4 a check-in answer typed, then the app closed (back button or swipe away) inside the 0.5 s wait: the answer is kept;
   3 IndexedDB does not work (some private modes): a big sheet copy is not deleted from localStorage, so the app still opens offline. */
const { open, check } = require('../lib.js');
const W = (r, v) => `[{ "range": "Log!F${r}", "values": [[${v}]] }]`;
(async () => {
  { // 1 two tabs
    const h = await open({ hash: '#today', mode: 'offline', token: true });
    const p2 = await h.page.context().newPage(); await p2.goto('http://gn.test/#today'); await p2.waitForTimeout(500);
    const ev2 = s => p2.evaluate(x => window.__ev(x), s);
    await h.ev(`enqueue(${W(5, 101)})`); await h.page.waitForTimeout(150);
    await ev2(`enqueue(${W(6, 102)})`); await p2.waitForTimeout(150);
    const q = await h.page.evaluate(() => JSON.parse(localStorage.getItem('gl.queue') || '[]').map(x => x.data[0].values[0][0]));
    check('two tabs: both offline sets are in the saved queue', q.includes(101) && q.includes(102), q);
    await h.page.reload(); await h.page.waitForTimeout(500);
    const q2 = JSON.parse(await h.ev('JSON.stringify(queue.map(x => x.data[0].values[0][0]))'));
    check('two tabs: both sets are still waiting after a reload', q2.includes(101) && q2.includes(102), q2);
    h.state.mode = 'ok'; await h.ev('flush()'); await h.page.waitForTimeout(400);
    const sent = h.writes.join(' '); check('two tabs: both sets reach the sheet', sent.includes('101') && sent.includes('102'));
    await h.browser.close();
  }
  { // 2 storage full
    const h = await open({ hash: '#today', mode: 'offline', token: true });
    const filled = await h.page.evaluate(() => { const s = 'x'.repeat(250000); let i = 0; try { for (; i < 400; i++) localStorage.setItem('gl.zfill' + i, s); } catch (_) {} for (const n of [10000, 1000, 100, 10, 1]) try { for (let j = 0; j < 2000; j++) localStorage.setItem('gl.zf' + n + '_' + j, 'y'.repeat(n)); } catch (_) {} return i; });
    await h.ev(`enqueue(${W(7, 103)})`); await h.page.waitForTimeout(800);
    await h.page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('gl.zf')) localStorage.removeItem(k); });
    await h.page.reload(); await h.page.waitForTimeout(1200);
    const q = JSON.parse(await h.ev('JSON.stringify(queue.map(x => x.data[0].values[0][0]))'));
    check('storage full: the set saved offline survives a reload', q.includes(103), { q, filled });
    const n = await h.ev('D && D.log && D.log.length'); check('storage full: the sheet copy is still there', n > 5, n);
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
  { // 5 two tabs send at the same time: tab B sends 201 then fails on 202 while tab A's send of 201 is still slow
    const h = await open({ hash: '#today', mode: 'offline', token: true });
    await h.ev(`enqueue(${W(8, 201)})`); await h.ev(`enqueue(${W(9, 202)})`); await h.page.waitForTimeout(200);
    const p2 = await h.page.context().newPage(); await p2.goto('http://gn.test/#today'); await p2.waitForTimeout(500);
    const S = /sheets\.googleapis/;
    await h.page.route(S, async r => { if (r.request().method() === 'GET') return r.abort(); await new Promise(z => setTimeout(z, 1500)); r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }); });
    await p2.route(S, r => r.request().method() !== 'GET' && /201/.test(r.request().postData() || '') ? r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }) : r.abort());
    h.page.evaluate(() => window.__ev('flush()')).catch(() => {}); await h.page.waitForTimeout(200);
    await p2.evaluate(() => window.__ev('flush()')); await h.page.waitForTimeout(2200);
    const q = await h.page.evaluate(() => JSON.parse(localStorage.getItem('gl.queue') || '[]').map(x => x.data[0].values[0][0]));
    check('two tabs sending: the set the other tab could not send still waits', q.includes(202), q);
    await h.browser.close();
  }
  { // 6 storage full and the sheet copy already in IndexedDB: two sets saved offline both stay (in memory) and both are sent
    const h = await open({ hash: '#today', mode: 'offline', token: true });
    await h.ev('D.pad = "x".repeat(2e6); ls.set("gl.cache", D)'); await h.page.waitForTimeout(500);
    await h.page.evaluate(() => { for (const n of [250000, 10000, 1000, 100, 10, 1]) try { for (let j = 0; j < 2000; j++) localStorage.setItem('gl.zf' + n + '_' + j, 'y'.repeat(n)); } catch (_) {} });
    await h.ev(`enqueue(${W(10, 301)})`); await h.ev(`enqueue(${W(11, 302)})`); await h.page.waitForTimeout(300);
    const mem = JSON.parse(await h.ev('JSON.stringify(queue.map(x => x.data[0].values[0][0]))'));
    check('storage full, nothing to move: both sets still wait in the open app', mem.includes(301) && mem.includes(302), mem);
    await h.ev('flush()'); await h.page.waitForTimeout(300); check('storage full: the person is told', /storage is full/.test(await h.page.evaluate(() => document.getElementById('banner').innerText)));
    h.state.mode = 'ok'; await h.ev('flush()'); await h.page.waitForTimeout(500);
    const sent = h.writes.join(' '); check('storage full: both sets reach the sheet', sent.includes('301') && sent.includes('302'));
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
