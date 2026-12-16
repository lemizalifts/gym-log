/* Gym Nut mascot player. Short clips of the squirrel, each one starts and ends on the same pose, so they can play in
   any order: the idle clip loops and now and then a move is picked by chance.
   A clip file holds the colour picture on top and its see-through mask below; a small WebGL shader joins the two, so
   he sits on any background, light or dark. With "reduce motion", or with no WebGL, he is a still picture.
   GNMascot.mount(el, { still }) puts him in el and returns stop(). The clips load only when he is first shown. */
"use strict";
window.GNMascot = (() => {
  const DIR = "mascot/", IDLE = "idle", MOVES = ["look-around", "blink-and-settle", "small-surprise", "big-take", "toss-wave-catch", "turn-away-and-peek"];
  const blobs = {};   // clip name -> blob URL (kept, so a second show needs no download)
  const still = el => { el.innerHTML = `<img src="${DIR}home.png" alt="" width="150" height="120">`; return () => { el.innerHTML = ""; }; };
  const get = n => blobs[n] || (blobs[n] = fetch(DIR + n + ".mp4").then(r => { if (!r.ok) throw new Error(n); return r.blob(); }).then(b => URL.createObjectURL(b)));
  function mount(el, opt = {}) {
    const stopStill = still(el);   // the still shows at once; the clips replace it when they are ready
    if (opt.still) return stopStill;
    const cv = document.createElement("canvas"); cv.width = 600; cv.height = 480;
    const gl = cv.getContext("webgl", { premultipliedAlpha: true, alpha: true }); if (!gl) return stopStill;
    let on = true, raf = 0, cur = null, pending = null, last = null, lastMove = null; const vids = {}, st = { clip: null, frames: 0, log: [] }; el.__mascot = st;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }, pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, "attribute vec2 p;varying vec2 u;void main(){u=p*.5+.5;gl_Position=vec4(p,0.,1.);}"));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, "precision mediump float;varying vec2 u;uniform sampler2D t;void main(){vec2 q=vec2(u.x,1.-u.y);vec3 c=texture2D(t,vec2(q.x,q.y*.5)).rgb;float a=texture2D(t,vec2(q.x,.5+q.y*.5)).g;gl_FragColor=vec4(c*a,a);}"));
    gl.linkProgram(pr); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    ["MIN_FILTER", "MAG_FILTER"].forEach(k => gl.texParameteri(gl.TEXTURE_2D, gl["TEXTURE_" + k], gl.LINEAR));
    ["WRAP_S", "WRAP_T"].forEach(k => gl.texParameteri(gl.TEXTURE_2D, gl["TEXTURE_" + k], gl.CLAMP_TO_EDGE));
    const video = async n => {
      if (vids[n]) return vids[n];
      const v = document.createElement("video"); v.muted = true; v.playsInline = true; v.setAttribute("playsinline", ""); v.preload = "auto";
      v.src = await get(n); v.addEventListener("ended", () => { if (on && last === n) next(); }); v.load(); return (vids[n] = v);
    };
    const play = async n => {
      let v; try { v = await video(n); } catch (e) { if (n !== IDLE) return play(IDLE); return; }
      if (!on) return; last = n; st.clip = n; st.log.push(n); v.currentTime = 0; const p = v.play(); if (p) p.catch(() => {});
      pending = v; if (!cur) cur = v;
    };
    // after each idle loop: 6 in 10 a move (never the same move twice in a row), else idle again. After a move: idle.
    const next = () => {
      if (last !== IDLE || Math.random() >= 0.6) return play(IDLE);
      const pool = MOVES.filter(m => m !== lastMove); lastMove = pool[Math.floor(Math.random() * pool.length)]; play(lastMove);
    };
    const draw = () => {
      if (!on) return;
      if (pending && pending.readyState >= 2 && pending.currentTime > 0) { cur = pending; pending = null; }
      if (cur && cur.readyState >= 2) {
        try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, cur); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
          if (!cv.isConnected && ++st.frames) { el.innerHTML = ""; el.append(cv); } else st.frames++; } catch (e) {}
      }
      raf = requestAnimationFrame(draw);
    };
    play(IDLE); raf = requestAnimationFrame(draw);
    MOVES.forEach((m, i) => setTimeout(() => { if (on) get(m).catch(() => {}); }, 1500 + i * 400));   // moves load after the idle, one at a time
    return () => { on = false; cancelAnimationFrame(raf); Object.values(vids).forEach(v => { try { v.pause(); } catch (e) {} }); el.innerHTML = ""; };
  }
  return { mount, MOVES };
})();
