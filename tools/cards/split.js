/* Cut cards/pieces.json and cards/cards.css into one small set of files per card look, so a phone loads only what one card needs.
   Writes cards/p/<code>.json (templates and SVG filters), cards/p/<code>.css (scoped under .gcard.p-<code>).
   The eight fonts inside cards.css are the app's own files (fonts/), so the cards point there. They get their own names ("Card Inter"):
   the app also has other weights of them, and a card must keep the weights it was approved with.
   Each css file is complete and in the first file's order, and its scope keeps it off the other cards: two looks on one page cannot
   change each other. Run it after assemble.py, or after a change to pieces.json or cards.css: node tools/cards/split.js */
const { chromium } = require("playwright"), fs = require("fs"), path = require("path"), crypto = require("crypto");
const C = path.join(__dirname, "..", "..", "cards"), P = path.join(C, "p"), KINDS = ["base", "misprint", "wear"];
const sha = b => crypto.createHash("sha1").update(b).digest("hex");
const madeFrom = () => sha([path.join(C, "pieces.json"), path.join(C, "cards.css"), __filename].map(f => sha(fs.readFileSync(f))).join()) + "\n";
if (require.main !== module) module.exports = { madeFrom }; else (async () => {
  const F = path.join(C, "..", "fonts"), own = Object.fromEntries(fs.readdirSync(F).map(f => [sha(fs.readFileSync(path.join(F, f))), f]));
  const names = s => s.replace(/"?\b(Dela Gothic One|Barlow Condensed|Space Mono|Inter|Caveat|Kalam|Nothing You Could Do|Architects Daughter|Patrick Hand)\b"?(?=\s*[,;}]|$)/gm, '"Card $1"');
  const D = JSON.parse(fs.readFileSync(path.join(C, "pieces.json"), "utf8"));
  const css = names(fs.readFileSync(path.join(C, "cards.css"), "utf8")).replace(/data:font\/woff2;base64,([A-Za-z0-9+/=]+)/g, (_, b) => {
    const f = own[sha(Buffer.from(b, "base64"))]; if (!f) throw new Error("a card font is not in fonts/"); return "../../fonts/" + f; }).replace(/url\("img\//g, 'url("../img/');
  const b = await chromium.launch(), page = await b.newPage(); await page.route("**/*", r => r.abort());
  await page.setContent("<!doctype html><style></style><div id=defs></div><div id=out></div>");
  await page.evaluate(([css, defs]) => { document.querySelector("style").textContent = css; document.getElementById("defs").innerHTML = defs; }, [css, D.defs]);
  await page.addScriptTag({ path: path.join(C, "card.js") });
  fs.rmSync(P, { recursive: true, force: true }); fs.mkdirSync(P);
  for (const code of new Set(D.pieces.filter(p => KINDS.includes(p.kind)).map(p => p.code))) {
    const part = { pieces: D.pieces.filter(p => p.code === code).map(({ id, code, key, type, html }) => ({ id, code, key, type, html })) }; if (code === "CL246") part.doodles = D.doodles;
    const r = await page.evaluate(([part, kind]) => {
      const code = part.pieces[0].code, out = document.getElementById("out"), G = window.GymCards; G.use(code, part);
      // every piece of this look, in each border, with 0 to 6 modifiers and all three kinds of week tick
      const d = { role: "Strike", name: "A", session: "B", date: "C", serial: "1", level: 3, week: 3, weeks: 6, moves: [], nums: [] }, art = p => /\{\{art\}\}/.test(p.html) && part.doodles ? Object.keys(part.doodles)[0] : p.key.slice(1);
      out.innerHTML = part.pieces.flatMap(p => [0, 1, 2, 3, 4, 5, 6].map(i => G.render(p.type, { ...d, art: art(p), mods: ["RP", "DS", "SS", "LP", "SH", "BFR"].slice(0, i) },
        { rarity: i || 1, doodle: "alien", lettering: p.key[0], ...(kind === "base" ? {} : { [kind]: code }) }))).join("");
      const bare = s => s.replace(/::?(before|after|placeholder|selection|marker|-webkit-[a-z-]+)\b(\([^)]*\))?/g, "").replace(/:(hover|focus|focus-visible|focus-within|active)\b/g, "").replace(/:not\(\s*\)/g, "").trim();
      const used = s => s.split(/,(?![^(]*\))/).map(x => x.trim()).filter(x => { try { return !!out.querySelector(bare(x)); } catch (_) { return true; } });
      const walk = (rules, wrap) => [...rules].flatMap(q => { if (q.selectorText) { const s = used(q.selectorText); return s.length ? [wrap(s.join(",").replace(/\.gcard(?![\w-])/g, ".gcard.p-" + code) + "{" + q.style.cssText + "}")] : []; }
        if (q.type === CSSRule.KEYFRAMES_RULE || q.type === CSSRule.FONT_FACE_RULE) return [q];
        return walk(q.cssRules, x => wrap("@" + (q.type === CSSRule.MEDIA_RULE ? "media" : "supports") + " " + q.conditionText + "{" + x + "}")); });
      const all = walk(document.styleSheets[0].cssRules, x => x), text = all.filter(x => typeof x === "string").join("\n") + part.pieces.map(p => p.html).join("");
      const css = all.filter(x => typeof x === "string" || text.includes(x.name || x.style.getPropertyValue("font-family"))).map(x => typeof x === "string" ? x : x.cssText).join("\n");
      // SVG filters: the ones this look points at, and what those point at
      const defs = {}, need = s => { for (const m of s.matchAll(/(?:url\(["']?|href=["'])#([\w-]+)/g)) { const e = !defs[m[1]] && document.querySelector("#defs [id='" + m[1] + "']"); if (e) { defs[m[1]] = e.outerHTML; need(e.outerHTML); } } }; need(text);
      out.innerHTML = ""; return { css, defs };
    }, [part, D.pieces.find(p => p.code === code).kind]);
    fs.writeFileSync(path.join(P, code + ".css"), "/* Made by tools/cards/split.js from cards/cards.css */\n" + r.css + "\n"); fs.writeFileSync(path.join(P, code + ".json"), JSON.stringify({ ...part, defs: r.defs }));
  }
  // cards-hidden.js reads this mark to see that the files are up to date (a second cut could differ by browser version)
  fs.writeFileSync(path.join(P, "made-from.txt"), madeFrom());
  await b.close(); console.log(fs.readdirSync(P).length, "files in", P);
})();
