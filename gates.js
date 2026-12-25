/* One list of what a part can need (Kyle 24 Dec). A part that depends on a setting says so once, and hides everywhere by itself:
     <section class="card" data-needs="body">      several needs: data-needs="body adult"      not: data-needs="!wearable"
     one check-in box: data-needs="box:P"
   The part goes before the screen shows it. The heading right before it goes too when nothing follows it, and so does a card with
   nothing else in it. A card with an id, or with one in its body, stays: app code
   may look for it. Before a <section>, a <details> or a new card the heading stays: put the tag on their shared parent. Pages draw again when they open: a setting
   changed with no new draw leaves the page on screen as it was.
   Code that measures or moves parts right after it draws them calls hideOff(root) first (app.js).
   Text in a sentence, a sum or a picture cannot carry a tag: it asks can("body").
   A new setting needs a line in tools/test/settings-map.js; tools/test/cases/settings-list.js fails without it.
   It loads before app.js, which hands over its checks. */
function gatesOf(A) {
const NEEDS = {
  wearable: () => A.hasWearable(),
  body: () => !A.calmMode(),        // weight, calories, measuring and photos (Hide weight and calories; also the default under 18)
  adult: () => !A.u18(),
  cardio: () => A.hasCardioPlan(),
  meet: () => A.hasMeet(),
  injury: () => A.hasInjury(),
  gym: () => A.gyms().length > 0,
  coach: () => !!A.settings.coach
};
const can = q => String(q).trim().split(/\s+/).every(n => { const no = n[0] === "!", k = no ? n.slice(1) : n;
  try { return (k.startsWith("box:") ? !A.hiddenF(k.slice(4)) : !!NEEDS[k]()) !== no; } catch (e) { console.error("need " + n, e); return false; } });   // a need that is not in the list hides its part
const sweep = (() => {
  const HEAD = "h1,h2,h3,h4,summary", MEDIA = "img,svg,canvas,video,input,button,select,textarea,a,progress,meter,iframe,[role=img],[id]", STOP = "#view,#top,body,dialog,[role=dialog],[id]";
  const empty = e => ![...e.childNodes].some(n => n.nodeType === 3 ? n.data.trim() : n.nodeType === 1 && !n.matches(HEAD) && (n.matches(MEDIA) || !empty(n)));
  const drop = e => { const up = e.parentElement, h = e.previousElementSibling, nx = e.nextElementSibling; let t = e.nextSibling; while (t && t.nodeType !== 1 && !(t.nodeType === 3 && t.data.trim())) t = t.nextSibling; e.remove();
    if (h && h.matches("h2,h3,h4") && (!t || t === nx && nx.matches("h2,h3,h4") && nx.tagName <= h.tagName)) h.remove();
    if (up && !up.matches(STOP) && empty(up)) drop(up); };
  return root => { const l = [...root.querySelectorAll("[data-needs]")]; if (root.matches && root.matches("[data-needs]")) l.unshift(root);
    for (const e of l) if (e.isConnected && !can(e.dataset.needs)) drop(e); };
})();
new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1 && n.isConnected) sweep(n); }).observe(document.documentElement, { childList: true, subtree: true });
return { can, sweep };
}
window.GN_GATES = gatesOf;   // a start file like comp.js, not a lazy one: no version line. settings-list.js runs each need
