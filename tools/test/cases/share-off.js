/* Friend sharing (share.js), built switched off (Kyle 22 Dec). Two halves:
   1. OFF: the file is outside what the deploy copies, and nothing in the shipped app loads or names it.
   2. The rules of review page FS1 to FS6 and App Feature Evidence Part 3, run on the file itself with an in-memory "Drive". */
const { check } = require('../lib.js');
const fs = require('fs'), path = require('path');
const REPO = path.resolve(__dirname, '..', '..', '..'), rd = f => fs.readFileSync(path.join(REPO, f), 'utf8');
(async () => {
  // ---- 1. switched off ----
  const shipped = fs.readdirSync(REPO).filter(f => /\.(js|html|json|webmanifest)$/.test(f));
  check('off: the test reads every app file in the root', shipped.length >= 18 && shipped.includes('app.js') && shipped.includes('sw.js') && shipped.includes('index.html'), shipped.length);
  for (const f of shipped) check(`off: ${f} never names share.js or GN_SHARE`, !/share\.js|GN_SHARE/.test(rd(f)));
  check('off: share.js is in tools/off, not in the app root, and touches no page, storage or address by itself', fs.existsSync(path.join(REPO, 'tools', 'off', 'share.js')) && !fs.existsSync(path.join(REPO, 'share.js')) && !/document\.|localStorage|location\.|addEventListener/.test(rd('tools/off/share.js')));
  for (const w of ['deploy.yml', 'rollback.yml']) check(`off: ${w} leaves tools/ out of the live site`, rd('.github/workflows/' + w).includes("grep -zv -E '^(tools/|"));
  global.window = globalThis; require(path.join(REPO, 'tools', 'off', 'share.js')); require(path.join(REPO, 'exercises.js'));
  const names = window.GN_EXERCISES.map(e => e[0]), FS = window.GN_SHARE({ catalogue: names });
  const L1 = names[0], L2 = names[1];
  const drive = {}, save = async (p, t = T) => { drive[p.file] = FS.toCsv(await FS.fileRows(p, t)); }, read = id => FS.fromCsv(drive[id] || '');
  const fid = n => (n + '_file_id_0123456789abcdefghijklmnopqrstuvwxyzABCD').slice(0, 44);
  const sess = (date, extra) => ({ date, kind: 'lift', lifts: [{ name: L1, sets: 3, reps: 5, kg: 102.5, best: true }, { name: L2, sets: 3, reps: 10, kg: 60 }, { name: 'My secret lift', sets: 2, reps: 12, kg: 20, best: true }], ...extra });
  const T = '2026-12-22', ADULT = { age: 30, friendsOn: true };
  const mk = async (n, on = true) => { const p = await FS.newPerson(fid(n)); if (on) FS.switchOn(p, ADULT); return p; };
  const pull = (me, pub, rows, t = T) => FS.pull(me, pub, rows, t);
  const u8 = a => Buffer.from(a).toString('base64url'), link = (file, pub) => '#friend=' + u8(JSON.stringify([1, file, pub]));

  // ---- 2. gate ----
  const m = FS.mayShare;
  check('gate: off by default, adults only at launch (FS6)', !m({ age: 30 }) && m({ age: 30, friendsOn: true }) && !m({ age: 17, friendsOn: true, guardianFriends: true }) && !m({ age: 12, friendsOn: true }) && !m({ friendsOn: true }) && !m(null));
  const off = await mk('offp', false); FS.post(off, sess(T), T);
  check('gate: a person who has not switched Friends on shares nothing', off.items.length === 0 && (await FS.fileRows(off, T)).length === 49 && await FS.accept(off, FS.inviteOf(await mk('zz')), 'Zed') === null);

  const teen = await FS.newPerson(fid('teen')); FS.switchOn(teen, ADULT); FS.post(teen, sess(T), T);
  check('gate: switching on is refused under 18, and it empties what an adult setting shared before', teen.on === true && teen.items.length === 1 && FS.switchOn(teen, { age: 15, friendsOn: true }) === false && teen.on === false && teen.items.length === 0 && (await FS.fileRows(teen, T)).length === 49);
  FS.post(teen, sess(T), T); check('gate: a person under 18 posts nothing', teen.items.length === 0);

  // ---- both must accept ----
  const A = await mk('alex'), B = await mk('beth'), E = await mk('eve');
  A.full = true;
  FS.post(A, sess('2026-12-21', { bodyWeight: 81.2, sleep: 5, sore: 'quads', note: 'felt ill', gym: 'Iron Works Leeds', lat: 53.8 }), T); await save(A);
  await FS.accept(B, FS.inviteOf(A), 'Al'); await save(B);
  check('accept: Beth took Alex\'s link, Alex has not accepted her, she reads nothing', await pull(B, A.pub, read(A.file)) === null);
  await FS.accept(A, FS.inviteOf(B), 'Beth'); await save(A);
  const got = await pull(B, A.pub, read(A.file));
  check('accept: both accepted, Beth reads the session', !!got && got.items.length === 1 && got.items[0].ex[0][0] === L1 && got.items[0].ex[0][3] === 102.5 && got.items[0].ex[0][4] === 1, got && got.items);
  await FS.accept(E, FS.inviteOf(A), 'Alex');
  check('accept: a stranger with the link and the file reads nothing', await pull(E, A.pub, read(A.file)) === null);
  check('accept: own link, a broken link, no typed name are refused', await FS.accept(A, FS.inviteOf(A), 'Me') === null && await FS.accept(A, 'https://x/#friend=AAAA', 'X') === null && await FS.accept(A, FS.inviteOf(E), '<>') === null && FS.readInvite(FS.inviteOf(A).slice(0, -9)) === null);
  check('FS5: the invite holds no name', FS.readInvite(FS.inviteOf(A)) && Object.keys(FS.readInvite(FS.inviteOf(A))).join() === 'file,pub' && FS.cleanName('<img src=x onerror=1>Bob') === 'img srcx onerrorBob');

  const junkKey = u8(new Uint8Array(65).fill(5)), nA = Object.keys(A.friends).length;
  check('accept: a link whose key is not a real key is refused, and the file still saves', await FS.accept(A, link(fid('junk'), junkKey), 'Junk') === null && Object.keys(A.friends).length === nA && (await FS.fileRows(A, T)).length === 49);
  check('accept: a second link cannot move a friend to another file, or give one file to two friends', await FS.accept(B, link(fid('mallory'), A.pub), 'Mal') === null && B.friends[A.pub].file === A.file && B.friends[A.pub].label === 'Al' && await FS.accept(B, link(A.file, E.pub), 'Eve') === null);
  const moved = JSON.parse(JSON.stringify(B)); moved.friends[A.pub].file = fid('mallory');
  check('file: Alex\'s rows copied into another file do not open', await pull(moved, A.pub, read(A.file)) === null);

  // ---- what travels ----
  /* Two reads below used to fail by chance (1 run in 300 on 22 Dec). An item's id is 8 random characters and the file is
     random-looking encrypted text, so "ill", "Alex" or "Beth" can turn up in them with no leak.
     Id: the same session is posted 3 more times. Every id is new each time, so a word that is in all 4 ids was put there.
     File: it is written 10 times, each save encrypted afresh. A name in 3 or more copies is a leak (chance: about 1 run in
     300,000; a leak in half of the saves is caught 19 runs in 20). 102.5, the lift name and the friend key cannot turn up
     by chance (a dot, spaces, 87 characters), so one copy with one of them fails, as before. */
  const WORDS = /bodyWeight|81\.2|sleep|quads|ill|Iron|Leeds|53\.8|secret/i, rich = { bodyWeight: 81.2, sleep: 5, sore: 'quads', note: 'felt ill', gym: 'Iron Works Leeds', lat: 53.8 };
  const I0 = await mk('sids'); I0.full = true; for (let n = 0; n < 3; n++) FS.post(I0, sess('2026-12-2' + n, rich), T);
  const sids = [got.items[0].id, ...I0.items.map(x => x.id)], plain = JSON.stringify({ ...got.items[0], id: '' });
  check('allow-list: the id of a shared session is 8 random characters, a new one each time, with no word in all of them', sids.length === 4 && new Set(sids).size === 4 && sids.every(x => /^[\w-]{8}$/.test(x)) && !sids.every(x => WORDS.test(x)), sids);
  const raws = [drive[A.file]]; while (raws.length < 10) raws.push(FS.toCsv(await FS.fileRows(A, T)));
  const some = f => raws.some(f), often = re => raws.filter(r => re.test(r.replace(A.pub, ''))).length >= 3;
  check('allow-list: body weight, sleep, soreness, note, gym, place, own lift name never travel', !WORDS.test(plain), plain);
  check('allow-list: a lift outside the catalogue travels with no name', got.items[0].ex[2][0] === '');
  check('file: Google holds no name, lift, number or friend key', new Set(raws).size === 10 && !some(r => r.replace(A.pub, '').includes(L1)) && !some(r => /102\.5/.test(r)) && !often(/Alex/) && !often(/Beth/) && !some(r => r.includes(B.pub)), raws.map(r => (r.match(/102\.5|Alex|Beth/g) || []).join()));
  const C0 = await mk('bests'); FS.post(C0, sess(T), T);
  check('FS3: bests only by default, with no sets, reps or load', C0.items[0].ex.length === 2 && C0.items[0].ex.every(e => e[1] === 0 && e[2] === 0 && e[3] === 0 && e[4] === 1), C0.items[0]);
  FS.post(C0, { date: T, kind: 'lift', lifts: [{ name: L1, sets: 3, reps: 5, kg: 50 }] }, T);
  check('FS3: a session with no new best shares nothing in bests-only mode', C0.items.length === 1);
  const bad = FS.cleanItem({ v: 1, d: T, k: 99, ex: [['<script>alert(1)</script>', 1e9, -5, 'x', 'yes'], 'junk', [L1, 3, 5, 60, 0]] });
  check('reader: a friend\'s decrypted data is cleaned again (unknown name gone, numbers clamped)', bad.ex.length === 2 && bad.ex[0][0] === '' && bad.ex[0][1] === 20 && bad.ex[0][2] === 0 && bad.ex[0][3] === 0 && bad.k === 5 && bad.ex[1][0] === L1 && FS.cleanItem({ v: 2 }) === null && FS.cleanItem({ v: 1, d: 'x', ex: [] }) === null, bad);

  // ---- reactions ----
  FS.post(B, sess(T), T); FS.react(B, A.pub, got.items[0].id, 1); await save(B);
  const back = await pull(A, B.pub, read(B.file));
  check('react: Beth\'s "Huge lift" sits in her own file and Alex reads it', back.reacts.length === 1 && FS.PHRASES[back.reacts[0].p] === 'Huge lift');
  const Cc = await mk('cara'); await FS.accept(Cc, FS.inviteOf(B), 'Beth'); await FS.accept(B, FS.inviteOf(Cc), 'Cara'); await save(B);
  check('react: another friend of Beth cannot see it', (await pull(Cc, B.pub, read(B.file))).reacts.length === 0);
  FS.react(B, A.pub, 'zzzzzzzz', 0); await save(B);
  check('react: a reaction to a session that is not mine is dropped', (await pull(A, B.pub, read(B.file))).reacts.length === 0);

  // ---- padding ----
  const shape = rows => rows.map(r => r[0] + [r[1].length, r[2].length, r[3].length]).sort().join();
  const longest = names.slice().sort((a, b) => b.length - a.length).slice(0, 12), heavy = d => ({ date: d, kind: 'conditioning', lifts: longest.map(n => ({ name: n, sets: 20, reps: 100, kg: 999.9, best: true })) });
  const P1 = await mk('pad1'), P2 = await mk('pad2'); P2.full = true;
  for (let i = 0; i < 12; i++) { const f = await mk('pf' + i); await FS.accept(P2, FS.inviteOf(f), 'F'); FS.react(P2, f.pub, 'abcdefgh', 0); }
  for (let d = 17; d <= 22; d++) FS.post(P2, d % 2 ? heavy('2026-12-' + d) : sess('2026-12-' + d), T);
  const r1 = await FS.fileRows(P1, T), r2 = await FS.fileRows(P2, T), r3 = await FS.fileRows(P2, T);
  check('padding: a file with 0 friends and one with 12 friends and 6 sessions (3 of them 10 lifts with the longest names) have the same rows and sizes', r1.length === 49 && shape(r1) === shape(r2) && P2.items.length === 6 && P2.items[0].ex.length === 10, [r1.length, r2.length, shape(r1) === shape(r2), P2.items.length]);
  const labels = rows => new Set(rows.slice(1).map(r => r[1]));
  check('padding: no row label is the same in two saves of one file, so real rows cannot be counted', [...labels(r2)].every(l => !labels(r3).has(l)) && labels(r2).size === 48);
  check('padding: two friends\' files share no row label, so the files do not show the friendship', [...labels(read(A.file))].every(l => !labels(read(B.file)).has(l)) && Object.keys(B.friends).includes(A.pub));

  // ---- limits, removal, privacy ----
  const Big = await mk('big'); let ok = 0; for (let i = 0; i < 22; i++) if (await FS.accept(Big, FS.inviteOf(await mk('b' + i)), 'F')) ok++;
  check('FS4: 20 friends at most', ok === 20);
  FS.removeFriend(A, B.pub); FS.post(A, sess(T), T); await save(A);
  check('remove: Alex removes Beth and she reads nothing, old or new', await pull(B, A.pub, read(A.file)) === null);
  await FS.accept(A, FS.inviteOf(B), 'Beth'); FS.post(A, sess('2026-12-10'), T); FS.post(A, sess('2026-12-30'), '2026-12-30'); await save(A, '2026-12-30');
  const wk = await pull(B, A.pub, read(A.file), '2026-12-30');
  check('7 days: older sessions leave the file', wk.items.length === 1 && wk.items[0].d === '2026-12-30', wk.items.map(i => i.d));
  const Q = await mk('quiet'); await FS.accept(Q, FS.inviteOf(B), 'Beth'); await FS.accept(B, FS.inviteOf(Q), 'Quin'); FS.post(Q, sess('2026-12-01'), '2026-12-01'); await save(Q, '2026-12-01');
  check('7 days: the reader drops an old session and a future one, also when the writer\'s file still holds it', (await pull(B, Q.pub, read(Q.file), '2026-12-01')).items.length === 1 && (await pull(B, Q.pub, read(Q.file), T)).items.length === 0 && (await pull(B, Q.pub, read(Q.file), '2026-11-20')).items.length === 0 && (await pull(B, Q.pub, read(Q.file), '')).items.length === 0);
  await save(Q, T);
  check('7 days: an old session leaves the file on the next save, with no new post', Q.items.length === 0);
  FS.goPrivate(A); await save(A);
  check('private profile: nobody reads anything, and the file keeps the size and shape of a file that is on', A.items.length === 0 && await pull(B, A.pub, read(A.file)) === null && shape(read(A.file)) === shape(r2));
  FS.switchOn(A, ADULT); await save(A);
  check('private profile: switching on again does not bring old sessions or the old key back', A.items.length === 0 && (await pull(B, A.pub, read(A.file))).items.length === 0);
  const evil = read(B.file).map(r => r.slice()); evil.push(['i', 'xxxxxxxx', 'AAAAAAAAAAAAAAAA', 'AAAA'], ['i', 'y', '!!', '<script>'], ['k', '', '', '']);
  check('reader: damaged rows are skipped and the rest still reads', (await pull(Cc, B.pub, evil)).items.length === 1);

  // ---- reading files ----
  let live = 0, peak = 0, calls = 0; const seen429 = {};
  const fake = async url => { calls++; live++; peak = Math.max(peak, live); await new Promise(r => setTimeout(r, 2)); live--;
    const id = decodeURIComponent(url.split('/d/')[1].split('/')[0]); if (id.startsWith('retry') && !seen429[id]) { seen429[id] = 1; return { status: 429, ok: false }; }
    if (id.startsWith('gone')) return { status: 404, ok: false }; return { status: 200, ok: true, text: async () => drive[B.file] }; };
  const ids = Array.from({ length: 25 }, (_, i) => fid('r' + i)).concat(fid('retry'), fid('gone'), 'bad id');
  const res = await FS.readFiles(ids, { fetch: fake, wait: async () => {} });
  check('read: at most 10 files at a time and 20 files in all', peak <= 10 && Object.keys(res).length === 20, [peak, Object.keys(res).length]);
  const res2 = await FS.readFiles([fid('retry2'), fid('gone'), 'bad id'], { fetch: fake, wait: async () => {} });
  check('read: one more try after a refusal; a missing file and a bad id give no rows', Array.isArray(res2[fid('retry2')]) && res2[fid('gone')] === null && !('bad id' in res2));
  check('read: the address needs no key and no sign-in', FS.fileUrl('abc') === 'https://docs.google.com/spreadsheets/d/abc/gviz/tq?tqx=out:csv&headers=0&range=A1:D200');
})().catch(e => { check('share-off ran to the end', false, String(e && e.stack || e)); });
