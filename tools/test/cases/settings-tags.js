/* Kyle 24 Dec, steps 2 and 3 of the shared settings list: Today, Progress and Me carry data-needs tags; guides and the recap name their need. The tag alone must hide a part, and
   without gates.js (an older saved index.html, or a file that did not arrive) every tagged part stays hidden, also at 16. */
const { open, check } = require("../lib.js"), fs = require("fs"), path = require("path"), P = require("../friends.js").PROFILES.find(p => p.name === "owner").opt;
const wait = (h, ms) => h.page.waitForTimeout(ms), NOW = "2027-01-10T09:30:00";
const TEEN = `(Object.assign(settings, { dob: dobFromAge(16), age: 16, ageOk: { band: "teen", guardian: true, at: "2026-12-18" }, goals: ["muscle"] }), delete settings.calm)`;
const go = async (h, r) => { await h.page.evaluate(x => { location.hash = "#" + x; }, r); for (let i = 0; i < 14; i++) { await wait(h, 200); if (i && !/Loading…/.test(await h.ev(`document.getElementById("view").innerText`))) break; } };
const seen = h => h.ev(`[...document.querySelectorAll("#view [data-needs]")].filter(e => e.getClientRects().length).map(e => e.dataset.needs + ": " + e.textContent.slice(0, 40))`);
const set = (h, js) => h.ev(`(D.tape = [["1", "2026-12-14", "Waist", "84", "84", "84", "84"]], settings.goals = ["muscle"], settings.calm = false, settings.hideF = [], sourceSet("Whoop"), ${js}, saveSettings(), tDay = null, render(), 1)`);
// the page as an older app saved it: no line for gates.js. late: the file comes, 2 seconds after the app asked for it
const noGates = (n, late) => async page => { await page.route(u => u.hostname === "gn.test" && /^\/(index\.html)?$/.test(u.pathname), r => { const b = fs.readFileSync(path.resolve(__dirname, "../../../index.html"), "utf8").replace(/<script src="gates\.js[^>]*><\/script>\s*/, "").replace("script-src 'self'", "script-src 'self' 'unsafe-eval'"); n.cut = !/gates\.js/.test(b); return r.fulfill({ status: 200, contentType: "text/html", body: b }); });
  await page.route("**/gates.js*", r => { n.asked = (n.asked || 0) + 1; return late ? new Promise(ok => setTimeout(ok, 2000)).then(() => r.fallback()) : r.abort(); });
  await page.addInitScript(() => { window.__early = [0, 0]; new MutationObserver(() => { if (window.GN_GATES) return; const t = [...document.querySelectorAll("#view [data-needs]")]; window.__early[0] += t.length; window.__early[1] += t.filter(e => e.getClientRects().length).length; }).observe(document, { childList: true, subtree: true }); }); };
const T = [
  // guides and the recap: the need is in the data, one place reads it
  async () => { const h = await open({ ...P, now: NOW }); await wait(h, 600); await h.ev("Promise.all([guideLoad(), recLoad()]).then(() => 1)"); await h.ev(`(D.daily.forEach(r => { r[colIdx("AX")] = "9000"; }), 1)`);
    const guide = async () => { await go(h, "progress/strength"); const t = await h.ev(`(gdApi.start("progress/strength", 1), guideOn.steps.map(s => s[1]).join(" "))`); await h.ev(`(gdApi.end(), 1)`); return t; }, pages = () => h.ev(`recApi.yearPages().P.map(p => p.id)`);
    await set(h, "1"); let t = await guide(), p = await pages(); check("adult: the Strength guide names Compete, the recap has the run page", /Compete puts your squat/.test(t) && p.includes("run"), p); check("with a wearable: the recap has its page", p.includes("wear"));
    await set(h, `sourceSet("None")`); p = await pages(); check("no wearable: the recap page goes, the others stay", !p.includes("wear") && p.includes("run") && p.includes("sum"), p);
    await set(h, TEEN); t = await guide(); p = await pages(); check("age 16: Compete is not in the guide, the rest of its step is", !/Compete/.test(t) && /Records keeps every best\. Totals adds up/.test(t), t.slice(0, 260)); check("age 16: no run page in the recap", !p.includes("run") && p.includes("sum"), p);
    check("guides and recap: no page errors", !h.errs.length, h.errs); await h.browser.close(); },
  // the hand-made check is taken away: the tag must do it
  async () => { const h = await open({ ...P, now: NOW }); await wait(h, 600); const tags = {};
    await set(h, "1"); for (const r of ["today", "progress/body", "progress/review", "progress/strength"]) { await go(h, r); if (r === "progress/strength") { await h.ev(`(stTab = "compete", render(), 1)`); await wait(h, 200); } (await seen(h)).forEach(x => { const k = x.split(":")[0]; tags[k] = (tags[k] || 0) + 1; }); }
    check("everything on: tagged parts show for wearable, body and adult", ["wearable", "body", "body adult", "adult"].every(k => tags[k]), tags);
    await go(h, "today"); check("Today: Paste stats shows with a wearable", await h.ev(`!!document.querySelector("#view .pastetile")`));
    await set(h, `sourceSet("None")`); check("Today: the tag alone takes Paste stats away", !await h.ev(`!!document.querySelector("#view .pastetile, #view .pastecard")`) && await h.ev(`pasteTile("morning").includes("pastetile")`));
    const photo = js => h.ev(`(() => { ${js}; const v = document.getElementById("view"); v.innerHTML = photoCard(); hideOff(v); return v.textContent; })()`);   // this card has no check of its own
    await set(h, "1"); check("the photo card draws with body on", /Progress photos/.test(await photo(""))); check("body off: the tag alone takes it away at once", await photo("settings.calm = true") === "");
    check("no page errors", !h.errs.length, h.errs); await h.browser.close(); },
  ...[["adult", "1"], ["age 16", TEEN]].map(([name, js]) => async () => { const n = {}, h = await open({ ...P, now: NOW, route: noGates(n) }); await wait(h, 600); await set(h, js);
    check(`${name}, no gates.js: the page has no list, and the app asked for it`, n.cut && n.asked === 1 && await h.ev("gApi === null"), n);
    const bad = []; let drawn = 0; for (const r of ["today", "progress/overview", "progress/body", "progress/review", "progress/strength", "progress/pl", "me"]) { await go(h, r); bad.push(...(await seen(h)).map(x => r + ": " + x)); drawn += await h.ev(`document.querySelectorAll("#view [data-needs]").length`); if ((await h.ev(`document.getElementById("view").innerText.trim().length`)) < 100) bad.push(r + " did not draw"); }
    await h.ev(`(D.review.forEach(r => { r[RV.hrv] = "54"; r[RV.rhr] = "51"; r[RV.rec] = "67"; }), sourceSet("None"), saveSettings(), 1)`); await go(h, "today"); await go(h, "progress/body"); const tx = await h.ev(`document.getElementById("view").innerText`);
    check(`${name}, no gates.js, no wearable: no wearable number on Body, also in text copied from a tagged row`, /Protein g/i.test(tx) && !/HRV|RHR|Recovery %/i.test(tx), tx.match(/.*(HRV|RHR|Recovery %).*/gi));
    check(`${name}, no gates.js: tagged parts are in the page and none can be seen`, drawn > 0 && !bad.length, [drawn, bad]); check(`${name}, no gates.js: no page errors`, !h.errs.length, h.errs); await h.browser.close(); }),
  // a number typed across the arrival of the file: nothing is lost, the page draws again after the box is left
  async () => { const n = {}, h = await open({ ...P, now: NOW, vp: [1440, 900], hash: "#progress/strength", route: noGates(n) }); await wait(h, 600);
    await set(h, `stTab = "compete"`); await go(h, "progress/strength"); const all = await h.ev(`[...document.querySelectorAll("#view [data-needs]")].map(e => e.textContent.slice(0, 20))`); check("PC, no gates.js: the Compete cards are in the page and none can be seen", all.length > 0 && !(await seen(h)).length, [all, await seen(h)]);
    await go(h, "today"); await h.ev("(document.querySelectorAll('#view details').forEach(d => { d.open = true; }), 1)"); const box = h.page.locator('#view input[data-col="I"]'); await box.click(); await box.fill("82"); await h.page.evaluate(() => { window.__box = document.activeElement; });
    await h.page.unroute("**/gates.js*"); await h.ev(`(s => new Promise(ok => { const o = document.head.querySelector('script[src^="gates.js"]'); s.src = "/gates.js"; s.onload = () => { o.onload(); ok(1); }; document.head.append(s); }))(document.createElement("script"))`); await wait(h, 300);
    check("typing across the arrival: the box is still there, with its focus", await h.page.evaluate(() => document.activeElement === window.__box && window.__box.isConnected) && await h.ev(`can("body")`)); await h.page.keyboard.type(".5"); await h.page.locator('#view input[data-col="AB"]').first().focus(); await wait(h, 200);
    check("typing across the arrival: moving to the next box of the page waits too", await h.page.evaluate(() => window.__box.isConnected)); await h.page.evaluate(() => document.activeElement.blur()); await wait(h, 700);
    const kg = await h.ev(`dval(dailyIndexFor(today0()), "I")`); check("typing across the arrival: the full number is saved, and the page is drawn again", String(kg) === "82.5" && !await h.page.evaluate(() => window.__box.isConnected), kg);
    check("typing: no page errors", !h.errs.length, h.errs); await h.browser.close(); },
  async () => { const n = {}, h = await open({ ...P, now: NOW, hash: "#today", settings: { ...P.settings, source: "Whoop" }, route: noGates(n, true) }); await wait(h, 300); const e = await h.page.evaluate(() => window.__early);
    check("gates.js comes late: until then the tagged parts are in the page and none can be seen", n.cut && n.asked === 1 && e[0] > 0 && !e[1], [n, e]);
    check("gates.js comes late: then they show, with no new open", await h.ev(`!!document.querySelector("#view .pastetile") && can("wearable")`) && (await seen(h)).length > 0, await seen(h));
    await set(h, "1"); await go(h, "progress/body"); check("gates.js comes late: Body shows its parts", (await seen(h)).length > 1); await set(h, TEEN); check("gates.js comes late: at 16 they go", !(await seen(h)).some(x => /^body/.test(x)), await seen(h));
    check("gates.js comes late: no page errors", !h.errs.length, h.errs); await h.browser.close(); }
];
(async () => { await Promise.all(T.map(async f => { try { await f(); } catch (e) { check("a part of the test ran", false, String(e).slice(0, 300)); } })); })();
