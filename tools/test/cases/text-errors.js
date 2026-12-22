// App text audit (22 Dec): an error message says what happened and what to do, in plain sentences. A user never reads a raw
// code ("offline", "auth", "HTTP 500", "error") or advice that does not fit the error (sign in again when there is no signal).
const fs = require("fs"), path = require("path"); const { open, check } = require("../lib.js");
const RAW = /\bHTTP \d|\boffline\b|\bauth\b|\(error\)|: error\b|Google did not answer \(/;
(async () => {
  const src = fs.readFileSync(path.join(__dirname, "..", "..", "..", "app.js"), "utf8");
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
  for (const [k, e] of Object.entries(E)) shared[k] = await h.ev(`(async () => { sheetsCall = async () => { throw ${JSON.stringify(e)}; };
    await useSharedPlan("https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789abcdefg/edit"); return shp.msg; })()`);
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
  for (const [k, e] of [["s429", '{ code: "http", status: 429 }'], ["cut", 'new SyntaxError("Unexpected end of JSON input")']]) hist[k] = await h.ev(`(async () => { const s = saveHistory;
    saveHistory = async () => { throw ${e}; }; try { await importHistory(new File(["Date,Exercise,Weight,Reps\\n2026-11-02,Bench Press,60,8\\n"], "h.csv", { type: "text/csv" })); return histMsg; } finally { saveHistory = s; } })()`);
  check("history import: a failed save does not say the file is bad", Object.values(hist).every(t => /not saved to your sheet/.test(t) && !/Save it as \.xlsx/.test(t)), hist);

  // a set with no reps says what to enter, as a full sentence
  const msg = await h.page.evaluate(async () => { location.hash = "#train"; await new Promise(z => setTimeout(z, 500));
    const c = [...document.querySelectorAll(".card[data-i]")].find(c => c.querySelector("input[data-a=load]:not([type=hidden])")); if (!c) return "no card";
    c.querySelector(".set [data-a=save]").click(); await new Promise(z => setTimeout(z, 200)); return (c.querySelector(".set .err") || {}).textContent || ""; });
  check("a set saved with no reps asks for them in a full sentence", /^Enter the reps you did\.$/.test(msg), msg);
  check("no page errors", !h.errs.length, h.errs.slice(0, 3));
  await h.browser.close();
})();
