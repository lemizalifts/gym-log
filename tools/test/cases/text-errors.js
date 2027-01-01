// App text audit (22 Dec): an error message says what happened and what to do, in plain sentences. A user never reads a raw
// code ("offline", "auth", "HTTP 500", "error") or advice that does not fit the error (sign in again when there is no signal).
const fs = require("fs"), path = require("path"); const { open, check, logSet } = require("../lib.js");
const RAW = /\bHTTP \d|\boffline\b|\bauth\b|\(error\)|: error\b|Google did not answer \(/;
(async () => {
  const src = ["app.js", "setup.js", "plan.js", "cardio.js", "me.js", "progress.js"].map(f => fs.readFileSync(path.join(__dirname, "..", "..", "..", f), "utf8")).join("\n");
  const old = ['(e.msg || e.code || "error")', '"Could not save: "', '"Upload failed ("', '"Drive: HTTP "', '"Drive copy: HTTP "', '"Google did not answer ("', '"No connection."', '"Setup stopped: "'].filter(s => src.includes(s));
  check("source: no message is built from a raw error code", !old.length, old);

  const h = await open({ now: "2026-12-14T18:00:00", hash: "#plan", token: true }); await h.page.waitForTimeout(700);
  const E = { offline: { code: "offline" }, auth: { code: "auth" }, s500: { code: "http", status: 500, msg: "HTTP 500" }, s400: { code: "http", status: 400, msg: "Unable to parse range" } };
  // block builder: every failed save says nothing changed and what to do next
  const nb = await h.ev(`(${JSON.stringify(E)})`).then(() => h.ev(`Object.fromEntries(Object.entries(${JSON.stringify(E)}).map(([k, e]) => [k, nbErr(e)]))`));
  check("block builder: no raw code in any error", Object.values(nb).every(t => !RAW.test(t)), nb);
  check("block builder: no signal says to try again online", /online/.test(nb.offline), nb.offline);
  check("block builder: an ended sign-in says to sign in again", /Sign in again/.test(nb.auth), nb.auth);
  check("block builder: a Google fault says to try again", /Try again/.test(nb.s500) && /Try again/.test(nb.s400), nb);

  // shared plan: a failed read gives advice that fits the error
  const shared = {};
  for (const [k, e] of Object.entries(E)) { await h.ev(`sheetsCall = async () => { throw ${JSON.stringify(e)}; }; 1`);
    shared[k] = await h.plan(`(async () => { await useSharedPlan("https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789abcdefg/edit"); return shp.msg; })()`); }
  check("shared plan: no raw code in any error", Object.values(shared).every(t => !RAW.test(t)), shared);
  check("shared plan: an ended sign-in does not blame the signal", /Sign in again/.test(shared.auth) && !/signal/.test(shared.auth), shared.auth);

  // a browser error (no network on a Drive call) or a code error is never shown as it is
  const tf = await h.ev(`errSay(new TypeError("Failed to fetch"), "Could not load photos.")`);
  check("a browser error gets the lead and a next step first", /^Could not load photos\. Try again\b/.test(tf), tf);
  const own = await h.ev(`errSay(new Error("The app could not convert that file. Save it as Google Sheets"), "Could not open that sheet.")`);
  check("an Error the app wrote itself is shown as it is", own === "The app could not convert that file. Save it as Google Sheets.", own);
  const drv = await h.ev(`(async () => { const f = window.fetch; window.fetch = () => Promise.reject(new TypeError("Failed to fetch")); try { await gfetch("https://www.googleapis.com/drive/v3/files"); } catch (e) { return e.code; } finally { window.fetch = f; } })()`);
  check("a Drive call with no network is an offline error", drv === "offline", drv);
  // the write banner: a Google server fault says so, with no "HTTP 502"
  const ban = await h.ev(`(() => { queue.push({ range: "Log!H5", values: [["60"]] }); syncBadge({ code: "http", status: 502, msg: "HTTP 502" }); const t = $("banner").innerText; queue.length = 0; return t; })()`);
  check("write banner: a server fault gives no raw code", /Google did not answer/.test(ban) && !/HTTP/.test(ban), ban);

  // history import: a failed save to Google is not blamed on the file
  const hist = {};
  for (const [k, e] of [["s429", '{ code: "http", status: 429 }'], ["cut", 'new SyntaxError("Unexpected end of JSON input")']]) hist[k] = await h.ev(`(async () => { await impApiLoad(); window.__imp("window.__save = saveHistory");
    window.__imp(${JSON.stringify(`saveHistory = async () => { throw ${e}; }`)}); try { await importHistory(new File(["Date,Exercise,Weight,Reps\\n2026-11-02,Bench Press,60,8\\n"], "h.csv", { type: "text/csv" })); return histMsg; } finally { window.__imp("saveHistory = window.__save"); } })()`);
  check("history import: a failed save does not say the file is bad", Object.values(hist).every(t => /not saved to your sheet/.test(t) && !/Save it as \.xlsx/.test(t)), hist);

  // a set with no reps says what to enter, as a full sentence
  const msg = await h.page.evaluate(async () => { location.hash = "#train"; await new Promise(z => setTimeout(z, 500));
    const c = [...document.querySelectorAll(".card[data-i]")].find(c => c.querySelector("input[data-a=load]:not([type=hidden])")); if (!c) return "no card";
    c.querySelector(".set [data-a=save]").click(); await new Promise(z => setTimeout(z, 200)); return (c.querySelector(".set .err") || {}).textContent || ""; });
  check("a set saved with no reps asks for them in a full sentence", /^Enter the reps you did\.$/.test(msg), msg);
  check("no page errors", !h.errs.length, h.errs.slice(0, 3));
  await h.browser.close();

  // a set refused because the sheet cannot be opened (404) or changed (403): skip and enter again cannot work, so the banner does not say it
  for (const [status, message] of [[404, "Requested entity was not found."], [403, "The caller does not have permission"]]) {
    const g = await open({ now: "2026-12-14T18:00:00", hash: "#train", token: true }); await g.page.waitForTimeout(700);
    await g.page.context().route(/sheets\.googleapis\.com/, r => r.fulfill({ status, contentType: "application/json", body: JSON.stringify({ error: { message } }) }));
    await logSet(g, await g.page.evaluate(() => +document.querySelector(".card[data-i]").dataset.i), 0, 8, 2, 50); await g.page.waitForTimeout(1500);
    const t = await g.page.innerText("#banner"), n = await g.ev("queue.length");
    check(`${status} on a save: the banner does not say to skip and enter it again`, n > 0 && !/enter it again|skip the change/i.test(t), t);
    check(`${status} on a save: it says the change stays on this phone and what to do`, /on this phone/.test(t) && (status === 404 ? /open it again/ : /edit access/).test(t) && /Pick my sheet/.test(t), t);
    await g.page.reload(); await g.page.waitForTimeout(2500);
    const after = await g.page.evaluate(() => [...document.querySelectorAll("#banner button")].map(b => b.dataset.act));
    check(`${status} on a save: after the app opens again, Pick my sheet is there and the change is kept`, after.includes("repick") && await g.ev("queue.length") >= n, after);
    await g.browser.close();
  }
  // Google storage full comes back as a 403 too: the banner says that, and does not send the user to pick the sheet again
  {
    const g = await open({ now: "2026-12-14T18:00:00", hash: "#train", token: true }); await g.page.waitForTimeout(700);
    await g.page.context().route(/sheets\.googleapis\.com/, r => r.fulfill({ status: 403, contentType: "application/json", body: JSON.stringify({ error: { message: "The user's Drive storage quota has been exceeded." } }) }));
    await logSet(g, await g.page.evaluate(() => +document.querySelector(".card[data-i]").dataset.i), 0, 8, 2, 50); await g.page.waitForTimeout(1500);
    const t = await g.page.innerText("#banner");
    check("full Google storage on a save: the banner says to free up space, and that the change stays on this phone", /storage is full/.test(t) && /on this phone/.test(t) && /Try again/.test(t) && !/Pick my sheet|edit access/.test(t), t);
    const p = await g.ev(`errSay({ code: "noaccess", status: 403, own: "full", msg: "Your Google storage is full. Free up space." }, "Could not save your plan.")`);
    check("full Google storage on a plan save: the same advice, after what failed", p === "Could not save your plan. Your Google storage is full. Free up space.", p);
    await g.browser.close();
  }
})();
