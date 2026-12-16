/* Machine profile link: share sheet with a QR code, and the import sheet that saves the machine as a variant. */
const { open, check } = require("../lib.js");
const b64u = s => Buffer.from(s, "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const tap = (h, sel) => h.page.evaluate(s => document.querySelector(s).click(), sel);
(async () => {
  let h = await open({ now: "2026-12-14T09:00:00", hash: "#train", token: true });
  const x0 = await h.ev(`dayRows(week, day)[0].plain`);
  await h.ev(`saveMach(${JSON.stringify(x0 + " @ Blue one")}, { 1: 0.5, 2: 5, 3: 2.5, 4: "", 9: "kg", 10: "pin,uni", 11: "My gym", 12: "Seat 4, pad 2" })`);
  await h.ev(`curEx = 0; render()`); await h.page.waitForTimeout(300);
  check("share button is in the Equipment box", await h.page.evaluate(() => !!document.querySelector(".eqbox [data-act=machshare]")));
  await h.ev(`openMachShare(${JSON.stringify(x0 + " @ Blue one")})`); await h.page.waitForTimeout(400);
  const sh = await h.page.evaluate(() => { const el = document.querySelector("#machsheet"); return { on: el.classList.contains("on"), txt: el.innerText, svg: !!el.querySelector(".qrbox svg"), url: el._url }; });
  check("share sheet shows the settings and a QR code", sh.on && sh.svg && /Pulley ratio 0.5/.test(sh.txt) && /Seat 4, pad 2/.test(sh.txt), sh.txt.slice(0, 200));
  check("link holds no gym", !Buffer.from(sh.url.split("#machine=")[1].replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8").includes("My gym"));
  const q = await h.ev(`(() => { const q = qrMatrix(${JSON.stringify(sh.url)}); return q && q.length; })()`); check("QR code fits (size)", q >= 21 && q <= 97, q);
  let jsQR = null; try { jsQR = require("jsqr"); } catch (_) {}
  if (jsQR) { const m = await h.ev(`qrMatrix(${JSON.stringify(sh.url)})`), n = m.length, sc = 4, W = (n + 8) * sc, img = new Uint8ClampedArray(W * W * 4).fill(255);
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (m[r][c]) for (let y = 0; y < sc; y++) for (let x = 0; x < sc; x++) { const o = (((r + 4) * sc + y) * W + (c + 4) * sc + x) * 4; img[o] = img[o + 1] = img[o + 2] = 0; }
    const d = jsQR(img, W, W); check("a QR reader gets the same link back", !!d && d.data === sh.url, d && d.data.length); }
  else console.log("note: jsqr not installed, QR read-back skipped (npm i jsqr to run it)");
  const link = sh.url.split("#")[1]; check("no errors (share)", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // another person opens the link
  h = await open({ now: "2026-12-14T09:00:00", hash: "#" + link, token: true }); await h.page.waitForTimeout(900);
  let im = await h.page.evaluate(() => { const el = document.querySelector("#machsheet"); return el ? { on: el.classList.contains("on"), txt: el.innerText, name: (document.querySelector("#machlinkname") || {}).value, hash: location.hash } : null; });
  check("import sheet opens with the machine", !!im && im.on && im.name === "Blue one" && /Pulley ratio 0.5/.test(im.txt) && im.hash === "#train", im);
  check("nothing saved before the tap", (await h.ev(`variantsOf(${JSON.stringify(x0)}).length`)) === 0);
  await tap(h, "[data-act=machkeep]"); await h.page.waitForTimeout(500);
  const row = await h.ev(`D.mach[machRow(${JSON.stringify(x0 + " @ Blue one")})]`);
  check("saved as a machine of that exercise", !!row && +row[1] === 0.5 && +row[2] === 5 && +row[3] === 2.5 && row[9] === "kg" && row[10] === "pin,uni" && row[12] === "Seat 4, pad 2" && !row[11], row);
  check("sent to the Machines tab", h.writes.some(w => /Machines!A\d+:[MN]\d+/.test(w || "")), h.writes.length);
  check("shows under Equipment > Machine", (await h.ev(`variantsOf(${JSON.stringify(x0)}).map(v => v.name)`)).includes("Blue one"));
  // same link again: the name is taken
  await h.ev(`openMachLink(${JSON.stringify(link.slice(8))})`); await h.page.waitForTimeout(400); await tap(h, "[data-act=machkeep]"); await h.page.waitForTimeout(300);
  check("same name twice is refused", /already have a machine/.test(await h.page.evaluate(() => document.querySelector("#machlinkmsg").textContent)) && (await h.ev(`variantsOf(${JSON.stringify(x0)}).length`)) === 1);
  // bad input
  const bad = await h.ev(`[machParse("%%%"), machParse(${JSON.stringify(b64u(JSON.stringify({ a: 1 })))}), machParse(${JSON.stringify(b64u(JSON.stringify([2, "x"])))})]`); check("broken links give nothing", bad.every(v => v === null), bad);
  const evil = await h.ev(`machParse(${JSON.stringify(b64u(JSON.stringify([1, "<img src=x onerror=alert(1)>", "a@b", 99, 9999, -3, 500, "stone", "pin,<b>,bw", "both", "x".repeat(500), "javascript:alert(1)", [5]])))})`);
  check("hostile fields are cut or dropped", evil.ratio === 1 && evil.start === 0 && evil.step === "" && evil.bar === "" && evil.unit === "" && evil.tags === "pin,bw" && evil.sides === "" && evil.setup.length === 120 && evil.demo === "" && evil.cred === null && evil.vr === "ab", evil);
  await h.ev(`openMachLink(${JSON.stringify(b64u(JSON.stringify([1, "<img src=x onerror=window.__x=1>", "", 1, 0, "", "", "", "", "", "<script>window.__x=1</script>", "", []])))})`); await h.page.waitForTimeout(400);
  check("text from a link is shown as text, not run", (await h.page.evaluate(() => [window.__x, document.querySelectorAll("#machsheet img, #machsheet script").length])).join() === ",0");
  check("no errors (import)", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
