/* Kyle 24 Dec: a new setting or a new page needs an entry before it can go live. A new part with no data-needs tag is caught
   only by its words (settings-off.js). A setting reached through a name made at run time is not seen. This reads the app files and compares them with
   gates.js (the needs) and tools/test/settings-map.js (one entry for each setting), then tries the data-needs tag in the app. */
const { open, check } = require("../lib.js"), fs = require("fs"), path = require("path"), map = require("../settings-map.js");
const ROOT = path.resolve(__dirname, "../../.."), rd = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const code = f => rd(f).replace(/(^|[\s;{}(),])\/\*[\s\S]*?\*\//g, "$1").replace(/^\s*\/\/.*$/gm, "");
const files = fs.readdirSync(ROOT).filter(f => f.endsWith(".js") && !/^(sw|config)\.js$/.test(f)), src = Object.fromEntries(files.map(f => [f, code(f)]));
const used = {}, add = (k, f) => { used[k] = used[k] || f; };
for (const f of files) { for (const m of src[f].matchAll(/\bsettings(?:\?)?\.([a-zA-Z_$][\w$]*)|\bsettings\[["'`]([\w$]+)["'`]\]|\bS\(\)(?:\?)?\.(\w+)|\btog\("(\w+)"/g)) add(m[1] || m[2] || m[3] || m[4], f);
  for (const m of src[f].matchAll(/Object\.assign\(settings, \{([^{}]*)\}/g)) for (const p of m[1].matchAll(/(?:^|,)\s*(\w+)\s*(?=[:,]|$)/g)) add(p[1], f);
  for (const m of src[f].matchAll(/(?:=\s*(?:A\.)?settings\s*[;,]|\}\s*=\s*(?:A\.)?settings\b(?!\.))/g)) add("another name for settings: " + m[0], f);
  for (const m of src[f].matchAll(/data-set="(\w+)"|chipsRow\("(\w+)"/g)) add(m[1] === "priv" || m[2] === "priv" ? "privOff" : m[1] || m[2], f); }
const words = o => Object.entries(o).flatMap(([g, s]) => s.split(" ").map(k => [k, g])), all = [...words(map.GATED), ...words(map.FREE)], names = all.map(x => x[0]);
const needs = [...rd("gates.js").match(/const NEEDS = \{([\s\S]*?)\n\};/)[1].matchAll(/^ {2}(\w+):/gm)].map(m => m[1]);
check("the reader finds the settings", Object.keys(used).length > 100 && needs.length > 5, [Object.keys(used).length, needs]);
const miss = Object.keys(used).filter(k => !names.includes(k)); check("every setting has an entry in tools/test/settings-map.js", !miss.length, miss.map(k => k + " in " + used[k]));
const gone = names.filter(k => !used[k]); check("the list has no setting that is gone", !gone.length, gone);
check("no setting has two entries", new Set(names).size === names.length, names.filter((k, i) => names.indexOf(k) !== i));
const known = n => needs.includes(n) || n === "box"; check("every group in GATED is a need in gates.js", Object.keys(map.GATED).every(known), Object.keys(map.GATED).filter(n => !known(n)));
const off = [...needs, "box"].filter(n => !map.OFF[n] || !map.GATED[n]); check("every need has its settings and a way to turn it off in the run", !off.length, off);
const tags = files.filter(f => f !== "gates.js").flatMap(f => [...src[f].matchAll(/data-needs=\\?["']([^"'\\]*)|\bcan\(["'`]([^"'`]*)/g)].flatMap(m => (m[1] ?? m[2]).trim().split(/\s+/).map(n => [n.replace(/^!/, ""), f])));
for (const m of src["recap.js"].matchAll(/\bneeds: "([^"]*)"/g)) for (const n of m[1].split(" ")) tags.push([n.replace(/^!/, ""), "recap.js"]);   // recap pages
const steps = Object.entries(JSON.parse(rd("guides.json"))).flatMap(([p, l]) => l.filter(s => s[2]).map(s => [p, s[1], s[2]]));   // guide sentences
for (const [p, , o] of steps) for (const k of Object.keys(o)) for (const n of k.split(" ")) tags.push([n.replace(/^!/, ""), "guides.json " + p]);
check("every guide sentence with a need is in its step's text", steps.length > 0 && steps.every(([, t, o]) => Object.values(o).every(x => [].concat(t).some(y => y.includes(x)))), steps);
const bad = tags.filter(([n]) => !needs.includes(n) && !/^box:[A-Z]{1,4}$/.test(n)); check("every tag in the app names a need in the list", !bad.length, bad);
(async () => { const h = await open({ now: "2027-01-06T09:30:00", hash: "#today", settings: { source: "Whoop" } }); await h.page.waitForTimeout(700);
  const pages = (await h.ev(`GUIDE_KEYS`)).concat(["PROG_SUBS", "progSubs", "planSubs"].flatMap(n => { const l = [...src["app.js"].match(new RegExp("const " + n + " = .*"))[0].matchAll(/\["(\w+)", ["{]/g)]; if (!l.length) return ["no pages read from " + n]; return l.map(m => (n === "planSubs" ? "plan/" : "progress/") + m[1]); })).filter(p => !map.PAGES.includes(p)); check("every page is in the run with settings off", !pages.length, pages);
  await h.page.evaluate(() => { window.__put = html => { const v = document.getElementById("view"); v.insertAdjacentHTML("beforeend", `<div id="gt">${html}</div>`); return Promise.resolve().then(() => { const g = document.getElementById("gt"), r = g ? g.innerHTML : "gone"; if (g) g.remove(); return r; }); }; });
  const put = (js, html) => h.ev(`(${js}, 1)`).then(() => h.page.evaluate(x => window.__put(x), html));
  const on = `settings.calm = false, sourceSet("Whoop"), settings.hideF = []`, P = `<p>stay</p><section class="card" data-needs="body">Waist 84</section>`;
  check("tag: the need is on: the part shows", /Waist/.test(await put(on, P))); check("tag: the need is off: it is gone before the screen draws", await put("settings.calm = true", P) === "<p>stay</p>");
  check("tag: its heading goes too, the next one stays", await put("1", `<h3>Size</h3><p data-needs="body">84</p><h3>Next</h3><p>x</p>`) === "<h3>Next</h3><p>x</p>");
  check("tag: a card with nothing else left goes", await put("1", `<p>stay</p><section class="card"><h2>Size</h2><div><p data-needs="body">84</p></div></section>`) === "<p>stay</p>");
  check("tag: a card with something else stays", /Other/.test(await put("1", `<section class="card"><h2>Size</h2><p data-needs="body">84</p><p>Other</p></section>`)));
  check("tag: a slot with an id stays, also when it is empty", /id="s1"/.test(await put("1", `<div id="s1"><p data-needs="body">84</p></div>`)) && /id="s2"/.test(await put("1", `<section class="card"><p data-needs="body">84</p><div id="s2"></div></section>`)));
  check("tag: a chart keeps its card", /role="img"/.test(await put("1", `<section class="card"><p data-needs="body">84</p><div role="img"></div></section>`)));
  check("tag: a heading stays when more follows it", (await Promise.all(["<section>x</section>", "plain text"].map(x => put("1", `<h3>Size</h3><p data-needs="body">84</p>${x}`)))).every(x => /Size/.test(x)));
  check("tag: a card with a button stays", /button/.test(await put("1", `<section class="card"><p data-needs="body">84</p><button></button></section>`)));
  const c = x => h.ev(`can(${JSON.stringify(x)})`); await h.ev(`(${on}, 1)`);
  check("can: two needs, not, and a check-in box", await c("body wearable") && !await c("!wearable") && await c("box:P")); await h.ev(`(settings.hideF = ["P"], sourceSet("None"), 1)`);
  check("can: off", !await c("box:P") && !await c("body wearable") && await c("body !wearable")); check("can: a name that is not in the list hides the part", !await c("bodi"));
  for (const [n, [js]] of Object.entries(map.OFF)) if (n !== "box") { const set = `(${on}, settings.goals = ["muscle", "fatloss", "cardio"], settings.cardioPlan = true, settings.pl = { date: "2027-03-20" }, settings.issues = ["knee"], settings.coach = "ABC123", settings.gyms = [], addGym("Home gym"), Object.assign(settings, { dob: "1996-06-01", age: 30, ageOk: { band: "adult" } }), 1)`;
    await h.ev(set); const a = await c(n); await h.ev(`(${js}, 1)`); check(`need ${n}: on, then off`, a === true && await c(n) === false, a); await h.ev(set); }
  const own = h.errs.filter(e => /need bodi/.test(e)); check("a wrong need is written to the console, once", own.length === 1); const errs = h.errs.filter(e => !own.includes(e)); check("no other page errors", !errs.length, errs); await h.browser.close(); })();
