/* RW116 look B and RW121 look B (Kyle 20 Dec 19:39).
   RW116: friendPill(name) slides a pill out of the right screen edge above the tab bar (round on the left, flat and flush on
   the right), with the friend's initial in a circle and a hand that waves once; it goes back after about 3.6 s and a tap
   opens Me (Friends). Not called by the app yet: there is no friend-adding feature, so the test calls it directly.
   RW121: "Remove from this session" on an added exercise removes the real card at once while a copy over it sinks 8 px and
   dissolves from its edges with a little dust; the copy and its canvas are gone after about 0.55 s. The session data and the
   sheet writes are the same as before. Reduce motion: the card simply goes. Phone and PC. */
const { open, check, moreAll } = require("../lib.js");
const NOW = "2026-12-19T10:00:00";   // a Saturday; week 1, D6 shows exercise cards on Train

const pill = h => h.page.evaluate(() => { const el = document.getElementById("fpill"); if (!el) return null;
  const r = el.getBoundingClientRect(), cs = getComputedStyle(el), tabs = document.getElementById("tabs"), tr = (q => q.height ? q : null)(tabs.getBoundingClientRect()), b = el.querySelector("b");
  return { left: Math.round(r.left), right: Math.round(r.right), bottom: Math.round(r.bottom), w: Math.round(r.width), vw: innerWidth, vh: innerHeight, tabTop: tr ? Math.round(tr.top) : null,
    rl: cs.borderTopLeftRadius, rr: cs.borderTopRightRadius, br: cs.borderRightWidth, av: (el.querySelector(".av") || {}).textContent, text: b.textContent.replace(/\u00a0/g, " "),
    fs: parseFloat(getComputedStyle(b).fontSize), anims: el.getAnimations({ subtree: true }).length, wave: el.querySelector(".hd").getAnimations().length,
    nmCut: (n => n.scrollWidth > n.clientWidth)(el.querySelector(".nm")), addedShown: (q => q.right <= r.right + 1)(b.getBoundingClientRect()), imgs: el.querySelectorAll("img").length }; });

// adds an exercise to this session (the real Add exercise flow) and returns its sheet row
const addOne = async h => { await h.ev('(week = 1, day = "D6", curEx = 0, render())'); await h.page.waitForTimeout(300);
  await h.ev('addExercise("Cable curl", 3, "10-12", "2")'); await h.page.waitForTimeout(400); await moreAll(h);   // on the phone Remove is under More tools
  return h.ev('(rows.find(x => x.added && x.plain === "Cable curl") || {}).r'); };
const removeIt = h => h.page.evaluate(async () => { const c = [...document.querySelectorAll("#view .card[data-i]")].find(c => c.querySelector("[data-a=remove]"));
  const b = c.querySelector("[data-a=remove]"), t = document.getElementById("tabs").getBoundingClientRect();
  scrollBy(0, b.getBoundingClientRect().bottom - (t.height ? t.top : innerHeight) + 4);   // the card runs on under the tab bar (PC: past the window), so the copy must be clipped
  b.click(); await new Promise(r => setTimeout(r, 500));   // two taps: arm, then remove after a pause (a fast double tap is not the confirm, T21)
  const cb = c.getBoundingClientRect().bottom; b.click(); return cb; });
const after = (h, r) => h.page.evaluate(r => { const s = document.querySelector(".crmb"), p = s && s.querySelector(".crmbp");
  return { ghost: !!s, canvas: !!(s && s.querySelector("canvas")), copyInert: !!(p && p.inert), copyIds: p ? p.querySelectorAll("[id]").length : 0,
    realGone: !document.querySelector("#view [data-a=remove]"), cards: document.querySelectorAll("#view .card[data-i]").length,
    tf: p ? p.style.transform : "", op: p ? +p.style.opacity : null,
    ghostBottom: s ? Math.round(s.getBoundingClientRect().bottom) : null, tabTop: (t => t.height ? Math.round(t.top) : innerHeight)(document.getElementById("tabs").getBoundingClientRect()) }; }, r);
const data = (h, r) => h.ev(`({ inRows: rows.some(x => x.r === ${r}), log: JSON.stringify(D.log[${r} - 5]), cache: JSON.stringify(ls.get("gl.cache").log[${r} - 5]) })`);
const sent = async (h, r) => { const q = JSON.stringify(await h.ev('ls.get("gl.queue", [])')) + h.writes.join(" ");
  return ["A" + r + ":F" + r, "H" + r + ":T" + r, "AA" + r, "AD" + r + ":AV" + r].every(x => q.includes("Log!" + x)); };

