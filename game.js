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
    { label: "Coarse", step: 1 },   // 0.10 on 0.00-10.00 scale
    { label: "Medium", step: 1 },   // 0.10 on 0.00-10.00 scale
    { label: "Fine", step: 0.1 }    // 0.01 on 0.00-10.00 scale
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
  const CAMPAIGN_KEY = "granary_micrometer_campaign_v1";

  const PHASES = [
    { name: "red", color: "#ff4d6d", dim: "rgba(255, 77, 109, 0.22)" },
    { name: "amber", color: "#ffb703", dim: "rgba(255, 183, 3, 0.22)" },
    { name: "cyan", color: "#2de2e6", dim: "rgba(45, 226, 230, 0.22)" }
  ];

  // Level definitions as structured data
  const LEVELS = [
    {
      name: "Tutorial Room",
      tolerance: 3, // 0.30 on 0.00-10.00 scale
      start: { x: 84, y: 152 },
      exit: { x: 882, y: 204, w: 50, h: 52 },
      platforms: [
        { x: 36, y: 180, w: 180, h: 18 },
        { x: 386, y: 218, w: 180, h: 18 },
        { x: 740, y: 256, w: 196, h: 18 }
      ],
      bridges: [
        { x: 216, y: 198, w: 170, h: 16, targetUm: 62, startUm: 95.8 }, // target 4.20, start 7.58
        { x: 566, y: 236, w: 174, h: 16, targetUm: 84, startUm: 115 }   // target 6.40, start 9.50
      ],
      targets: [
        { x: 301, y: 166, targetUm: 62, label: "4.20" },
        { x: 653, y: 204, targetUm: 84, label: "6.40" }
      ],
      barriers: [
        { x: 468, y: 134, w: 18, h: 84, maxGapUm: 72, phase: 2 } // cyan
      ],
      hoppers: []
    },
    {
      name: "Silo Steps",
      tolerance: 2.5, // 0.25 on 0.00-10.00 scale
      start: { x: 64, y: 140 },
      exit: { x: 892, y: 212, w: 46, h: 52 },
      platforms: [
        { x: 24, y: 168, w: 120, h: 18 },
        { x: 268, y: 200, w: 120, h: 18 },
        { x: 524, y: 232, w: 120, h: 18 },
        { x: 786, y: 264, w: 156, h: 18 }
      ],
      bridges: [
        { x: 144, y: 184, w: 124, h: 16, targetUm: 54, startUm: 77.1 },  // target 3.40, start 5.71
        { x: 388, y: 216, w: 136, h: 16, targetUm: 81, startUm: 110.3 }, // target 6.10, start 9.03
        { x: 644, y: 248, w: 142, h: 16, targetUm: 68, startUm: 41 }     // target 4.80, start 2.10
      ],
      targets: [
        { x: 206, y: 154, targetUm: 54, label: "3.40" },
        { x: 456, y: 186, targetUm: 81, label: "6.10" },
        { x: 715, y: 218, targetUm: 68, label: "4.80" }
      ],
      barriers: [
        { x: 320, y: 116, w: 18, h: 84, maxGapUm: 64, phase: 0 }, // red
        { x: 576, y: 148, w: 18, h: 84, maxGapUm: 88, phase: 2 }  // cyan
      ],
      hoppers: []
    },
    {
      name: "Auger Mill",
      tolerance: 6,
      start: { x: 76, y: 176 },
      exit: { x: 878, y: 152, w: 54, h: 52 },
      platforms: [
        { x: 36, y: 204, w: 190, h: 18 },
        { x: 430, y: 204, w: 140, h: 18 },
        { x: 740, y: 204, w: 190, h: 18 }
      ],
      bridges: [
        { x: 226, y: 204, w: 204, h: 16, targetUm: 60 },
        { x: 570, y: 204, w: 170, h: 16, targetUm: 82 }
      ],
      targets: [
        { x: 328, y: 164, targetUm: 60, label: "60µm" },
        { x: 655, y: 164, targetUm: 82, label: "82µm" }
      ],
      barriers: [
        { x: 722, y: 120, w: 18, h: 84, maxGapUm: 90, phase: 2 } // cyan
      ],
      hoppers: [
        { x: 472, y: 204, w: 56, h: 52 }
      ]
    },
    {
      name: "Twin Augers",
      tolerance: 5,
      start: { x: 76, y: 176 },
      exit: { x: 878, y: 152, w: 54, h: 52 },
      platforms: [
        { x: 36, y: 204, w: 180, h: 18 },
        { x: 370, y: 204, w: 210, h: 18 },
        { x: 730, y: 204, w: 200, h: 18 }
      ],
      bridges: [
        { x: 216, y: 204, w: 154, h: 16, targetUm: 48 },
        { x: 580, y: 204, w: 150, h: 16, targetUm: 92 }
      ],
      targets: [
        { x: 293, y: 164, targetUm: 48, label: "48µm" },
        { x: 655, y: 164, targetUm: 92, label: "92µm" }
      ],
      barriers: [
        { x: 352, y: 120, w: 18, h: 84, maxGapUm: 56, phase: 0 }, // red
        { x: 712, y: 120, w: 18, h: 84, maxGapUm: 100, phase: 1 } // amber
      ],
      hoppers: [
        { x: 405, y: 204, w: 52, h: 50 },
        { x: 505, y: 204, w: 52, h: 50 }
      ]
    }
  ];

  const state = {
    mode: "menu", // menu | ready | rolling | paused | complete | failed
    levelIndex: 0,
    dial: 95.8,
    bridgeDials: [95.8, 115],
    selectedDial: 0, // active bridge dial index
    score: 0,
    best: 0,
    combo: 0,
    lives: 3,
    level: 1,
    phaseIndex: 0,
    phaseTimer: 0,
    runTime: 0,
    clearedLevels: [],
    bestTimes: {},
    debug: false,
    marble: null,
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

  function currentLevel() {
    return LEVELS[state.levelIndex % LEVELS.length];
  }

  function resetBridgeDials() {
    const lvl = currentLevel();
    state.bridgeDials = lvl.bridges.map((b) => (b.startUm !== undefined ? b.startUm : b.targetUm));
    state.selectedDial = 0;
    state.dial = state.bridgeDials[0] ?? 70;
  }

  function resetMarble() {
    const lvl = currentLevel();
    state.marble = {
      x: lvl.start.x,
      y: lvl.start.y,
      vx: 0,
      vy: 0,
      r: 12,
      falling: false,
      trail: []
    };
  }
  resetBridgeDials();
  resetMarble();

  try {
    const saved = Number(localStorage.getItem(STORAGE_KEY));
    if (Number.isFinite(saved) && saved > 0) state.best = saved;
    const camp = JSON.parse(localStorage.getItem(CAMPAIGN_KEY) || "{}");
    if (Array.isArray(camp.clearedLevels)) state.clearedLevels = camp.clearedLevels;
    if (camp.bestTimes && typeof camp.bestTimes === "object") state.bestTimes = camp.bestTimes;
  } catch (_) {
    // Ignore storage errors
  }

  function saveCampaign() {
    try {
      localStorage.setItem(
        CAMPAIGN_KEY,
        JSON.stringify({ clearedLevels: state.clearedLevels, bestTimes: state.bestTimes })
      );
    } catch (_) {
      // Ignore storage errors
    }
  }

  function getMenuCardRects() {
    const cardW = 290;
    const cardH = 196;
    const gap = 36;
    const startX = (W - (cardW * 2 + gap)) / 2;
    const y = 200;
    return [
      { x: startX, y, w: cardW, h: cardH, index: 0 },
      { x: startX + cardW + gap, y, w: cardW, h: cardH, index: 1 }
    ];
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
    return Math.max(MIN_UM, Math.min(MAX_UM, Math.round(v * 10) / 10));
  }

  function getDialPanelRects() {
    const lvl = currentLevel();
    const count = lvl.bridges.length;
    const panelMargin = 20;
    const gap = 16;
    const totalW = W - panelMargin * 2 - gap * (count - 1);
    const panelW = Math.min(360, totalW / count);
    const startX = (W - (panelW * count + gap * (count - 1))) / 2;
    const panelY = PANEL_TOP + 12;
    const panelH = H - PANEL_TOP - 24;
    const rects = [];
    for (let i = 0; i < count; i++) {
      rects.push({ x: startX + i * (panelW + gap), y: panelY, w: panelW, h: panelH, index: i });
    }
    return rects;
  }

  function selectDial(index) {
    const count = currentLevel().bridges.length;
    if (index < 0 || index >= count) return;
    state.selectedDial = index;
    state.dial = state.bridgeDials[index] ?? state.dial;
    updateActionLabel();
    playTone(420 + index * 90, 0.05, "triangle", 0.04);
  }

  function adjustDial(delta) {
    const idx = state.selectedDial % currentLevel().bridges.length;
    const current = state.bridgeDials[idx] ?? state.dial;
    const next = clampDial(current + delta);
    if (next !== current) {
      state.bridgeDials[idx] = next;
      state.dial = next;
      playTone(280 + (next - MIN_UM) * 3.2, 0.04, "triangle", 0.035);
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
    state.levelIndex = 0;
    state.mode = "ready";
    state.score = 0;
    state.combo = 0;
    state.lives = 3;
    state.level = 1;
    state.dial = currentLevel().targets[0].targetUm;
    state.pods = [];
    state.particles = [];
    state.spawnTimer = 0.45;
    state.feedback = null;
    state.shake = 0;
    state.runTime = 0;
    resetBridgeDials();
    resetMarble();
    updateActionLabel();
    playTone(520, 0.14, "sine", 0.08);
  }

  function resetGame() {
    state.mode = "menu";
    state.levelIndex = 0;
    state.score = 0;
    state.combo = 0;
    state.lives = 3;
    state.level = 1;
    state.dial = 64;
    state.pods = [];
    state.particles = [];
    state.feedback = null;
    resetMarble();
    updateActionLabel();
  }

  function togglePause() {
    if (state.mode === "rolling" || state.mode === "ready") {
      state.mode = "paused";
      updateActionLabel();
    } else if (state.mode === "paused") {
      state.mode = state.marble && state.marble.vx > 0 ? "rolling" : "ready";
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
      state.mode = "failed";
      if (state.score > state.best) {
        state.best = state.score;
        try {
          localStorage.setItem(STORAGE_KEY, String(state.best));
        } catch (_) {
          // Ignore storage errors
        }
      }
      updateActionLabel();
      // Check clogged auger hoppers (disabled in Levels 1 and 2 via empty arrays)
      if (!m.falling) {
        for (const h of lvl.hoppers) {
          if (m.x >= h.x && m.x <= h.x + h.w && m.y + m.r >= h.y) {
            state.combo = 0;
            state.lives = 0;
            state.shake = 9;
            state.mode = "failed";
            setFeedback("CLOGGED IN AUGER HOPPER", "#ff5d8f");
            emitParticles(m.x, m.y, "#ffb703", 18);
            playTone(110, 0.28, "sawtooth", 0.085);
            updateActionLabel();
            return;
          }
        }
      }
    } else {
      resetMarble();
      state.mode = "ready";
    }
  }

  function lockMeasurement() {
    if (state.mode === "menu" || state.mode === "failed") {
      startGame();
      return;
    }
    if (state.mode === "complete") {
      state.levelIndex = (state.levelIndex + 1) % LEVELS.length;
      state.level = state.levelIndex + 1;
      state.mode = "ready";
      state.feedback = null;
      resetBridgeDials();
      resetMarble();
      updateActionLabel();
      return;
    }
    if (state.mode === "paused") {
      togglePause();
      return;
    }
    if (state.mode === "ready") {
      state.mode = "rolling";
      state.marble.vx = 170 + state.levelIndex * 22;
      setFeedback("MARBLE RELEASED", "#7be0ff");
      playTone(460, 0.1, "sine", 0.07);
      return;
    }
  }

  // Controls
  btnLeftDial.addEventListener("click", (e) => adjustDial(e.shiftKey ? -0.1 : -1));
  btnRightDial.addEventListener("click", (e) => adjustDial(e.shiftKey ? 0.1 : 1));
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
    } else if (e.code === "ArrowUp") {
      const count = currentLevel().bridges.length;
      selectDial((state.selectedDial - 1 + count) % count);
      e.preventDefault();
    } else if (e.code === "ArrowDown") {
      const count = currentLevel().bridges.length;
      selectDial((state.selectedDial + 1) % count);
      e.preventDefault();
    } else if (e.code === "ShiftLeft" || e.code === "ShiftRight") {
      state.keys.shift = true;
    } else if (e.code === "Digit1" || e.code === "Digit2" || e.code === "Digit3" || e.code === "Digit4" || e.code === "Digit5") {
      selectDial(Number(e.code.slice(5)) - 1);
      e.preventDefault();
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
    } else if (e.code === "KeyG") {
      const lvl = currentLevel();
      state.bridgeDials = lvl.bridges.map((b) => b.targetUm);
      state.dial = state.bridgeDials[state.selectedDial % lvl.bridges.length] ?? state.dial;
      state.debug = !state.debug;
      setFeedback(state.debug ? "DEBUG ON: DIALS CALIBRATED" : "DEBUG OFF: DIALS CALIBRATED", "#38ef7d");
      playTone(740, 0.08, "sine", 0.06);
    }
  });

  window.addEventListener("keyup", (e) => {
    if (e.code === "ArrowLeft" || e.code === "KeyA") state.keys.left = false;
    if (e.code === "ArrowRight" || e.code === "KeyD") state.keys.right = false;
    if (e.code === "ShiftLeft" || e.code === "ShiftRight") state.keys.shift = false;
  });

  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    const step = e.shiftKey ? 0.1 : 1; // 0.01 or 0.10 on 0.00-10.00 scale
    adjustDial(e.deltaY < 0 ? step : -step);
  }, { passive: false });

  canvas.addEventListener("pointerdown", (e) => {
    ensureAudio();
    const rect = canvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * W;
    const cy = ((e.clientY - rect.top) / rect.height) * H;
    if (state.mode === "menu") {
      for (const card of getMenuCardRects()) {
        if (cx >= card.x && cx <= card.x + card.w && cy >= card.y && cy <= card.y + card.h) {
          const locked = card.index > 0 && !state.clearedLevels.includes(0);
          if (locked) {
            setFeedback("CLEAR LEVEL 1 TO UNLOCK", "#ff5d8f");
            playTone(160, 0.14, "sawtooth", 0.06);
          } else {
            state.levelIndex = card.index;
            state.level = card.index + 1;
            state.mode = "ready";
            state.runTime = 0;
            state.feedback = null;
            resetBridgeDials();
            resetMarble();
            updateActionLabel();
            playTone(520, 0.12, "sine", 0.07);
          }
          return;
        }
      }
    }
    for (const pr of getDialPanelRects()) {
      if (cx >= pr.x && cx <= pr.x + pr.w && cy >= pr.y && cy <= pr.y + pr.h) {
        selectDial(pr.index);
        break;
      }
    }
    state.dragging = true;
    state.lastDragX = e.clientX;
    canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!state.dragging) return;
    const dx = e.clientX - state.lastDragX;
    if (Math.abs(dx) >= 4) {
      const step = e.shiftKey ? 0.1 : 1;
      adjustDial(dx > 0 ? step : -step);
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
    if (state.mode === "ready" || state.mode === "rolling") {
      state.phaseTimer += dt;
      if (state.phaseTimer >= 3.0) {
        state.phaseTimer = 0;
        state.phaseIndex = (state.phaseIndex + 1) % PHASES.length;
      }
    }

    for (const s of state.stars) {
      s.x -= s.speed * dt;
      if (s.x < 0) s.x = W;
    }

    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 26);

    // Smooth keyboard dial rotation (0.10 normally, 0.01 with Shift)
    if (state.keys.left || state.keys.right) {
      dialRepeatTimer -= dt;
      if (dialRepeatTimer <= 0) {
        const step = state.keys.shift ? 0.1 : 1; // 0.01 vs 0.10 on 0.00-10.00 scale
        adjustDial(state.keys.right ? step : -step);
        dialRepeatTimer = state.keys.shift ? 0.05 : 0.045;
      }
      // Check clogged auger hoppers (disabled in Levels 1 and 2 via empty arrays)
      if (!m.falling) {
        for (const h of lvl.hoppers) {
          if (m.x >= h.x && m.x <= h.x + h.w && m.y + m.r >= h.y) {
            state.combo = 0;
            state.lives = 0;
            state.shake = 9;
            state.mode = "failed";
            setFeedback("CLOGGED IN AUGER HOPPER", "#ff5d8f");
            emitParticles(m.x, m.y, "#ffb703", 18);
            playTone(110, 0.28, "sawtooth", 0.085);
            updateActionLabel();
            return;
          }
        }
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

    if (state.mode !== "rolling") return;

    state.runTime += dt;
    const lvl = currentLevel();
    const m = state.marble;

    // Record fading trail
    m.trail.push({ x: m.x, y: m.y, alpha: 0.75 });
    if (m.trail.length > 18) m.trail.shift();
    for (const t of m.trail) t.alpha *= 0.9;

    m.x += m.vx * dt;

    if (!m.falling) {
      // Smoothly follow platform or calibrated bridge surface height
      let targetY = null;
      for (const p of lvl.platforms) {
        if (m.x >= p.x && m.x <= p.x + p.w) {
          targetY = p.y - m.r;
          break;
        }
      }
      if (targetY === null) {
        for (let i = 0; i < lvl.bridges.length; i++) {
          const b = lvl.bridges[i];
          if (m.x >= b.x && m.x <= b.x + b.w) {
            targetY = b.y + 2 - m.r;
            break;
          }
        }
      }
      if (targetY !== null) {
        m.y += (targetY - m.y) * Math.min(1, dt * 14);
      }

      // Check bridges against their own dial calibration + tolerance
      for (let i = 0; i < lvl.bridges.length; i++) {
        const b = lvl.bridges[i];
        if (m.x >= b.x && m.x <= b.x + b.w) {
          const val = state.bridgeDials[i] ?? state.dial;
          const diff = Math.abs(val - b.targetUm);
          if (diff > lvl.tolerance) {
            m.falling = true;
            m.vx *= 0.35;
            setFeedback(`GAP OPEN (${(diff / 10).toFixed(2)})`, "#ff5d8f");
            playTone(150, 0.22, "sawtooth", 0.075);
            break;
          }
        }
      }

      // Check coloured barrier posts against active phase
      if (!m.falling) {
        for (const bar of lvl.barriers) {
          if (m.x + m.r >= bar.x && m.x - m.r <= bar.x + bar.w) {
            const pIdx = bar.phase ?? 0;
            if (pIdx !== state.phaseIndex) {
              state.combo = 0;
              state.shake = 7;
              state.mode = "failed";
              setFeedback(`BLOCKED: ${PHASES[pIdx].name.toUpperCase()} BARRIER`, PHASES[pIdx].color);
              playTone(130, 0.24, "sawtooth", 0.08);
              updateActionLabel();
              return;
            }
          }
        }
      }
      // Check clogged auger hoppers (disabled in Levels 1 and 2 via empty arrays)
      if (!m.falling) {
        for (const h of lvl.hoppers) {
          if (m.x >= h.x && m.x <= h.x + h.w && m.y + m.r >= h.y) {
            state.combo = 0;
            state.lives = 0;
            state.shake = 9;
            state.mode = "failed";
            setFeedback("CLOGGED IN AUGER HOPPER", "#ff5d8f");
            emitParticles(m.x, m.y, "#ffb703", 18);
            playTone(110, 0.28, "sawtooth", 0.085);
            updateActionLabel();
            return;
          }
        }
      }
    } else {
      m.vy += 520 * dt;
      m.y += m.vy * dt;
      if (m.y - m.r > PANEL_TOP) {
        state.combo = 0;
        state.lives = 0;
        state.shake = 8;
        state.mode = "failed";
        setFeedback("FELL THROUGH GAP", "#ff5d8f");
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
      return;
    }

    // Check exit
    if (m.x >= lvl.exit.x + lvl.exit.w / 2) {
      state.combo += 1;
      state.score += 150 * Math.min(state.combo, 6);
      if (!state.clearedLevels.includes(state.levelIndex)) {
        state.clearedLevels.push(state.levelIndex);
      }
      const prevBest = state.bestTimes[state.levelIndex];
      if (prevBest === undefined || state.runTime < prevBest) {
        state.bestTimes[state.levelIndex] = Number(state.runTime.toFixed(1));
      }
      saveCampaign();
      if (state.score > state.best) {
        state.best = state.score;
        try {
          localStorage.setItem(STORAGE_KEY, String(state.best));
        } catch (_) {
          // Ignore storage errors
        }
      }
      emitParticles(m.x, m.y, "#38ef7d", 24);
      playTone(660, 0.14, "sine", 0.08);
      setTimeout(() => playTone(880, 0.18, "sine", 0.07), 70);
      state.mode = "complete";
      updateActionLabel();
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
    const lvl = currentLevel();
    const count = lvl.bridges.length;
    const panelMargin = 20;
    const gap = 16;
    const totalW = W - panelMargin * 2 - gap * (count - 1);
    const panelW = Math.min(360, totalW / count);
    const startX = (W - (panelW * count + gap * (count - 1))) / 2;
    const panelY = PANEL_TOP + 12;
    const panelH = H - PANEL_TOP - 24;
    const activeIdx = state.selectedDial % count;

    for (let i = 0; i < count; i++) {
      const bridge = lvl.bridges[i];
      const val = state.bridgeDials[i] ?? state.dial;
      const ok = Math.abs(val - bridge.targetUm) <= lvl.tolerance;
      const selected = i === activeIdx;
      const x = startX + i * (panelW + gap);

      ctx.save();
      // Glowing gold border for selected panel
      if (selected) {
        ctx.shadowColor = "rgba(255, 209, 102, 0.85)";
        ctx.shadowBlur = 16;
      }
      ctx.fillStyle = "rgba(18, 17, 46, 0.94)";
      ctx.strokeStyle = selected ? "#ffd166" : "rgba(164, 148, 255, 0.35)";
      ctx.lineWidth = selected ? 3 : 1.5;
      ctx.beginPath();
      ctx.roundRect(x, panelY, panelW, panelH, 14);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Header: DIAL number, TARGET value, red/green lamp
      const cx = x + panelW / 2;
      ctx.fillStyle = selected ? "#ffd166" : "#c6beff";
      ctx.font = "bold 12px ui-monospace, monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(`DIAL ${i + 1}`, x + 14, panelY + 20);

      ctx.fillStyle = "#e4e0ff";
      ctx.font = "12px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.fillText(`TARGET ${bridge.targetUm}`, cx, panelY + 20);

      // Red / green lamp
      ctx.save();
      ctx.fillStyle = ok ? "#38ef7d" : "#ff4d6d";
      ctx.shadowColor = ok ? "#38ef7d" : "#ff4d6d";
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(x + panelW - 20, panelY + 20, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Brass-rimmed round dial
      const dialR = Math.min(34, (panelH - 78) / 2);
      const dialY = panelY + 30 + dialR + 2;

      const faceGrad = ctx.createRadialGradient(cx - dialR * 0.25, dialY - dialR * 0.25, 4, cx, dialY, dialR);
      faceGrad.addColorStop(0, "#1c1f4a");
      faceGrad.addColorStop(1, "#0b0d24");
      ctx.fillStyle = faceGrad;
      ctx.beginPath();
      ctx.arc(cx, dialY, dialR, 0, Math.PI * 2);
      ctx.fill();

      // Brass rim
      const brass = ctx.createLinearGradient(cx - dialR, dialY - dialR, cx + dialR, dialY + dialR);
      brass.addColorStop(0, "#f5d782");
      brass.addColorStop(0.5, "#b5852f");
      brass.addColorStop(1, "#e7c36a");
      ctx.strokeStyle = brass;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, dialY, dialR, 0, Math.PI * 2);
      ctx.stroke();

      // Tick marks around 240-degree sweep (-210° to +30°)
      const startAng = (-210 * Math.PI) / 180;
      const endAng = (30 * Math.PI) / 180;
      for (let v = MIN_UM; v <= MAX_UM; v += 10) {
        const t = (v - MIN_UM) / (MAX_UM - MIN_UM);
        const ang = startAng + t * (endAng - startAng);
        const r1 = dialR - 9;
        const r2 = dialR - 3;
        ctx.strokeStyle = "rgba(255, 255, 255, 0.72)";
        ctx.lineWidth = v % 20 === 0 ? 2 : 1;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * r1, dialY + Math.sin(ang) * r1);
        ctx.lineTo(cx + Math.cos(ang) * r2, dialY + Math.sin(ang) * r2);
        ctx.stroke();
      }

      // Red pointer
      const norm = (val - MIN_UM) / (MAX_UM - MIN_UM);
      const pAng = startAng + norm * (endAng - startAng);
      ctx.strokeStyle = "#ff4d6d";
      ctx.lineWidth = 2.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(cx, dialY);
      ctx.lineTo(cx + Math.cos(pAng) * (dialR - 8), dialY + Math.sin(pAng) * (dialR - 8));
      ctx.stroke();

      // Center cap
      ctx.fillStyle = "#ffd166";
      ctx.beginPath();
      ctx.arc(cx, dialY, 4, 0, Math.PI * 2);
      ctx.fill();

      // 0.00 to 10.00 calibration track
      const trackX = x + 20;
      const trackW = panelW - 40;
      const trackY = dialY + dialR + 18;
      const trackH = 8;

      const toScale = (um) => ((um - MIN_UM) / (MAX_UM - MIN_UM)) * 10;
      const targetScale = toScale(bridge.targetUm);
      const currentScale = toScale(val);
      const tolScale = (lvl.tolerance / (MAX_UM - MIN_UM)) * 10;
      const offBy = Math.abs(currentScale - targetScale);

      // Track background
      ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
      ctx.beginPath();
      ctx.roundRect(trackX, trackY - trackH / 2, trackW, trackH, 4);
      ctx.fill();

      // Green tolerance zone
      const zStart = Math.max(0, targetScale - tolScale) / 10;
      const zEnd = Math.min(10, targetScale + tolScale) / 10;
      ctx.fillStyle = "rgba(56, 239, 125, 0.55)";
      ctx.beginPath();
      ctx.roundRect(trackX + zStart * trackW, trackY - trackH / 2, (zEnd - zStart) * trackW, trackH, 3);
      ctx.fill();

      // White target mark
      const targetX = trackX + (targetScale / 10) * trackW;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(targetX, trackY - 8);
      ctx.lineTo(targetX, trackY + 8);
      ctx.stroke();

      // Red current-value dot
      const dotX = trackX + (currentScale / 10) * trackW;
      ctx.fillStyle = "#ff4d6d";
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(dotX, trackY, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Scale labels (0.00 / 10.00)
      ctx.fillStyle = "rgba(200, 194, 240, 0.72)";
      ctx.font = "10px ui-monospace, monospace";
      ctx.textAlign = "left";
      ctx.fillText("0.00", trackX, trackY + 15);
      ctx.textAlign = "right";
      ctx.fillText("10.00", trackX + trackW, trackY + 15);

      // Status message: green calibrated or red OFF BY value
      ctx.font = "bold 11px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = ok ? "#38ef7d" : "#ff4d6d";
      ctx.fillText(
        ok ? "CALIBRATED" : `OFF BY ${offBy.toFixed(2)}`,
        cx,
        panelY + panelH - 12
      );
    }
  }

  function drawHUD() {
    const lvl = currentLevel();
    const activeIdx = state.selectedDial % lvl.bridges.length;
    const activeBridge = lvl.bridges[activeIdx];
    const m = state.marble || { x: lvl.start.x };
    const exitX = lvl.exit.x + lvl.exit.w / 2;
    const span = Math.max(1, exitX - lvl.start.x);
    const progress = Math.max(0, Math.min(1, (m.x - lvl.start.x) / span));
    const distToExit = Math.max(0, Math.round(exitX - m.x));
    const bridgesDone = lvl.bridges.filter((b) => Math.abs(state.dial - b.targetUm) <= lvl.tolerance).length;
    const errUm = Math.abs(state.dial - activeBridge.targetUm);
    const rangeLow = activeBridge.targetUm - lvl.tolerance;
    const rangeHigh = activeBridge.targetUm + lvl.tolerance;

    ctx.save();
    ctx.textBaseline = "top";

    // Left HUD backing card
    ctx.fillStyle = "rgba(10, 12, 34, 0.72)";
    ctx.strokeStyle = "rgba(164, 148, 255, 0.28)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(14, 10, 355, 82, 10);
    ctx.fill();
    ctx.stroke();

    // Right HUD backing card
    ctx.beginPath();
    ctx.roundRect(W - 216, 10, 202, 68, 10);
    ctx.fill();
    ctx.stroke();

    // Left HUD: level name, progress bar, bridges completed, dial stats
    ctx.textAlign = "left";
    ctx.font = "bold 16px ui-monospace, monospace";
    ctx.fillStyle = "#ffffff";
    ctx.fillText(`LVL ${state.levelIndex + 1}: ${lvl.name.toUpperCase()}`, 24, 16);

    // Progress bar
    const pbX = 24;
    const pbY = 40;
    const pbW = 190;
    const pbH = 8;
    ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
    ctx.beginPath();
    ctx.roundRect(pbX, pbY, pbW, pbH, 4);
    ctx.fill();
    ctx.fillStyle = "#2de2e6";
    ctx.beginPath();
    ctx.roundRect(pbX, pbY, Math.max(6, pbW * progress), pbH, 4);
    ctx.fill();

    ctx.font = "11px ui-monospace, monospace";
    ctx.fillStyle = "#c6beff";
    ctx.fillText(`BRIDGES ${bridgesDone}/${lvl.bridges.length}  •  DIAL ${activeIdx + 1}`, 24, 54);
    ctx.fillText(
      `TARGET ${activeBridge.targetUm}  •  ERR ${errUm.toFixed(1)}  •  RANGE ${rangeLow}–${rangeHigh}  •  TOL ±${lvl.tolerance}`,
      24,
      70
    );

    // Right HUD: TIME, BEST, DISTANCE TO EXIT
    ctx.textAlign = "right";
    ctx.font = "bold 13px ui-monospace, monospace";
    ctx.fillStyle = "#ffffff";
    ctx.fillText(`TIME ${state.runTime.toFixed(1)}s`, W - 24, 16);
    ctx.font = "12px ui-monospace, monospace";
    ctx.fillStyle = "#ffd166";
    ctx.fillText(`BEST ${state.best}`, W - 24, 34);
    ctx.fillStyle = "#7be0ff";
    ctx.fillText(`DISTANCE TO EXIT ${distToExit}m`, W - 24, 52);

    // Phase lights (red, amber, cyan) at top centre
    const plY = 28;
    const plGap = 32;
    const plStartX = W / 2 - plGap;
    ctx.fillStyle = "rgba(10, 12, 34, 0.78)";
    ctx.strokeStyle = "rgba(164, 148, 255, 0.35)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(W / 2 - 58, plY - 16, 116, 32, 16);
    ctx.fill();
    ctx.stroke();

    for (let i = 0; i < PHASES.length; i++) {
      const p = PHASES[i];
      const lx = plStartX + i * plGap;
      const isActive = i === state.phaseIndex;
      ctx.save();
      if (isActive) {
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 14;
      }
      ctx.fillStyle = isActive ? p.color : p.dim;
      ctx.beginPath();
      ctx.arc(lx, plY, isActive ? 9 : 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Calibration instructions before marble release
    if (state.mode === "ready") {
      ctx.textAlign = "center";
      ctx.font = "bold 13px ui-monospace, monospace";
      ctx.fillStyle = "#ffd166";
      ctx.fillText(
        "CALIBRATE DIALS INTO GREEN TOLERANCE, THEN PRESS SPACE OR RELEASE MARBLE",
        W / 2,
        PANEL_TOP - 22
      );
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

  function drawLevel() {
    const lvl = currentLevel();

    // Platforms
    ctx.fillStyle = "#2b305d";
    ctx.strokeStyle = "rgba(164, 148, 255, 0.5)";
    ctx.lineWidth = 2;
    for (const p of lvl.platforms) {
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.strokeRect(p.x, p.y, p.w, p.h);
    }

    // Thin silver bridges with red end caps, dashed amber gap lines, and B1/B2 labels
    for (let i = 0; i < lvl.bridges.length; i++) {
      const b = lvl.bridges[i];
      const val = state.bridgeDials[i] ?? state.dial;
      const ok = Math.abs(val - b.targetUm) <= lvl.tolerance;
      const ratio = Math.max(0.15, Math.min(1.08, val / b.targetUm));
      const drawW = ok ? b.w : b.w * ratio;
      const barH = 8;
      const barY = b.y + 2;

      // Dashed amber line below each gap
      ctx.save();
      ctx.setLineDash([7, 6]);
      ctx.strokeStyle = "rgba(255, 193, 77, 0.78)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y + b.h + 10);
      ctx.lineTo(b.x + b.w, b.y + b.h + 10);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Bridge label (B1, B2, ...)
      ctx.fillStyle = ok ? "#e4f0ff" : "#ffd166";
      ctx.font = "bold 12px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.fillText(`B${i + 1}`, b.x + b.w / 2, b.y + b.h + 26);

      // Thin silver bridge bar (solid only within tolerance)
      ctx.save();
      ctx.globalAlpha = ok ? 1 : 0.42;
      const silver = ctx.createLinearGradient(b.x, barY, b.x, barY + barH);
      silver.addColorStop(0, "#f2f6ff");
      silver.addColorStop(0.5, "#aebad1");
      silver.addColorStop(1, "#6f7d99");
      ctx.fillStyle = silver;
      ctx.fillRect(b.x, barY, drawW, barH);

      // Red end caps
      ctx.fillStyle = "#ff4d6d";
      ctx.fillRect(b.x, barY - 2, 7, barH + 4);
      ctx.fillRect(b.x + drawW - 7, barY - 2, 7, barH + 4);
      ctx.restore();
    }

    // Clogged auger hoppers with rotating screws
    for (const h of lvl.hoppers) {
      ctx.fillStyle = "#22244a";
      ctx.strokeStyle = "rgba(255, 209, 102, 0.65)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(h.x, h.y);
      ctx.lineTo(h.x + h.w, h.y);
      ctx.lineTo(h.x + h.w - 10, h.y + h.h);
      ctx.lineTo(h.x + 10, h.y + h.h);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Rotating auger screw lines
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(h.x + 4, h.y + 4);
      ctx.lineTo(h.x + h.w - 4, h.y + 4);
      ctx.lineTo(h.x + h.w - 12, h.y + h.h - 4);
      ctx.lineTo(h.x + 12, h.y + h.h - 4);
      ctx.closePath();
      ctx.clip();

      const offset = (state.pulse * 12) % 14;
      ctx.strokeStyle = "#ffb703";
      ctx.lineWidth = 2.5;
      for (let sy = h.y - 14 + offset; sy < h.y + h.h + 14; sy += 14) {
        ctx.beginPath();
        ctx.moveTo(h.x, sy);
        ctx.lineTo(h.x + h.w, sy + 9);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Targets
    for (const t of lvl.targets) {
      const ok = Math.abs(state.dial - t.targetUm) <= lvl.tolerance;
      ctx.fillStyle = ok ? "#7be0ff" : "#ffd166";
      ctx.font = "bold 14px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.fillText(t.label, t.x, t.y);
    }

    // Barriers (matching coloured phase posts; open when matching active phase)
    for (const bar of lvl.barriers) {
      const pIdx = bar.phase ?? 0;
      const p = PHASES[pIdx];
      const active = pIdx === state.phaseIndex;
      ctx.save();
      if (active) {
        ctx.globalAlpha = 0.22;
        ctx.setLineDash([5, 5]);
        // Check clogged auger hoppers (disabled in Levels 1 and 2 via empty arrays)
      if (!m.falling) {
        for (const h of lvl.hoppers) {
          if (m.x >= h.x && m.x <= h.x + h.w && m.y + m.r >= h.y) {
            state.combo = 0;
            state.lives = 0;
            state.shake = 9;
            state.mode = "failed";
            setFeedback("CLOGGED IN AUGER HOPPER", "#ff5d8f");
            emitParticles(m.x, m.y, "#ffb703", 18);
            playTone(110, 0.28, "sawtooth", 0.085);
            updateActionLabel();
            return;
          }
        }
      }
    } else {
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 12;
      }
      ctx.fillStyle = active ? p.dim : p.color;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2;
      ctx.fillRect(bar.x, bar.y, bar.w, bar.h);
      ctx.strokeRect(bar.x, bar.y, bar.w, bar.h);
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Glowing green exit post
    const ex = lvl.exit.x + lvl.exit.w / 2;
    const ey = lvl.exit.y;
    const eh = lvl.exit.h;
    ctx.save();
    ctx.shadowColor = "#38ef7d";
    ctx.shadowBlur = 16;
    ctx.fillStyle = "#2b4d3f";
    ctx.fillRect(ex - 4, ey, 8, eh);
    ctx.fillStyle = "#38ef7d";
    ctx.beginPath();
    ctx.arc(ex, ey, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = "#a8ffcb";
    ctx.font = "bold 11px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.fillText("EXIT", ex, ey - 18);

    // Glowing teal marble with fading trail
    if (state.marble) {
      const m = state.marble;
      for (const t of m.trail) {
        ctx.fillStyle = `rgba(45, 226, 230, ${t.alpha * 0.45})`;
        ctx.beginPath();
        ctx.arc(t.x, t.y, m.r * (0.4 + t.alpha * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.save();
      ctx.shadowColor = "#2de2e6";
      ctx.shadowBlur = 18;
      const g = ctx.createRadialGradient(m.x - 4, m.y - 4, 2, m.x, m.y, m.r);
      g.addColorStop(0, "#d8ffff");
      g.addColorStop(0.55, "#2de2e6");
      g.addColorStop(1, "#0d7377");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Debug collision shapes overlay (toggled with G)
    if (state.debug) {
      ctx.save();
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);

      ctx.strokeStyle = "#38ef7d";
      for (const p of lvl.platforms) ctx.strokeRect(p.x, p.y, p.w, p.h);

      ctx.strokeStyle = "#7be0ff";
      for (const b of lvl.bridges) ctx.strokeRect(b.x, b.y, b.w, b.h);

      ctx.strokeStyle = "#ff4d6d";
      for (const bar of lvl.barriers) ctx.strokeRect(bar.x, bar.y, bar.w, bar.h);

      ctx.strokeStyle = "#ffb703";
      for (const h of lvl.hoppers) ctx.strokeRect(h.x, h.y, h.w, h.h);

      ctx.strokeStyle = "#a8ffcb";
      ctx.strokeRect(lvl.exit.x, lvl.exit.y, lvl.exit.w, lvl.exit.h);

      if (state.marble) {
        ctx.strokeStyle = "#ffffff";
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(state.marble.x, state.marble.y, state.marble.r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawOverlay() {
    if (state.mode === "rolling" || state.mode === "ready") return;

    ctx.save();
    ctx.fillStyle = "rgba(7, 10, 28, 0.62)";
    ctx.fillRect(0, 0, W, H);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    if (state.mode === "menu") {
      // Gold title
      ctx.save();
      ctx.shadowColor = "rgba(255, 209, 102, 0.5)";
      ctx.shadowBlur = 18;
      ctx.fillStyle = "#ffd166";
      ctx.font = "bold 40px ui-monospace, monospace";
      ctx.fillText("GRANARY MICROMETER", W / 2, 68);
      ctx.restore();

      // Game description
      ctx.fillStyle = "#d8d4ff";
      ctx.font = "15px system-ui, sans-serif";
      ctx.fillText("Calibrate each micrometer bridge to tolerance and guide the marble through the phase barriers.", W / 2, 114);

      // Campaign progress
      const clearedCount = [0, 1].filter((i) => state.clearedLevels.includes(i)).length;
      ctx.fillStyle = "#7be0ff";
      ctx.font = "bold 13px ui-monospace, monospace";
      ctx.fillText(`CAMPAIGN PROGRESS: ${clearedCount}/2 CLEARED`, W / 2, 152);

      const progW = 240;
      ctx.fillStyle = "rgba(255, 255, 255, 0.15)";
      ctx.beginPath();
      ctx.roundRect(W / 2 - progW / 2, 168, progW, 8, 4);
      ctx.fill();
      ctx.fillStyle = "#38ef7d";
      ctx.beginPath();
      ctx.roundRect(W / 2 - progW / 2, 168, (clearedCount / 2) * progW, 8, 4);
      ctx.fill();

      // Two level cards
      for (const card of getMenuCardRects()) {
        const lvl = LEVELS[card.index];
        const locked = card.index > 0 && !state.clearedLevels.includes(0);
        const cleared = state.clearedLevels.includes(card.index);
        const bestTime = state.bestTimes[card.index];
        const tolScale = (lvl.tolerance / (MAX_UM - MIN_UM)) * 10;

        ctx.save();
        ctx.fillStyle = locked ? "rgba(18, 16, 40, 0.84)" : "rgba(22, 24, 58, 0.94)";
        ctx.strokeStyle = locked ? "rgba(255, 93, 143, 0.45)" : cleared ? "#38ef7d" : "#ffd166";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(card.x, card.y, card.w, card.h, 16);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = "left";
        ctx.fillStyle = locked ? "#8f8aad" : "#ffd166";
        ctx.font = "bold 13px ui-monospace, monospace";
        ctx.fillText(`LEVEL ${card.index + 1}`, card.x + 20, card.y + 28);

        ctx.fillStyle = locked ? "#9c96ba" : "#ffffff";
        ctx.font = "bold 20px ui-monospace, monospace";
        ctx.fillText(lvl.name, card.x + 20, card.y + 56);

        ctx.fillStyle = "#c6beff";
        ctx.font = "13px ui-monospace, monospace";
        ctx.fillText(`Bridges: ${lvl.bridges.length}`, card.x + 20, card.y + 92);
        ctx.fillText(`Hoppers: ${lvl.hoppers.length === 0 ? "None" : lvl.hoppers.length}`, card.x + 20, card.y + 114);
        ctx.fillText(`Tolerance: ±${tolScale.toFixed(2)}`, card.x + 20, card.y + 136);
        ctx.fillText(`Best Time: ${bestTime !== undefined ? `${bestTime.toFixed(1)}s` : "--"}`, card.x + 20, card.y + 158);

        ctx.textAlign = "right";
        ctx.font = "bold 12px ui-monospace, monospace";
        ctx.fillStyle = locked ? "#ff5d8f" : cleared ? "#38ef7d" : "#7be0ff";
        ctx.fillText(locked ? "LOCKED" : cleared ? "CLEARED" : "PLAY", card.x + card.w - 20, card.y + 28);
        ctx.restore();
      }

      ctx.textAlign = "center";
      ctx.fillStyle = "#7be0ff";
      ctx.font = "bold 14px ui-monospace, monospace";
      ctx.fillText("Click a level card or press SPACE to start Level 1", W / 2, 434);
    } else if (state.mode === "paused") {
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 36px ui-monospace, monospace";
      ctx.fillText("PAUSED", W / 2, H / 2 - 12);
      ctx.fillStyle = "#c6beff";
      ctx.font = "17px system-ui, sans-serif";
      ctx.fillText("Tap Pause or press P to resume", W / 2, H / 2 + 26);
    } else if (state.mode === "complete") {
      ctx.fillStyle = "#7be0ff";
      ctx.font = "bold 38px ui-monospace, monospace";
      ctx.fillText("LEVEL COMPLETE", W / 2, H / 2 - 34);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 20px ui-monospace, monospace";
      ctx.fillText(`SCORE ${state.score}  •  BEST ${state.best}`, W / 2, H / 2 + 10);
      ctx.fillStyle = "#ffd166";
      ctx.font = "bold 17px ui-monospace, monospace";
      ctx.fillText("Tap Release Marble or SPACE for Next Level", W / 2, H / 2 + 50);
    } else if (state.mode === "failed") {
      ctx.fillStyle = "#ff5d8f";
      ctx.font = "bold 38px ui-monospace, monospace";
      ctx.fillText("SEALS BREACHED", W / 2, H / 2 - 38);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 22px ui-monospace, monospace";
      ctx.fillText(`SCORE ${state.score}  •  BEST ${state.best}`, W / 2, H / 2 + 8);
      ctx.fillStyle = "#7be0ff";
      ctx.font = "bold 17px ui-monospace, monospace";
      ctx.fillText("Tap Restart or press SPACE", W / 2, H / 2 + 50);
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
    drawLevel();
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
