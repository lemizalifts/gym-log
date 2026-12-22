/* Exercise evidence labels (AF19) and the safe friend features (AF87 invite with a starter plan, AF93 shout-out card).
   Kyle approved all three on 21 Dec 23:56. Rules: "App Feature Evidence (2026 edition)", Part 1 (labels) and Part 3 (law).
   Loaded on first use, so app.js stays inside its gzip budget (app.js: frLoad).
   AF19 (Part 1.2): per exercise and per region, one of three neutral labels: "Tested best for <region>", "Tested good",
   "No direct test", each with one reason line of 90 characters or less that names the comparison. Only a training trial
   that measured muscle size can give a "Tested" label; muscle activity (EMG) never does (Part 1.1). The labels are grey,
   never red or green, never sort a list and never push a swap. A close equipment variant of a tested lift gets the same label
   with its grade one step lower (Part 1.13).
   AF87 and AF93 (Part 3.5, 3.V): nothing is posted inside the app. The invite is a link that holds a plan template only
   (no name, loads, history or body data) and gives nobody a reward. The shout-out is a picture made on the phone and sent
   with the phone's own share menu: preset words, a first name and an exercise name only; no numbers, health, weight or gym. */
"use strict";
window.GN_FR_V = "1.283.13";   // set at deploy by tools/stamp.js; app.js reloads when this is newer than itself
window.GN_FR = A => {
  const { $, esc, nice } = A;

  /* ================= AF19 exercise evidence ================= */
  const V = "The trial did not test this exercise. It is a close variant of the tested lift (same joint angles and muscle length), so count it as one grade lower than that.";
  // [names, close variants, [[region, "best" | "good", reason, detail], ...]]
  const SEL = [
    [["Barbell bench press", "Paused bench press"], ["Smith machine bench press", "Machine chest press", "Plate-loaded chest press"], [
      ["chest", "good", "Grew chest, front delts and triceps on MRI (1 trial).", "Lanza 2024: bench press alone, MRI. The side delts grew least. Grade C."],
      ["triceps lateral head", "good", "Grew the lateral head more than lying triceps extensions (1 trial).", "Brandão 2020: 43 people, randomised. Grade C."]]],
    [["Flat DB press"], ["Neutral-grip DB press"], [["chest", "good", "Matched dumbbell flyes for chest size (1 trial, trained).", "Dell'Avanzi 2026: 26 people with about 3 years of training, 10 weeks, 3 sites. Grade C."]]],
    [["DB fly"], [], [["chest", "good", "Matched dumbbell press for chest size (1 trial, trained).", "Dell'Avanzi 2026: 26 people with about 3 years of training, 10 weeks, 3 sites. Grade C."]]],
    [["Push-up"], ["Weighted push-up"], [["chest", "good", "Grew chest like bench press at a matched load (1 trial, 8 weeks).", "Kikuchi 2017: 18 people, 8 weeks, push-ups loaded to 40% of their bench max. Grade C."]]],
    [["Incline barbell bench press (30 deg)"], ["Incline DB press (30 deg)", "Smith machine incline press", "Plate-loaded incline press", "Machine incline chest press"], [
      ["upper chest", "good", "Grew upper chest more than flat bench at 1 of 3 sites (1 small trial, untrained).", "Chaves 2020: untrained men, 1 session a week, 8 weeks, ultrasound. Strength gains were similar. Grade C."]]],
    [["Standing DB lateral raise", "Seated DB lateral raise", "Single-arm DB lateral raise", "Two-arm cable lateral raise", "Single-arm cable lateral raise", "Cable lateral raise (pulley at hand height)"], [], [
      ["side delts", "good", "Dumbbell and cable lateral raises grew side delts by similar amounts (1 trial, trained).", "Larsen 2025: 24 trained men and women, 8 weeks, sets to failure, 3% to 5% growth. One author advises an equipment firm. Grade C."]]],
    [["Incline DB curl"], [], [["biceps", "best", "Grew biceps more than preacher curls. Total arm flexor growth was similar (1 trial).", "Kobayashi 2026: 21 untrained people, 12 weeks, MRI. Biceps +22% against +19%. Grade C."]]],
    [["DB preacher curl"], ["Barbell preacher curl", "Cable preacher curl", "Single-arm machine preacher curl"], [
      ["brachialis", "best", "Grew brachialis more than incline curls. Total arm flexor growth was similar (1 trial).", "Kobayashi 2026: 21 untrained people, 12 weeks, MRI. Brachialis +21% against +17%. Grade C."],
      ["biceps", "good", "Matched Bayesian cable curls for growth and strength (1 trial, 10 weeks).", "Attarieh 2025: 15 people, 10 weeks, the same resistance profile. Grade C."]]],
    [["Bayesian cable curl"], [], [["biceps", "good", "Matched preacher curls for growth and strength (1 trial, 10 weeks).", "Attarieh 2025: 15 people, 10 weeks, the same resistance profile. Grade C."]]],
    [["Lengthened-partial preacher curl (bottom-half reps)"], [], [["biceps", "good", "Matched full-range preacher curls for arm growth (1 trial, trained).", "Havers 2025: 13 trained people, 8 weeks. Grade C."]]],
    [["Overhead rope extension", "Low-pulley overhead cable extension", "Single-arm overhead cable extension"], ["Seated EZ overhead extension", "Single-arm DB overhead extension", "Two-hand DB overhead extension", "Machine overhead triceps extension"], [
      ["triceps", "best", "Grew triceps about 1.4 times more than pushdowns (1 trial, 12 weeks).", "Maeo 2023: 21 people, 12 weeks, MRI. Whole triceps +19.9% against +13.9%, with lighter loads. Grade C."]]],
    [["Rope pushdown", "Straight-bar pushdown", "V-bar pushdown", "Single-arm cable pushdown", "Reverse-grip pushdown"], [], [
      ["triceps", "good", "Grew triceps, less than overhead extensions (1 trial, 12 weeks).", "Maeo 2023: 21 people, 12 weeks, MRI. Whole triceps +13.9% against +19.9%. Grade C."]]],
    [["EZ-bar skull crusher"], ["DB skull crusher"], [["triceps long head", "good", "Lying triceps extensions grew the long head more than bench press alone (1 trial).", "Brandão 2020: 43 people, randomised. Grade C."]]],
    [["Close-grip bench press"], [], [["triceps lateral head", "good", "Bench pressing grew the lateral head more than lying extensions (1 trial).", "Brandão 2020: 43 people, randomised. Grade C."]]],
    [["Leg extension", "Single-leg leg extension"], [], [
      ["rectus femoris", "best", "Grew rectus femoris 13% against 1% for leg press (1 trial, 12 weeks).", "Kinoshita 2026: 17 people, 12 weeks, MRI. Grade C."],
      ["quads", "good", "Matched leg press for growth of the other quad heads (1 trial, 12 weeks).", "Kinoshita 2026: 17 people, 12 weeks, MRI. Grade C."]]],
    [["Leg extension (reclined seat)"], [], [
      ["rectus femoris", "best", "A reclined seat grew rectus femoris more than upright (1 trial, untrained).", "Larsen 2025: 22 untrained people, 10 weeks. Outer quad growth was similar. Ultrasound. Grade C."],
      ["quads", "good", "Matched leg press for growth of the other quad heads (1 trial, 12 weeks).", "Kinoshita 2026: 17 people, 12 weeks, MRI. Grade C."]]],
    [["High-bar back squat", "Low-bar back squat"], ["Safety bar squat"], [
      ["quads", "good", "Grew the quads. Deep and shallower squats were similar in 1 trial, not in another.", "Kubo 2019: 17 men, 10 weeks, MRI: full and half squats gave similar quad growth. Bloomquist 2013: 17 men, 12 weeks: deep squats grew the front thigh more than shallow ones. Grade C."],
      ["glutes", "best", "Full squats grew glutes 6.7% against 2.2% for half squats (1 trial, 10 weeks).", "Kubo 2019: 17 people, 10 weeks, MRI. Hip thrusts and squats grew the glutes by similar amounts in another trial. Grade C."],
      ["adductors", "best", "Full squats grew adductors 6.2% against 2.7% for half squats (1 trial).", "Kubo 2019: 17 people, 10 weeks, MRI. Grade C."]]],
    [["Smith machine squat"], [], [["quads", "good", "Grew the quads about as much as free-weight squats (1 trial, trained).", "Hernández-Belmonte 2023: 38 trained men, part of a whole program. Pooled trials found no clear difference between free weights and machines. Grade C."]]],
    [["Half squat (barbell)"], [], [["quads", "good", "Similar quad growth to full squats in 1 trial. Deep squats grew more in another.", "Kubo 2019: 17 men, 10 weeks, MRI. Glutes and adductors grew less. Bloomquist 2013: 17 men, 12 weeks: deep squats grew the front thigh more than shallow ones. Grade C."]]],
    [["Leg press (feet mid)"], ["Horizontal leg press", "Vertical leg press"], [
      ["quads", "good", "Matched leg extensions for growth of the main quad heads (1 trial, 12 weeks).", "Kinoshita 2026: 17 people, 12 weeks, MRI. Grade C."],
      ["glutes", "good", "Grew glute max 15% in 12 weeks (1 trial, MRI).", "Kinoshita 2026: 17 people, 12 weeks, MRI. Grade C."],
      ["adductors", "good", "Grew adductor magnus 6% in 12 weeks (1 trial, MRI).", "Kinoshita 2026: 17 people, 12 weeks, MRI. Grade C."]]],
    [["Seated leg curl", "Single-leg seated leg curl"], [], [
      ["hamstrings", "best", "Grew hamstrings 14% against 9% for lying curls (1 trial, 12 weeks).", "Maeo 2021: 20 people, 12 weeks, MRI. The long heads grew more; short head growth was similar. Grade C."]]],
    [["Lying leg curl", "Single-leg lying leg curl"], ["Dumbbell lying leg curl"], [["hamstrings", "good", "Grew hamstrings, less than seated curls (1 trial, 12 weeks).", "Maeo 2021: 20 people, 12 weeks, MRI. Grade C."]]],
    [["Nordic curl"], [], [["hamstrings", "good", "Grew semitendinosus most. Stiff-leg deadlifts grew semimembranosus (1 trial).", "Morin 2025: 36 people, 9 weeks. Grade C."]]],
    [["Stiff-leg deadlift", "Romanian deadlift"], ["Dumbbell Romanian deadlift", "Smith machine Romanian deadlift"], [
      ["hamstrings", "good", "Grew semimembranosus. Nordics grew semitendinosus (1 trial, 9 weeks).", "Morin 2025: 36 people, 9 weeks. Grade C."]]],
    [["Barbell hip thrust"], ["Hip thrust machine", "Smith machine hip thrust"], [
      ["glutes", "good", "Matched back squats for glute growth (1 trial, untrained).", "Plotkin 2023: 34 untrained people, 9 weeks, MRI. Part-funded by a gift from two authors' businesses. One author's company also gave the hip thrust machine, and the trial was registered after it was done. A 2026 correction added both facts. Grade C."]]],
    [["Cable straight-leg hip extension"], [], [["glutes", "good", "Grew glute max 9% against 5% for hip abduction, mostly the lower glute (1 trial).", "Attarieh 2026: 17 people, 10 weeks, MRI. Grade C."]]],
    [["Hip abduction machine"], ["Cable hip abduction"], [
      ["upper glute", "best", "Grew upper glute and glute medius more than hip extension (1 trial, 10 weeks).", "Attarieh 2026: 17 people, 10 weeks, MRI. Grade C."]]],
    [["Standing calf raise (machine)", "Standing barbell calf raise"], ["Leg press calf raise", "Smith machine calf raise", "Donkey calf raise", "Single-leg DB calf raise", "Single-leg standing calf raise (machine)", "Single-leg leg press calf raise"], [
      ["gastrocnemius", "best", "Grew gastrocnemius about 10% against 1% for seated raises (1 trial, 12 weeks).", "Kinoshita 2023: 14 people, 12 weeks, MRI. Soleus growth was similar. Grade C."]]],
    [["Seated calf raise"], ["Single-leg seated calf raise", "Seated Smith machine calf raise", "Seated dumbbell calf raise"], [
      ["soleus", "good", "Similar soleus growth to standing raises; little gastrocnemius growth (1 trial).", "Kinoshita 2023: 14 people, 12 weeks, MRI. Grade C."]]],
    [["Calf raise lengthened partials (bottom-half reps)"], [], [["gastrocnemius", "good", "Bottom-half reps grew the inner calf more than full reps (1 trial, 8 weeks).", "Kassiano 2023: 42 women, 8 weeks. Grade C."]]]
  ];
  const MW = ["upper chest", "chest", "quads", "rectus femoris", "hamstrings", "adductors", "glutes", "gastrocnemius", "front delts", "side delts", "rear delts", "lats", "upper back", "traps", "biceps", "triceps long head", "triceps", "forearms", "abs", "lower back", "neck", "hip flexors", "shins", "soleus"];
  const byName = new Map();
  for (const [names, vars, rows] of SEL) { names.forEach(n => byName.set(n.toLowerCase(), { rows, v: false })); vars.forEach(n => byName.set(n.toLowerCase(), { rows, v: true })); }
  const label = r => r[1] === "best" ? "Tested best for " + r[0] : r[1] === "good" ? "Tested good" : "No direct test";
  const and = a => a.length > 1 ? a.slice(0, -1).join(", ") + " and " + a[a.length - 1] : a[0] || "";
  // name: the catalogue name; cred: muscle credits by MUSC index (1 = main muscle)
  function selRows(name, cred) {
    const hit = byName.get(String(name || "").toLowerCase());
    if (hit) return hit.rows.map(r => ({ region: r[0], tier: r[1], label: label(r), reason: r[2], detail: r[3] + (hit.v ? " " + V : "") }));
    const main = (cred || []).map((v, i) => +v >= 1 ? MW[i] : "").filter(Boolean).slice(0, 2);
    if (!main.length) return [];
    return [{ region: main[0], tier: "none", label: "No direct test", reason: `No growth trial yet. It trains the ${and(main)} by its mechanics.`,
      detail: "A Tested label needs a training trial that measured muscle size for 6 weeks or more. Muscle activity (EMG) cannot rank exercises (Vigotsky 2022)." }];
  }
  const css = () => { if ($("frcss")) return; const s = document.createElement("style"); s.id = "frcss";
    s.textContent = `.selrow{border-top:1px solid var(--line,rgba(127,127,127,.25));padding:8px 0}.selrow:first-of-type{border-top:0}.selrow summary{list-style:none;cursor:pointer;display:flex;flex-direction:column;gap:4px}.selrow summary::-webkit-details-marker{display:none}
.selchip{align-self:flex-start;font:600 12px/1.2 Inter,sans-serif;padding:4px 8px;border-radius:999px;background:rgba(127,127,127,.16);color:var(--ink,inherit)}.selrow p{margin:6px 0 0}
.frshot{width:100%;max-width:360px;display:block;margin:0 auto;border-radius:12px}`; document.head.append(s); };
  const selCard = (name, cred) => { const rs = selRows(name, cred); if (!rs.length) return ""; css();
    return `<section class="card selcard"><div class="nutlabel">What growth trials found</div>${rs.map(r => `<details class="selrow"><summary><span class="selchip">${esc(r.label)}</span><span>${esc(r.reason)}</span></summary><p class="hint">${esc(r.detail)}</p></details>`).join("")}
      <p class="hint">Most sensible exercises grow muscle about the same, so these labels do not rank exercises. Pick the ones you like and can do well. Tap a line for the trial.</p></section>`; };

  /* ================= sheets ================= */
  const sheet = (id, title, body) => { let el = $(id); if (!el) { el = document.createElement("div"); el.id = id; el.className = "sheet"; document.body.append(el); }
    el.innerHTML = `<div class="sheethead"><button type="button" class="iconbtn" data-fr="close" aria-label="Close">✕</button><h2>${esc(title)}</h2><span></span></div><div class="sheetbody">${body}</div>`;
    requestAnimationFrame(() => el.classList.add("on")); return el; };
  const shareUrl = async (btn, title, url) => {
    try { if (navigator.share) { await navigator.share({ title, url }); return; } } catch (e) { if (e && e.name === "AbortError") return; }
    try { await navigator.clipboard.writeText(url); btn.textContent = "Link copied"; } catch (_) { prompt("Copy this link", url); } };

  /* ================= AF87 invite with a starter plan ================= */
  const clean = v => String(v ?? "").replace(/[\u0000-\u001f]/g, " ").trim();
  const okR = (v, re) => { const m = clean(v).match(re); return m && (!m[3] || +m[3] >= +m[1]) ? clean(v) : ""; };
  function inviteData() {   // the plan only: session names, exercise names, sets, reps and reps in reserve
    const s = A.planNow().map(w => [clean(w.n).slice(0, 40), w.ex.map(e => [clean(e[0]).slice(0, 60), +e[1] || 3, String(e[2]), String(e[3])])]).filter(z => z[1].length);
    return s.length ? { v: 1, s } : null;
  }
  const inviteUrl = d => location.href.split("#")[0] + "#invite=" + A.b64u(JSON.stringify(d));
  function inviteOpen() {
    const d = inviteData();
    const el = sheet("frinv", "Invite a friend", d ? `<section class="card"><p class="sub">Sends a link to Gym Nut. When your friend opens it and sets up the app, your plan is offered to them as a starter plan. They can change it or say no.</p>
      <div class="plist">${d.s.map(z => `<div class="busyrow"><b>${esc(z[0])}</b><span>${z[1].length} exercise${z[1].length > 1 ? "s" : ""}</span></div>`).join("")}</div>
      <p class="sub">The link holds your sessions, exercises, sets, reps and reps in reserve. It does not hold your name, loads, history or body data. Nobody gets a reward for inviting.</p>
      <button type="button" class="btn full" data-fr="invsend">Send the invite</button></section>`
      : `<section class="card"><p class="sub">There is no plan to send yet. Build a plan in Plan first.</p></section>`);
    el._url = d ? inviteUrl(d) : "";
  }
  // a link is someone else's text: the same limits as a shared session link (#345), and up to 6 sessions
  function inviteRead(t) {
    let d; try { d = JSON.parse(A.unb64u(t)); } catch (_) { return null; }
    if (!d || !Array.isArray(d.s)) return null;
    const list = d.s.filter(z => Array.isArray(z) && Array.isArray(z[1])).slice(0, 6).map((z, i) => ({ name: clean(z[0]).slice(0, 40) || "Day " + (i + 1), day: "",
      ex: z[1].filter(e => Array.isArray(e) && clean(e[0])).slice(0, 20).map(e => ({ name: clean(e[0]).slice(0, 60), sets: Math.min(A.REPS.length, Math.max(1, Math.round(+e[1]) || 3)), reps: okR(e[2], A.PE_REPS) || "8-12", rir: okR(e[3], A.PE_RIR) || "1-2" })) }))
      .filter(s => s.ex.length);
    return list.length ? { weeks: Array.from({ length: 9 }, (_, i) => ({ w: i + 1, deload: false, sessions: list })) } : null;
  }

  /* ================= AF93 shout-out card ================= */
  const WORDS = ["Huge lift", "New best", "Strong session", "Well earned"];
  const sh = { w: 0, name: "", lift: "" };
  const liftTxt = n => nice(n).replace(/\s*\([^)]*\d[^)]*\)/g, "").replace(/\s*\S*\d\S*/g, "").trim();   // no numbers on the card: "(30°)" and the like go
  const first = v => String(v || "").trim().split(/\s+/)[0] || "";
  async function shoutCanvas() {
    try { await document.fonts.ready; } catch (_) {}
    const W = 1080, H = 1350, c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
    const ac = A.cssCol("--orange", "#FF5A1F"), cy = A.cssCol("--cyan", "#19D3DA"), pk = A.cssCol("--pink", "#FF2E7E");
    g.fillStyle = "#0E0E0E"; g.fillRect(0, 0, W, H); g.fillStyle = ac; g.fillRect(W - 110, 0, 110, 150); g.fillStyle = cy; g.fillRect(W - 150, 120, 30, 30);
    const T = (t, x, y, font, col = "#ECE8DF") => { g.font = font; g.fillStyle = col; g.textAlign = "left"; g.fillText(t, x, y); };
    const fit = (t, x, y, px, font, col) => { let s = px; g.font = font.replace("#", s); while (g.measureText(t).width > W - 140 && s > 40) { s -= 6; g.font = font.replace("#", s); } T(t, x, y, font.replace("#", s), col); };
    T("SHOUT-OUT", 70, 110, "700 30px 'Space Mono', monospace", pk);
    if (sh.name) fit("For " + sh.name, 70, 330, 64, "600 #px Inter, sans-serif", "#9D978C");
    const w = WORDS[sh.w].toUpperCase().split(" ");
    w.forEach((p, i) => fit(p, 70, 560 + i * 190, 190, "400 #px 'Dela Gothic One', sans-serif", i ? "#ECE8DF" : ac));
    const lift = liftTxt(sh.lift);
    if (lift) { g.fillStyle = ac; g.fillRect(70, 560 + w.length * 190 - 30, 10, 60); fit(lift, 100, 560 + w.length * 190 + 16, 52, "600 #px Inter, sans-serif", "#ECE8DF"); }
    const from = first(A.shareName()); if (from) T("From " + from, 70, H - 150, "600 40px Inter, sans-serif", "#9D978C");
    g.fillStyle = ac; g.beginPath(); g.arc(84, H - 84, 14, 0, 7); g.fill(); T("GYM NUT", 110, H - 72, "700 30px 'Space Mono', monospace");
    return c;
  }
  async function shoutOpen(keep) {
    if (!keep) Object.assign(sh, { w: 0, name: "", lift: "" });
    const c = await shoutCanvas(), lifts = [...new Set(A.libList().map(e => e.name))].sort((a, b) => a.localeCompare(b));
    const el = sheet("frshout", "Send a shout-out", `<section class="card">
      <img class="frshot" alt="Shout-out card: ${esc(WORDS[sh.w])}${sh.name ? " for " + esc(sh.name) : ""}" src="${c.toDataURL("image/png")}">
      <div class="chips" data-fr-w>${WORDS.map((t, i) => `<button type="button" data-v="${i}" class="${i === sh.w ? "on" : ""}" aria-pressed="${i === sh.w}">${t}</button>`).join("")}</div>
      <div class="f wide"><label for="frName">Friend's first name<span class="u">Optional.</span></label><input id="frName" type="text" class="txt" maxlength="20" autocomplete="off" value="${esc(sh.name)}"></div>
      <div class="f wide"><label for="frLift">Exercise<span class="u">Optional.</span></label><select id="frLift"><option value="">No exercise</option>${lifts.map(n => `<option value="${esc(n)}"${n === sh.lift ? " selected" : ""}>${esc(nice(n))}</option>`).join("")}</select></div>
      <button type="button" class="btn full" data-fr="shsend">Share the picture</button>
      <p class="sub">The card is made on this phone and goes through your phone's share menu, the same as a photo. It holds no numbers, body data or gym.${A.shareName() ? "" : " Your name is left off: Private profile is on."}</p></section>`);
    return el;
  }
  async function shoutPic() {   // only the picture changes: rebuilding the sheet would eat a tap on Share and scroll to the top
    const im = document.querySelector("#frshout .frshot"); if (!im) return; const c = await shoutCanvas();
    im.src = c.toDataURL("image/png"); im.alt = "Shout-out card: " + WORDS[sh.w] + (sh.name ? " for " + sh.name : "");
    document.querySelectorAll("#frshout [data-fr-w] button").forEach((q, i) => { q.classList.toggle("on", i === sh.w); q.setAttribute("aria-pressed", i === sh.w); });
  }
  async function shoutSend() {
    const c = await shoutCanvas(), blob = await new Promise(r => c.toBlob(r, "image/png")), file = new File([blob], "gym-nut-shout-out.png", { type: "image/png" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
    const a = document.createElement("a"); a.href = c.toDataURL("image/png"); a.download = file.name; document.body.append(a); a.click(); a.remove();
  }
  const nameOk = v => first(clean(v).replace(/[^\p{L}\p{M} '-]/gu, "")).slice(0, 20);
  document.addEventListener("click", ev => {
    const b = ev.target.closest("[data-fr],[data-fr-w] button"); if (!b) return; ev.stopImmediatePropagation();
    const act = b.dataset.fr;
    if (act === "close") return b.closest(".sheet").classList.remove("on");
    if (act === "invsend") return shareUrl(b, "Gym Nut starter plan", $("frinv")._url);
    if (act === "shsend") return shoutSend();
    if (b.closest("[data-fr-w]")) { sh.w = +b.dataset.v; A.haptic("tap"); shoutPic(); }
  });
  document.addEventListener("change", ev => {
    if (ev.target.id === "frName") { sh.name = nameOk(ev.target.value); ev.target.value = sh.name; shoutPic(); }
    if (ev.target.id === "frLift") { sh.lift = ev.target.value; shoutPic(); }
  });
  return { liftTxt, selRows, selCard, inviteOpen, inviteRead, inviteData, shoutOpen, shoutCanvas, WORDS, sh };
};
