/* Card maker (Kyle's marks CS1-CS16, 22 Dec 2026): one locked card per planned session. Step 1 of the reveal plan is
   silent: cards are made and kept in the sheet, and nothing in the app shows them or names them.
   Loaded when a session is done (app.js: cardsRun), so app.js holds the loader only. The pictures are in cards/ (not live).

   How a card is made:
   0 app.js marks each session that gets a set (gl.cardFin), so a card still comes when the screen is closed before this file is here.
   1 done() runs on the session-done screen and at the next load. It reads each marked session into one facts object (gl.cardWait).
   2 sync() reads the Cards tab, works out the card and writes its row. A card exists only when its row is in the sheet, so
     a reload, a second phone, a lost answer or an edited session cannot roll again. With no signal it waits for the next load.
   Rarity, misprint and art come only from the secret seed in the sheet and the card number.
   One row per card, added once, never rewritten. The tab is made hidden. */
"use strict";
window.GN_CM_V = "1.404.2";   // set at deploy by tools/stamp.js; app.js reloads when this is newer than itself
window.GN_CM = G => {
  const RULES_V = 3, PIECES_V = 1, DAY = 864e5;
  const HEAD = ["Card", "Locked at", "Session date", "Plan day", "Type", "Art", "Rarity", "Modifiers", "Wear", "Misprint", "Signed", "Grade", "Edition", "Serial", "Card text (JSON)", "Flags", "Rules version", "Pieces version"];
  // the decided base art of each type (Kyle's marks 22 Dec; tools/cards/assemble.py DECIDED). An art in use is never taken out (CS14).
  const ART = {
    power: "PW12a PW45 PW64 PW67 PW77 PW81 PW82 PW98 PW101 PW121 PW123", pump: "PU02 PU61 PU97 PU101 PU113 PU130 PU147 PU211",
    grind: "GR81 GR88 GR112 GR130 GR141 GR164 GR184 GR197", engine: "EN17 EN41 EN45 EN58 EN85 EN86 EN93 EN107 EN124",
    iron: "IR64 IR110 IR163 IR218 IR231 IR235 IR237 IR241 IR250 IR251", body: "BO04 BO10 BO64 BO68 BO77 BO83 BO102 BO142 BO180 BO184 BO205" };
  const RAR = ["", "paper", "tone", "silver", "holo", "gold", "prism"], CAP = { 6: 1, 5: 4, 4: 15 };   // most in the last 365 days (CS5)
  const MIS = "starved inverted dropped hostile pied black splice struck notes register bleed pencil doodled crayon plan".split(" "), DOODLE = ["pirate", "alien", "pencil"];   // Doodled is one of three, at random, kept as "doodled-alien"
  // wear causes stay hidden from users (CS8). signed = a good cause: the mascot's paw, and no loss of grade
  const WEAR = ["dusty", "chalk", "early", "knurl", "rain", "bag", "owl", "coffee", "burn"], SIGNED = ["dusty", "chalk", "early"];

  /* ---------- pure rules: no app state, tested on their own ---------- */
  // cyrb53 (public domain): the same seed, number and name always give the same value from 0 to 1
  function rnd(seed, n, what) {
    const s = seed + "|" + n + "|" + what; let a = 0xdeadbeef, b = 0x41c6ce57;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)) / 9007199254740992;
  }
  // about 12 holos a year at any plan, 11.5% a pack at most (CS3, CS4). Gold, prism and misprint scale with it; tone and silver do not
  function odds(days) {
    const d = Math.max(2, Math.min(7, days || 3)), k = 3 / d;
    return { holo: 12 / (52 * d), gold: 0.013 * k, prism: 0.002 * k, silver: 0.10, tone: 0.20, mis: 0.015 * k };
  }
  const daysTo = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
  function rarity(seed, n, days, cards, date) {
    const o = odds(days), r = rnd(seed, n, "rarity"), step = [[6, o.prism], [5, o.gold], [4, o.holo], [3, o.silver], [2, o.tone]]; let to = 0, k = 1;
    for (const [q, p] of step) if (r < (to += p)) { k = q; break; }
    const year = cards.filter(c => { const d = daysTo(c.date, date); return d >= 0 && d < 365; });
    while (CAP[k] && year.filter(c => c.rarity === k).length >= CAP[k]) k--;   // a pull over its cap drops one rarity
    return k;
  }
  // only a base (Paper) card can be a misprint (Kyle, 25 Dec), so it asks for the card's rarity; its chance on a base card is higher, so the number in a year stays the same
  function misprint(seed, n, days, rar) {
    const o = odds(days); if (rar !== 1 || rnd(seed, n, "misprint") >= o.mis / (1 - o.prism - o.gold - o.holo - o.silver - o.tone)) return ""; const m = MIS[Math.floor(rnd(seed, n, "which") * MIS.length)];
    return m === "doodled" ? m + "-" + DOODLE[Math.floor(rnd(seed, n, "doodle") * DOODLE.length)] : m;
  }
  function art(seed, n, type, cards) {   // art this person has not seen comes first, then chance (CS16)
    const all = ART[type].split(" "), left = all.filter(a => !cards.some(c => c.art === a)), l = left.length ? left : all;
    return l[Math.floor(rnd(seed, n, "art") * l.length)];
  }
  const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
  const med = a => { const s = a.slice().sort((x, y) => x - y), i = s.length >> 1; return s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2; };
  /* The type is the score furthest above the person's own last 12 sessions, so every person can reach every type. The number
     of sets is not a score (plans add sets each week). Nothing unusual, or under 3 sessions to compare with = Iron. */
  const SCORE = { power: ["heavy", 0.1], pump: ["high", 0.1], grind: ["long", 0.1], engine: ["pace", 0.03], body: ["bw", 0.1] };   // [score, smallest spread that counts]
  function typeOf(s, past) {
    let best = "iron", top = 1;   // at least one spread above normal
    for (const k in SCORE) { const [f, lo] = SCORE[k], h = past.slice(0, 12).map(p => p[f]).filter(v => v != null); if (s[f] == null || h.length < 3) continue;
      const m = mean(h), z = (s[f] - m) / Math.max(lo, Math.sqrt(mean(h.map(v => (v - m) ** 2)))); if (z > top) { top = z; best = k; } }
    return best;
  }
  /* "Too far" for one lift with 3 or more past sessions: the estimated max goes above the best so far by this much. The wide
     limits are our own [EXTRAPOLATION]. A new lifter's first loads are guesses, so theirs is only a slip or more. A jump of about 2.2 times is a kg and lb slip, not a fake. */
  const JUMP = { new: 2.5, int: 1.3, adv: 1.2 };
  function honest(now, past, lvl) {
    if (!(now > 0) || past.length < 3) return "new"; const best = Math.max(...past); if (!(best > 0)) return "new";
    const q = now / best; return q <= (JUMP[lvl] || JUMP.int) || now - best < 10 ? "ok" : q > 2.05 && q < 2.4 ? "slip" : "far";
  }
  /* About 1 card in 5 at most (CS7): 2 in any 10, the same wear not within 10 cards, Dusty once in 180 days (and past the
     1 in 5 limit, because it is rare). Of the causes left, the one that was used longest ago wins. */
  function wear(causes, cards, date) {
    if (causes.includes("dusty") && !cards.some(c => c.wear === "dusty" && daysTo(c.date, date) < 180)) return "dusty";
    const last = cards.slice(-9); if (last.filter(c => c.wear).length >= 2) return "";
    const ago = w => { const i = cards.map(c => c.wear).lastIndexOf(w); return i < 0 ? 1e9 : cards.length - i; };
    return WEAR.filter(w => w !== "dusty" && causes.includes(w) && ago(w) >= 10).sort((a, b) => ago(b) - ago(a))[0] || "";
  }
  const monday = iso => { const t = Date.parse(iso), d = new Date(t).getUTCDay(); return t - (d + 6) % 7 * DAY; };
  /* facts + the cards so far -> the card, or null (a pack this day already, this plan day of this block has its card, or as many packs this week as plan days) */
  function make(f, cards, seed) {
    if (cards.some(c => c.day === f.day && c.edition === f.block) || cards.some(c => c.date === f.date) || cards.filter(c => monday(c.date) === monday(f.date)).length >= f.days) return null;
    const n = Math.max(0, ...cards.map(c => c.n)) + 1, base = !!f.base, flags = [f.base].filter(Boolean);
    const type = base ? "iron" : f.type, rar = base ? 1 : rarity(seed, n, f.days, cards, f.date), mis = base ? "" : misprint(seed, n, f.days, rar);
    const w = base || mis ? "" : wear(f.causes, cards, f.date), signed = SIGNED.includes(w), mods = base ? [] : f.mods;
    // Overload: 4 or more modifiers, once in a block, never under 18 (CS9)
    if (mods.length >= 4 && !f.teen && !cards.some(c => c.edition === f.block && /\boverload\b/.test(c.flags))) flags.push("overload");
    return { n, at: f.at, date: f.date, day: f.day, type, art: art(seed, n, type, cards), rarity: rar, mods,
      wear: w, misprint: mis, signed, grade: base ? "" : Math.max(1, Math.round((f.grade - (w && !signed ? 1 : 0)) * 10) / 10),
      edition: f.block, serial: String(n).padStart(4, "0"), text: f.text, flags: flags.join(" ") };
  }
  const rowOf = c => [c.n, c.at, c.date, c.day, c.type, c.art, RAR[c.rarity], c.mods.join(" "), c.wear, c.misprint, c.signed ? 1 : "", c.grade, c.edition, c.serial, JSON.stringify(c.text), c.flags, RULES_V, PIECES_V];
  function cardOf(r) {
    const n = +r[0]; if (!(n > 0) || !/^\d{4}-\d\d-\d\d$/.test(r[2] || "")) return null; let text = {}; try { text = JSON.parse(r[14]) || {}; } catch (_) {}
    return { n, at: r[1], date: r[2], day: r[3], type: r[4], art: r[5], rarity: Math.max(1, RAR.indexOf(r[6])), mods: String(r[7] || "").split(" ").filter(Boolean), wear: r[8] || "", misprint: r[9] || "",
      signed: String(r[10]) === "1", grade: r[11], edition: +r[12] || 1, serial: r[13], text, flags: r[15] || "" };
  }
  const rules = { level, rnd, odds, rarity, misprint, art, typeOf, honest, wear, make, rowOf, cardOf, ART, MIS, DOODLE, WEAR, HEAD, RAR };

  /* ---------- the session as facts ---------- */
  const { ls, num, loggedSets, mk, sLoad, trueLoad, isoDay } = G;
  const key = x => (x.arch || 0) + "|" + x.week + "|" + x.day, done = x => x.s.filter(z => z.reps !== "");
  let shift = 0;   // hours the app's day runs past midnight (today0)
  const dayOf = t => isoDay(new Date(new Date(t) - shift * 36e5));
  const hm = t => { const d = new Date(t); return d.getHours() * 60 + d.getMinutes(); };
  const clock = m => String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
  const dateOf = rs => { const a = rs.map(x => x.at).filter(Boolean).sort()[0]; return a ? dayOf(a) : isoDay(G.dateForIndex(G.dIndexOf(rs[0]))); };
  // best estimated max of one lift in one session (reps + reps in reserve, 15 reps at most); null where the load is not a weight that rises
  function e1(x) { if (G.isAssist(mk(x)) || G.bwLift(x)) return null;
    const v = done(x).filter(z => +z.reps <= 15).map(z => (trueLoad(x, sLoad(x, z)) || 0) * (1 + (+z.reps + Math.min(4, parseFloat(z.rir) || 0)) / 30)); return v.length ? Math.max(...v) || null : null; }
  /* This session against the person's own best of the last 30 sessions of the lift done the same way (machine and execution), raw,
     so a later rule can compare a person with themselves (Kyle, 24 Dec). n = the earlier sessions that count: 0 = a new lift.
     now and best = estimated max in kg. Where that is not possible (bodyweight, assistance, pin numbers, only sets of more than
     15 reps): reps = 1 and both are the most reps (seconds for a timed lift), with reps in reserve, at this weight or a harder one.
     n without best = nothing to compare: harder than ever, only earlier sets of over 15 reps, or only a past value that looks like a typo.
     Left out: sets of 0 reps, sets with no load, sets the app calls impossible (setBad), and a past value that stands alone, 1.5 times
     and 20 over all others with today's: most likely a typo, but one real best that is so far ahead goes too. */
  function ownBest(x, old) {
    const r1 = v => Math.round(v * 10) / 10, ok = y => Object.assign({}, y, { s: done(y).filter(z => !G.setBad(y, z) && G.repsTyped(z.reps) > 0 && (G.bwLift(y) || sLoad(y, z) != null)).map(z => Object.assign({}, z, { reps: String(G.repsTyped(z.reps)) })) });
    const t = ok(x), last = old.filter(y => (y.ex || "") === (x.ex || "")).map(ok).filter(y => y.s.length).slice(0, 30); if (!t.s.length) return null;
    const e = e1(t), less = G.isAssist(mk(x)), w = (y, z) => sLoad(y, z) || 0, top = (less ? Math.min : Math.max)(...t.s.map(z => w(t, z)));
    const most = y => Math.max(0, ...y.s.filter(z => less ? w(y, z) <= top : w(y, z) >= top).map(z => +z.reps + Math.max(0, Math.min(4, parseFloat(z.rir) || 0))));
    const f = e == null ? most : e1, now = f(t), v = last.map(f).filter(a => a > 0), real = v.filter((a, i) => [now, ...v.filter((_, j) => j !== i)].some(b => a <= b * 1.5 || a - b < 20));
    return Object.assign(e == null ? { reps: 1 } : {}, { now: r1(now), n: last.length }, real.length ? { best: r1(Math.max(...real)) } : {});
  }
  /* The strength score of one lift from this session only, 0 to 100 on the same tables as Progress (Kyle, 25 Dec: a card's level comes
     from its session). sig = how rough the table and the machine's numbers are, 0.05 (a barbell) to 0.45: a later rule must not let a
     machine lift set a high level alone. A lift with sets of two kinds (normal, paused) gives its best one. A card never changes, so no score where a
     typo could make one: no body weight, only sets of more than 15 reps (else those sets are left out, as in e1), or a load that
     jumped: with 3 or more earlier sessions, over 1.5 times and 10 more than ever (or as much less help). With fewer sessions nothing is
     checked: own.n on the card says so. */
  function jumped(x, old) {
    const less = G.isAssist(mk(x)), top = y => { const v = done(y).map(z => sLoad(y, z) ?? (less ? null : 0)).filter(q => q != null); return v.length ? (less ? Math.min : Math.max)(...v) : null; };
    const now = top(x), was = old.slice(0, 30).map(top).filter(v => v != null); if (now == null || was.length < 3) return false;
    const b = (less ? Math.min : Math.max)(...was), [hi, lo] = less ? [b, now] : [now, b]; return hi > lo * 1.5 && hi - lo >= 10;
  }
  function dayScore(x, old) {
    try { if (jumped(x, old)) return {}; const bw = G.bwAt(G.dIndexOf(x), 0); if (!bw) return {}; let o = {};
      for (const y of G.vrows()) { if (y.arch || y.r !== x.r || y.week !== x.week || y.day !== x.day || y.plain !== x.plain) continue;
        const s0 = G.liftInfo(G.keyOf(y)).st, st = s0 && y.vr ? Object.assign({}, s0, { measured: G.machOf(mk(y)).cal === "scale" }) : s0; if (!st) continue;
        const e = G.sessE1(Object.assign({}, y, { s: y.s.map(z => G.repsTyped(z.reps) > 15 ? Object.assign({}, z, { reps: "" }) : z) }), st, bw).e1, sc = e ? Math.round(G.scoreFor(st, e, bw) * 10) / 10 : null; if (sc != null && !(sc <= o.score)) o = { score: sc, sig: Math.round(G.sigOf(mk(y), st) * 100) / 100 }; }
      return o; } catch (_) { return {}; }
  }
  // what the number of a lift is, when it is not plain kg and reps: another unit, bodyweight, assistance, seconds
  const kindOf = x => { const u = G.unitOf(mk(x)); return { ...(u !== "kg" ? { unit: u } : {}), ...(G.isAssist(mk(x)) ? { as: 1 } : G.bwLift(x) ? { bw: 1 } : {}), ...(G.timed(x.plain) ? { sec: 1 } : {}) }; };
  function summary(rs, min) {
    const all = rs.flatMap(x => done(x).map(z => ({ x, r: +z.reps || 0 }))), n = all.length, part = f => n ? all.filter(f).length / n : null, bw = new Set(rs.filter(G.bwLift));
    const plan = rs.reduce((a, x) => a + Math.max(x.sets, loggedSets(x)) * (G.restSec((G.prog()[x.plain] || {}).rest) / 60 + 0.75), 0) + 8, at = rs.map(x => x.at).filter(Boolean).sort()[0];
    return { date: dateOf(rs), t0: at ? hm(at) : null, min, n, heavy: part(s => s.r <= 5), high: part(s => s.r >= 15), bw: part(s => bw.has(s.x)), long: min ? min / plan : null, pace: min ? n / min : null };
  }
  /* One marked session, or null: a card needs a finished session of one day on the app's clock, with 3 or more sets (CS13).
     shortcut: a day with only cardio makes no card, because a typed cardio session has no clock to check; add it when cardio has a live timer. */
  const sess = k => (ls.get("gl.sess", {}) || {})[k] || {}, over = d => d < isoDay(G.today0());
  function facts(week, day) {
    shift = G.dayShift(); const rs = G.dayRows(week, day).filter(loggedSets), m = sess(week + "|" + day); if (!rs.length || !G.sessFinished(week, day) || !m.start || !m.end) return null;
    const today = dayOf(m.start); if (dayOf(m.end) !== today && dayOf(m.end - 4 * 36e5) !== today) return null;   // the day it started; one that ends before 04:00 is still that day, also when it is read the next morning
    const sets = rs.reduce((a, x) => a + loggedSets(x), 0); if (sets < 3) return null;
    // 3 or more sets in lifts that were started on an earlier day: a session of that day, opened again for a forgotten set. It makes no card today
    if (rs.filter(x => dateOf([x]) < today).reduce((a, x) => a + loggedSets(x), 0) >= 3) return null;
    const min = G.sessMins(m), all = G.rowsAll().filter(loggedSets), k0 = key(rs[0]), by = new Map();
    for (const x of all) { const k = key(x); if (k !== k0) (by.get(k) || by.set(k, []).get(k)).push(x); }
    const minOf = k => (k.startsWith("0|") && G.sessMins(sess(k.slice(2)))) || null;   // lengths are kept on this phone only
    const past = [...by].map(([k, r]) => ({ k, r, date: dateOf(r) })).filter(p => p.date < today).sort((a, b) => a.date < b.date ? 1 : -1);
    const s = summary(rs, min), last12 = past.slice(0, 12).map(p => summary(p.r, minOf(p.k))), codes = week ? G.weekCodes().length : 3;
    // honesty, lift by lift, against the same lift on the same machine (mk)
    const lifts = rs.map(x => { const mx = mk(x), old = all.filter(y => mk(y) === mx && G.tkey(y) < G.tkey(x)).sort((a, b) => G.tkey(b) - G.tkey(a)), e = e1(x), was = e == null ? [] : old.slice(0, 30).map(e1).filter(v => v > 0); return { x, n: old.length, was, h: honest(e, was, G.expLevel()), own: ownBest(x, old), old }; });
    const text = { v: 1, name: G.sessName(week, day), block: G.block(), week, weeks: G.maxWeek(), start: clock(hm(m.start)), end: clock(hm(m.end)), nth: past.length + 1 };
    const g = over(today) ? null : G.gymNow(), moved = (G.planFor(new Date(today + "T00:00:00")) || {}).code !== day; if (g && G.geoOn()) text.gym = g.name;
    text.level = 1;   // each card has a level, also under 18 (Kyle, 25 Dec 02:27; Progress shows them the same rank): one mark until the lifts say more
    const f = { at: new Date(m.end).toISOString(), date: today, day: (week ? "W" + week : "Intro") + " " + day, days: Math.max(1, Math.min(7, codes)), block: text.block, teen: G.u18(), text };
    // typed in after the session (no real time on the clock) or a lift that cannot be true: a base card with only what the app timed
    // under 20 minutes can also be a Finish tapped too soon, so it waits until the day is over
    const ats = rs.map(x => Date.parse(x.at)).filter(Boolean), typed = rs.length > 1 && ats.length === rs.length && Math.max(...ats) - Math.min(...ats) < 3e5 && !(m.late * 2 >= sets);   // late: sets saved over 5 minutes after the first (a circuit starts each lift at once)
    if (min < 20 || typed) return over(today) ? Object.assign(f, { base: "late" }) : null;
    text.min = min; if (lifts.some(l => l.h === "far")) return Object.assign(f, { base: "check" });

    const good = lifts.filter(l => l.h !== "slip"), pbs = good.filter(l => l.n >= 3 && G.isPR(l.x)), t0s = last12.map(p => p.t0).filter(v => v != null), usual = t0s.length >= 5 ? med(t0s) : null, t0 = hm(m.start);
    const days = new Set(past.map(p => p.date)), back = n => isoDay(new Date(new Date(today + "T12:00:00") - n * DAY)), paces = last12.map(p => p.pace).filter(v => v != null);
    const cause = { dusty: past.length >= 3 && daysTo(past[0].date, today) >= 10, chalk: pbs.length, early: usual != null && usual - t0 >= 90 && t0 < 480, owl: usual != null && t0 - usual >= 90 && t0 >= 1200,
      coffee: t0 < 600 && days.has(back(1)) && days.has(back(2)), knurl: good.some(l => l.was.length && G.eqOf(l.x.plain) === "bar" && Math.max(...done(l.x).map(z => trueLoad(l.x, sLoad(l.x, z)) || 0)) >= 0.9 * Math.max(...l.was)),
      bag: moved || (g && G.geoOn() && G.settings.gymMain && g.id !== G.settings.gymMain), rain: paces.length >= 8 && s.pace > Math.max(...paces), burn: s.long >= 1.25 };
    const pair = x => G.ssLive(x) && rs.some(y => y !== x && G.ssOf(y) === G.ssOf(x)), has = (x, k) => k === "SS" ? pair(x) : G.modsOf(x.name).includes(k) || new RegExp("(?:^|\\s)" + k + "\\d").test(x.flag || "");
    const modsIn = l => ["RP", "DS", "LP", "SH", "BFR", "SS"].filter(k => l.some(x => has(x, k))), mods = modsIn(rs);
    // the plan as the coach left it: x.sets is already cut by the coach, "I feel ill" and a short day. A lift stopped for pain (3 or more out of 10) counts as done, an added lift does not count (CS2)
    const planned = G.dayRows(week, day).filter(x => x.sets > 0 && !x.added), want = planned.reduce((a, x) => a + x.sets, 0), did = planned.reduce((a, x) => a + (/(?:^|\s)P([3-9]|10)\b/.test(x.flag || "") ? x.sets : Math.min(x.sets, loggedSets(x))), 0);
    const scores = rs.map(x => { const l = good.find(q => q.x === x); return l ? dayScore(x, l.old) : {}; });   // under 18 the card keeps the level only, not the scores behind it
    Object.assign(text, { sets, hard: rs.reduce((a, x) => a + (+G.hardLocal(x) || 0), 0), reps: rs.reduce((a, x) => a + done(x).reduce((b, z) => b + (+z.reps || 0), 0), 0), kg: Math.round(good.reduce((a, l) => a + done(l.x).reduce((b, z) => b + (trueLoad(l.x, sLoad(l.x, z)) || 0) * (+z.reps || 0), 0), 0)), pbs: pbs.map(l => G.shortName(l.x)),
      lifts: rs.map((x, i) => { const t = done(x).slice().sort((a, b) => (sLoad(x, b) || 0) - (sLoad(x, a) || 0) || b.reps - a.reps)[0], own = good.find(l => l.x === x), slip = !own; return { name: G.shortName(x, 4), key: mk(x), sets: loggedSets(x), hard: G.hardLocal(x), mods: modsIn([x]).join(" "), reps: +t.reps || 0, load: slip ? null : sLoad(x, t), ...kindOf(x), own: slip ? null : own.own, ...(f.teen ? {} : scores[i]), ...(G.isDlRow(x) ? { deload: 1 } : {}) }; }) });
    if (!G.runOff()) text.streak = G.streaks().weeks;
    text.rest = rest(lifts); const ranks = q => level(good.filter(q).map(l => ({ score: scores[rs.indexOf(l.x)].score, bar: G.eqOf(l.x.plain) === "bar" }))); text.level = ranks(l => l.was.length >= 3) || Math.min(4, ranks(() => true)) || 1;   // only new lifts: Advanced at most, nothing to check them against
    return Object.assign(f, { type: typeOf(s, last12), mods, causes: WEAR.filter(w => cause[w]), grade: want ? 10 * did / want : 10 });
  }
  /* 1 to 6, Beginner to World Class: the rank of the lifts of this session (Kyle, 25 Dec), from their score of the day. The best
     barbell lift sets it. With no barbell lift the middle lift sets it, Advanced at most, because the tables read machines too high.
     Lifts with 3 or more past sessions come first. */
  function level(l) {
    const s = l.filter(o => o.score != null), bar = s.filter(o => o.bar).map(o => o.score); if (!s.length) return 0;
    return bar.length ? G.tierOf(Math.max(...bar)).k + 1 : Math.min(4, G.tierOf(med(s.map(o => o.score))).k + 1);
  }
  /* Hours before the same muscles train hard again: 48, or 72 after 8 or more hard sets for one muscle, a set to failure on a compound
     lift, or a new lift with a loaded stretch (Recovery Encyclopedia 1.2 and 1.5). That a lift is such a one is read from its name [EXTRAPOLATION] */
  const STRETCH = /nordic|romanian|\brdl\b|stiff.?leg|good.?morning|eccentric|negative/i;
  function rest(lifts) {
    const lib = G.libList(), n = {}; let hard = false;
    for (const { x, n: old } of lifts) { const e = lib.find(v => v.name === x.plain), h = +G.hardLocal(x) || 0;
      if (e) for (const g of G.muscles) if (G.pbGcred(e.cred, g) >= 1) n[g] = (n[g] || 0) + h;
      if ((!old && STRETCH.test(x.plain)) || (G.exInfo(x).compound && done(x).some(z => z.rir !== "" && z.rir != null && +z.rir <= 0))) hard = true; }
    return hard || Object.values(n).some(v => v >= 8) ? 72 : 48;
  }

  /* ---------- the Cards tab ---------- */
  const TAB = "Cards!A1:U2000";   // shortcut: 2,000 rows = 12 years at 3 days a week, make the tab longer before then
  const wait = () => { const l = ls.get("gl.cardWait", []); return Array.isArray(l) ? l.filter(f => f && f.date && f.sid) : []; };
  async function read(sid) {
    let v; try { [v] = await G.getRanges([TAB]); } catch (e) {
      if (!(e && e.code === "http" && e.status === 400)) throw e; same(sid);
      await G.api("POST", ":batchUpdate", { requests: [{ addSheet: { properties: { title: "Cards", hidden: true, gridProperties: { rowCount: 2000, columnCount: 21, frozenRowCount: 1 } } } }] }); v = []; }
    v = v || []; const head = v[0] || [];
    if (HEAD.slice(0, 3).some((t, i) => head[i] !== t) && v.some(r => (r || []).some(c => String(c ?? "") !== ""))) return null;   // the person has a tab of their own with this name: leave it alone
    let seed = String(head[20] || "");
    if (!seed) { if (v.slice(1).some(r => cardOf(r || []))) return null;   // cards but no seed: the row was cleared by hand, a new seed would roll again
      seed = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, "0")).join("");
      same(sid); await G.api("POST", "/values:batchUpdate", { valueInputOption: "RAW", data: [{ range: "Cards!A1:U1", values: [[...HEAD, "", "Seed (do not change)", seed]] }] }, 20000);
      seed = String((((await G.getRanges(["Cards!U1"]))[0] || [])[0] || [])[0] || ""); if (!seed) return null; }   // read back: a second phone can write its own at the same time
    return { seed, cards: v.slice(1).map(r => cardOf(r || [])).filter(Boolean).sort((a, b) => a.n - b.n) };
  }
  // appended by Google, so two phones never write the same row; RAW: a name that starts with = stays text
  const add = row => G.api("POST", "/values/" + encodeURIComponent("Cards!A1:R1") + ":append?valueInputOption=RAW&insertDataOption=INSERT_ROWS", { values: [row] }, 20000);
  const same = sid => { if (G.settings.sheetId !== sid || G.readOnly()) throw { code: "moved" }; };   // another sheet was opened meanwhile
  let busy = null;
  function sync() {
    if (busy) return busy; const sid = G.settings.sheetId, mine = () => wait().filter(f => f.sid === sid); if (!mine().length || G.readOnly() || G.layoutLocked()) return Promise.resolve();
    return busy = (async () => { const T = await read(sid); if (!T) return;
      for (const f of mine()) { same(sid);
        const c = make(f, T.cards, T.seed); if (c) { await add(rowOf(c)); T.cards.push(c); }
        ls.set("gl.cardWait", wait().filter(w => !(w.sid === sid && w.date === f.date))); if (T.cards.some(q => q.date === f.date)) ls.set("gl.cardDay", [sid, f.date]); }
    })().catch(() => {}).finally(() => { busy = null; });   // no signal or a refused write: the facts stay on the phone for the next load
  }
  let timer = 0;
  // each marked session: its facts are read again on each finish until the row is written, 15 s later, so the last set can still be corrected
  function done0() {
    const sid = G.settings.sheetId, marks = ls.get("gl.cardFin", {}) || {}, at = ls.get("gl.cardDay", null) || []; if (G.readOnly()) return false;
    for (const k in marks) { const [w, d] = k.split("|"), f = facts(+w, d), m = sess(k);
      if (!f && m.start && !over(dayOf(m.start))) continue;   // still under way
      delete marks[k]; if (f && !(at[0] === sid && at[1] === f.date)) ls.set("gl.cardWait", [...wait().filter(o => !(o.sid === sid && o.date === f.date)), Object.assign(f, { sid })].slice(-20)); }
    ls.set("gl.cardFin", marks); return true;
  }
  return { rules, facts, done: () => { if (done0()) { clearTimeout(timer); timer = setTimeout(sync, 15000); } }, sync: () => { done0(); return sync(); } };
};
