/* Friend sharing, SWITCHED OFF (Kyle 22 Dec 10:58: "Build it now, switched off"). This file sits in tools/, which the
   deploy never copies to the live site, and nothing in the app loads it: no script tag, no loader in app.js, not in the
   service worker's list, no screen and no setting. It reaches no user until the Online Safety Act papers exist and Kyle
   says so ("App Feature Evidence (2026 edition)", Part 3.5). To turn it on later: move it to the root as a lazy file
   (version line, sw.js list, tools/stamp.js, a loader in app.js) and change tools/test/cases/share-off.js on purpose.
   Design: review page FS1 to FS6 (Kyle's marks, 22 Dec). Each person owns ONE share file, a Google Sheet apart from their
   log, that only they write. Its cells are ciphertext. Friends read it with no sign-in (the sheet's CSV address, as the
   demo library is read) and can decrypt it only after the owner accepted them. Nothing is ever written into another
   person's file, so a file has one writer and no merge. There is no server.
   Rows: ["h", 1, owner's public key, ""]   ["k", tag, iv, the file key wrapped for one friend]
         ["i", id, iv, one session]         ["r", tag, iv, one reaction to a friend's session]
   Rules built in (Part 3.2, 3.4, 3.5 and the marks):
   - Only numbers and names from the app's own exercise list travel. No text field exists, so no words, pictures or
     links can be sent. A lift the person named travels with no name. Both the sender and the reader check this.
   - Body weight, measurements, calories, sleep, soreness, illness, pain, cycle, wearable data, notes, gym and place are
     never read by this file at all.
   - Off for everyone until switched on. Adults only at launch (FS6); the age is one value. Both people must accept (FS1).
   - A friend sees new bests only until the owner opens more (FS3). 20 friends at most (FS4). The name shown for a friend
     is the one the reader typed (FS5), so an invite link holds no name. Sessions older than 7 days leave the file.
   - The file always holds the same number of rows of the same sizes, and every row label is new on every save, so its
     address shows nobody how many friends or sessions a person has, and two files do not show that two people are friends.
   - Every row is bound to its owner's file id, so a row copied into another file does not open.
   The writer must save the rows with valueInputOption=RAW: Sheets would otherwise run a cell that starts with "=". */
