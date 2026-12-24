// US16 (Kyle 24 Dec): Progress > Strength on the phone is two colour grids and one line per card; nothing from the cards is lost; the PC keeps its cards.
const { open, check } = require('../lib.js');
const mut = D => D.log.forEach(r => { const w = +r[0]; if (w < 1 || w > 3) return; while (r.length < 47) r.push(''); const load = String([0, 60, 65, 62.5][w]); r[7] = load; [10, 9, 8].forEach((n, k) => { r[8 + 2 * k] = String(n); r[9 + 2 * k] = '1'; r[29 + k] = load; }); });
(async () => { const h = await open({ now: '2027-01-06T09:00:00', hash: '#progress/strength', token: true, mut });
  await h.page.setViewportSize({ width: 390, height: 844 }); await h.page.waitForTimeout(900);
  const heads = () => h.page.evaluate(() => [...document.querySelectorAll('#view [data-stt=lifts] h2')].map(e => e.textContent).sort());
  const p = await h.page.evaluate(() => ({ up: document.querySelectorAll('.dsanch td.up1,.dsanch td.up2').length, dn: document.querySelectorAll('.dsanch td.dn').length, wk: document.querySelectorAll('.dsanch th').length, rir: document.querySelectorAll('.steff td.n').length, change: /%/.test(document.querySelector('.dsanch td').textContent),
    lines: [...document.querySelectorAll('.stl summary')].map(e => e.innerText.replace(/\s+/g, ' ')), cards: document.querySelectorAll('#view>.card:not(.stln):not(.stg):not([data-stt=records]):not([data-stt=compete]):not([data-stt=totals])').length, top: document.getElementById('top').offsetHeight, last: document.getElementById('view').lastElementChild.className }));
  check('anchor lifts: weeks 1 to 3 as cells, week 2 up, week 3 down', p.wk === 4 && p.up > 0 && p.dn > 0, p);
  check('the change since the first week stays, next to the plan day', p.change, p);
  check('RIR grid has a cell per lift and week', p.rir >= 6, p.rir);
  check('every other card is a line with its answer', p.cards === 0 && p.lines.length >= 3 && p.lines.every(t => / (none|all used|not yet|\d+.*|[A-Z].*)$/.test(t)), p);
  check('Records, Compete and Totals are the last row', /sttabs/.test(p.last), p.last);
  check('top bar is 100 px or less (it was 158)', p.top <= 100, p.top);
  const phone = await heads();
  await h.page.evaluate(() => document.querySelectorAll('.stl').forEach(d => { d.open = true; })); await h.page.waitForTimeout(100);
  check('an opened line shows its card text once', await h.page.evaluate(() => [...document.querySelectorAll('.stl')].every(d => d.querySelector('.stlb').innerText.trim().length > 20 && !d.querySelector('.stlb details.more'))));
  await h.page.click('.dsanch tbody tr:nth-child(2) td:nth-child(2)'); await h.page.waitForTimeout(500);
  check('a tap on a cell opens the history of that lift', await h.page.evaluate(() => document.getElementById('history')?.classList.contains('on'))); await h.ev('(document.getElementById("history").classList.remove("on"),1)');
  await h.page.evaluate(() => document.querySelector('[data-sttabs] [data-v=records]').click()); await h.page.waitForTimeout(300);
  check('Records shows with the tabs on top', await h.page.evaluate(() => /sttabs/.test(document.getElementById('view').firstElementChild.className) && !!document.querySelector('[data-stt=records]').offsetHeight));
  await h.page.evaluate(() => document.querySelector('[data-sttabs] [data-v=lifts]').click()); await h.page.waitForTimeout(300);
  for (const w of [375, 320]) { await h.page.setViewportSize({ width: w, height: 700 }); await h.page.waitForTimeout(300);
    const o = await h.page.evaluate(() => { const r = q => document.querySelector(q).getBoundingClientRect(), a = r('#top h1'), b = r('#top [data-act=pup]'); return { wide: document.documentElement.scrollWidth - innerWidth, hit: a.right > b.left && a.bottom > b.top && a.top < b.bottom, cut: [...document.querySelectorAll('.stg td.n')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent) }; });
    check(w + ' px: nothing too wide, title and week do not touch', o.wide <= 0 && !o.hit && !o.cut.length, o); }
  for (const ts of ['l', 'xl', '']) for (const w of [300, 320, 360, 380, 390, 430, 440, 480]) { await h.ev(`(settings.ts = ${JSON.stringify(ts)}, document.documentElement.dataset.ts = ${JSON.stringify(ts)}, 1)`); await h.page.setViewportSize({ width: w, height: 700 }); await h.ev('(render(), 1)'); await h.page.waitForTimeout(150);
    const o = await h.page.evaluate(() => { const g = document.createRange(); g.selectNodeContents(document.querySelector('#top h1')); const a = g.getBoundingClientRect(), hit = [...document.querySelectorAll('#top .iconbtn,#top .tbtns')].filter(e => { const b = e.getBoundingClientRect(); return a.right > b.left + .5 && a.left < b.right - .5 && a.bottom > b.top + 8 && a.top < b.bottom - 8; }).map(e => e.className); return { ts: document.documentElement.dataset.ts, hit, lines: new Set([...g.getClientRects()].map(r => Math.round(r.top))).size, wide: document.documentElement.scrollWidth - innerWidth }; });
    check(`${w} px, text size ${ts || 'normal'}: the title is whole and nothing covers it`, !o.hit.length && o.lines === 1 && o.wide <= 0, o); }
  await h.page.setViewportSize({ width: 1440, height: 900 }); await h.page.waitForTimeout(700);
  const pc = await heads(), k = await h.page.evaluate(() => [document.querySelectorAll('.stl,.stg').length, document.querySelectorAll('.dsanch th').length]);
  check('PC: cards as before, with the same headings as the phone', k[0] === 0 && k[1] === 5 && pc.join() === phone.join(), { k, pc, phone });
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); })();
