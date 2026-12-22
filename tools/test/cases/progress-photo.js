/* Progress hunt 22 Dec (U14 unusable photo, C27 slow connection) on Progress > Body photos. Every image is drawn in the test.
   U14: an all-black or all-white frame (covered lens) was saved and became the "Latest" photo in the compare. A dark but real
   photo and a sideways phone photo (EXIF orientation 6) still save, the second one upright.
   C27: on a stalled connection the button said "Uploading…" for ever, and picking the photo again sent a second upload. */
const { open, check } = require("../lib.js");
const exif6 = jpg => { const tiff = Buffer.from([0x49, 0x49, 0x2a, 0, 8, 0, 0, 0, 1, 0, 0x12, 0x01, 3, 0, 1, 0, 0, 0, 6, 0, 0, 0, 0, 0, 0, 0]); const body = Buffer.concat([Buffer.from("Exif\0\0", "binary"), tiff]); const len = Buffer.alloc(2); len.writeUInt16BE(body.length + 2);
  return Buffer.concat([jpg.slice(0, 2), Buffer.from([0xff, 0xe1]), len, body, jpg.slice(2)]); };
const dims = b => { for (let i = 0; i < b.length - 9; i++) if (b[i] === 0xff && (b[i + 1] === 0xc0 || b[i + 1] === 0xc2)) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; return null; };
(async () => {
  for (const [tag, vp] of [["phone", [390, 844]], ["PC", [1440, 900]]]) {
    const h = await open({ now: "2026-12-20T09:00:00", hash: "#progress/body", vp, token: true, settings: { drive: true }, ls: { "gl.pfolder": "FOLD" } });
    const ups = []; let stall = false;
    await h.page.route(/googleapis\.com\/(upload\/)?drive/, r => { const rq = r.request();
      if (rq.method() !== "GET") { ups.push(rq.postDataBuffer() || Buffer.alloc(0)); if (stall) return; return r.fulfill({ status: 200, contentType: "application/json", body: '{"id":"F1"}' }); }
      return r.fulfill({ status: 200, contentType: "application/json", body: '{"files":[]}' }); });
    const img = (w, hh, kind, type) => h.page.evaluate(([w, hh, kind, type]) => { const c = document.createElement("canvas"); c.width = w; c.height = hh; const g = c.getContext("2d");
      if (kind === "black" || kind === "white") { g.fillStyle = kind === "black" ? "#000" : "#fff"; g.fillRect(0, 0, w, hh); }
      else if (kind === "noise") { const d = g.createImageData(w, hh); let r = 7; for (let i = 0; i < d.data.length; i += 4) { r = (r * 1103515245 + 12345) & 0x7fffffff; const v = Math.max(0, Math.min(255, 12 + ((r >> 8) % 29) - 14)); d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); }
      else { const d = kind === "dark", gr = g.createLinearGradient(0, 0, w, hh); gr.addColorStop(0, d ? "#060606" : "#c96"); gr.addColorStop(1, d ? "#262626" : "#346"); g.fillStyle = gr; g.fillRect(0, 0, w, hh); g.fillStyle = d ? "#303030" : "#fff"; g.fillRect(w * .4, hh * .1, w * .2, hh * .8); }
      return c.toDataURL(type, 0.9).split(",")[1]; }, [w, hh, kind, type]).then(s => Buffer.from(s, "base64"));
    const label = () => h.page.evaluate(() => document.querySelector(".pbtn")?.firstChild.textContent);
    const pick = async (name, mimeType, buffer, wait = 2500) => { ups.length = 0; await h.ev("render()"); await h.page.waitForTimeout(300); await h.page.setInputFiles("#pfile", { name, mimeType, buffer }); await h.page.waitForTimeout(wait); return label(); };
    for (const k of ["black", "white"]) { const m = await pick(k + ".png", "image/png", await img(1200, 1600, k, "image/png"));
      check(`${tag} an all-${k} photo is not saved and says why`, !ups.length && /one colour/.test(m), [ups.length, m]); }
    let m = await pick("noise.png", "image/png", await img(1200, 1600, "noise", "image/png"));
    check(`${tag} a covered lens (dark frame with sensor noise) is not saved`, !ups.length && /one colour/.test(m), [ups.length, m]);
    m = await pick("dark.jpg", "image/jpeg", await img(1200, 1600, "dark", "image/jpeg"));
    check(`${tag} a dark but real photo is still saved`, ups.length === 1 && m === "Saved", [ups.length, m]);
    m = await pick("side.jpg", "image/jpeg", exif6(await img(1600, 1200, "photo", "image/jpeg")));
    const d = ups[0] && dims(ups[0]);
    check(`${tag} a sideways phone photo (EXIF 6) is saved upright`, m === "Saved" && d && d[1] > d[0], [m, d]);
    await h.ev("typeof PHOTO_WAIT !== 'undefined' && (PHOTO_WAIT = 6000)"); stall = true;
    const p = await img(1200, 1600, "photo", "image/jpeg"); m = await pick("a.jpg", "image/jpeg", p, 1200);
    await h.page.setInputFiles("#pfile", { name: "a.jpg", mimeType: "image/jpeg", buffer: p }).catch(() => {}); await h.page.waitForTimeout(800);
    await h.ev("render()"); await h.page.waitForTimeout(300);   // a redraw (pose chip, back from the camera) while it uploads
    const lb = await label(); await h.page.setInputFiles("#pfile", { name: "a.jpg", mimeType: "image/jpeg", buffer: p }).catch(() => {}); await h.page.waitForTimeout(800);
    check(`${tag} after a redraw the button still says Uploading…`, lb === "Uploading…", lb);
    check(`${tag} picking again while a photo uploads does not send a second copy`, ups.length === 1, ups.length);
    await h.page.waitForTimeout(7000); m = await label();
    check(`${tag} a stalled upload stops and says to check the signal`, /stopped after \d+ seconds/.test(m) && /may still have saved/.test(m), m);
    check(`${tag} no page errors`, !h.errs.length, h.errs.slice(0, 3));
    await h.browser.close();
  }
})();
