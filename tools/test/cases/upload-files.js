/* File upload hunt (T14 .exe renamed, T15 empty or corrupt, T16 decompression bomb, C28 wrong file type) on the progress
   photo, the exercise demo clip, the wearable data file and Me > Import (CSV, Excel and plan files). Every file here is made
   in the test; no real user file is used. A refused file must not reach Drive, the sheet or the phone copy, and the message
   must say what is wrong with the file, not "try again". */
const zlib = require("zlib"), { open, check, until } = require("../lib.js");
const EXE = Buffer.concat([Buffer.from("MZ\x90\x00\x03\x00\x00\x00", "binary"), Buffer.alloc(2000, 7)]);
const PDF = Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");
const BADZIP = Buffer.concat([Buffer.from("PK\x03\x04", "binary"), Buffer.alloc(300, 1)]);
const BADJPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const MP4 = Buffer.concat([Buffer.from("\0\0\0\x18ftypmp42\0\0\0\0mp42isom", "binary"), Buffer.alloc(64)]);
const WEBM = Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.alloc(64)]);
// a 22400 x 22400 one-bit PNG (500 megapixels, 2 GB as pixels) that is 61 kB on disk
const crcT = [...Array(256)].map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = b => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (ty, d) => { const l = Buffer.alloc(4), c = Buffer.alloc(4), td = Buffer.concat([Buffer.from(ty), d]); l.writeUInt32BE(d.length); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
// half black, half white, not one flat colour: the photo check refuses a blank frame, and this image must still reach the size cap
const stripes = s => { const rw = Math.ceil(s / 8) + 1, b = Buffer.alloc(rw * s, 0); for (let y = 0; y < s; y++) b.fill(0xff, y * rw + 1 + (rw >> 1), (y + 1) * rw); return b; };
const bombPng = s => { const ih = Buffer.alloc(13); ih.writeUInt32BE(s, 0); ih.writeUInt32BE(s, 4); ih[8] = 1;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ih), chunk("IDAT", zlib.deflateSync(stripes(s), { level: 9 })), chunk("IEND", Buffer.alloc(0))]); };
const quiet = async h => JSON.stringify(await h.ev("[ls.get('gl.cache'), ls.get('gl.queue')]"));
(async () => {
  // 1. Progress photo (Progress > Body) and demo clip, with Drive answered by a fake
  let h = await open({ now: "2026-12-20T09:00:00", hash: "#progress/body", token: true, settings: { drive: true }, ls: { "gl.pfolder": "FOLD" } });
  const ups = [];
  await h.page.route(/googleapis\.com\/(upload\/)?drive/, r => { const rq = r.request();
    if (/resumable/.test(rq.url())) return r.fulfill({ status: 200, headers: { Location: "https://www.googleapis.com/upload/drive/v3/files?upload_id=x", "Access-Control-Expose-Headers": "Location", "Access-Control-Allow-Origin": "*" }, body: "{}" });
    if (rq.method() !== "GET") { ups.push((rq.postDataBuffer() || Buffer.alloc(0)).length); return r.fulfill({ status: 200, contentType: "application/json", body: '{"id":"F1"}' }); }
    return r.fulfill({ status: 200, contentType: "application/json", body: '{"files":[]}' }); });
  const photo = async (name, mimeType, buffer) => { ups.length = 0; await h.ev("render()"); await h.page.waitForTimeout(300);
    await h.page.setInputFiles("#pfile", { name, mimeType, buffer }); await h.page.waitForTimeout(2500);
    // a slow runner can still be shrinking a big photo after 2.5 s: wait for the upload to end (at most 20 s), so it is not counted in the next check
    await h.page.waitForFunction(() => !/Uploading/.test(document.querySelector(".pbtn").firstChild.textContent), null, { timeout: 17500 }).catch(() => {});
    return h.page.evaluate(() => document.querySelector(".pbtn").firstChild.textContent); };
  for (const [what, n, m, b] of [["an .exe renamed .jpg", "me.jpg", "image/jpeg", EXE], ["an empty file", "empty.jpg", "image/jpeg", Buffer.alloc(0)], ["a broken JPEG", "bad.jpg", "image/jpeg", BADJPG], ["a PDF", "doc.pdf", "application/pdf", PDF]]) {
    const before = await quiet(h), msg = await photo(n, m, b);
    check(`photo: ${what} is not uploaded and nothing is saved`, !ups.length && before === await quiet(h), [ups, msg]);
    check(`photo: ${what} says it is not a photo, not "try again"`, /not a photo/i.test(msg) && !/try again/i.test(msg), msg);
  }
  const msg = await photo("bomb.png", "image/png", bombPng(22400));
  check("photo: a 500-megapixel PNG is shrunk to a small JPEG, not sent whole", ups.length === 1 && ups[0] < 2e6, [ups, msg]);
  const demo = async (name, mimeType, buffer) => { ups.length = 0; h.writes.length = 0;
    await h.ev("(() => { const i = machRow('bench press'); if (i >= 0) D.mach[i][5] = ''; })()");
    await h.page.evaluate(() => { document.querySelector("#dtest")?.remove(); document.body.insertAdjacentHTML("beforeend", '<label id="dtest">＋ Film a demo<input type="file" data-demofile="bench press"></label>'); });
    await h.page.setInputFiles("#dtest input", { name, mimeType, buffer }); await h.page.waitForTimeout(1200);
    return { label: await h.page.evaluate(() => document.querySelector("#dtest")?.firstChild.textContent || ""), sheet: /drive:F1/.test(h.writes.join(" ")), saved: await h.ev("(D.mach.find(r => r && r[0] === 'bench press') || [])[5] || ''") }; };
  for (const [what, n, m, b] of [["an .exe renamed .mp4", "clip.mp4", "video/mp4", EXE], ["an empty file", "clip.mov", "video/quicktime", Buffer.alloc(0)], ["a PDF", "form.pdf", "application/pdf", PDF], ["a photo", "form.jpg", "image/jpeg", BADJPG]]) {
    const r = await demo(n, m, b);
    check(`demo: ${what} is not sent to Drive or written to the Machines tab`, !ups.length && !r.sheet && !r.saved, [ups, r]);
    check(`demo: ${what} says it is not a video`, /not a video/i.test(r.label), r.label);
  }
  for (const [n, m, b] of [["clip.mp4", "video/mp4", MP4], ["clip.webm", "", WEBM]]) { const r = await demo(n, m, b); check(`demo: a real ${n.split(".")[1]} clip still uploads and is saved`, ups.length === 1 && r.sheet && r.saved === "drive:F1", [ups, r]); }
  check("no errors (photo and demo)", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  // 2. Wearable data file and Me > Import: bad files are refused, nothing is written, a reload keeps the same data
  h = await open({ now: "2026-12-20T09:00:00", hash: "#me/wear", token: true, settings: { source: "Other" } });
  for (const [n, m, b] of [["export.zip", "application/zip", EXE], ["data.csv", "text/csv", EXE], ["data.csv", "text/csv", Buffer.alloc(0)], ["export.zip", "application/zip", Buffer.alloc(0)], ["export.zip", "application/zip", BADZIP], ["data.json", "application/json", PDF], ["photo.jpg", "image/jpeg", BADJPG]]) {
    h.writes.length = 0; await h.ev("render()"); await h.page.waitForTimeout(200); const before = await quiet(h);
    await h.page.setInputFiles("#whoopFile", { name: n, mimeType: m, buffer: b }); await until(h, `/^(?!Reading)./.test(document.querySelector("#whoopStatus")?.textContent || "")`); await h.page.waitForTimeout(1000);
    const st = await h.page.evaluate(() => document.querySelector("#whoopStatus")?.textContent || "");
    check(`data file: ${n} (${b.length} bytes) is refused with a reason and writes nothing`, !h.writes.length && before === await quiet(h) && /could not read|no columns/i.test(st), st);
  }
  await h.ev("location.hash = '#me/import'"); await h.page.waitForTimeout(500);
  const L0 = await quiet(h);
  for (const [n, m, b] of [["strong.csv", "text/csv", EXE], ["plan.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", EXE], ["plan.xlsx", "", Buffer.alloc(0)], ["log.csv", "text/csv", Buffer.alloc(0)], ["plan.xlsx", "", BADZIP], ["plan.pdf", "application/pdf", PDF], ["plan.jpg", "image/jpeg", BADJPG]]) {
    h.writes.length = 0; await h.page.setInputFiles("#histFile", { name: n, mimeType: m, buffer: b }); await h.page.waitForTimeout(1200);
    const st = await h.page.evaluate(() => document.querySelector("#histStatus")?.textContent || "");
    check(`Me > Import: ${n} (${b.length} bytes) is refused, stays on Import and writes nothing`, !h.writes.length && L0 === await quiet(h) && await h.ev("location.hash") === "#me/import" && st.length > 5, st);
  }
  await h.page.reload(); await h.page.waitForTimeout(600);
  check("after a reload the phone copy is the same as before the bad files", L0 === await quiet(h));
  check("no errors (data files)", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
