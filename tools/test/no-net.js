/* The only way a test opens a browser: const { chromium } = require("./no-net.js").
   A page route alone does not keep a test off the network. Chromium lets a waiting request through when its page closes,
   and sends keepalive requests past the route. On 24 Dec 2026 a monkey run put two notes in the owner's real feedback form
   this way. Here the browser gets a proxy that does not exist, so nothing leaves the machine.
   chromium.launch(opt)                    no address works at all; page routes still answer
   chromium.launch({ ...opt, local: true }) the test's own server on localhost works too
   live-check.js is the one exception: it opens the live app on purpose. */
const { chromium } = require("playwright");
const DEAD = "http://127.0.0.1:9";
exports.chromium = { launch: ({ local, args = [], ...opt } = {}) => chromium.launch({ ...opt,
  proxy: { server: DEAD, ...(local ? { bypass: "localhost,127.0.0.1" } : {}) },
  args: [...args, "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1", "--force-webrtc-ip-handling-policy=disable_non_proxied_udp"] }) };
