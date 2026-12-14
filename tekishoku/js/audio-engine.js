(function () {
  const CHANT_LYRICS = [
    { t: 0.0, line: "ねっこが　かわく　あかい　ちを" },
    { t: 3.2, line: "ひゃくの　めを　とじ　まだ　たりない" },
    { t: 6.4, line: "さいごの　ひとりよ　とびらを　あけよ" }
  ];

  const NOTE_FREQ = {
    C3: 130.81, D3: 146.83, Eb3: 155.56, F3: 174.61, G3: 196.00, Ab3: 207.65, B3: 246.94,
    C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.00, A4: 440.00, B4: 493.88,
    C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.00
  };

  let ctx = null;
  let isPlaying = false;
  let loopTimer = null;
  let customBuffer = null;
  let customReversedBuffer = null;
  let customSource = null;
  let synthBuffer = null;
  let synthReversedBuffer = null;
  let currentMode = document.body.closest("[data-archive-page]") || location.pathname.indexOf("sacred-archive") !== -1 ? "cult" : "pop";

  function getRootPrefix() {
    const p = location.pathname;
    if (p.indexOf("/sacred-archive/") !== -1 || p.indexOf("/notes/") !== -1 || p.indexOf("/terms/") !== -1 || p.indexOf("/protocol/") !== -1 || p.indexOf("/quiz/") !== -1 || p.indexOf("/result/") !== -1) {
      return "../";
    }
    if (p.indexOf("/types/") !== -1) {
      return p.match(/\/types\/[^/]+\//) ? "../../" : "../";
    }
    return "./";
  }

  function ensureCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(function () {});
    }
    return ctx;
  }

  function reverseAudioBuffer(audioCtx, buffer) {
    const rev = audioCtx.createBuffer(buffer.numberOfChannels, buffer.length, buffer.sampleRate);
    for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
      const src = buffer.getChannelData(ch);
      const dst = rev.getChannelData(ch);
      for (let i = 0, n = src.length; i < n; i++) {
        dst[i] = src[n - 1 - i];
      }
    }
    return rev;
  }

  async function loadOptionalChant(audioCtx) {
    if (customBuffer) return customBuffer;
    try {
      const res = await fetch(getRootPrefix() + "assets/nopal-chant.mp3", { cache: "no-store" });
      if (!res.ok) return null;
      const arr = await res.arrayBuffer();
      customBuffer = await audioCtx.decodeAudioData(arr);
      customReversedBuffer = reverseAudioBuffer(audioCtx, customBuffer);
      return customBuffer;
    } catch (_) {
      return null;
    }
  }

  // Build an 8-second eerie vocal-like formant phrase buffer ("かわいた こころを...")
  // so reversing it produces real backwards-speech texture even without an external MP3.
  async function ensureSynthChantBuffers(audioCtx) {
    if (synthBuffer) return;
    const sr = audioCtx.sampleRate;
    const dur = 8.4;
    const off = new OfflineAudioContext(1, Math.floor(sr * dur), sr);
    const notes = [
      [0.0, 293.66, 0.55], [0.6, 261.63, 0.55], [1.2, 246.94, 0.7], [2.0, 220.00, 0.9],
      [3.2, 293.66, 0.5], [3.8, 311.13, 0.5], [4.4, 293.66, 0.65], [5.2, 246.94, 0.9],
      [6.4, 261.63, 0.45], [6.9, 246.94, 0.45], [7.4, 207.65, 0.9]
    ];
    notes.forEach(function (n) {
      const t0 = n[0], freq = n[1], len = n[2];
      const osc = off.createOscillator();
      const sub = off.createOscillator();
      const filter = off.createBiquadFilter();
      const gain = off.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(freq, t0);
      osc.frequency.linearRampToValueAtTime(freq * 0.97, t0 + len);
      sub.type = "triangle";
      sub.frequency.setValueAtTime(freq * 2.01, t0);
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(880, t0);
      filter.frequency.exponentialRampToValueAtTime(520, t0 + len);
      filter.Q.value = 4.5;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.16, t0 + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
      osc.connect(filter);
      sub.connect(filter);
      filter.connect(gain);
      gain.connect(off.destination);
      osc.start(t0);
      sub.start(t0);
      osc.stop(t0 + len + 0.02);
      sub.stop(t0 + len + 0.02);
    });
    synthBuffer = await off.startRendering();
    synthReversedBuffer = reverseAudioBuffer(audioCtx, synthBuffer);
  }

  function playTone(audioCtx, freq, time, duration, type, vol) {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type || "triangle";
    osc.frequency.setValueAtTime(freq, time);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(vol || 0.05, time + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(time);
    osc.stop(time + duration + 0.02);
  }

  function schedulePopBar(audioCtx) {
    const now = audioCtx.currentTime + 0.05;
    const step = 0.22;
    const melody = ["C5", "E5", "G5", "E5", "A5", "G5", "E5", "D5", "F5", "A5", "G5", "E5", "D5", "C5", "D5", "E5"];
    const bass = ["C3", "C3", "G3", "G3", "A4", "A4", "F3", "F3"];
    melody.forEach(function (note, idx) {
      playTone(audioCtx, NOTE_FREQ[note], now + idx * step, step * 0.85, "square", 0.026);
    });
    bass.forEach(function (note, idx) {
      playTone(audioCtx, NOTE_FREQ[note] * 0.5, now + idx * step * 2, step * 1.7, "triangle", 0.045);
    });
    if (customReversedBuffer || synthReversedBuffer) {
      const src = audioCtx.createBufferSource();
      const g = audioCtx.createGain();
      src.buffer = customReversedBuffer || synthReversedBuffer;
      g.gain.value = 0.22;
      src.connect(g);
      g.connect(audioCtx.destination);
      src.start(now);
      customSource = src;
    }
    return melody.length * step * 1000;
  }

  function scheduleCultBar(audioCtx) {
    const now = audioCtx.currentTime + 0.05;
    playTone(audioCtx, 65.41, now, 8.2, "sawtooth", 0.028);
    playTone(audioCtx, 69.30, now, 8.2, "sine", 0.042); // unsettling beating
    playTone(audioCtx, 246.94, now + 1.8, 1.5, "sine", 0.022);
    playTone(audioCtx, 233.08, now + 5.2, 1.8, "sine", 0.022);
    if (customBuffer || synthBuffer) {
      const src = audioCtx.createBufferSource();
      const g = audioCtx.createGain();
      src.buffer = customBuffer || synthBuffer;
      src.playbackRate.value = 0.86;
      g.gain.value = 0.42;
      src.connect(g);
      g.connect(audioCtx.destination);
      src.start(now);
      customSource = src;
    }
    return 8400;
  }

  async function startLoop() {
    const audioCtx = ensureCtx();
    if (!audioCtx) return;
    await loadOptionalChant(audioCtx);
    await ensureSynthChantBuffers(audioCtx);
    if (!isPlaying) return;

    function tick() {
      if (!isPlaying) return;
      const ms = currentMode === "cult" ? scheduleCultBar(audioCtx) : schedulePopBar(audioCtx);
      loopTimer = setTimeout(tick, ms);
    }
    tick();
  }

  function stopLoop() {
    isPlaying = false;
    if (loopTimer) {
      clearTimeout(loopTimer);
      loopTimer = null;
    }
    if (customSource) {
      try { customSource.stop(); } catch (_) {}
      customSource = null;
    }
    updateToggleUI();
  }

  function toggle() {
    if (isPlaying) {
      sessionStorage.setItem("nopal_bgm_on", "0");
      stopLoop();
    } else {
      isPlaying = true;
      sessionStorage.setItem("nopal_bgm_on", "1");
      updateToggleUI();
      startLoop();
    }
  }

  function updateToggleUI() {
    const btn = document.getElementById("nopal-bgm-toggle");
    if (!btn) return;
    if (isPlaying) {
      btn.textContent = currentMode === "cult" ? "♪ 聖歌: ON" : "♪ BGM: ON";
      btn.setAttribute("data-active", "1");
    } else {
      btn.textContent = currentMode === "cult" ? "♪ 聖歌: OFF" : "♪ BGM: OFF";
      btn.setAttribute("data-active", "0");
    }
  }

  function mountToggleButton() {
    if (document.getElementById("nopal-bgm-toggle")) return;
    const btn = document.createElement("button");
    btn.id = "nopal-bgm-toggle";
    btn.type = "button";
    const isCult = currentMode === "cult";
    btn.style.cssText = isCult
      ? "position:fixed;top:36px;right:14px;z-index:9999;background:#160808;color:#d6b8b8;border:1px solid #592020;padding:7px 13px;font-size:12px;font-family:inherit;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,0.6);"
      : "position:fixed;top:12px;right:12px;z-index:9999;background:#ffffff;color:#1e293b;border:2px solid #0f172a;border-radius:999px;padding:6px 14px;font-size:12px;font-weight:800;font-family:inherit;cursor:pointer;box-shadow:2px 2px 0 #0f172a;";
    btn.addEventListener("click", toggle);
    document.body.appendChild(btn);
    updateToggleUI();

    if (sessionStorage.getItem("nopal_bgm_on") === "1") {
      const resumeOnce = function () {
        if (!isPlaying && sessionStorage.getItem("nopal_bgm_on") === "1") {
          isPlaying = true;
          updateToggleUI();
          startLoop();
        }
        document.removeEventListener("pointerdown", resumeOnce);
      };
      document.addEventListener("pointerdown", resumeOnce, { once: true });
    }
  }

  async function playClip(reversed, rate) {
    const audioCtx = ensureCtx();
    if (!audioCtx) return;
    await loadOptionalChant(audioCtx);
    await ensureSynthChantBuffers(audioCtx);
    if (customSource) {
      try { customSource.stop(); } catch (_) {}
    }
    const src = audioCtx.createBufferSource();
    src.buffer = reversed ? (customReversedBuffer || synthReversedBuffer) : (customBuffer || synthBuffer);
    src.playbackRate.value = rate || 1.0;
    const g = audioCtx.createGain();
    g.gain.value = 0.65;
    src.connect(g);
    g.connect(audioCtx.destination);
    src.start();
    customSource = src;
  }

  function playClickSfx() {
    if (sessionStorage.getItem("nopal_bgm_on") === "0") return;
    const audioCtx = ensureCtx();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    const mazeStep = parseInt(sessionStorage.getItem("nopal_maze_step") || "-1", 10);

    if (currentMode === "cult" || mazeStep >= 2) {
      // Dry mechanical terminal relay click + faint static tick
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.045);
      gain.gain.setValueAtTime(0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.055);
    } else {
      // Crisp pop UI click
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(720, now);
      osc.frequency.exponentialRampToValueAtTime(1040, now + 0.04);
      gain.gain.setValueAtTime(0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.05);
    }
  }

  function playKeySfx() {
    if (sessionStorage.getItem("nopal_bgm_on") === "0") return;
    const audioCtx = ensureCtx();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(currentMode === "cult" ? 190 : 420, now);
    osc.frequency.exponentialRampToValueAtTime(70, now + 0.025);
    gain.gain.setValueAtTime(0.03, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  function playDoorSealSfx() {
    const audioCtx = ensureCtx();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    // Heavy stone/iron door thud + lingering high-pitched ringing
    const thud = audioCtx.createOscillator();
    const thudG = audioCtx.createGain();
    thud.type = "sine";
    thud.frequency.setValueAtTime(92, now);
    thud.frequency.exponentialRampToValueAtTime(28, now + 0.65);
    thudG.gain.setValueAtTime(0.32, now);
    thudG.gain.exponentialRampToValueAtTime(0.0001, now + 0.75);
    thud.connect(thudG);
    thudG.connect(audioCtx.destination);
    thud.start(now);
    thud.stop(now + 0.8);

    const ring = audioCtx.createOscillator();
    const ringG = audioCtx.createGain();
    ring.type = "sine";
    ring.frequency.setValueAtTime(1920, now + 0.15);
    ringG.gain.setValueAtTime(0.0001, now + 0.15);
    ringG.gain.linearRampToValueAtTime(0.035, now + 0.35);
    ringG.gain.exponentialRampToValueAtTime(0.0001, now + 3.8);
    ring.connect(ringG);
    ringG.connect(audioCtx.destination);
    ring.start(now + 0.15);
    ring.stop(now + 3.9);
  }

  document.addEventListener("click", function (e) {
    const el = e.target.closest("a, button, .option-btn, .cult-card, .type-card, .match-box");
    if (el && el.id !== "nopal-bgm-toggle") {
      playClickSfx();
    }
  });

  document.addEventListener("input", function (e) {
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) {
      playKeySfx();
    }
  });

  function playEvidenceTape() {
    const audioCtx = ensureCtx();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    // Tape hiss + muffled low voice-like hum for recovered audio records
    const bufSize = audioCtx.sampleRate * 3.5;
    const noiseBuf = audioCtx.createBuffer(1, bufSize, audioCtx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.04;
    }
    const noise = audioCtx.createBufferSource();
    noise.buffer = noiseBuf;
    const lp = audioCtx.createBiquadFilter();
    lp.type = "bandpass";
    lp.frequency.value = 640;
    const ng = audioCtx.createGain();
    ng.gain.setValueAtTime(0.35, now);
    ng.gain.exponentialRampToValueAtTime(0.01, now + 3.4);
    noise.connect(lp);
    lp.connect(ng);
    ng.connect(audioCtx.destination);
    noise.start(now);

    [175, 162, 148, 130].forEach((f, idx) => {
      playTone(audioCtx, f, now + 0.3 + idx * 0.72, 0.55, "sawtooth", 0.032);
    });
  }

  window.NopalAudio = {
    CHANT_LYRICS: CHANT_LYRICS,
    toggle: toggle,
    playClip: playClip,
    playDoorSealSfx: playDoorSealSfx,
    playEvidenceTape: playEvidenceTape,
    setMode: function (mode) {
      currentMode = mode;
      updateToggleUI();
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountToggleButton);
  } else {
    mountToggleButton();
  }
})();
