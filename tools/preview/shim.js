/* Friend preview (not part of the live app). Loaded before config.js in the preview copy of index.html.
   1. localStorage is swapped for an in-memory store filled with the picked profile, so nothing is kept and no real
      phone data is read. A reload starts the profile fresh.
   2. The clock runs from the profile's date (the test data is built for that date), and moves on in real time.
   3. Every request to Google (sign-in, Sheets, Drive) is refused here, so no real sheet can be read or written. */
(() => {
  const all = window.GN_PREVIEW || { profiles: {} }, [name, theme, scr] = (window.name || "").replace(/^gnp:/, "").split("|"), p = all.profiles[name] || all.profiles[all.first];
  const mem = new Map(Object.entries(p.ls));
  if (theme) { const st = JSON.parse(mem.get("gl.settings") || "{}"); st.theme = theme; mem.set("gl.settings", JSON.stringify(st)); }
  const store = {
    getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: k => { mem.delete(k); },
    clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
  const keys = () => [...mem.keys()];
  const proxy = new Proxy(store, { ownKeys: () => keys(), getOwnPropertyDescriptor: (t, k) => (mem.has(k) ? { value: mem.get(k), enumerable: true, configurable: true } : Object.getOwnPropertyDescriptor(t, k)),
    get: (t, k) => (k in t ? t[k] : mem.get(k)) });
  Object.defineProperty(window, "localStorage", { value: proxy, configurable: true });
  Object.defineProperty(window, "sessionStorage", { value: proxy, configurable: true });
  const Real = Date, off = new Real(p.now).getTime() - Real.now();
  class PDate extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + off); } static now() { return Real.now() + off; } }
  window.Date = PDate;
  const block = u => /google|gstatic|googleapis/.test(String(u && u.url || u));
  const f0 = window.fetch.bind(window); window.fetch = (u, o) => (block(u) ? Promise.reject(new TypeError("preview: no Google")) : f0(u, o));
  const assign = location.assign.bind(location); try { location.assign = u => (block(u) ? alert && 0 : assign(u)); } catch (_) {}
  // 4. "Computer" screen: the PC layout shows even on a phone or tablet (the app's gate also needs a mouse).
  if (scr === "pc") { const mm = window.matchMedia.bind(window);
    window.matchMedia = q => (/pointer: fine|hover: hover/.test(q) ? ({ matches: true, media: q, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false }) : mm(q)); }
  try { delete Navigator.prototype.serviceWorker; } catch (_) {}   // no offline copy of the preview
})();
