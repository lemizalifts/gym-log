/* DD2 (Kyle, 28 Dec): the ink stamp in the free space under a finished day on the phone Today. Loaded on first use (app.js: dsLoad). */
window.GN_DS_V = "1.401.15";   // set at deploy by tools/stamp.js; app.js reloads when this is newer than itself
window.GN_DS = () => {
  const KIND = {   // small line, big word, ink (light, dark), angle
    leg: ["LEGS PAID IN FULL", "DAY DONE", "#cc3a0a,#ff7a45", -7], best: ["DAY DONE", "NEW BEST", "#c4155f,#ff6aa8", 5], rest: ["DONE PROPERLY", "DAY OFF", "#0b7f85,#35c9cf", -4],
    week: ["PERFECT WEEK", "DAY DONE", "#8f6500,#f2c230", -6], day: ["DONE PROPERLY", "DAY DONE", "#cc3a0a,#ff7a45", -7] };
  // worn ink: fine grain and a few bare patches
  const INK = '<filter id="dsink" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="7" result="n"/><feColorMatrix in="n" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -7 5.3" result="m"/><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="3" result="b"/><feColorMatrix in="b" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -4.4 4.05" result="p"/><feComposite in="SourceGraphic" in2="m" operator="in" result="g"/><feComposite in="g" in2="p" operator="in"/></filter>';
  const PAW = '<ellipse cx="19" cy="60" rx="5.6" ry="17" transform="rotate(-27 19 60)"/><ellipse cx="38" cy="31" rx="5.8" ry="19" transform="rotate(-9 38 31)"/><ellipse cx="61" cy="30" rx="5.6" ry="18" transform="rotate(7 61 30)"/><ellipse cx="83" cy="55" rx="5.4" ry="16" transform="rotate(30 83 55)"/><path d="M50 62C67 59 83 76 77 93C73 103 60 98 52 101C42 105 28 110 23 97C18 81 33 65 50 62Z"/><circle cx="37" cy="121" r="7.2"/><ellipse cx="63" cy="118" rx="9.5" ry="7.2" transform="rotate(-8 63 118)"/>';
  const W = 252, H = 114, ROOM = 170;   // Kyle 31 Dec: only with lots of space (the turned stamp and its 22 px over the bar take 150)
  let line, el;
  const fit = () => {   // in the space between the last box and the bar, or not shown
    if (!line?.isConnected) return;
    const R = document.documentElement, bar = document.getElementById(R.classList.contains("exone") ? "top" : "tabs").getBoundingClientRect().top, z = parseFloat(getComputedStyle(document.body).zoom) || 1;
    const l = line.getBoundingClientRect(), end = [...line.querySelectorAll(".tnode")].pop().getBoundingClientRect().bottom, room = (bar - end - scrollY) / z;
    el.style.display = room < ROOM ? "none" : ""; el.style.top = (bar - l.top - scrollY) / z - H - (room > 200 ? 40 : 22) + "px";
  };
  const ro = new ResizeObserver(fit); addEventListener("resize", fit);
  return (at, kind, date) => {
    const [top, big, ink, rot] = KIND[kind], d = date.getDate() + " " + date.toLocaleDateString("en-GB", { month: "short" }).slice(0, 3).toUpperCase() + " " + date.getFullYear();
    line = at; line.insertAdjacentHTML("afterbegin", `<svg class="daystamp" viewBox="0 0 300 136" role="img" aria-label="${top}, ${big}, ${d}" style="position:absolute;left:22px;right:4px;margin:0 auto;width:${W}px;height:${H}px;pointer-events:none;transform:rotate(${rot}deg);color:light-dark(${ink})">${INK}<g filter="url(#dsink)" fill="none" stroke="currentColor"><rect x="4" y="4" width="292" height="128" rx="14" stroke-width="7"/><rect x="13" y="13" width="274" height="110" rx="7" stroke-width="2.5"/><g fill="currentColor" stroke="none" text-anchor="middle"><text x="150" y="36" font-family="Space Mono" font-weight="700" font-size="15" letter-spacing="1.5">${top}</text><text x="150" y="87" font-family="Dela Gothic One" font-size="56" textLength="252" lengthAdjust="spacingAndGlyphs">${big}</text><text x="136" y="113" font-family="Space Mono" font-weight="700" font-size="18" letter-spacing="1">${d}</text><g transform="translate(${144 + d.length * 6.1} 95) scale(.19)">${PAW}</g></g></g></svg>`);
    el = line.firstChild; ro.disconnect(); ro.observe(line); ro.observe(document.getElementById("tabs"), { box: "border-box" });
  };
};
