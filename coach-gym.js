/* Batch 4, coach and gym pack (Kyle's yeses on the 200-features page, built 22 Dec 2026). Loaded by app.js (cgLoad) the
   first time one of these is needed, so the start files stay inside the speed budget.
   AF26  "Why this weight?": a tap on the coach's number lists the steps coach() takes, in plain words. It only explains:
         every number shown is read from the same helpers coach() uses, and the result line is coach() itself.
         Kyle's note: "Need to make it understandable for new lifters as well and not confusing layout" -> one column,
         numbered steps, a one-line meaning for each term, the answer last in large type.
   AF20  Retest day: every 4 to 6 weeks one "as many good reps as you can" set on a main lift (Recovery Encyclopedia 13.1:
         e1RM only from sets of 1-10 reps at RIR 0-3, so the lift's rep range starts at 10 or fewer). Never in a deload
         week (7.2), on an effort-cap day (24.3 R1: one night under 6 h or low readiness), while ill (18.2), after a night
         under 6 h (23.2) or when the coach holds the load. Under 18 the test stops 1 rep short of failure: the risk in
         youth lifting is unsupervised maximal attempts (20.1). The set is marked RT<set number> in the Log flag column;
         app.js rowSets gives it 4x the weight in the e1RM blend. Opt-in: the first offer asks, and "No thanks" ends it.
   AF97  Private notes and stars per gym (Gyms tab, column H, in the person's own sheet).
   AF98  Home-gym builder: pick home kit, see which plan lifts it covers and which single buy unlocks the most.
   AF99  Plate check for 12 weeks: home plates against every barbell load from now to 12 weeks ahead.
   AF103 Entry pass: the gym's entry QR image kept on this phone only (IndexedDB "gymnut", deleted with the rest at sign-out),
         never sent anywhere. One tap shows it full screen on white. */
