/* Reads /tmp/fr/hunt-*.json from hunt.js and prints: per toggle, which pages changed; words that stay when a setting is off;
   training talk on rest days. Run: node tools/test/hunt-report.js > /tmp/fr/hunt-report.txt */
const fs = require("fs"), dir = process.env.HUNT_OUT || "/tmp/fr", files = fs.readdirSync(dir).filter(f => /^hunt-.*\.json$/.test(f) && f !== "hunt-hits.json");
const NUM = /^[\d.,\/%+\- ]+(new)?$|^\d+ new$/;   // counters and badges that move between two reads
const lines = t => new Set(String(t || "").split("\n").map(s => s.trim()).filter(s => s && !NUM.test(s)));
// words that must not show while the setting is OFF (and pages where the word is the setting's own control)
const LEAK = {
  wearable: [/\bHRV\b|Whoop|\bstrain\b|Resting HR|Recovery %|Paste stats|sleep stages|deep sleep|REM\b/i, /^me$/],
  female: [/\bwomen'?s?\b|\bmenopaus|\bperiod\b|menstrua|\bcycle phase|\bpregnan|\bshe\b|\bher\b/i, /^me$/],
  teen: [/alcohol|\bbeer\b|\bwine\b|creatine|caffeine|fat loss|deficit|lose weight|kcal/i, null],
  calm: [null, null],
  cardioPlan: [/Cardio a week|cardio plan|fitness test|this week'?s cardio|building to \d+|min of cardio/i, /^me$|^plan\/build$/],
  "goal-fatloss": [/fat loss|\bdeficit\b|\bcut\b|lose fat/i, /^me$|^plan\/build$/],
  "goal-mobility": [/mobility|stretch/i, /^me$|^plan\/build$/],
  "goal-sport": [/\bsport\b/i, /^me$|^plan\/build$/],
  "goal-cardio": [/better cardio|VO2/i, /^me$|^plan\/build$/],
  nutri: [/\bkcal\b|calorie target|protein target|\d,\d{3} kcal/i, /^me$/],
  pl: [/\bmeet\b|attempt|opener|weigh-in|kit list|platform/i, /^me$|^progress\/pl$/],
  ill: [/\bill\b|step back|first day back|feel better/i, /^me$/],
  issues: [/\bknee\b|injur|\bpain\b/i, /^me$/],
  lb: [null, null], stone: [null, null],
  gyms: [/Home gym|Town gym|leave by|your gym/i, /^me$/],
  leaveBy: [/leave by|leave at|10:30/i, /^me$/],
  stepGoal: [/12,000|12000/, /^me$/],
};
// inverse: words that must not show while the setting is ON
const LEAK_ON = {
  female: [/\bmen'?s\b|\bhe\b|\bhis\b|\bboys?\b/i, /^me$/],
  lb: [/\d\s?kg\b/, /^me$|^plan\/machines$/],
  stone: [/\d\s?kg\b/, /^me$|^plan\/machines$/],
  teen: [/alcohol|\bbeer\b|\bwine\b|caffeine|creatine|deficit|lose weight|fat loss/i, /^me$/],
  trCardio: [null, null],
};
const REST_TALK = /Not up to it|Change today's training|top set|warm-?up|working sets|Start (the )?session|Start training|session today|swap|Today's session|leave by|Train today|drop the|add a set|lighter today|heavier today/i;
const out = [], hits = [];
for (const f of files) {
  const R = JSON.parse(fs.readFileSync(dir + "/" + f)); out.push(`\n##### ${R.name}  (errors: ${R.errs.length}) ${R.errs.slice(0, 3).join(" | ")}`);
  // noise: lines that differ between two OFF reads of the same base state (random tips, clocks)
  const st = Object.values(R.states || {}), noise = {};
  for (let a = 0; a < st.length; a++) for (let b = a + 1; b < st.length; b++) for (const page of Object.keys(st[a].off)) {
    const x = lines(st[a].off[page].t), y = lines((st[b].off[page] || {}).t); [...x].filter(v => !y.has(v)).concat([...y].filter(v => !x.has(v))).forEach(v => (noise[page] = noise[page] || new Set()).add(v)); if (b > a + 3) break; }
  for (const [k, S] of Object.entries(R.states || {})) {
    const changed = [], adds = [], rems = [];
    for (const page of Object.keys(S.on)) {
      const N = noise[page] || new Set(), a = lines(S.on[page].t), b = lines(S.off[page].t), add = [...a].filter(x => !b.has(x) && !N.has(x)), rem = [...b].filter(x => !a.has(x) && !N.has(x));
      if (add.length || rem.length || S.on[page].tabs !== S.off[page].tabs || S.on[page].cls !== S.off[page].cls) changed.push(page + (add.length || rem.length ? "" : "(look only)"));
      add.slice(0, 4).forEach(x => adds.push(page + ": " + x.slice(0, 140))); rem.slice(0, 4).forEach(x => rems.push(page + ": " + x.slice(0, 140)));
      const [re, skip] = LEAK[k] || [], [re2, skip2] = LEAK_ON[k] || [];
      if (re && !(skip && skip.test(page))) for (const x of b) if (re.test(x)) hits.push([R.name, k, "OFF still says", page, x.slice(0, 200)]);
      if (re2 && !(skip2 && skip2.test(page))) for (const x of a) if (re2.test(x)) hits.push([R.name, k, "ON still says", page, x.slice(0, 200)]);
    }
    out.push(`${k} (${S.what}): ${changed.length ? changed.length + " pages changed: " + changed.filter(p => !/@/.test(p)).join(", ") + (changed.some(p => /@/.test(p)) ? " +days" : "") : "NO VISIBLE CHANGE"}`);
    if (changed.length) { adds.slice(0, 6).forEach(x => out.push("   + " + x)); rems.slice(0, 6).forEach(x => out.push("   - " + x)); }
  }
  for (const [lab, snap] of [["rest", R.restDay], ["rest+cardio", R.restCardio]]) for (const [page, v] of Object.entries(snap || {})) {
    if (!/@/.test(page) || !/Rest day/.test(v.t) || /^train/.test(page) && false) continue;
    for (const x of lines(v.t)) if (REST_TALK.test(x)) hits.push([R.name, lab, "rest day says", page, x.slice(0, 200)]);
  }
  for (const [lab, snap] of [["rest", R.restDay]]) for (const d of Object.keys(snap || {}).filter(p => /^today@/.test(p))) {
    const v = snap[d], tr = snap["train@" + d.slice(6)]; out.push(`${lab} ${d}: ${/Rest day/.test(v.t) ? "REST" : "train"} tabs=${v.tabs.match(/train:\S*/)} cls=${/restday/.test(v.cls)}`);
    if (tr) out.push(`   train page: ${tr.t.split("\n").filter(Boolean).slice(0, 4).join(" | ").slice(0, 200)}`);
  }
  for (const d of Object.keys(R.restCardio || {}).filter(p => /^today@/.test(p))) { const v = R.restCardio[d]; if (/Rest day/.test(v.t)) out.push(`rest+cardio ${d}: cardio named on Today: ${/cardio/i.test(v.t)} :: ${(v.t.match(/.*cardio.*/i) || [""])[0].slice(0, 150)}`); }
}
console.log(out.join("\n")); console.log("\n===== HITS " + hits.length); hits.forEach(h => console.log(h.join("  ·  ")));
fs.writeFileSync(dir + "/hunt-hits.json", JSON.stringify(hits));
