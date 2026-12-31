(() => {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const btnLeftDial = document.getElementById("btnLeftDial");
  const btnRightDial = document.getElementById("btnRightDial");
  const btnNextDial = document.getElementById("btnNextDial");
  const btnReleaseMarble = document.getElementById("btnReleaseMarble");
  const btnPause = document.getElementById("btnPause");
  const btnSound = document.getElementById("btnSound");
  const btnRestart = document.getElementById("btnRestart");
  const btnMenu = document.getElementById("btnMenu");

  const DIAL_MODES = [
    { label: "Coarse", step: 10 },
    { label: "Medium", step: 4 },
    { label: "Fine", step: 1 }
  ];

  // Logical 16:9 coordinates
  const W = 960;
  const H = 540;
  const GATE_X = 480;
  const GATE_HALF = 76;
  const TRACK_Y = 200;
  const PANEL_TOP = Math.round(H * (2 / 3)); // 360px - bottom third reserved for dial panels
  const MIN_UM = 20;
  const MAX_UM = 120;
  const STORAGE_KEY = "granary_micrometer_best_v1";

  const state = {
    mode: "title", // title | playing | paused | gameover
    dial: 70,
    selectedDial: 1, // 0: Coarse, 1: Medium, 2: Fine
    score: 0,
    best: 0,
    combo: 0,
    lives: 3,
    level: 1,
    pods: [],
    particles: [],
    stars: [],
    spawnTimer: 0.6,
    feedback: null, // { text, color, timer }
    shake: 0,
    muted: false,
    keys: { left: false, right: false, shift: false },
    dragging: false,
    lastDragX: 0,
    lastTime: 0,
    pulse: 0
  };

  try {
    const saved = Number(localStorage.getItem(STORAGE_KEY));
    if (Number.isFinite(saved) && saved > 0) state.best = saved;
  } catch (_) {
    // Ignore storage errors
  }

  // Create starfield (small stars in upper two-thirds sky)
  for (let i = 0; i < 88; i++) {
    state.stars.push({
      x: Math.random() * W,
      y: Math.random() * PANEL_TOP,
      r: 0.5 + Math.random() * 1.15,
      speed: 4 + Math.random() * 12,
      alpha: 0.25 + Math.random() * 0.65
    });
  }

  // Simple Web Audio synth
  let audioCtx = null;
  function ensureAudio() {
    if (state.muted) return null;
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(freq, duration, type = "sine", gainVal = 0.08) {
    const ac = ensureAudio();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  function clampDial(v) {
    return Math.max(MIN_UM, Math.min(MAX_UM, Math.round(v)));
  }

  function adjustDial(delta) {
    const next = clampDial(state.dial + delta);
    if (next !== state.dial) {
      state.dial = next;
      playTone(280 + (state.dial - MIN_UM) * 3.2, 0.04, "triangle", 0.035);
    }
  }

  function spawnPod() {
    const size = Math.round((MIN_UM + 8 + Math.random() * (MAX_UM - MIN_UM - 16)) / 2) * 2;
    const palettes = [
      { core: "#ffd166", rim: "#fff3b0", glow: "rgba(255, 209, 102, 0.45)" },
      { core: "#7be0ff", rim: "#d8f6ff", glow: "rgba(123, 224, 255, 0.45)" },
      { core: "#c77dff", rim: "#f2dcff", glow: "rgba(199, 125, 255, 0.45)" }
    ];
    const palette = palettes[Math.floor(Math.random() * palettes.length)];
    const baseSpeed = 95 + state.level * 18;
    state.pods.push({
      x: -60,
      y: TRACK_Y,
      targetUm: size,
      speed: baseSpeed + Math.random() * 24,
      palette,
      resolved: false,
      alpha: 1,
      wobble: Math.random() * Math.PI * 2
    });
  }

  function emitParticles(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 50 + Math.random() * 170;
      state.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.35 + Math.random() * 0.45,
        maxLife: 0.8,
        r: 2 + Math.random() * 3.5,
        color
      });
    }
  }

  function setFeedback(text, color) {
    state.feedback = { text, color, timer: 0.85 };
  }

  function updateActionLabel() {
    btnPause.textContent = state.mode === "paused" ? "Resume" : "Pause";
    const dm = DIAL_MODES[state.selectedDial];
    btnNextDial.textContent = `Next Dial (${dm.label})`;
  }

  function cycleDial() {
    state.selectedDial = (state.selectedDial + 1) % DIAL_MODES.length;
    updateActionLabel();
    const dm = DIAL_MODES[state.selectedDial];
    setFeedback(`DIAL: ${dm.label.toUpperCase()} (±${dm.step}µm)`, "#ffd166");
    playTone(420 + state.selectedDial * 90, 0.06, "triangle", 0.05);
  }

  function startGame() {
    ensureAudio();
    state.mode = "playing";
    state.score = 0;
    state.combo = 0;
    state.lives = 3;
    state.level = 1;
    state.dial = 70;
    state.pods = [];
    state.particles = [];
    state.spawnTimer = 0.45;
    state.feedback = null;
    state.shake = 0;
    updateActionLabel();
    playTone(520, 0.14, "sine", 0.08);
  }

  function resetGame() {
    state.mode = "title";
    state.score = 0;
    state.combo = 0;
    state.lives = 3;
    state.level = 1;
    state.dial = 70;
    state.pods = [];
    state.particles = [];
    state.feedback = null;
    updateActionLabel();
  }

  function togglePause() {
    if (state.mode === "playing") {
      state.mode = "paused";
      updateActionLabel();
    } else if (state.mode === "paused") {
      state.mode = "playing";
      updateActionLabel();
    }
  }

  function handleDamage(reason, x, y) {
    state.combo = 0;
    state.lives -= 1;
    state.shake = 8;
    setFeedback(reason, "#ff5d8f");
    emitParticles(x, y, "#ff5d8f", 16);
    playTone(150, 0.22, "sawtooth", 0.075);

    if (state.lives <= 0) {
      state.mode = "gameover";
      if (state.score > state.best) {
        state.best = state.score;
        try {
          localStorage.setItem(STORAGE_KEY, String(state.best));
        } catch (_) {
          // Ignore storage errors
        }
      }
      updateActionLabel();
    }
  }

  function lockMeasurement() {
    if (state.mode === "title" || state.mode === "gameover") {
      startGame();
      return;
    }
    if (state.mode === "paused") {
      togglePause();
      return;
    }

    // Find closest unresolved pod inside or near gate
    let candidate = null;
    let bestDist = Infinity;
    for (const pod of state.pods) {
      if (pod.resolved) continue;
      const dist = Math.abs(pod.x - GATE_X);
      if (dist <= GATE_HALF + 32 && dist < bestDist) {
        candidate = pod;
        bestDist = dist;
      }
    }

    if (!candidate) {
      state.shake = 4;
      setFeedback("NO POD IN GATE", "#ffd166");
      playTone(210, 0.09, "square", 0.04);
      return;
    }

    candidate.resolved = true;
    const diff = Math.abs(state.dial - candidate.targetUm);

    if (diff <= 3) {
      state.combo += 1;
      const pts = 100 * Math.min(state.combo, 8);
      state.score += pts;
      state.level = 1 + Math.floor(state.score / 800);
      setFeedback(`PERFECT +${pts} (${diff}µm)`, "#7be0ff");
      emitParticles(candidate.x, candidate.y, "#7be0ff", 22);
      playTone(660, 0.12, "sine", 0.08);
      setTimeout(() => playTone(880, 0.16, "sine", 0.06), 60);
    } else if (diff <= 8) {
      state.combo = 0;
      const pts = 50;
      state.score += pts;
      state.level = 1 + Math.floor(state.score / 800);
      setFeedback(`GOOD +${pts} (${diff}µm)`, "#ffd166");
      emitParticles(candidate.x, candidate.y, "#ffd166", 12);
      playTone(480, 0.12, "triangle", 0.07);
    } else {
      handleDamage(`OFF BY ${diff}µm`, candidate.x, candidate.y);
    }
  }

  // Controls
  btnLeftDial.addEventListener("click", () => adjustDial(-DIAL_MODES[state.selectedDial].step));
  btnRightDial.addEventListener("click", () => adjustDial(DIAL_MODES[state.selectedDial].step));
  btnNextDial.addEventListener("click", cycleDial);
  btnReleaseMarble.addEventListener("click", lockMeasurement);
  btnPause.addEventListener("click", togglePause);
  btnSound.addEventListener("click", () => {
    state.muted = !state.muted;
    btnSound.textContent = state.muted ? "Sound Off" : "Sound On";
  });
  btnRestart.addEventListener("click", startGame);
  btnMenu.addEventListener("click", resetGame);

  window.addEventListener("keydown", (e) => {
    if (e.code === "ArrowLeft" || e.code === "KeyA") {
      state.keys.left = true;
      e.preventDefault();
    } else if (e.code === "ArrowRight" || e.code === "KeyD") {
      state.keys.right = true;
      e.preventDefault();
    } else if (e.code === "ShiftLeft" || e.code === "ShiftRight") {
      state.keys.shift = true;
    } else if (e.code === "Space" || e.code === "Enter") {
      lockMeasurement();
      e.preventDefault();
    } else if (e.code === "Tab") {
      cycleDial();
      e.preventDefault();
    } else if (e.code === "KeyP") {
      togglePause();
    } else if (e.code === "KeyR") {
      startGame();
    }
  });

  window.addEventListener("keyup", (e) => {
    if (e.code === "ArrowLeft" || e.code === "KeyA") state.keys.left = false;
    if (e.code === "ArrowRight" || e.code === "KeyD") state.keys.right = false;
    if (e.code === "ShiftLeft" || e.code === "ShiftRight") state.keys.shift = false;
  });

  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    const step = e.deltaY < 0 ? 2 : -2;
    adjustDial(step);
  }, { passive: false });

  canvas.addEventListener("pointerdown", (e) => {
    ensureAudio();
    state.dragging = true;
    state.lastDragX = e.clientX;
    canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!state.dragging) return;
    const dx = e.clientX - state.lastDragX;
    if (Math.abs(dx) >= 4) {
      adjustDial(Math.round(dx * 0.4));
      state.lastDragX = e.clientX;
    }
  });

  canvas.addEventListener("pointerup", () => {
    state.dragging = false;
  });
  canvas.addEventListener("pointercancel", () => {
    state.dragging = false;
  });

  // Update loop
  let dialRepeatTimer = 0;
  function update(dt) {
    state.pulse += dt * 2.5;

    for (const s of state.stars) {
      s.x -= s.speed * dt;
      if (s.x < 0) s.x = W;
    }

    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 26);

    // Smooth keyboard dial rotation
    if (state.keys.left || state.keys.right) {
      dialRepeatTimer -= dt;
      if (dialRepeatTimer <= 0) {
        const step = state.keys.shift ? 1 : 2;
        adjustDial(state.keys.right ? step : -step);
        dialRepeatTimer = state.keys.shift ? 0.085 : 0.04;
      }
    } else {
      dialRepeatTimer = 0;
    }

    if (state.feedback) {
      state.feedback.timer -= dt;
      if (state.feedback.timer <= 0) state.feedback = null;
    }

    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
      p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }

    if (state.mode !== "playing") return;

    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnPod();
      const interval = Math.max(1.25, 2.55 - state.level * 0.14);
      state.spawnTimer = interval;
    }

    for (let i = state.pods.length - 1; i >= 0; i--) {
      const pod = state.pods[i];
      pod.x += pod.speed * dt;
      pod.wobble += dt * 3;
      if (pod.resolved) {
        pod.alpha -= dt * 3.2;
        if (pod.alpha <= 0) state.pods.splice(i, 1);
      } else if (pod.x > GATE_X + GATE_HALF + 40) {
        pod.resolved = true;
        handleDamage("MISSED POD", GATE_X + GATE_HALF, pod.y);
      }
    }
  }

  // Drawing helpers
  function drawBackground() {
    // Deep indigo night sky
    const grad = ctx.createLinearGradient(0, 0, 0, PANEL_TOP);
    grad.addColorStop(0, "#090826");
    grad.addColorStop(0.6, "#141242");
    grad.addColorStop(1, "#1e1652");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, PANEL_TOP);

    // Small stars
    for (const s of state.stars) {
      ctx.fillStyle = `rgba(235, 240, 255, ${s.alpha})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Dim orange planet at the top right
    const px = W - 138;
    const py = 82;
    const pr = 42;
    const planetGlow = ctx.createRadialGradient(px, py, pr * 0.6, px, py, pr * 2.1);
    planetGlow.addColorStop(0, "rgba(214, 118, 56, 0.22)");
    planetGlow.addColorStop(1, "rgba(214, 118, 56, 0)");
    ctx.fillStyle = planetGlow;
    ctx.beginPath();
    ctx.arc(px, py, pr * 2.1, 0, Math.PI * 2);
    ctx.fill();

    const pGrad = ctx.createRadialGradient(px - 14, py - 12, 6, px, py, pr);
    pGrad.addColorStop(0, "rgba(224, 136, 72, 0.72)");
    pGrad.addColorStop(0.65, "rgba(150, 74, 38, 0.68)");
    pGrad.addColorStop(1, "rgba(42, 20, 28, 0.75)");
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();

    // Tall dark ringed silo columns
    const silos = [
      { x: 64, w: 68, h: 250 },
      { x: 162, w: 54, h: 195 },
      { x: 264, w: 80, h: 285 },
      { x: 626, w: 74, h: 265 },
      { x: 736, w: 56, h: 210 },
      { x: 834, w: 68, h: 245 }
    ];
    for (const silo of silos) {
      const sy = PANEL_TOP - silo.h;
      const sg = ctx.createLinearGradient(silo.x, sy, silo.x + silo.w, sy);
      sg.addColorStop(0, "#0b0c22");
      sg.addColorStop(0.45, "#19183a");
      sg.addColorStop(1, "#090a1b");
      ctx.fillStyle = sg;
      ctx.fillRect(silo.x, sy, silo.w, silo.h);

      // Dome cap
      ctx.beginPath();
      ctx.ellipse(silo.x + silo.w / 2, sy, silo.w / 2, 10, 0, Math.PI, 0);
      ctx.fill();

      // Horizontal structural rings
      ctx.strokeStyle = "rgba(120, 128, 195, 0.22)";
      ctx.lineWidth = 2;
      for (let ry = sy + 26; ry < PANEL_TOP - 8; ry += 28) {
        ctx.beginPath();
        ctx.moveTo(silo.x - 2, ry);
        ctx.lineTo(silo.x + silo.w + 2, ry);
        ctx.stroke();
      }
    }

    // Conveyor chute rails (in upper two-thirds)
    ctx.fillStyle = "rgba(9, 12, 34, 0.72)";
    ctx.fillRect(0, TRACK_Y - 78, W, 156);

    ctx.strokeStyle = "rgba(123, 224, 255, 0.24)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, TRACK_Y - 78);
    ctx.lineTo(W, TRACK_Y - 78);
    ctx.moveTo(0, TRACK_Y + 78);
    ctx.lineTo(W, TRACK_Y + 78);
    ctx.stroke();

    // Gate zone highlight
    const gateGrad = ctx.createLinearGradient(GATE_X - GATE_HALF, 0, GATE_X + GATE_HALF, 0);
    gateGrad.addColorStop(0, "rgba(123, 224, 255, 0)");
    gateGrad.addColorStop(0.5, "rgba(123, 224, 255, 0.14)");
    gateGrad.addColorStop(1, "rgba(123, 224, 255, 0)");
    ctx.fillStyle = gateGrad;
    ctx.fillRect(GATE_X - GATE_HALF, TRACK_Y - 78, GATE_HALF * 2, 156);

    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = "rgba(123, 224, 255, 0.45)";
    ctx.beginPath();
    ctx.moveTo(GATE_X - GATE_HALF, TRACK_Y - 78);
    ctx.lineTo(GATE_X - GATE_HALF, TRACK_Y + 78);
    ctx.moveTo(GATE_X + GATE_HALF, TRACK_Y - 78);
    ctx.lineTo(GATE_X + GATE_HALF, TRACK_Y + 78);
    ctx.stroke();
    ctx.setLineDash([]);

    // Reserved bottom third for dial panels
    const panelGrad = ctx.createLinearGradient(0, PANEL_TOP, 0, H);
    panelGrad.addColorStop(0, "#100f2e");
    panelGrad.addColorStop(1, "#09081b");
    ctx.fillStyle = panelGrad;
    ctx.fillRect(0, PANEL_TOP, W, H - PANEL_TOP);

    ctx.strokeStyle = "rgba(164, 148, 255, 0.38)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, PANEL_TOP);
    ctx.lineTo(W, PANEL_TOP);
    ctx.stroke();
  }

  function drawMicrometerJaws() {
    // Gap visual scales directly with dial value (20..120 µm -> 24..128 px)
    const gap = 24 + ((state.dial - MIN_UM) / (MAX_UM - MIN_UM)) * 104;
    const topJawY = TRACK_Y - gap / 2;
    const botJawY = TRACK_Y + gap / 2;

    ctx.save();
    // Upper jaw
    ctx.fillStyle = "#2b305d";
    ctx.strokeStyle = "#7be0ff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(GATE_X - 24, topJawY - 76, 48, 76, [0, 0, 8, 8]);
    ctx.fill();
    ctx.stroke();

    // Lower jaw
    ctx.beginPath();
    ctx.roundRect(GATE_X - 24, botJawY, 48, 76, [8, 8, 0, 0]);
    ctx.fill();
    ctx.stroke();

    // Glowing caliper tips
    ctx.fillStyle = "#7be0ff";
    ctx.fillRect(GATE_X - 22, topJawY - 5, 44, 5);
    ctx.fillRect(GATE_X - 22, botJawY, 44, 5);

    // Measurement ticks along jaw line
    ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(GATE_X, topJawY);
    ctx.lineTo(GATE_X, botJawY);
    ctx.stroke();
    ctx.restore();
  }

  function drawPods() {
    for (const pod of state.pods) {
      const diam = 24 + ((pod.targetUm - MIN_UM) / (MAX_UM - MIN_UM)) * 104;
      const r = diam / 2;
      const y = pod.y + Math.sin(pod.wobble) * 2;

      ctx.save();
      ctx.globalAlpha = Math.max(0, pod.alpha);

      // Glow
      ctx.fillStyle = pod.palette.glow;
      ctx.beginPath();
      ctx.arc(pod.x, y, r + 9, 0, Math.PI * 2);
      ctx.fill();

      // Grain capsule
      const g = ctx.createRadialGradient(pod.x - r * 0.25, y - r * 0.25, r * 0.1, pod.x, y, r);
      g.addColorStop(0, pod.palette.rim);
      g.addColorStop(1, pod.palette.core);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(pod.x, y, r, 0, Math.PI * 2);
      ctx.fill();

      // Target readout
      ctx.fillStyle = "#0a0e26";
      ctx.font = "bold 14px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`${pod.targetUm}`, pod.x, y);

      ctx.restore();
    }
  }

  function drawDialDrum() {
    const drumX = GATE_X;
    const drumY = 466;
    const drumW = 460;
    const drumH = 74;

    ctx.save();
    // Housing
    ctx.fillStyle = "rgba(12, 16, 44, 0.88)";
    ctx.strokeStyle = "rgba(164, 148, 255, 0.45)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(drumX - drumW / 2, drumY - drumH / 2, drumW, drumH, 16);
    ctx.fill();
    ctx.stroke();

    // Clip ticks inside drum
    ctx.beginPath();
    ctx.roundRect(drumX - drumW / 2 + 8, drumY - drumH / 2 + 6, drumW - 16, drumH - 12, 12);
    ctx.clip();

    const pxPerUm = 6.5;
    for (let v = MIN_UM; v <= MAX_UM; v += 2) {
      const x = drumX + (v - state.dial) * pxPerUm;
      if (x < drumX - drumW / 2 - 20 || x > drumX + drumW / 2 + 20) continue;
      const major = v % 10 === 0;
      ctx.strokeStyle = major ? "rgba(255,255,255,0.85)" : "rgba(123,224,255,0.38)";
      ctx.lineWidth = major ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(x, drumY + drumH / 2 - 6);
      ctx.lineTo(x, drumY + drumH / 2 - (major ? 26 : 16));
      ctx.stroke();

      if (major) {
        ctx.fillStyle = "rgba(226, 222, 255, 0.85)";
        ctx.font = "12px ui-monospace, monospace";
        ctx.textAlign = "center";
        ctx.fillText(String(v), x, drumY - 12);
      }
    }
    ctx.restore();

    // Center needle
    ctx.strokeStyle = "#ffd166";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(drumX, drumY - drumH / 2 - 4);
    ctx.lineTo(drumX, drumY + drumH / 2 + 4);
    ctx.stroke();

    // Digital readout badge
    ctx.fillStyle = "#191c4d";
    ctx.strokeStyle = "#ffd166";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(drumX - 66, drumY - drumH / 2 - 34, 132, 28, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 16px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`${state.dial} µm`, drumX, drumY - drumH / 2 - 20);
  }

  function drawHUD() {
    ctx.save();
    ctx.font = "bold 18px ui-monospace, monospace";
    ctx.textBaseline = "top";

    // Score & Best
    ctx.textAlign = "left";
    ctx.fillStyle = "#ffffff";
    ctx.fillText(`SCORE ${state.score}`, 26, 20);
    ctx.font = "13px ui-monospace, monospace";
    ctx.fillStyle = "#c6beff";
    ctx.fillText(`BEST ${state.best}  •  LVL ${state.level}`, 26, 44);

    // Combo
    if (state.combo > 1) {
      ctx.textAlign = "center";
      ctx.font = "bold 16px ui-monospace, monospace";
      ctx.fillStyle = "#ffd166";
      ctx.fillText(`${state.combo}× COMBO`, W / 2, 22);
    }

    // Seals (lives)
    ctx.textAlign = "right";
    ctx.font = "14px ui-monospace, monospace";
    ctx.fillStyle = "#c6beff";
    ctx.fillText("SEALS", W - 26, 20);
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i < state.lives ? "#7be0ff" : "rgba(255,255,255,0.16)";
      ctx.beginPath();
      ctx.arc(W - 34 - i * 24, 50, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawParticles() {
    for (const p of state.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawFeedback() {
    if (!state.feedback) return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, state.feedback.timer * 2);
    ctx.font = "bold 24px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = state.feedback.color;
    ctx.fillText(state.feedback.text, GATE_X, 114 - (0.85 - state.feedback.timer) * 18);
    ctx.restore();
  }

  function drawOverlay() {
    if (state.mode === "playing") return;

    ctx.save();
    ctx.fillStyle = "rgba(7, 10, 28, 0.62)";
    ctx.fillRect(0, 0, W, H);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    if (state.mode === "title") {
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 40px ui-monospace, monospace";
      ctx.fillText("GRANARY MICROMETER", W / 2, H / 2 - 36);
      ctx.fillStyle = "#c6beff";
      ctx.font = "18px system-ui, sans-serif";
      ctx.fillText("Calibrate the dial to each space-grain pod, then lock it in the gate.", W / 2, H / 2 + 12);
      ctx.fillStyle = "#7be0ff";
      ctx.font = "bold 17px ui-monospace, monospace";
      ctx.fillText("Tap START or press SPACE", W / 2, H / 2 + 54);
    } else if (state.mode === "paused") {
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 36px ui-monospace, monospace";
      ctx.fillText("PAUSED", W / 2, H / 2 - 12);
      ctx.fillStyle = "#c6beff";
      ctx.font = "17px system-ui, sans-serif";
      ctx.fillText("Tap RESUME or press P", W / 2, H / 2 + 26);
    } else if (state.mode === "gameover") {
      ctx.fillStyle = "#ff5d8f";
      ctx.font = "bold 38px ui-monospace, monospace";
      ctx.fillText("SEALS BREACHED", W / 2, H / 2 - 38);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 22px ui-monospace, monospace";
      ctx.fillText(`SCORE ${state.score}  •  BEST ${state.best}`, W / 2, H / 2 + 8);
      ctx.fillStyle = "#7be0ff";
      ctx.font = "bold 17px ui-monospace, monospace";
      ctx.fillText("Tap RETRY or press SPACE", W / 2, H / 2 + 50);
    }
    ctx.restore();
  }

  function render() {
    ctx.save();
    if (state.shake > 0) {
      const sx = (Math.random() - 0.5) * state.shake;
      const sy = (Math.random() - 0.5) * state.shake;
      ctx.translate(sx, sy);
    }

    drawBackground();
    drawPods();
    drawMicrometerJaws();
    drawParticles();
    drawDialDrum();
    drawHUD();
    drawFeedback();
    drawOverlay();

    ctx.restore();
  }

  function loop(ts) {
    if (!state.lastTime) state.lastTime = ts;
    const dt = Math.min(0.05, (ts - state.lastTime) / 1000);
    state.lastTime = ts;

    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  updateActionLabel();
  requestAnimationFrame(loop);
})();