window.GN_CG_V = "1.404.0";   // set at deploy by tools/stamp.js; app.js reloads when this is newer than itself
window.GN_CG = A => {
  const { esc, num, settings, ls } = A;
  const S = () => settings, save = () => A.saveSettings();
  const pl = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
  const kg = v => A.fmtKg(v) + " kg", P = v => String(Math.round(v * 100) / 100);   // plates keep 2 decimals (1.25)
  if (!document.getElementById("cgcss")) { const st = document.createElement("style"); st.id = "cgcss"; st.textContent = `
#cgsheet .sheetbody>*{max-width:720px;margin-left:auto;margin-right:auto}
.cg-steps{list-style:none;margin:0;padding:0;counter-reset:cg}
.cg-steps>li{counter-increment:cg;position:relative;padding:0 0 14px 40px;margin:0}
.cg-steps>li::before{content:counter(cg);position:absolute;left:0;top:0;width:28px;height:28px;border-radius:50%;display:grid;place-items:center;font:700 15px/1 "Barlow Condensed",sans-serif;background:color-mix(in srgb,var(--orange,#FF5A1F) 18%,var(--card));color:var(--ink)}
.cg-steps>li:not(:last-child)::after{content:"";position:absolute;left:13px;top:32px;bottom:4px;border-left:2px solid var(--line)}
.cg-steps h3{font-size:16px;margin:3px 0 4px}
.cg-steps p{margin:0 0 4px;font-size:15px;line-height:1.45}
.cg-sets{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0}
.cg-sets span{border:1.5px solid var(--line);border-radius:6px;padding:3px 8px;font-size:14px;max-width:100%;box-sizing:border-box;overflow-wrap:anywhere}
.cg-ans{margin-top:4px;padding:12px 14px;border-radius:8px;background:color-mix(in srgb,var(--orange,#FF5A1F) 12%,var(--card))}
.cg-ans b{display:block;font:700 28px/1.1 "Barlow Condensed",sans-serif}
.cg-term{font-size:14px;color:var(--mut);margin:0 0 12px}
.cg-stars{display:flex;gap:4px;margin:6px 0}
.cg-stars button{all:unset;cursor:pointer;font-size:26px;line-height:1;min-width:44px;min-height:44px;display:grid;place-items:center;color:var(--mut)}
.cg-stars button.on{color:var(--orange,#FF5A1F)}
.cg-stars button:focus-visible{outline:2px solid var(--ink);border-radius:6px}
#cgsheet textarea{width:100%;box-sizing:border-box;min-height:84px;font:inherit;font-size:16px;padding:8px 10px;border:1.5px solid var(--line);border-radius:6px;background:var(--card);color:var(--ink)}
.cg-pl{display:grid;grid-template-columns:1fr auto auto auto;gap:6px 10px;align-items:center;margin:6px 0}
.cg-pl .n{min-width:2ch;text-align:center;font-weight:700}
.cg-pl button{min-width:44px;min-height:44px}
.cg-list{margin:4px 0 8px;padding-left:20px}
.cg-list li{margin:2px 0;overflow-wrap:anywhere}
.cg-row{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}
#cgpass{position:fixed;inset:0;z-index:60;background:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:16px;box-sizing:border-box}
#cgpass img{width:100%;height:auto;max-height:calc(100% - 110px);object-fit:contain;image-rendering:pixelated}
#cgpass p{color:#111;margin:0;font-size:16px}
#cgpass button{min-height:48px;padding:0 22px;border-radius:8px;border:2px solid #111;background:#fff;color:#111;font-size:17px;font-weight:700}
`; document.head.append(st); }

  function sheet(title, html) {
    let el = document.getElementById("cgsheet"); if (!el) { el = document.createElement("div"); el.id = "cgsheet"; el.className = "sheet"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); document.body.append(el); }
    const b = el.querySelector(".sheetbody"), top = b && el.dataset.t === title ? b.scrollTop : 0;
    el.dataset.t = title;
    el.innerHTML = `<div class="sheethead"><button type="button" class="iconbtn" data-cg="close" aria-label="Close">✕</button><h2>${esc(title)}</h2><span></span></div><div class="sheetbody">${html}</div>`;
    el.setAttribute("aria-label", title);
    el.querySelector(".sheetbody").scrollTop = top;
    requestAnimationFrame(() => el.classList.add("on"));
  }
  const close = () => document.getElementById("cgsheet")?.classList.remove("on");

  const setTxt = (p, z, t) => { const w = A.num(z.load) ?? A.num(p.load), q = z.rir === "" ? null : +z.rir;
    return `${esc(A.fmtL(A.mk(p), w))} × ${esc(z.reps)}${q == null ? ` · RIR not logged (counted as ${A.fmtRir(t)})` : ` · ${q >= 4 ? "4 or more" : q} left`}`; };
  const wk = y => y.arch ? `Block ${y.arch}, week ${y.bw}` : y.week === 0 ? "Intro week" : "Week " + y.week;
  function trace(x) {
    const co = A.coach(x), [lo, hi] = A.range(x.reps), t = A.rirT(x.rir), u = A.mk(x), L = v => esc(A.fmtL(u, v)), steps = [];
    let fin = co, today = "";
    // the card's own changes for today (app.js card(): R3 first-set rule and R12 back after a gap)
    const own = x.r3cut && A.r3Mode(x.week, x.day).some(e => e.r === x.r) ? A.r3Of(x) : null;
    if (!co.none && own) { fin = { ...co, load: A.r3Load(x, own.w), reps: co.reps || lo }; today = "Your first set today came in under your recent sessions, so the rest of today's sets go about 5 to 10% lighter."; }
    else if (!co.none && x.r3cut && !A.loggedSets(x) && co.load != null) { fin = { ...co, load: A.r3Load(x, co.load) }; today = "An earlier first set today came in under your recent sessions, so this exercise starts about 5 to 10% lighter."; }
    else if (!co.none && x.gap && !(co.back && !co.back.now) && !A.loggedSets(x) && co.load != null) { fin = { ...co, load: A.gapLoad(x, co.load, x.gap) }; today = `You last trained this muscle ${x.gap} days ago, so today starts about ${x.gap >= 28 ? 25 : 10}% lighter while your body gets used to it again.`; }
    if (co.back && !today) today = `You were away from this muscle for ${co.back.days} days. The first session back uses half of your last weight, and then the coach adds at most about 10% a week until you are back at ${L(co.back.last)}. Your old best stays in your history.`;
    const terms = `<p class="cg-term"><b>RIR</b> means reps in reserve: how many more clean reps you could have done when you stopped. RIR 2 means you stopped 2 reps before you could not do another.</p>`;
    const p = A.prevDone(x);
    if (co.none || !p) {
      steps.push(["No earlier session to work from", `The coach has no earlier session of this exercise with a weight, so it cannot pick a number yet.`]);
      steps.push(["What to do today", `Pick a weight you can lift for ${lo} to ${hi} reps and stop with about ${A.fmtRir(t)} reps left. Next time the coach starts from what you log today.`]);
      return terms + `<ol class="cg-steps">${steps.map(li).join("")}</ol><div class="cg-ans"><span>Today</span><b>${lo}–${hi} reps · RIR ${A.fmtRir(t)}</b></div>`;
    }
    const done = p.s.filter(z => z.reps !== "" && !z.v);
    steps.push(["What you did last time", `<p>${esc(wk(p))}, ${esc(A.sessDate(p))}:</p><div class="cg-sets">${done.map((z, k) => `<span>Set ${k + 1}: ${setTxt(p, z, t)}</span>`).join("")}</div><p>The plan asks for ${lo === hi ? lo : lo + " to " + hi} reps with about ${A.fmtRir(t)} left.</p>`]);
    // co.tr: the coach's own numbers. It is there only when the answer came from this path; every other answer carries its whole reason in co.why
    const tr = co.tr; if (tr) {
      const { hist, cap, grow, off } = tr, K = A.assistK(x), b = A.rirBias();
      steps.push(["Your strength from each session", `<p>For every set the coach works out one strength number: weight × (1 + (reps + reps left) ÷ 30). Later sets count about 2.5% more each, because you were already tired.${hist.some(h => h.y.s.some(z => z.met)) ? " A set at the low end of the planned reps left met the plan, so it counts as the middle of that range." : ""} The best set is that session's number. It is close to the most you could lift once.${K ? " On an assisted machine more help means less work, so the coach uses your bodyweight minus the help." : ""}</p><div class="cg-sets">${hist.map(h => `<span>${esc(wk(h.y))}: ${K ? A.fmtKg(h.cap) : A.lbv(u) ? L(h.cap) : A.fmtKg(h.cap) + " kg"}</span>`).join("")}</div>${b.n && Math.abs(b.bias) >= 0.1 ? `<p>Your sets to failure show you tend to have about ${A.fmtKg(Math.abs(b.bias))} ${b.bias > 0 ? "more" : "fewer"} reps left than you log when you log 3 or more, so the coach corrects for that.</p>` : ""}`]);
      const twoLow = hist[2] && hist[0].cap < hist[1].cap * 0.97 && hist[1].cap < hist[2].cap * 0.97;
      steps.push(["Comparing your last sessions", co.same ? `On ${esc(A.sessDate(co.same))} you did at least the work of today. No session after that was clearly worse for its place, so today asks no less than you did then.` : x._late ? `Last time you did more sets for this muscle first than on ${esc(A.sessDate(x._late))}. That makes this lift harder, so the coach starts from ${esc(A.sessDate(x._late))}.` : off ? `Your last session was more than 3% under the one before. One low session is usually an off day, so the coach uses the session before it, minus 1.5%.`
        : twoLow ? `Your last two sessions were each more than 3% under the one before, so the coach takes the lower number as your level now.`
        : hist.length > 1 ? `Your last session was not an off day, so its number is your level now.` : `This is your only earlier session, so its number is your level now.`]);
      const st = A.stepFor(x, A.num(p.load)), top = A.topOf(x);
      steps.push(["Finding today's weight", `<p>The coach adds ${+((grow - 1) * 100).toFixed(2)}% for normal progress${(f => f(cap) === f(cap * grow) ? "" : ` (${f(cap)} to ${f(cap * grow)})`)(A.lbv(u) ? L : A.fmtKg)}. It is less for lifters with more training years, and less when your last session was under a week ago. Then it tries weights in steps of ${L(st)}, the smallest jump on this ${A.machOf(u).bar != null ? "bar" : "machine or weight"}, until the reps you could do with ${A.fmtRir(t)} left land in your range of ${lo} to ${hi}.${A.lbStack(x) ? " This stack is marked in pounds, so the weight lands on a real kilogram label of the stack." : ""}${top != null ? ` Your heaviest setting is ${L(top)}.` : ""} ${tr.cut ? `In one session the weight goes up by at most 10%, or by one step where the step is bigger, so today it stops at ${L(co.load)}.` : `At ${L(co.load)} you should get about ${co.asks || co.reps} reps with ${A.fmtRir(co.t)} left.${co.asks ? ` One step is worth at most about 2 more reps than last time, also when the weight goes up, so the coach asks for ${co.reps}${co.reps === lo ? ", the low end of your range" : ""}.` : ""}`}</p>`]);
    }
    if (co.order) steps.push(["The place in your session", `Hard sets for the same muscle make the next exercise weaker. In studies that was about 1% for each set. The coach takes 6% off at most. A set where the muscle only helps counts as half. Today this exercise comes after about ${+co.order.n.toFixed(1)} of those sets: ${+(co.order.all * 100).toFixed(1)}% less. In the session the coach starts from it was ${+(co.order.was * 100).toFixed(1)}% less, so the numbers above are changed to today's place. Exercises for other muscles do not count.`]);
    const sr = A.setReps(x, fin).slice(0, x.sets || 1);
    if (new Set(sr).size > 1) steps.push(["Later sets", `Your targets are ${sr.join(", ")} reps. The first set is ${sr[0]}. Later sets get fewer reps at the same weight, because you are already tired.`]);
    steps.push(["Rule used", ruleTxt(co, x)]);
    if (today) steps.push(["Change for today", today]);
    return out();
    function out() { return terms + `<ol class="cg-steps">${steps.map(li).join("")}</ol><div class="cg-ans" data-cgans><span>Today</span><b>${L(fin.load)} × ${A.repsTxt(A.setReps(x, fin).slice(0, x.sets || 1))} · RIR ${A.fmtRir(fin.t)}</b></div><p class="sub">The coach uses only what you logged. It is training information, not medical advice.</p>`; }
  }
  const li = ([h, p]) => `<li><h3>${esc(h)}</h3>${/^</.test(p) ? p : `<p>${p}</p>`}</li>`;
  function ruleTxt(co, x) {
    const w = String(co.why || ""), m = w.match(/[+−-]([\d.]+)/), by = () => esc(A.lbv(A.mk(x)) ? m[1] + " lb" : A.fmtL(A.mk(x), +m[1])), own = esc(w.replace(/ · Stalled .*$/, "")) + ".";   // own: the coach's line as it stands, for a rule with no longer text here
    const st = co.stalled ? " Your number has not moved for 3 weeks, so the coach also suggests a swap to a similar exercise or a new rep range." : "";
    if (co.top && !/^Heaviest/.test(w)) return `The heaviest setting of this machine is ${esc(A.fmtL(A.mk(x), co.load))}, so the weight stops there. ` + own;
    if (co.same || x._late || co.held) return own + st;
    if (/^Deload · same/.test(w)) return "Deload week: an easier week so your body can recover. The coach keeps your heaviest weight from last time and asks you to stop 3 to 4 reps before failure, with no extra sets.";
    if (/^Pain last time · hold/.test(w)) return "You logged pain of 4 or more out of 10 last time, so the coach keeps the same weight. You can also use the first alternative exercise.";
    if (/gave out/.test(w)) return "Last time your form or range of motion gave out, so the weight does not go up until every rep is full and clean.";
    if (/off day/.test(w)) return "Last time looks like an off day, so the coach keeps the same weight instead of lowering it.";
    if (co.r6) return "The coach keeps last time's weight this week: " + esc(w.replace(/^Hold the load · /, "")) + ".";
    if (co.top) return "The machine is at its heaviest setting, so the coach adds reps instead of weight, up to 30. After that it slows the reps, then moves to one side at a time, then to a harder version.";
    if (/ help · /.test(w)) return (/^↑/.test(w) ? "You had more reps left than the plan asked for, so you get less help" : "Last time was harder than planned, so you get more help") + (m ? ` (${esc(m[1])})` : "") + "." + st;
    if (/^↑ \+[\d.]+ reps? · same load/.test(w)) return "Last time fit the plan but a heavier weight would not fit your rep range yet, so you keep the weight and aim for more reps." + st;
    if (/^↑.*in the tank$/.test(w.replace(/ · Stalled .*$/, ""))) return `You had more reps left than the plan asked for, so the weight goes up${m ? " by " + by() : ""}.` + st;
    if (/^↓.*too heavy/.test(w)) return `Last time was harder than the plan asked for, so the weight comes down${m ? " by " + by() : ""}.` + st;
    if (!/^Hold · match/.test(w)) return own + st;
    return "Last time matched the plan, so the coach asks you to match it again." + st;
  }

  const rtOf = y => +((String(y.flag || "").match(/\bRT(\d+)\b/) || [])[1]) || 0;
  const rtSkip = () => ls.get("gl.cgrtskip", {});
  function rtOk(x, co) {
    if (A.old70()) return false;   // Rulebook OL10: no max test from 70
    if (x.week < 4 || A.isDlRow(x) || x.capped || x.gap || x.r3cut || x.lpd || co.none || co.load == null || co.back || co.r6 || co.top || co.order || /^(Pain|Hold|No reps)/.test(String(co.why || ""))) return false;
    if (A.illState(x.week, x.day)) return false;
    const i = A.dailyIndexFor(A.today0()), h = i >= 0 ? A.nightH(i) : null; if (h != null && h < 6) return false;   // 23.2: not after a night under 6 h
    if (!A.exInfo(x).compound || A.eqOf(x.plain) === "bw" || A.isAssist(A.mk(x)) || A.tagsOf(A.mk(x)).includes("band") || A.range(x.reps)[0] > 10) return false;
    const ss = A.sessionsOf(x); if (ss.length < 3 || A.isDlRow(ss[0])) return false;   // the first session after a deload repeats the load
    if (ss.some(y => !y.arch && rtOf(y) && x.week - y.week < 4)) return false;   // every 4 to 6 weeks: the offer comes back from week 4 after the last test
    return ss.some(y => y.arch || x.week - y.week >= 4);
  }
  // one test per session: the first main lift of the day that is due
  function rtPick(x) {
    const k = x.week + "|" + x.day, sk = rtSkip()[k] || [];
    return A.dayRows(x.week, x.day).find(y => !sk.includes(y.plain) && (() => { try { return rtOk(y, A.coach(y)); } catch (e) { return false; } })()) || null;
  }
  const teen = () => A.noFail();   // under 18, from 60 and new lifters (Rulebook L7, OL5)
  const how = () => teen() ? "do as many clean reps as you can, and stop when you have 1 good rep left (log RIR 1)" : "do as many clean reps as you can, and stop when the next rep would not be clean (log RIR 0)";
  function rt(x, co) {
    if (S().cgRT === false || S().hold) return "";   // Hold progress (W8): no test sets
    const k = rtOf(x);
    if (k) { const z = x.s[k - 1]; return `<div class="wu cg-rt"><b>Retest</b> ${z && z.reps !== "" ? `Set ${k} is saved as your test set. Your estimated max for this lift now leans on it.` : `Set ${k} is your test set: ${how()}. It resets your estimated max for this lift.`} <button type="button" class="linkbtn" data-cg="rtundo">${z && z.reps !== "" ? "Not a test" : "Undo"}</button></div>`; }
    if (A.loggedSets(x) >= x.sets || rtPick(x) !== x) return "";
    const n = x.sets, line = `Make your last set (set ${n}) a retest at ${esc(A.fmtL(A.mk(x), co.load))}: ${how()}. Every 4 to 6 weeks this resets your estimated max for this lift.`;
    if (S().cgRT == null) return `<div class="wu cg-rt"><b>Retest day</b> New: ${line} <span class="cg-row"><button type="button" class="btn alt" data-cg="rton">Turn on and test today</button><button type="button" class="linkbtn" data-cg="rtno">No thanks</button></span></div>`;
    return `<div class="wu cg-rt"><b>Retest day</b> ${line} <span class="cg-row"><button type="button" class="btn alt" data-cg="rtyes">Do the test</button><button type="button" class="linkbtn" data-cg="rtskip">Not today</button></span></div>`;
  }
  async function rtFlag(x, on) {
    const f = String(x.flag || "").split(/\s+/).filter(t => t && !/^RT\d+$/.test(t));
    if (on) f.push("RT" + x.sets);
    x.flag = f.join(" "); A.render(); await A.writeLog(x, "flags");
  }

  const passKey = id => "cgpass:" + id;
  const passHas = id => !!ls.get("gl.cgpass", {})[id];
  const idb = (mode, fn) => A.bigDb().then(db => new Promise((ok, no) => { const tx = db.transaction("kv", mode), r = fn(tx.objectStore("kv")); tx.oncomplete = () => ok(r && r.result); tx.onerror = () => no(tx.error); }));
  function shrink(file) {   // the QR at most 900 px on its long side, kept sharp (no smoothing), as PNG
    return new Promise((ok, no) => { const url = URL.createObjectURL(file), im = new Image();
      im.onload = () => { const s = Math.min(1, 900 / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
        const g = c.getContext("2d"); g.imageSmoothingEnabled = s < 1; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url); c.toBlob(b => b ? ok(b) : no(new Error("png")), "image/png"); };
      im.onerror = () => { URL.revokeObjectURL(url); no(new Error("img")); }; im.src = url; });
  }
  const pracPass = () => A.PRACTICE && (A.quickMsg("Practice is on: your real entry pass does not change."), true);   // the picture is outside the practice copy
  async function passSave(id, file) {
    if (pracPass()) return;
    try { const b = await shrink(file); await idb("readwrite", st => st.put(b, passKey(id))); const m = ls.get("gl.cgpass", {}); m[id] = 1; ls.set("gl.cgpass", m); A.quickMsg("Entry pass saved on this phone.", true); }
    catch (e) { A.quickMsg("That image could not be read. Try a screenshot of the pass (PNG or JPG)."); }
    me(); A.render();
  }
  async function passDel(id, quiet) { if (quiet ? A.PRACTICE : pracPass()) return; try { await idb("readwrite", st => st.delete(passKey(id))); } catch (e) {} const m = ls.get("gl.cgpass", {}); delete m[id]; ls.set("gl.cgpass", m); if (!quiet) { me(); A.render(); } else if (!document.activeElement?.matches("input,textarea,select")) me(); }
  let wake = null;
  async function passShow(id) {
    let b = null; try { b = await idb("readonly", st => st.get(passKey(id))); } catch (e) {}
    if (!b) { const m = ls.get("gl.cgpass", {}); delete m[id]; ls.set("gl.cgpass", m); A.quickMsg("No entry pass is saved on this phone for this gym. Add it in Me › Gyms › Gym and coach tools."); A.render(); return; }
    const g = A.gymBy(id), url = URL.createObjectURL(b), el = document.createElement("div"); el.id = "cgpass"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Entry pass");
    el.innerHTML = `<img src="${url}" alt="Entry pass for ${esc(g ? g.name : "your gym")}"><p>Turn your screen brightness up if the scanner does not read it.</p><button type="button" data-cgx>Close</button>`;
    document.body.append(el); el.querySelector("button").focus();
    try { wake = await navigator.wakeLock?.request("screen"); } catch (e) {}
    try { await el.requestFullscreen?.(); } catch (e) {}
    const end = () => { URL.revokeObjectURL(url); el.remove(); try { wake?.release(); } catch (e) {} wake = null; if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); document.removeEventListener("keydown", esc1); removeEventListener("hashchange", end); };
    const esc1 = e => { if (e.key === "Escape") end(); };
    el.addEventListener("click", e => { if (e.target.closest("[data-cgx]") || e.target === el) end(); }); document.addEventListener("keydown", esc1); addEventListener("hashchange", end);
  }

  const KIT = [["bar", "Barbell and plates"], ["rack", "Squat rack"], ["bench", "Bench"], ["db", "Dumbbells"], ["pull", "Pull-up bar"], ["dip", "Dip bars"], ["cable", "Cable machine"], ["smith", "Smith machine"], ["band", "Bands"]];
  const kitName = k => k.startsWith("m:") ? k.slice(2) + " machine" : (KIT.find(v => v[0] === k) || [, k])[1];
  const H = () => S().cgHome || {};
  const setH = o => { S().cgHome = Object.assign({}, H(), o); save(); me(); };
  function needs(n) {
    const e = A.eqOf(n), s = n.toLowerCase(), out = [], t = A.tagsOf(n);
    if (t.includes("band")) out.push("band");
    if (e === "bar") { out.push("bar"); if (/squat|overhead press|military|bench press|\bpress\b/.test(s) && !/floor|push press|landmine/.test(s)) out.push("rack"); if (/bench|incline|decline|hip thrust|seated/.test(s) && !/floor/.test(s)) out.push("bench"); }
    else if (e === "db") { out.push("db"); if (/bench|incline|decline|seated|chest.supported|fly|pullover|press|row/.test(s) && !/standing|floor|single.arm row|one.arm row|upright/.test(s)) out.push("bench"); }
    else if (e === "cable") out.push("cable");
    else if (e === "machine") out.push(/smith/.test(s) || t.includes("smith") ? "smith" : "m:" + n.split(" - ")[0].replace(/\s*\(.*?\)/g, "").replace(/\s*machine\b/i, "").trim());
    else if (e === "bw") { if (/pull-up|chin-up|hanging|toes to bar/.test(s)) out.push("pull"); if (/\bdip/.test(s)) out.push("dip"); }
    return [...new Set(out)];
  }
  function planLifts() {
    const p = A.planFor(A.today0()), rs = A.rows.filter(y => !y.arch && y.week >= 1), w = p && rs.some(y => y.week === p.week) ? p.week : Math.max(0, ...rs.map(y => y.week));
    return [...new Set(rs.filter(y => y.week === w).map(y => y.plain))];
  }
  function homeKit() {
    const have = new Set(H().kit || []), lifts = planLifts().map(n => ({ n, need: needs(n) })), can = lifts.filter(l => l.need.every(k => have.has(k))), miss = lifts.filter(l => !can.includes(l));
    const buys = {}; miss.forEach(l => { const m = l.need.filter(k => !have.has(k)); if (m.length === 1) (buys[m[0]] = buys[m[0]] || []).push(l.n); });
    const rank = Object.entries(buys).sort((a, b) => b[1].length - a[1].length || kitName(a[0]).localeCompare(kitName(b[0])));
    const chips = KIT.map(([k, l]) => `<button type="button" data-cg="kit" data-v="${k}" class="${have.has(k) ? "on" : ""}" aria-pressed="${have.has(k)}">${esc(l)}</button>`).join("");
    const nm = n => esc(A.nice(n));
    return `<section class="card" id="cg-home"><div class="nutlabel">Home gym</div><h2>What can you do at home?</h2><p class="sub">Tap the kit you have at home. The app checks it against the ${pl(lifts.length, "exercise")} in your plan this week.</p><div class="chips sm">${chips}</div>
      ${!lifts.length ? `<p>Your plan has no exercises yet.</p>` : `<p><b>You can do ${can.length} of ${lifts.length}</b> plan exercises at home.</p>
      ${rank.length ? `<p><b>Best next buy:</b> ${esc(kitName(rank[0][0]))} adds ${pl(rank[0][1].length, "exercise")}: ${rank[0][1].slice(0, 5).map(nm).join(", ")}${rank[0][1].length > 5 ? ` and ${rank[0][1].length - 5} more` : ""}.</p>${rank.length > 1 ? `<p class="sub">Next after that: ${rank.slice(1, 4).map(([k, v]) => `${esc(kitName(k))} (${v.length})`).join(", ")}.</p>` : ""}` : miss.length ? `<p>No single item unlocks another exercise. The ones left each need two or more items.</p>` : ""}
      ${can.length ? `<details><summary>You can do (${can.length})</summary><ul class="cg-list">${can.map(l => `<li>${nm(l.n)}</li>`).join("")}</ul></details>` : ""}
      ${miss.length ? `<details><summary>You cannot do yet (${miss.length})</summary><ul class="cg-list">${miss.map(l => `<li>${nm(l.n)}: needs ${l.need.filter(k => !have.has(k)).map(k => esc(kitName(k).toLowerCase())).join(" and ")}</li>`).join("")}</ul></details>` : ""}`}</section>`;
  }

  const SZ = [25, 20, 15, 10, 5, 2.5, 1.25];
  const RATE = 0.005;   // the app's own ceiling for a weekly gain (plForecast in app.js: +0.5% of the estimated max a week)
  // fewest plates to buy for one side, then fewest plates on the bar; units of 0.25 kg
  function solve(side, have) {
    const r0 = Math.round(side * 4); if (r0 < 0 || r0 % 5) return null;
    const U = SZ.map(v => Math.round(v * 4)), memo = new Map();
    const f = (i, r) => { if (r === 0) return { buy: 0, n: 0, c: [] }; if (i >= U.length) return null; const key = i * 10000 + r; if (memo.has(key)) return memo.get(key); let best = null;
      for (let c = Math.floor(r / U[i]); c >= 0; c--) { const s = f(i + 1, r - c * U[i]); if (!s) continue; const b = s.buy + Math.max(0, c - (have[SZ[i]] || 0)), n = s.n + c;
        if (!best || b < best.buy || (b === best.buy && n < best.n)) best = { buy: b, n, c: [[SZ[i], c], ...s.c] }; }
      memo.set(key, best); return best; };
    return f(0, r0);
  }
  function plateCheck() {
    const h = H(), have = h.plates || {}, bar = num(h.bar) || 20, lifts = planLifts().filter(n => A.eqOf(n) === "bar");
    const rowsTxt = [], need = {}, cw = (A.planFor(A.today0()) || {}).week || 0; let checked = 0;
    for (const n of lifts) {
      const next = A.rows.filter(y => y.plain === n && !y.arch && y.week >= cw && !A.loggedSets(y)).sort((a, b) => a.week - b.week)[0];   // the next session of this lift
      let L0 = null; try { const c = next && A.coach(next); if (c && !c.none) L0 = c.load; } catch (e) {}
      if (L0 == null) { const p = A.rows.filter(y => y.plain === n && A.loggedSets(y) && A.num(y.load) != null).pop(); L0 = p ? A.num(p.load) : null; }
      if (L0 == null) { rowsTxt.push(`<li>${esc(A.nice(n))}: no weight logged yet, so it is left out.</li>`); continue; }
      const L12 = Math.ceil(L0 * (1 + RATE * 12) / 2.5) * 2.5, loads = []; for (let v = L0; v <= L12 + 1e-6; v = Math.round((v + 2.5) * 100) / 100) loads.push(v);
      let bad = 0; checked++;
      for (const v of loads) { if (v < bar) continue; const s = solve((v - bar) / 2, have); if (!s) continue; if (s.buy) bad++; s.c.forEach(([p, c]) => { const b = Math.max(0, c - (have[p] || 0)); if (b > (need[p] || 0)) need[p] = b; }); }
      rowsTxt.push(`<li>${esc(A.nice(n))}: ${kg(L0)} now, up to about ${kg(L12)} in 12 weeks. ${bad ? `${pl(bad, "load")} of ${loads.length} need${bad === 1 ? "s" : ""} more plates.` : "Every load fits your plates."}</li>`);
    }
    const buy = SZ.filter(p => need[p]);
    const pr = SZ.map(p => `<span>${P(p)} kg</span><button type="button" class="btn alt sm" data-cg="pl-" data-v="${p}" aria-label="One pair fewer of ${P(p)} kg">−</button><span class="n" aria-label="${have[p] || 0} pairs of ${P(p)} kg">${have[p] || 0}</span><button type="button" class="btn alt sm" data-cg="pl+" data-v="${p}" aria-label="One pair more of ${P(p)} kg">+</button>`).join("");
    return `<section class="card" id="cg-plates"><div class="nutlabel">Plates</div><h2>Plates for the next 12 weeks</h2>
      ${!(h.kit || []).includes("bar") ? `<p>Tap Barbell and plates under Home gym first.</p>` : `<p class="sub">Count your home plates in pairs (one for each side). The check uses your coach's weight now and a gain of up to 0.5% a week, the app's own ceiling.</p>
      <div class="cg-pl">${pr}</div>
      <div class="f wide"><label for="cgBar">Bar weight, kg</label><input id="cgBar" inputmode="decimal" class="txt" data-cgbar value="${esc(String(h.bar ?? 20))}"></div>
      ${!lifts.length ? `<p>Your plan has no barbell exercises this week.</p>` : `<ul class="cg-list">${rowsTxt.join("")}</ul>
      ${buy.length ? `<p><b>To load every weight, add:</b> ${buy.map(p => `${pl(need[p], "pair")} of ${P(p)} kg`).join(", ")}.</p>` : checked ? `<p><b>Your plates cover every barbell load in the next 12 weeks.</b></p>` : ""}`}`}</section>`;
  }

  function gymCards() {
    if (!A.gyms().length) return `<section class="card"><div class="nutlabel">Your gyms</div><p>No gym yet. Add one in Me › Gyms, then come back to add notes, stars and an entry pass.</p></section>`;
    return A.gyms().map(g => { const nt = g.nt || {}, s = nt.s || 0;
      return `<section class="card cg-gym" data-id="${esc(g.id)}"><div class="nutlabel">Gym</div><h2>${esc(g.name)}</h2>
        <div class="cg-stars" role="group" aria-label="Your stars for ${esc(g.name)}">${[1, 2, 3, 4, 5].map(k => `<button type="button" data-cg="star" data-id="${esc(g.id)}" data-v="${k}" class="${k <= s ? "on" : ""}" aria-pressed="${k <= s}" aria-label="${pl(k, "star")}">★</button>`).join("")}</div>
        <label for="cgn-${esc(g.id)}" class="sub">Private notes: kit, plates, how busy, best times. They stay in your own sheet.</label>
        <textarea id="cgn-${esc(g.id)}" maxlength="500" data-cgnote="${esc(g.id)}" placeholder="e.g. Two racks, no 25 kg plates, quiet before 7">${esc(nt.n || "")}</textarea>
        <div class="nutlabel" style="margin-top:12px">Entry pass</div>
        ${passHas(g.id) ? `<p class="sub">Saved on this phone only. One tap on Entry pass at the top of Train shows it.</p><div class="cg-row"><button type="button" class="btn" data-cg="pass" data-id="${esc(g.id)}">Show entry pass</button><button type="button" class="linkbtn" data-cg="passdel" data-id="${esc(g.id)}">Remove</button></div>`
          : `<p class="sub">Add a screenshot of the gym's entry QR code. It stays on this phone and is never sent to your sheet or anywhere else.</p><button type="button" class="btn alt" data-cg="passadd" data-id="${esc(g.id)}">Add entry pass</button><input type="file" accept="image/*" id="cgf-${esc(g.id)}" data-cgpass="${esc(g.id)}" hidden>`}</section>`; }).join("");
  }
  function rtCard() {
    if (A.old70()) return "";
    const v = S().cgRT;
    return `<section class="card" id="cg-rt"><div class="nutlabel">Coach</div><h2>Retest day</h2><p>Every 4 to 6 weeks the coach can make the last set of one main lift a test: as many clean reps as you can${teen() ? ", stopping with 1 good rep left" : ""}. That set resets the lift's estimated max. Never in a deload week, after a short night or while you feel ill.</p>
      <div class="chips sm"><button type="button" data-cg="rtset" data-v="1" class="${v === true ? "on" : ""}" aria-pressed="${v === true}">On</button><button type="button" data-cg="rtset" data-v="0" class="${v === false ? "on" : ""}" aria-pressed="${v === false}">Off</button></div></section>`;
  }
  function me(open) {   // redraws the tools sheet only while it is the one showing, unless it is being opened
    const el = document.getElementById("cgsheet");
    if (!open && !(el && el.classList.contains("on") && el.dataset.t === "Gym and coach tools")) return;
    sheet("Gym and coach tools", gymCards() + homeKit() + plateCheck() + rtCard());
  }

  document.addEventListener("change", ev => {
    const t = ev.target;
    if (t.dataset.cgnote) { const g = A.gymBy(t.dataset.cgnote); if (!g) return; g.nt = Object.assign({}, g.nt, { n: t.value.trim().slice(0, 500) }); save(); A.gymSyncSoon(); A.quickMsg("Note saved.", true); }
    else if (t.dataset.cgpass && t.files && t.files[0]) passSave(t.dataset.cgpass, t.files[0]);
    else if (t.dataset.cgbar != null) { const v = num(String(t.value).replace(",", ".")); setH({ bar: v > 0 && v <= 50 ? v : 20 }); }
  });

  function click(b) {
    const a = b.dataset.cg, c = b.closest(".card[data-i]"), x = c ? A.rows[+c.dataset.i] : null;
    if (a === "close") return close();
    if (a === "why" && x) return sheet("Why this weight?", `<section class="card"><div class="nutlabel">${esc(A.nice(x.plain))}</div>${trace(x)}</section>`);
    if (a === "me") return me(true);
    if (a === "pass") return passShow(b.dataset.id);
    if (a === "passdel") return passDel(b.dataset.id);
    if (a === "passadd") return document.getElementById("cgf-" + b.dataset.id)?.click();
    if (a === "star") { const g = A.gymBy(b.dataset.id); if (!g) return; const v = +b.dataset.v, s = (g.nt || {}).s === v ? 0 : v; g.nt = Object.assign({}, g.nt, { s }); save(); A.gymSyncSoon(); return me(); }
    if (a === "kit") { const k = new Set(H().kit || []); k.has(b.dataset.v) ? k.delete(b.dataset.v) : k.add(b.dataset.v); return setH({ kit: [...k] }); }
    if (a === "pl+" || a === "pl-") { const p = Object.assign({}, H().plates), v = b.dataset.v; p[v] = Math.max(0, Math.min(20, (p[v] || 0) + (a === "pl+" ? 1 : -1))); return setH({ plates: p }); }
    if (a === "rtset") { S().cgRT = b.dataset.v === "1"; save(); me(); return A.render(); }
    if (!x) return;
    if (a === "rton") { S().cgRT = true; save(); return rtFlag(x, true); }
    if (a === "rtno") { S().cgRT = false; save(); A.quickMsg("Retest day is off. You can turn it on in Me › Gyms › Gym and coach tools.", true); return A.render(); }
    if (a === "rtyes") return rtFlag(x, true);
    if (a === "rtundo") return rtFlag(x, false);
    if (a === "rtskip") { const m = rtSkip(), k = x.week + "|" + x.day; m[k] = [...(m[k] || []), x.plain]; ls.set("gl.cgrtskip", m); return A.render(); }
  }
  return { click, rt, trace, needs, solve, rtOk, passDel };
};
