// Network first for the app files (so updates show at once), cache as the fallback when offline.
const CACHE = "gymnut-v609";
const SHELL = ["./", "./index.html", "./app.css", "./desktop.css", "./compact.css", "./app.js", "./gates.js", "./body.js", "./exercises.js", "./standards.js", "./rules.js", "./comp.js", "./gem.js", "./pfx.js", "./facts.js", "./obpc.js", "./prog.js", "./tt.js", "./fr.js", "./config.js", "./patch-notes.json", "./guides.json", "./evb.json", "./icons/body-type.svg", "./manifest.webmanifest",
  "./icons/apple-touch-icon.png", "./icons/favicon-32.png", "./icons/mark.svg", "./icons/body-solid.svg", "./icons/lockup.svg", "./icons/icon-192.png", "./fonts/barlow-condensed-latin-600-normal.woff2",
  "./fonts/barlow-condensed-latin-700-normal.woff2", "./fonts/inter-latin-400-normal.woff2",
  "./fonts/inter-latin-500-normal.woff2", "./fonts/inter-latin-600-normal.woff2", "./fonts/dela-gothic-one-latin-400-normal.woff2", "./fonts/space-mono-latin-700-normal.woff2", "./vendor/fflate.min.js", "./import.js", "./setup.js", "./recap.js", "./sess.js", "./coach-gym.js", "./plan-tools.js", "./extras.js", "./cardio-tools.js", "./plan.js", "./cardio.js", "./review-sets.js", "./cardmaker.js", "./guide.js", "./me.js", "./str.js", "./tap-sheets.js", "./daystamp.js", "./progress.js"];
// install checks each file like a normal fetch (ours, below): a new version installed on a Wi-Fi login page fails and the
// working version stays, instead of a copy made of login pages.
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(u => fetch(new Request(u, { cache: "reload" }))
  .then(r => ours(new URL(u, location.href), r).then(ok => { if (!ok) throw new Error("not an app file: " + u); return c.put(u, r); }))))).then(() => self.skipWaiting())); });
// Only this app's own old copies go (every version named its copy gymnut-v<number>): another app on the same site
// (lemizalifts.github.io/<other app>/) shares this cache storage and must keep its offline copy.
// The addresses that the page already used for this version (?v= in the new index.html) move over first, so the next open does not wait for them.
// Only a file that is the same in this install: for a moment after a release, the site can give an old file at one of the two addresses.
const moveOver = async old => {
  const c = await caches.open(CACHE), v = (/app\.js\?v=([\w.-]+)"/.exec(await (await c.match("./index.html")).text()) || [])[1], o = await caches.open(old);
  if (v) await Promise.all((await o.keys()).filter(q => new URL(q.url).searchParams.get("v") === v).map(async q => {
    const [r, x] = await Promise.all([c.match(new URL(q.url).pathname), o.match(q)]); if (r && x && await r.clone().text() === await x.text()) await c.put(q, r); }));
};
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && /^gymnut-v\d+$/.test(k)).map(k => moveOver(k).catch(() => {}).then(() => caches.delete(k))))).then(() => self.clients.claim())); });
// SC1: on weak signal a request can hang for a long time before it fails. After 2.5 seconds the phone's copy is used;
// the network request goes on in the background and updates the copy for the next open.
// After one time-out the line counts as slow for 30 seconds: the next files come from the copy at once,
// or an open with 12 files would wait 12 x 2.5 seconds.
const WAIT_MS = 2500, SLOW_MS = 30000; let slowUntil = 0;
// Only a page open falls back to index.html: a missing script answered with HTML runs as broken JavaScript.
const fromCache = req => caches.match(req).then(r => r || caches.match(req, { ignoreSearch: true })).then(r => r || (req.mode === "navigate" ? caches.match("./index.html") : Response.error()));
const ours = (u, r) => {
  if (!r.ok || r.redirected) return Promise.resolve(false);
  const html = /text\/html/.test(r.headers.get("content-type") || ""), p = u.pathname;
  if (/\/$|\/index\.html$/.test(p)) return html ? r.clone().text().then(t => /src="app\.js/.test(t), () => false) : Promise.resolve(false);
  if (!html) return Promise.resolve(true);
  return /\.html$/.test(p) ? r.clone().text().then(t => /<title>[^<]*(GN Training|Gym Nut)/.test(t), () => false) : Promise.resolve(false);
};
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  // x=<time> URLs (switches.json) are not stored: each would add one more cache entry per open.
  // cache: "no-cache" asks GitHub if the file changed (GitHub otherwise lets phones keep files for 10 min).
  // A Wi-Fi login page (captive portal) or a host error page can answer any file with 200 HTML. It is never stored over an
  // app file, or the app would not open offline later; the stored copy is used instead. The app page must hold app.js.
  const net = fetch(e.request.url, { cache: "no-cache", credentials: "same-origin" }).then(r => ours(u, r).then(ok => {
    if (ok && !u.searchParams.has("x")) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); }
    return ok ? r : caches.match(e.request, { ignoreSearch: !u.searchParams.has("v") }).then(c => c || (e.request.mode === "navigate" ? caches.match("./index.html") : null)).then(c => c || r);
  }));
  e.waitUntil(net.catch(() => {}));
  e.respondWith(new Promise(done => {
    let over = false;
    // a ?v= file waits for the network unless the copy is that same version: a new index.html never runs an old app.js
    const t = setTimeout(() => caches.match(e.request, { ignoreSearch: !u.searchParams.has("v") }).then(r => { if (r && !over) { over = true; slowUntil = Date.now() + SLOW_MS; done(r); } }), Date.now() < slowUntil ? 0 : WAIT_MS);
    // the copy of this same version, or of a font: at once, with no wait for the network. net still checks it, for the next open
    if (u.searchParams.has("v") || /\.woff2$/.test(u.pathname)) caches.open(CACHE).then(c => c.match(e.request)).then(r => { if (r && !over) { over = true; clearTimeout(t); done(r); } }, () => {});
    net.then(r => { slowUntil = 0; if (!over) { over = true; clearTimeout(t); done(r); } }, () => { if (!over) { over = true; clearTimeout(t); done(fromCache(e.request)); } });
  }));
});
// AF6 (extras.js): the app sends the rest timer's end time when it goes into the background and {at: 0} when it is back.
// The worker shows "Rest over" and the next set at that time unless it was called off. A browser may stop an idle worker after a few
// minutes, so a very long rest can end with no alert; the timer on Train still shows it.
// An iPhone stops the worker with the app and lets the timer run on when the app opens: an alert over 10 s late is not shown.
let restT = 0, restDone = null;
self.addEventListener("message", e => { const d = e.data || {}; if (d.t !== "rest") return; clearTimeout(restT); if (restDone) { restDone(); restDone = null; }
  const ms = d.at - Date.now(); if (!d.at || !(ms > 0) || ms > 15 * 60000) return;
  e.waitUntil(new Promise(done => { restDone = done; restT = setTimeout(() => { restDone = null; if (Date.now() - d.at > 10000) return done(); self.registration.showNotification(String(d.title || "Rest over"), { body: String(d.body || "Time for your next set."), tag: "gn-rest", renotify: true, icon: "icons/icon-192.png", vibrate: [200, 100, 200] }).then(done, done); }, ms); }));
});
self.addEventListener("notificationclick", e => { e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(cs => cs.length ? cs[0].focus() : self.clients.openWindow("./#train"))); });
