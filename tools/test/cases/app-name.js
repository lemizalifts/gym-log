// Kyle 22 Dec 2026: the app is called "Gym Nut Training". The old name shows nowhere, and the names the app uses to find a
// person's own data (sheet title, backup folder, Drive marks, storage keys) stay as they were.
const { open, check } = require("../lib.js"); const fs = require("fs"), path = require("path");
const R = path.resolve(__dirname, "../../.."), rd = f => fs.readFileSync(path.join(R, f), "utf8"), NAME = "Gym Nut Training";
(async () => {
  const files = fs.readdirSync(R).filter(f => /\.(js|html|css|json|webmanifest|md)$/.test(f) && f !== "patch-notes.json");
  const old = files.filter(f => /GN Training|Training Log by|Gym log app|GN demo/i.test(rd(f).replace("(GN Training|Gym Nut)", "")));   // sw.js still accepts a page with the old name, for an undo
  check("the old name is in no app file", !old.length, old);
  const m = JSON.parse(rd("manifest.webmanifest"));
  check("manifest: full name, and a short name that fits under an icon (12 letters at most)", m.name === NAME && m.short_name.length <= 12, [m.name, m.short_name]);
  check("iPhone and Android get the same short name", rd("index.html").includes(`apple-mobile-web-app-title" content="${m.short_name}"`));
  check("the installed app keeps its identity (start address and scope)", m.start_url === "./#today" && m.scope === "./" && !m.id);
  const h = await open({ token: true });
  await h.ev(`window.__q = []; gfetch = async (u, o = {}) => { __q.push([decodeURIComponent(u), o.body || ""]); return { json: async () => (o.method ? { id: "made" } : { files: window.__have ? [{ id: "oldfolder" }] : [] }) }; }; 0`);
  const run = have => h.ev(`(async () => { localStorage.removeItem("gl.pfolder"); window.__have = ${have}; __q.length = 0; const id = await photoFolder(); return { id, q: __q.map(x => x.join(" ")) }; })()`);
  const a = await run(true), b = await run(false);
  check("a photo folder made under the old name is found and used, no second folder", a.id === "oldfolder" && a.q.length === 1, a);
  check("a new person's photo folder has the new name", b.id === "made" && b.q.length === 2 && b.q[1].includes(`"name":"${NAME} photos"`), b);
  const s = await h.ev(`(async () => { __q.length = 0; await sheetMadeSince(Date.now()); return __q[0][0]; })()`), src = rd("app.js");
  check("the sheet title that setup looks for is the title it writes", s.includes("name = 'Gym Nut training log'") && src.includes('title: "Gym Nut training log"'), s);
  await h.ev("showSignIn()");
  check("sign-in page shows the new name once, and the page title too", (await h.page.textContent(".splash .wordmark")).trim() === NAME && await h.page.title() === NAME);
  check("no page errors", !h.errs.length, h.errs); await h.browser.close();
})();
