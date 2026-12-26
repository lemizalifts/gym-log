/* Coach hunt 22 Dec, Sunday review cells (U3 pasted spaces, U1 sentences in numbers, T1 NaN): values typed into the
   Weekly Review or Daily tab by hand. Each check failed on 1.275.0:
   - a suggestion with a pasted space (" add ") lost its blue outline and the 04:00 apply skipped it;
   - a decision typed as "cut " lit no button and stayed as typed, so the Program formula (BC7="CUT") never cut;
   - an index of NaN or #DIV/0! was printed as it was;
   - soreness typed as "4 out of 5" counted as 45, so the week read as far above normal. */
const { open, check } = require('../lib.js');
const fill = v => { while (v.length < 47) v.push(''); v[7] = '40'; [['10', '2'], ['9', '1']].forEach(([r, q], k) => { v[8 + 2 * k] = r; v[9 + 2 * k] = q; v[29 + k] = '40'; }); };
const rev = (D, cells) => { while (D.review.length < 3) D.review.push([]); const r = D.review[1]; while (r.length < 70) r.push(''); r[0] = '1'; for (const [k, v] of Object.entries(cells)) r[+k] = v; };
const mut = cells => D => { D.log.forEach(r => { if (r[0] === '1') fill(r); }); rev(D, cells); };
const ready = async h => { await h.ev('setTab = true; render(); 1'); return h; };
const wr = h => h.writes.map(w => { try { return JSON.parse(w); } catch (_) { return {}; } }).flatMap(j => (j.data || [])).map(d => d.range + '=' + d.values[0][0]);
const BB = 53, BC = 54, BG = 58, BH = 59, AY = 50, AZ = 51;
(async () => {
  // before 04:00: what the review page shows
  let h = await open({ now: '2026-12-20T18:00:00', hash: '#progress/review', mut: mut({ [BB]: ' add ', [BG]: 'HOLD', [BH]: 'cut ', [AY]: 'NaN', [AZ]: '#DIV/0!' }) });
  await h.ev('pWeek = 1; render(); 1'); await h.page.waitForTimeout(400);
  const r = await h.page.evaluate(() => ({ sug: [...document.querySelectorAll('#view .dec')].map(d => (d.querySelector('button.sug') || { dataset: {} }).dataset.v || '-'),
    on: [...document.querySelectorAll('#view .dec')].map(d => (d.querySelector('button.on') || { dataset: {} }).dataset.v || '-'), t: document.querySelector('#view').textContent }));
  check('a suggestion with pasted spaces (" add ") still shows as the suggestion', r.sug[0] === 'ADD', r.sug);
  check('a decision typed in the sheet as "cut " lights the CUT button', r.on[1] === 'CUT', r.on);
  check('an index of NaN or #DIV/0! in the sheet never shows as text', !/NaN|DIV/.test(r.t), (r.t.match(/.{20}(NaN|DIV).{20}/) || [''])[0]);
  check('no errors', !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
  // 04:00 apply: the pasted-space suggestion is applied; the typed decision is kept but written in the form the formulas read
  h = await ready(await open({ now: '2026-12-21T05:00:00', hash: '#today', token: true, mut: mut({ [BB]: ' add ', [BG]: 'HOLD', [BH]: 'cut ' }) })); await h.page.waitForTimeout(800);
  let w = wr(h), got = await h.ev(`JSON.stringify(lsBlk("gl.rvauto")[1].got)`);
  check('04:00: " add " is applied as ADD', w.includes("'Weekly Review'!BC8=ADD"), w);
  check('04:00: the typed "cut " is kept and written back as CUT, and not listed as applied for you', w.includes("'Weekly Review'!BH8=CUT") && !/Quads/.test(got), { w, got });
  await h.browser.close();
  // a clean decision is not written again; junk in a decision cell gets the suggestion
  h = await ready(await open({ now: '2026-12-21T05:00:00', hash: '#today', token: true, mut: mut({ [BB]: 'ADD', [BC]: '??', [BG]: 'HOLD', [BH]: 'CUT' }) })); await h.page.waitForTimeout(800); w = wr(h);
  check('04:00: a clean decision is left alone; "??" in a decision cell gets the suggestion', !w.some(x => /BH8/.test(x)) && w.includes("'Weekly Review'!BC8=ADD"), w);
  await h.browser.close();
  // words the person typed are theirs: "Cut, sore" is a CUT and is never overwritten; "Hold 2 sets" keeps its words
  h = await ready(await open({ now: '2026-12-21T05:00:00', hash: '#today', token: true, mut: mut({ [BB]: 'ADD', [BC]: 'Cut, sore', [BG]: 'ADD', [BH]: 'Hold 2 sets' }) })); await h.page.waitForTimeout(800); w = wr(h);
  check('04:00: "Cut, sore" and "Hold 2 sets" are kept as typed, never replaced by the ADD suggestion', !w.some(x => /BC8|BH8/.test(x)) && await h.ev(`decOf(rv(1, "BC")) === "CUT" && decOf(rv(1, "BH")) === "HOLD"`), w);
  await h.browser.close();
  // a weekly soreness average alone never holds the sets, whatever number is in the cell (26 Dec: the app works the suggestion out itself)
  h = await open({ now: '2026-12-20T18:00:00', hash: '#today', mut: mut({ [BB]: 'HOLD', 18: '2147483648', [BG]: 'HOLD', 19: '4' }) });
  const so = await h.ev(`rsLoad().then(() => { D.review[2] = [...D.review[1]]; rsApi.sug = () => "ADD"; return [sugOf(2, 0), sugOf(2, 1)]; })`);
  check('a soreness average of 2147483648 or 4 does not turn ADD into HOLD', so[0] === 'ADD' && so[1] === 'ADD', so);
  await h.browser.close();
  // a saved review note went to the sheet but not to the phone copy: the next redraw showed an empty box until the next sheet read
  h = await open({ now: '2026-12-20T18:00:00', hash: '#progress/review', token: true, mut: mut({ [BB]: 'HOLD' }) });
  await h.ev('pWeek = 1; render(); 1'); await h.page.waitForTimeout(300);
  await h.page.focus('#view input[data-act="rnote"]'); await h.page.keyboard.insertText('slept badly all week'); await h.page.keyboard.press('Tab'); await h.page.waitForTimeout(300);
  await h.ev('render(); 1'); await h.page.waitForTimeout(300);
  const nt = await h.page.evaluate(() => [document.querySelector('#view input[data-act="rnote"]').value, window.__ev('rv(1, "BP")')]);
  const sent = wr(h).some(x => /BP8=slept badly all week/.test(x));
  check('a saved review note stays in the box after a redraw and is sent to the sheet', nt[0] === 'slept badly all week' && nt[1] === 'slept badly all week' && sent, { nt, w: wr(h) });
  await h.browser.close();
  // soreness: the 1-5 scale only
  h = await open({ now: '2026-12-20T18:00:00', hash: '#today' });
  const s = await h.ev(`(() => { const col = soreCol().Chest, c = colIdx(col), i0 = dailyIndexFor(start), ix = [0, 1, 2, 3, 4, 5, 6].map(k => i0 + 28 + k);   // week 5, after 4 weeks of normal soreness
    D.daily.forEach((r, i) => { while (r.length <= c) r.push(""); r[2] = ix.includes(i) ? "5" : ""; });
    for (let i = Math.max(0, ix[0] - 28); i < ix[0]; i++) { const r = D.daily[i]; while (r.length <= c) r.push(""); r[c] = "2"; }
    const set = v => ix.forEach(i => { const r = D.daily[i]; while (r.length <= c) r.push(""); r[c] = v; });
    set("4 out of 5"); const a = soreAbove(5, "Chest"); set("4"); const b = soreAbove(5, "Chest"); set("2"); const d = soreAbove(5, "Chest"); return [a, b, d]; })()`);
  check('soreness "4 out of 5" is not read as 45 (the sheet average skips it too); 4 on a normal of 2 still counts', JSON.stringify(s) === '[false,true,false]', s);
  await h.browser.close();
})();
