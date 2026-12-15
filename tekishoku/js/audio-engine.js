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

  let voiceActive = false;

  function playVintageVoice(audioCtx, buffer, rate, vol, isCult) {
    if (!buffer || voiceActive) return;
    voiceActive = true;
    const now = audioCtx.currentTime + 0.05;
    const src = audioCtx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.setValueAtTime(rate, now);
    let lfo = null;
    if (isCult) {
      // Unstable tape speed drag & uneven flutter
      lfo = audioCtx.createOscillator();
      const lfoGain = audioCtx.createGain();
      lfo.type = "sine";
      lfo.frequency.value = 0.35 + Math.random() * 0.45;
      lfoGain.gain.value = 0.045;
      lfo.connect(lfoGain);
      lfoGain.connect(src.playbackRate);
      lfo.start(now);
    }

    // Vintage tape / distant speaker filter + subtle haunting echo
    const hp = audioCtx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = isCult ? 190 : 320;
    const lp = audioCtx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = isCult ? 2900 : 2400;

    const mainGain = audioCtx.createGain();
    mainGain.gain.value = vol;

    const delay = audioCtx.createDelay();
    delay.delayTime.value = isCult ? 0.28 : 0.16;
    const echoGain = audioCtx.createGain();
    echoGain.gain.value = isCult ? 0.24 : 0.12;

    src.connect(hp);
    hp.connect(lp);
    lp.connect(mainGain);
    mainGain.connect(audioCtx.destination);

    lp.connect(delay);
    delay.connect(echoGain);
    echoGain.connect(audioCtx.destination);

    src.onended = function () {
      if (lfo) {
        try { lfo.stop(); } catch (_) {}
      }
      voiceActive = false;
      if (customSource === src) customSource = null;
    };
    src.start(now);
    customSource = src;
  }

  function schedulePopBar(audioCtx) {
    const now = audioCtx.currentTime + 0.05;
    const step = 0.24;
    // Slightly detuned vintage amusement park carousel waltz/jingle
    const melody = ["C5", "E5", "G5", "E5", "A5", "G5", "E5", "D5", "F5", "A5", "G5", "E5", "D5", "C5", "D5", "E5"];
    const bass = ["C3", "C3", "G3", "G3", "A4", "A4", "F3", "F3"];
    melody.forEach(function (note, idx) {
      const detune = (idx % 3 === 0) ? 0.996 : 1.0;
      playTone(audioCtx, NOTE_FREQ[note] * detune, now + idx * step, step * 0.85, "triangle", 0.036);
    });
    bass.forEach(function (note, idx) {
      playTone(audioCtx, NOTE_FREQ[note] * 0.5, now + idx * step * 2, step * 1.7, "sine", 0.045);
    });
    playVintageVoice(audioCtx, customReversedBuffer || synthReversedBuffer, 1.15, 0.34, false);
    return melody.length * step * 1000;
  }

  function playSlidingTone(audioCtx, freqStart, freqEnd, startTime, duration, type, volume) {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freqStart, startTime);
    osc.frequency.linearRampToValueAtTime(freqEnd, startTime + duration);
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + Math.min(0.35, duration * 0.3));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.05);
  }

  function playShariSfx(audioCtx, startTime) {
    const dur = 0.55;
    const len = Math.floor(audioCtx.sampleRate * dur);
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const t = i / audioCtx.sampleRate;
      const burst = (Math.sin(t * 48) > 0.25 ? 1 : 0.08);
      data[i] = (Math.random() * 2 - 1) * burst * Math.exp(-t * 4.2);
    }
    const src = audioCtx.createBufferSource();
    src.buffer = buf;
    const bp = audioCtx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 3400 + Math.random() * 1400;
    bp.Q.value = 3.2;
    const gain = audioCtx.createGain();
    gain.gain.value = 0.055;
    src.connect(bp);
    bp.connect(gain);
    if (typeof audioCtx.createStereoPanner === "function") {
      const pan = audioCtx.createStereoPanner();
      pan.pan.value = (Math.random() * 1.7) - 0.85;
      gain.connect(pan);
      pan.connect(audioCtx.destination);
    } else {
      gain.connect(audioCtx.destination);
    }
    src.start(startTime);
  }

  function scheduleCultBar(audioCtx) {
    const now = audioCtx.currentTime + 0.04;
    const nextMs = Math.floor(2600 + Math.random() * 4800); // Irregular tempo (2.6s - 7.4s)
    const durSec = nextMs / 1000 + 0.6;
    const tier = parseInt(localStorage.getItem("nopal_clearance_tier") || "1", 10);

    // Drifting low dissonant drones with pitch sag (sickening tape stretch)
    const baseLow = 58 + Math.random() * 9;
    playSlidingTone(audioCtx, baseLow, baseLow * (0.94 + Math.random() * 0.04), now, durSec, "sawtooth", 0.022);
    playSlidingTone(audioCtx, baseLow + 3.4, baseLow + 1.8 + Math.random() * 2.5, now, durSec, "sine", 0.038);

    // Stereo "shari-shari / kari-kari" needle scraping starts from Tier 2+
    if (tier >= 2) {
      const scrapes = tier >= 3 ? 2 : 1;
      for (let s = 0; s < scrapes; s++) {
        playShariSfx(audioCtx, now + 0.25 + Math.random() * Math.max(0.5, nextMs / 1000 - 0.9));
      }
    }

    // Unpredictable off-grid tritone / minor-2nd whispers & tinnitus pulses
    const pulseCount = 2 + Math.floor(Math.random() * 4);
    const dissonantPool = [185.0, 196.0, 207.65, 233.08, 246.94, 277.18, 311.13];
    for (let i = 0; i < pulseCount; i++) {
      const offset = Math.random() * (nextMs / 1000 - 0.5);
      const pDur = 0.35 + Math.random() * 1.9;
      const f = dissonantPool[Math.floor(Math.random() * dissonantPool.length)] * (0.97 + Math.random() * 0.06);
      playSlidingTone(audioCtx, f, f * (0.93 + Math.random() * 0.05), now + offset, pDur, Math.random() < 0.35 ? "triangle" : "sine", 0.018);
    }

    // Faint erratic high-pitched ear-ringing spike
    if (Math.random() < 0.55) {
      const ringOffset = Math.random() * (nextMs / 1000 - 0.4);
      playSlidingTone(audioCtx, 1890 + Math.random() * 240, 1820, now + ringOffset, 0.9 + Math.random() * 1.1, "sine", 0.006);
    }

    // Voice chant with slightly unstable playback rate
    if (Math.random() < 0.78) {
      const erraticRate = 0.82 + Math.random() * 0.11;
      playVintageVoice(audioCtx, customBuffer || synthBuffer, erraticRate, 0.70, true);
    }
    return nextMs;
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
    voiceActive = false;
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
    const headerNav = !isCult ? document.querySelector(".header-nav") : null;
    if (headerNav) {
      btn.style.cssText = "background:#ffffff;color:#1e293b;border:2px solid #0f172a;border-radius:999px;padding:5px 10px;font-size:11px;font-weight:800;font-family:inherit;cursor:pointer;box-shadow:2px 2px 0 #0f172a;white-space:nowrap;flex-shrink:0;";
      headerNav.insertBefore(btn, headerNav.firstChild);
    } else {
      btn.style.cssText = isCult
        ? "position:fixed;top:36px;right:14px;z-index:9999;background:#160808;color:#d6b8b8;border:1px solid #592020;padding:7px 13px;font-size:12px;font-family:inherit;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,0.6);"
        : "position:fixed;top:12px;right:12px;z-index:9999;background:#ffffff;color:#1e293b;border:2px solid #0f172a;border-radius:999px;padding:6px 14px;font-size:12px;font-weight:800;font-family:inherit;cursor:pointer;box-shadow:2px 2px 0 #0f172a;";
      document.body.appendChild(btn);
    }
    btn.addEventListener("click", toggle);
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
    if (currentMode !== "cult" && sessionStorage.getItem("nopal_bgm_on") === "0") return;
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
      gain.gain.setValueAtTime(0.14, now);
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
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.05);
    }
  }

  function playKeySfx() {
    if (currentMode !== "cult" && sessionStorage.getItem("nopal_bgm_on") === "0") return;
    const audioCtx = ensureCtx();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(currentMode === "cult" ? 190 : 420, now);
    osc.frequency.exponentialRampToValueAtTime(70, now + 0.025);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  function playDoorSealSfx() {
    if (navigator.vibrate) {
      try { navigator.vibrate([90, 40, 140]); } catch (_) {}
    }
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
    const dur = 3.6;

    // 1. Continuous analog cassette tape hiss + 60Hz room hum
    const bufSize = Math.floor(audioCtx.sampleRate * dur);
    const noiseBuf = audioCtx.createBuffer(1, bufSize, audioCtx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufSize; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.04 * white) / 1.04;
      data[i] = lastOut * 0.45 + white * 0.035;
    }
    const noise = audioCtx.createBufferSource();
    noise.buffer = noiseBuf;

    const hp = audioCtx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 180;
    const lp = audioCtx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 2600;
    const ng = audioCtx.createGain();
    ng.gain.setValueAtTime(0.01, now);
    ng.gain.linearRampToValueAtTime(0.26, now + 0.12);
    ng.gain.setValueAtTime(0.24, now + dur - 0.25);
    ng.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(hp);
    hp.connect(lp);
    lp.connect(ng);
    ng.connect(audioCtx.destination);
    noise.start(now);

    // 2. Subtle 60Hz electrical room hum
    const hum = audioCtx.createOscillator();
    const humG = audioCtx.createGain();
    hum.type = "sine";
    hum.frequency.value = 60;
    humG.gain.setValueAtTime(0.05, now);
    humG.gain.exponentialRampToValueAtTime(0.001, now + dur);
    hum.connect(humG);
    humG.connect(audioCtx.destination);
    hum.start(now);
    hum.stop(now + dur);

    // 3. Muffled speech-like formant murmur (sweeping bandpass-filtered breath/noise, no beeps)
    const murmur = audioCtx.createBufferSource();
    murmur.buffer = noiseBuf;
    const formant = audioCtx.createBiquadFilter();
    formant.type = "bandpass";
    formant.Q.value = 5.5;
    formant.frequency.setValueAtTime(420, now + 0.3);
    formant.frequency.linearRampToValueAtTime(780, now + 0.9);
    formant.frequency.linearRampToValueAtTime(340, now + 1.5);
    formant.frequency.linearRampToValueAtTime(660, now + 2.2);
    formant.frequency.linearRampToValueAtTime(290, now + 3.0);
    const mg = audioCtx.createGain();
    mg.gain.setValueAtTime(0.001, now);
    mg.gain.linearRampToValueAtTime(0.32, now + 0.45);
    mg.gain.linearRampToValueAtTime(0.08, now + 1.15);
    mg.gain.linearRampToValueAtTime(0.38, now + 1.85);
    mg.gain.exponentialRampToValueAtTime(0.001, now + 3.2);
    murmur.connect(formant);
    formant.connect(mg);
    mg.connect(audioCtx.destination);
    murmur.start(now);

    // 4. Mechanical cassette stop click at end
    const click = audioCtx.createOscillator();
    const clickG = audioCtx.createGain();
    click.type = "square";
    click.frequency.setValueAtTime(140, now + 3.38);
    click.frequency.exponentialRampToValueAtTime(42, now + 3.43);
    clickG.gain.setValueAtTime(0.16, now + 3.38);
    clickG.gain.exponentialRampToValueAtTime(0.0001, now + 3.44);
    click.connect(clickG);
    clickG.connect(audioCtx.destination);
    click.start(now + 3.38);
    click.stop(now + 3.45);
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
