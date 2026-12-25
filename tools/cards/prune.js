// Keep only the CSS rules that style an exported card piece, scoped under .gcard so they cannot touch the app.
// Also list every image and fx file the pieces need. Writes /tmp/exp/cards.css and /tmp/exp/assets.json.
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1120, height: 900 } });
  await p.route(u => !u.href.startsWith('http://localhost'), r => r.abort());
  await p.goto('http://localhost:8765/exp_page.html', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForTimeout(1500);
  const out = await p.evaluate(() => {
    const strip = s => s.replace(/::?(before|after|placeholder|selection|marker|-webkit-[a-z-]+)\b(\([^)]*\))?/g, '')
      .replace(/:(hover|focus|focus-visible|focus-within|active|visited|checked|disabled|target)\b/g, '')
      .replace(/:not\(\s*\)/g, '').trim() || '*';
    const scope = part => {
      part = part.trim();
      if (/^(html|body|:root)\b/.test(part)) return '.gcard' + part.replace(/^(html|body|:root)/, '').replace(/^\s*(body)\b/, '');
      return '.gcard ' + part;
    };
    const used = sel => { try { return [...document.querySelectorAll(strip(sel))].some(e => e.closest('.gcard')); } catch (e) { return false; } };
    const kf = new Set(), fonts = [], keep = [];
    let total = 0, kept = 0;
    const walk = (rules, wrap) => {
      for (const r of rules) {
        if (r.type === 1) {                      // style rule
          total++;
          const parts = r.selectorText.split(/,(?![^(]*\))/).map(scope).filter(used);
          if (!parts.length) continue;
          kept++;
          const body = r.style.cssText;
          for (const m of body.matchAll(/animation(?:-name)?:\s*([^;]+)/g)) m[1].split(/[\s,]+/).forEach(n => kf.add(n));
          keep.push(wrap(parts.join(',') + '{' + body + '}'));
        } else if (r.type === 4) {               // @media
          walk(r.cssRules, x => wrap('@media ' + r.conditionText + '{' + x + '}'));
        } else if (r.type === 12) {              // @supports
          walk(r.cssRules, x => wrap('@supports ' + r.conditionText + '{' + x + '}'));
        } else if (r.type === 7) { keep.push({ kf: r.name, text: r.cssText }); }
        else if (r.type === 5) fonts.push(r.cssText);
        else if (r.cssRules) { /* container etc. */ walk(r.cssRules, x => wrap(r.cssText.split('{')[0] + '{' + x + '}')); }
      }
    };
    for (const sh of document.styleSheets) walk(sh.cssRules, x => x);
    const css = keep.filter(x => typeof x === 'string' || kf.has(x.kf)).map(x => typeof x === 'string' ? x : x.text).join('\n');
    // assets: every src and url() in the pieces and the kept CSS
    const urls = new Set();
    document.querySelectorAll('.gcard [src], .gcard [data-poster]').forEach(e => { const s = e.getAttribute('src') || e.getAttribute('data-poster'); if (s && !s.startsWith('data:')) urls.add(s); });
    document.querySelectorAll('.gcard [style]').forEach(e => { for (const m of e.getAttribute('style').matchAll(/url\(["']?([^"')]+)/g)) if (!m[1].startsWith('data:')) urls.add(m[1]); });
    for (const m of css.matchAll(/url\(["']?([^"')]+)/g)) if (!m[1].startsWith('data:')) urls.add(m[1]);
    return { css: fonts.join('\n') + '\n' + css, urls: [...urls], total, kept };
  });
  // the browser writes a short form with var() (background: url(x) var(--ac)) as empty values: write it in long form in the lab CSS
  const lost = out.css.match(/[^{}\n]+\{[^{}]*[\w-]+: ;/g);
  if (lost) throw new Error('lost values in: ' + lost.map(x => x.split('{')[0]).join(' | '));
  fs.writeFileSync('/tmp/exp/cards.css', out.css);
  fs.writeFileSync('/tmp/exp/assets.json', JSON.stringify(out.urls, null, 1));
  console.log('rules', out.total, 'kept', out.kept, 'css bytes', out.css.length, 'assets', out.urls.length);
  await b.close();
})();