"use strict";
window.GN_SHARE = A => {
  const C = A.crypto || crypto, S = C.subtle, te = new TextEncoder(), td = new TextDecoder();
  const LIFTS = new Set(A.catalogue || []);
  const MIN_AGE = 18;   // FS6. The research allows 13 to 17 with a guardian's permission that names Friends; Kyle chose adults only until the 2027 under-16 rules are final
  const MAX_FRIENDS = 20, DAYS = 7, PAD_ITEMS = 8, PAD_ITEM = 1024, PAD_SMALL = 128, MAX_ROWS = 200, MAX_CELL = 4000;
  const KINDS = ["lift", "cardio", "conditioning", "calisthenics", "sport", "hybrid"];
  const PHRASES = ["Fist bump", "Huge lift", "Strong week", "Welcome back"];

  const b64u = u => { let s = ""; for (const b of new Uint8Array(u)) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
  const unb = t => Uint8Array.from(atob(String(t).replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
  const rnd = n => C.getRandomValues(new Uint8Array(n));
  const aes = raw => S.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
  /* size = the one length every row of this kind has. bind = the owner's file id and the row kind: a row moved to another file or kind does not open. */
  const seal = async (rawKey, obj, size, bind) => { const iv = rnd(12), j = te.encode(JSON.stringify(obj)), pt = new Uint8Array(size).fill(32); if (j.length > size) throw new Error("share row too long"); pt.set(j); const ct = await S.encrypt({ name: "AES-GCM", iv, additionalData: te.encode(bind) }, await aes(rawKey), pt); return [b64u(iv), b64u(ct)]; };
  const open = async (rawKey, iv, ct, bind) => { try { return JSON.parse(td.decode(await S.decrypt({ name: "AES-GCM", iv: unb(iv), additionalData: te.encode(bind) }, await aes(rawKey), unb(ct)))); } catch (_) { return null; } };
  const int = (v, lo, hi) => { v = Math.round(+v); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo; };
  const isDate = d => typeof d === "string" && /^\d{4}-\d\d-\d\d$/.test(d) && !isNaN(Date.parse(d + "T12:00:00Z"));
  const lift = n => typeof n === "string" && LIFTS.has(n) ? n : "";
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(1)[0] % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  /* The gate. switchOn is the only code that sets a person's "on": post, accept, fileRows and pull all refuse without it. */
  const mayShare = u => !!u && u.friendsOn === true && Number.isFinite(u.age) && u.age >= MIN_AGE;
  const switchOn = (me, user) => { me.on = mayShare(user); if (!me.on) goPrivate(me); return me.on; };

  /* The one place a session is turned into what travels. Anything not named here is dropped. full = the owner opened more (FS3). */
  function shareItem(sess, full) {
    const ex = (Array.isArray(sess && sess.lifts) ? sess.lifts : []).filter(l => l && (full || l.best)).slice(0, 10)
      .map(l => full ? [lift(l.name), int(l.sets, 1, 20), int(l.reps, 1, 100), int(l.kg * 10, 0, 9999) / 10, l.best ? 1 : 0] : [lift(l.name), 0, 0, 0, 1]);
    const it = { v: 1, d: isDate(sess && sess.date) ? sess.date : "", k: int(KINDS.indexOf(sess && sess.kind), 0, KINDS.length - 1), ex };
    while (ex.length && te.encode(JSON.stringify(it)).length > PAD_ITEM - 32) ex.pop();   // 32 = room for the item's id
    return it;
  }
  /* A friend's file is other people's data, also after it decrypts: every field is checked again before the app may show it. */
  function cleanItem(o) {
    if (!o || o.v !== 1 || !isDate(o.d) || !Array.isArray(o.ex)) return null;
    return { v: 1, d: o.d, k: int(o.k, 0, KINDS.length - 1), ex: o.ex.slice(0, 10).filter(Array.isArray).map(e => [lift(e[0]), int(e[1], 0, 20), int(e[2], 0, 100), int(e[3] * 10, 0, 9999) / 10, e[4] ? 1 : 0]) };
  }

  async function newPerson(fileId) {
    const kp = await S.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
    return { file: fileId, priv: await S.exportKey("jwk", kp.privateKey), pub: b64u(await S.exportKey("raw", kp.publicKey)), K: b64u(rnd(32)), on: false, full: false, friends: {}, items: [], out: [] };
  }
  /* One secret per pair of friends: a key, and a tag that finds a row without showing who the friend is. The tag is made
     from the owner's file id and the salt of that save, so it differs in each person's file and on each save. */
  async function pair(me, theirPub) {
    const pk = await S.importKey("raw", unb(theirPub), { name: "ECDH", namedCurve: "P-256" }, false, []);
    const sk = await S.importKey("jwk", me.priv, { name: "ECDH", namedCurve: "P-256" }, false, ["deriveBits"]);
    const base = await S.importKey("raw", await S.deriveBits({ name: "ECDH", public: pk }, sk, 256), "HKDF", false, ["deriveBits"]);
    const d = async (info, n) => new Uint8Array(await S.deriveBits({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(0), info: te.encode(info) }, base, n * 8));
    return { key: await d("gn-share-key-1", 32), tag: async (kind, file, salt) => b64u(await d("gn-share-tag-1|" + kind + "|" + file + "|" + salt, 9)) };
  }
  const cleanName = s => String(s == null ? "" : s).replace(/[^\p{L} '-]/gu, "").slice(0, 20).trim();
  /* The invite holds no secret and no name: a file id and a public key. Opening it gives ciphertext only. */
  const inviteOf = (me, base) => (base || "") + "#friend=" + b64u(te.encode(JSON.stringify([1, me.file, me.pub])));
  function readInvite(link) {
    try { const a = JSON.parse(td.decode(unb(String(link).split("#friend=")[1]))); if (!Array.isArray(a) || a[0] !== 1 || typeof a[1] !== "string" || !/^[\w-]{20,80}$/.test(a[1]) || typeof a[2] !== "string" || unb(a[2]).length !== 65) return null; return { file: a[1], pub: a[2] }; } catch (_) { return null; }
  }
  /* Accepting is the only act that gives someone the key. label = the name the person typed for this friend (FS5). */
  async function accept(me, link, label) {
    const f = readInvite(link), name = cleanName(label);
    if (!me.on || !f || !name || f.pub === me.pub || f.file === me.file) return null;
    const old = me.friends[f.pub];
    if (old ? old.file !== f.file : Object.keys(me.friends).length >= MAX_FRIENDS || Object.values(me.friends).some(x => x.file === f.file)) return null;   // a second link never moves a friend to another file
    try { await pair(me, f.pub); } catch (_) { return null; }   // 65 bytes that are not a real key
    me.friends[f.pub] = { file: f.file, label: name }; return f;
  }
  /* 7 days. With no valid date for today nothing counts as fresh: the safe side for the writer and for the reader. */
  const fresh = (d, today) => isDate(today) && d <= today && d > new Date(Date.parse(today + "T12:00:00Z") - DAYS * 864e5).toISOString().slice(0, 10);
  function prune(me, today) { me.items = me.items.filter(i => fresh(i.d, today)); }
  function post(me, sess, today) { if (!me.on) return; const it = shareItem(sess, me.full); if (!it.d || !it.ex.length) return; me.items.push({ id: b64u(rnd(6)), ...it }); prune(me, today); me.items = me.items.slice(-PAD_ITEMS); }
  function react(me, friendPub, itemId, phrase) {
    if (!me.on || !me.friends[friendPub] || typeof itemId !== "string" || !/^[\w-]{8}$/.test(itemId)) return;
    me.out = me.out.filter(r => !(r.to === friendPub && r.ref === itemId)); me.out.push({ to: friendPub, ref: itemId, p: int(phrase, 0, PHRASES.length - 1) });
    const per = me.out.filter(r => r.to === friendPub); if (per.length > 1) me.out = me.out.filter(r => r.to !== friendPub).concat(per.slice(-1));   // one reaction per friend in the file, so its size stays fixed
  }
  /* Removing a friend makes a new file key: that friend can read nothing saved from now on. */
  function removeFriend(me, pub) { delete me.friends[pub]; me.out = me.out.filter(r => r.to !== pub); me.K = b64u(rnd(32)); }
  /* Private profile (AF89): the file holds filler only, for everyone. */
  function goPrivate(me) { me.on = false; me.items = []; me.out = []; me.K = b64u(rnd(32)); }

  /* The whole file, built again from the phone's own state. Padded and shuffled, with new row labels on every save, so
     row counts, order and labels say nothing. today is needed: items older than 7 days leave the file on every save. */
  async function fileRows(me, today) {
    const on = me.on === true; if (on) prune(me, today);   // off or private: the same 49 rows, all filler, so the file does not show the switch
    const salt = b64u(rnd(9)), k = [], i = [], r = [], junk = () => rnd(32), B = kind => kind + "|" + me.file;
    const pairs = {}; for (const pub of on ? Object.keys(me.friends).slice(0, MAX_FRIENDS) : []) { try { pairs[pub] = await pair(me, pub); } catch (_) {} }
    for (const pub in pairs) { const [iv, ct] = await seal(pairs[pub].key, { K: me.K }, PAD_SMALL, B("k")); k.push(["k", await pairs[pub].tag("k", me.file, salt), iv, ct]); }
    while (k.length < MAX_FRIENDS) { const [iv, ct] = await seal(junk(), {}, PAD_SMALL, B("k")); k.push(["k", b64u(rnd(9)), iv, ct]); }
    for (const it of on ? me.items.slice(-PAD_ITEMS) : []) { const [iv, ct] = await seal(unb(me.K), it, PAD_ITEM, B("i")); i.push(["i", b64u(rnd(9)), iv, ct]); }
    while (i.length < PAD_ITEMS) { const [iv, ct] = await seal(junk(), {}, PAD_ITEM, B("i")); i.push(["i", b64u(rnd(9)), iv, ct]); }
    for (const x of on ? me.out : []) { if (!pairs[x.to] || r.length >= MAX_FRIENDS) continue; const [iv, ct] = await seal(pairs[x.to].key, { ref: x.ref, p: x.p }, PAD_SMALL, B("r")); r.push(["r", await pairs[x.to].tag("r", me.file, salt), iv, ct]); }
    while (r.length < MAX_FRIENDS) { const [iv, ct] = await seal(junk(), {}, PAD_SMALL, B("r")); r.push(["r", b64u(rnd(9)), iv, ct]); }
    return [["h", "1", me.pub, salt]].concat(shuffle(k), shuffle(i), shuffle(r));
  }
  /* Read one friend's file: their sessions, and their reactions to MY sessions. null = they have not accepted me, or removed me.
     rows must be the rows of the file the friend was accepted with (readFiles gives them by file id). */
  async function pull(me, pub, rows, today) {
    const fr = me.friends[pub];
    if (!me.on || !fr || !Array.isArray(rows) || !rows.length || rows[0][0] !== "h" || rows[0][2] !== pub || !/^[\w-]{12}$/.test(rows[0][3])) return null;
    const p = await pair(me, pub), salt = rows[0][3], kt = await p.tag("k", fr.file, salt), rt = await p.tag("r", fr.file, salt), kr = rows.find(r => r[0] === "k" && r[1] === kt); if (!kr) return null;
    const w = await open(p.key, kr[2], kr[3], "k|" + fr.file); if (!w || typeof w.K !== "string") return null;
    let K; try { K = unb(w.K); } catch (_) { return null; } if (K.length !== 32) return null;
    const items = [], reacts = [], mine = new Set(me.items.map(x => x.id));
    for (const r of rows) {
      if (r[0] === "i") { const raw = await open(K, r[2], r[3], "i|" + fr.file), o = cleanItem(raw); if (o && typeof raw.id === "string" && /^[\w-]{8}$/.test(raw.id) && fresh(o.d, today)) items.push({ id: raw.id, ...o }); }
      if (r[0] === "r" && r[1] === rt) { const o = await open(p.key, r[2], r[3], "r|" + fr.file); if (o && mine.has(o.ref)) reacts.push({ ref: o.ref, p: int(o.p, 0, PHRASES.length - 1) }); }
    }
    return { items: items.slice(0, PAD_ITEMS), reacts: reacts.slice(0, 1) };
  }

  /* Reading: no sign-in and no Sheets quota. Measured 22 Dec: 20 reads at once pass, 60 at once had 20 refused, so 10 at a time and one more try. */
  const fileUrl = id => "https://docs.google.com/spreadsheets/d/" + encodeURIComponent(id) + "/gviz/tq?tqx=out:csv&headers=0&range=A1:D" + MAX_ROWS   // the range stops a friend's oversized sheet at 200 rows;
  const fromCsv = t => String(t).slice(0, MAX_ROWS * MAX_CELL).split(/\r?\n/).slice(0, MAX_ROWS).map(l => (l.match(/"((?:[^"]|"")*)"/g) || []).map(c => c.slice(1, -1).replace(/""/g, '"'))).filter(r => r.length >= 4 && r.every(c => c.length <= MAX_CELL));
  async function readFiles(ids, opt = {}) {
    const get = opt.fetch || fetch, wait = opt.wait || (ms => new Promise(r => setTimeout(r, ms))), out = {};
    const one = async id => { for (let n = 0; n < 2; n++) { try { const r = await get(fileUrl(id), { credentials: "omit", cache: "no-store" }); if (r.status === 429 && !n) { await wait(1500); continue; } if (!r.ok) return null; return fromCsv(await r.text()); } catch (_) { return null; } } return null; };
    const list = [...new Set(ids)].filter(id => /^[\w-]{20,80}$/.test(id)).slice(0, MAX_FRIENDS);
    for (let i = 0; i < list.length; i += 10) await Promise.all(list.slice(i, i + 10).map(async id => { out[id] = await one(id); }));
    return out;
  }
  const toCsv = rows => rows.map(r => r.map(c => '"' + String(c).replace(/"/g, '""') + '"').join(",")).join("\n");

  return { mayShare, switchOn, shareItem, cleanItem, newPerson, inviteOf, readInvite, accept, post, react, removeFriend, goPrivate, fileRows, pull, readFiles, fileUrl, fromCsv, toCsv, cleanName, KINDS, PHRASES, MAX_FRIENDS, MIN_AGE };
};