(async () => {
  // ---- RW116 phone ----
  let h = await open({ hash: "#today", now: NOW }); await h.page.waitForTimeout(600);
  await h.ev('(friendPill("Sam"), 1)'); await h.page.waitForTimeout(700);
  let p = await pill(h);
  check("phone pill: shows with the avatar S and the words Sam added you", p && p.av === "S" && p.text === "Sam added you", p);
  check("phone pill: docked flush to the right screen edge, round on the left, flat on the right with no right border", p.right === p.vw && p.rr === "0px" && parseFloat(p.rl) > 20 && p.br === "0px", p);
  check("phone pill: just above the tab bar", p.tabTop !== null && p.bottom <= p.tabTop && p.tabTop - p.bottom <= 16, p);
  check("phone pill: text is at least 14 px and the pill is at most 70% of the screen wide", p.fs >= 14 && p.w <= p.vw * .7 + 1, p);
  check("phone pill: the hand is waving", p.wave === 1, p);
  await h.page.waitForTimeout(3600);
  check("phone pill: gone again after about 3.6 s", !(await pill(h)));
  await h.ev('(friendPill("Maximilian-Alexander Featherstonehaugh"), 1)'); await h.page.waitForTimeout(600); p = await pill(h);
  check("long name: still at most 70% wide, the name is cut with an ellipsis and 'added you' stays readable", p.w <= p.vw * .7 + 1 && p.nmCut && /added you$/.test(p.text) && p.addedShown, p);
  await h.ev('(friendPill("<img src=x onerror=alert(1)>"), 1)'); await h.page.waitForTimeout(100); p = await pill(h);
  check("a name with HTML in it shows as text, and only one pill shows at a time", p.imgs === 0 && /^<img/.test(p.text) && await h.page.evaluate(() => document.querySelectorAll(".fpill").length === 1), p);
  await h.page.evaluate(() => document.getElementById("fpill").click()); await h.page.waitForTimeout(700);
  check("tap opens Me with Friends' feedback open, and the pill leaves", await h.page.evaluate(() => location.hash === "#me/friends" && !!document.querySelector("details[data-ms=friends][open]")) && !(await pill(h)), await h.page.evaluate(() => location.hash));
  check("phone pill: no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // ---- RW116 friend's phone (no Friends section): the tap opens Me ----
  h = await open({ hash: "#plan", now: NOW, settings: { sheetMode: "own" } }); await h.page.waitForTimeout(600);
  await h.ev('(friendPill("Sam"), 1)'); await h.page.waitForTimeout(600);
  check("works on another tab (Plan)", !!(await pill(h)));
  await h.page.evaluate(() => document.getElementById("fpill").click()); await h.page.waitForTimeout(500);
  check("friend's phone: tap opens Me", await h.page.evaluate(() => location.hash === "#me"));
  check("friend's phone: no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // ---- RW116 reduce motion ----
  h = await open({ hash: "#today", now: NOW, settings: { motion: "less" } }); await h.page.waitForTimeout(600);
  await h.ev('(friendPill("Sam"), 1)'); await h.page.waitForTimeout(50); p = await pill(h);
  check("reduce motion: the pill shows in place at once, with no slide and no wave", p && p.right === p.vw && p.anims === 0, p);
  await h.page.waitForTimeout(3650);
  check("reduce motion: the pill is gone after 3.6 s", !(await pill(h)));
  check("reduce motion pill: no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // ---- RW116 PC ----
  h = await open({ hash: "#today", now: NOW, vp: [1440, 900] }); await h.page.waitForTimeout(600);
  check("PC: the desktop layout is on", await h.ev('document.documentElement.classList.contains("dsk")'));
  await h.ev('(friendPill("Sam"), 1)'); await h.page.waitForTimeout(700); p = await pill(h);
  check("PC: the pill sits at the bottom right of the window", p && p.right === p.vw && p.vh - p.bottom === 24 && p.w <= 420, p);
  await h.page.waitForTimeout(3600);
  check("PC: the pill leaves after about 3.6 s", !(await pill(h)));
  check("PC pill: no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // ---- RW121 phone, PC and reduce motion ----
  const base = {};
  for (const [tag, o] of [["phone", {}], ["PC", { vp: [1440, 900] }], ["reduce motion", { settings: { motion: "less" } }]]) {
    h = await open(Object.assign({ hash: "#train", now: NOW, token: true, sheet: true }, o)); await h.page.waitForTimeout(600);
    const r = await addOne(h);
    check(`${tag}: an added exercise shows "Remove from this session"`, r >= 399 && await h.page.evaluate(() => !!document.querySelector("#view [data-a=remove]")), r);
    const n0 = await h.page.evaluate(() => document.querySelectorAll("#view .card[data-i]").length);
    const cardBottom = await removeIt(h); await h.page.waitForTimeout(tag === "reduce motion" ? 20 : 250);
    const a = Object.assign(await after(h, r), { cardBottom }), d = await data(h, r);
    check(`${tag}: the real card is removed at once and the other cards stay`, a.realGone && a.cards === n0 - 1, [a, n0]);
    check(`${tag}: the session data matches the old remove (row out of rows, log row empty in memory and in the phone copy)`, !d.inRows && d.log === "[]" && d.cache === "[]", d);
    check(`${tag}: the same four sheet clears are sent (Log A:F, H:T, AA, AD:AV)`, await sent(h, r));
    if (tag === "reduce motion") check("reduce motion: no copy and no canvas, the card simply goes", !a.ghost && !a.canvas, a);
    else {
      check(`${tag}: mid-effect a copy with a canvas sits over the old place, cannot be tapped and has no ids`, a.ghost && a.canvas && a.copyInert && a.copyIds === 0, a);
      const y = +(a.tf.match(/translateY\(([\d.]+)px\)/) || [])[1];
      if (tag === "phone") check("phone: the card runs on under the tab bar, and the copy stops at the tab bar", a.cardBottom > a.tabTop && a.ghostBottom === a.tabTop, a);
      else check("PC: the copy ends where the card ends, inside the window", a.ghostBottom === Math.round(Math.min(a.cardBottom, a.tabTop)), a);
      check(`${tag}: mid-effect the copy has sunk part of 8 px and is fading`, y > 0 && y < 8 && a.op > 0 && a.op < 1, a);
      await h.page.waitForTimeout(500);
      check(`${tag}: after about 0.55 s the copy and the canvas are gone`, await h.page.evaluate(() => !document.querySelector(".crmb, .crmbp")));
      base[tag] = 1;
    }
    check(`${tag}: no page errors`, !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  }
})();
