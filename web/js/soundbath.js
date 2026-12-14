/* Soundbath. One clip, canvas bars, scroll fade into the title. No buttons. */
const OPEN_TITLE = "ASMR · sleep";

(function () {
  const section = document.getElementById("scrolly-open");
  const stage = document.getElementById("soundbath-stage");
  const canvas = document.getElementById("soundbath-canvas");
  const title = document.getElementById("soundbath-title");
  const audio = document.getElementById("asmr-open-audio");
  const bedHint = document.getElementById("open-unlock");
  const lockHint = document.getElementById("soundbath-lock");
  const muteHint = document.getElementById("soundbath-hint");
  const sr = document.getElementById("soundbath-sr");
  const debugEl = document.getElementById("soundbath-debug");
  if (!section || !stage || !canvas || !audio || !canvas.getContext) return;

  if (title) title.textContent = OPEN_TITLE;

  const params = new URLSearchParams(window.location.search);
  const debug = params.get("debug") === "audio";
  const reduced =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let userMuted = params.get("mute") === "1";

  const ctx2d = canvas.getContext("2d", { alpha: true });
  const AMBER = [244, 162, 89];
  const TEAL = [86, 194, 214];
  const WHITE = [236, 246, 248];
  const TARGET = 2.55;

  let envelope = null;
  let duration = 90;
  let unlocked = false;
  let stageIn = false;
  let ended = false;
  let drivingAudio = false;
  let heardOnce = false;
  let parked = false;
  let virtBase = 0;
  let virtStamp = 0;
  let fadeHold = 0;
  let heldTarget = 0;
  let leaveTimer = 0;
  let pendingSeek = null;
  let resumeLock = false;
  let raf = 0;
  let running = true;
  let freq = null;

  let actx = null;
  let gain = null;
  let analyser = null;
  let graphed = false;

  if (debug && debugEl) debugEl.hidden = false;
  if (userMuted && muteHint) muteHint.classList.add("is-muted");

  function clamp(v, a, b) {
    return v < a ? a : v > b ? b : v;
  }

  function hash(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  function mix(a, b, t) {
    return [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
      a[2] + (b[2] - a[2]) * t,
    ];
  }

  function hfColor(amount) {
    const t = clamp(amount, 0, 1);
    const c = t < 0.55 ? mix(AMBER, TEAL, t / 0.55) : mix(TEAL, WHITE, (t - 0.55) / 0.45);
    return "rgb(" + c[0].toFixed(0) + "," + c[1].toFixed(0) + "," + c[2].toFixed(0) + ")";
  }

  function fallbackEnvelope() {
    const rms = [];
    const hf = [];
    for (let i = 0; i < 720; i += 1) {
      const u = i / 719;
      rms.push(0.22 + 0.55 * Math.abs(Math.sin(u * Math.PI * 5.5)));
      hf.push(0.12 + 0.2 * (0.5 + 0.5 * Math.sin(u * 18)));
    }
    return { duration_s: 90, n: 720, rms: rms, hf: hf };
  }

  function applyEnvelope(data) {
    if (!data || !Array.isArray(data.rms) || !data.rms.length) {
      envelope = fallbackEnvelope();
    } else {
      envelope = data;
    }
    duration = Number(envelope.duration_s) > 0 ? Number(envelope.duration_s) : 90;
    if (sr) {
      sr.textContent =
        "Audio waveform of a 90 second ASMR clip. Duration " +
        Math.round(duration) +
        " seconds.";
    }
  }

  fetch("data/asmr_open_envelope.json")
    .then(function (res) {
      if (!res.ok) throw new Error("missing envelope");
      return res.json();
    })
    .then(applyEnvelope)
    .catch(function () {
      applyEnvelope(null);
    });

  function exitPe() {
    const rect = section.getBoundingClientRect();
    const vh = window.innerHeight || 1;
    const remaining = rect.bottom - vh;
    if (remaining >= vh) return 0;
    if (remaining <= 0) return 1;
    return 1 - remaining / vh;
  }

  function presence() {
    if (reduced) return 1;
    const rect = stage.getBoundingClientRect();
    const vh = window.innerHeight || 1;
    const enter = clamp((vh - rect.top) / (vh * 0.5), 0, 1);
    const leave = clamp(rect.bottom / (vh * 0.42), 0, 1);
    return Math.min(enter, leave);
  }

  function virtualNow() {
    const extra = virtStamp ? (performance.now() - virtStamp) / 1000 : 0;
    return virtBase + extra;
  }

  function startVirtual() {
    if (drivingAudio || virtStamp || ended) return;
    virtStamp = performance.now();
  }

  function pauseVirtual() {
    if (!virtStamp) return;
    virtBase += (performance.now() - virtStamp) / 1000;
    virtStamp = 0;
    if (virtBase >= duration) {
      virtBase = duration;
      ended = true;
    }
  }

  function clockTime() {
    if (drivingAudio) {
      if (ended || audio.ended) return duration;
      return audio.currentTime || 0;
    }
    return clamp(virtualNow(), 0, duration);
  }

  function ensureGraph() {
    if (graphed) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    actx = new AC();
    gain = actx.createGain();
    gain.gain.value = 0;
    analyser = actx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.8;
    freq = new Uint8Array(analyser.frequencyBinCount);
    const source = actx.createMediaElementSource(audio);
    source.connect(gain);
    gain.connect(analyser);
    analyser.connect(actx.destination);
    audio.volume = 1;
    graphed = true;
    return true;
  }

  function desiredGain() {
    if (!unlocked || userMuted || !stageIn || ended) return 0;
    const pe = exitPe();
    if (pe >= 1) return 0;
    return TARGET * Math.pow(1 - pe, 1.5);
  }

  function armFade(target, timeConstant, holdMs) {
    if (!actx || !gain) return;
    heldTarget = target;
    fadeHold = performance.now() + holdMs;
    gain.gain.setTargetAtTime(Math.max(0, target), actx.currentTime, timeConstant);
  }

  function tickGain() {
    if (!actx || !gain) return;
    const target = desiredGain();
    if (performance.now() < fadeHold && target >= heldTarget - 0.03) return;
    fadeHold = 0;
    gain.gain.setValueAtTime(Math.max(0, target), actx.currentTime);
  }

  function seekTo(seconds) {
    const t = clamp(seconds, 0, Math.max(0, duration - 0.05));
    if (audio.readyState < 1) pendingSeek = t;
    try {
      audio.currentTime = t;
    } catch (err) {
      pendingSeek = t;
    }
  }

  audio.addEventListener("canplay", function () {
    if (pendingSeek == null) return;
    try {
      audio.currentTime = pendingSeek;
    } catch (err) {
      /* seek again on the next canplay */
    }
    pendingSeek = null;
  });

  audio.addEventListener("ended", function () {
    ended = true;
    if (gain && actx) gain.gain.setValueAtTime(0, actx.currentTime);
  });

  const audioBus = {
    suppressOpen: false,
    unlocked: function () { return unlocked; },
    muted: function () { return userMuted; },
    duckOpen: function () {
      if (!audio || audio.paused) return;
      document.dispatchEvent(new CustomEvent("soundbath-duck"));
      try { audio.pause(); } catch (err) { /* already stopped */ }
      parked = true;
    },
  };
  window.__asmrAudio = audioBus;

  function publishAudio() {
    document.dispatchEvent(new CustomEvent("asmr-audio-state"));
  }

  function ensurePlaying() {
    if (audioBus.suppressOpen) return;
    if (!unlocked || userMuted || !stageIn || ended || !graphed) return;
    if (exitPe() >= 0.999) return;
    if (!audio.paused) {
      tickGain();
      return;
    }
    if (resumeLock) return;
    resumeLock = true;
    document.dispatchEvent(new CustomEvent("soundbath-playing"));
    const pending = audio.play();
    const release = function () { resumeLock = false; };
    if (pending && typeof pending.then === "function") pending.then(release, release);
    else resumeLock = false;
    if (!heardOnce) {
      heardOnce = true;
      parked = false;
      armFade(desiredGain(), 0.5, 1500);
      return;
    }
    if (parked) {
      parked = false;
      armFade(desiredGain(), 0.12, 350);
      return;
    }
    tickGain();
  }

  function parkAtEnd() {
    if (!audio.paused) {
      audio.pause();
      parked = true;
    }
    if (gain && actx) gain.gain.setValueAtTime(0, actx.currentTime);
  }

  function leaveFromTop() {
    pauseVirtual();
    if (!graphed || audio.paused) {
      try { audio.pause(); } catch (err) { /* not started */ }
      return;
    }
    armFade(0, 1 / 3, 1000);
    clearTimeout(leaveTimer);
    leaveTimer = setTimeout(function () {
      if (stageIn) return;
      audio.pause();
      parked = true;
    }, 1000);
  }

  function setStage(vis) {
    if (vis) {
      const wasOut = !stageIn;
      stageIn = true;
      clearTimeout(leaveTimer);
      if (lockHint) lockHint.hidden = unlocked;
      if (!drivingAudio) startVirtual();
      if (unlocked && !userMuted && wasOut) {
        if (!drivingAudio) {
          seekTo(virtualNow());
          pauseVirtual();
          drivingAudio = true;
        }
        ensurePlaying();
      } else if (unlocked && !userMuted) {
        ensurePlaying();
      }
      return;
    }
    const wasIn = stageIn;
    stageIn = false;
    if (lockHint) lockHint.hidden = true;
    if (!wasIn) return;
    const top = section.getBoundingClientRect().top;
    if (top > 0) leaveFromTop();
    else pauseVirtual();
  }

  function onUnlock(event) {
    if (unlocked) return;
    if (event && event.type === "pointerdown" && event.pointerType === "touch") return;
    if (event && event.type === "keydown") {
      const key = event.key || "";
      if (key === "m" || key === "M") return;
    }
    unlockNow();
  }

  function unlockNow() {
    if (unlocked) return;
    unlocked = true;
    if (bedHint) {
      bedHint.classList.add("is-dismissed");
      bedHint.setAttribute("aria-hidden", "true");
    }
    if (lockHint) lockHint.hidden = true;
    document.removeEventListener("pointerdown", onUnlock, true);
    document.removeEventListener("touchend", onUnlock, true);
    document.removeEventListener("keydown", onUnlock, true);
    if (!ensureGraph()) {
      publishAudio();
      return;
    }
    const resumed = actx.resume();
    if (resumed && typeof resumed.catch === "function") resumed.catch(function () {});
    gain.gain.setValueAtTime(0, actx.currentTime);
    const kick = audio.play();
    audio.pause();
    if (kick && typeof kick.catch === "function") kick.catch(function () {});
    publishAudio();
    if (userMuted) return;
    if (stageIn && exitPe() < 1 && !ended) {
      seekTo(virtualNow());
      pauseVirtual();
      drivingAudio = true;
      ensurePlaying();
    }
  }

  function toggleMute() {
    userMuted = !userMuted;
    publishAudio();
    if (muteHint) muteHint.classList.toggle("is-muted", userMuted);
    if (!unlocked) unlockNow();
    if (!graphed) return;
    if (userMuted) {
      armFade(0, 0.1, 300);
      return;
    }
    if (stageIn && exitPe() < 1 && !ended) {
      if (!drivingAudio) {
        seekTo(virtualNow());
        pauseVirtual();
        drivingAudio = true;
      }
      if (audio.paused) ensurePlaying();
      else armFade(desiredGain(), 0.1, 300);
    }
  }

  document.addEventListener("pointerdown", onUnlock, true);
  document.addEventListener("touchend", onUnlock, true);
  document.addEventListener("keydown", onUnlock, true);
  document.addEventListener("keydown", function (event) {
    if (event.repeat) return;
    if (event.key !== "m" && event.key !== "M") return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const tag = event.target && event.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    event.preventDefault();
    toggleMute();
  });

  document.addEventListener("soundbath-duck", function () {
    if (!graphed || audio.paused) return;
    armFade(0, 0.1, 300);
    clearTimeout(leaveTimer);
    leaveTimer = setTimeout(function () {
      if (!audio.paused) audio.pause();
      parked = true;
    }, 300);
  });

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      pauseVirtual();
      if (!audio.paused) {
        if (gain && actx) gain.gain.setValueAtTime(0, actx.currentTime);
        audio.pause();
        parked = true;
      }
      return;
    }
    if (stageIn && unlocked && !userMuted && exitPe() < 1 && !ended) ensurePlaying();
    else if (stageIn && !drivingAudio) startVirtual();
  });

  if (typeof IntersectionObserver === "function") {
    const watch = new IntersectionObserver(
      function (entries) {
        const entry = entries[0];
        setStage(!!entry && entry.intersectionRatio >= 0.5);
      },
      { threshold: [0, 0.25, 0.5, 0.75, 1] }
    );
    watch.observe(stage);
  }

  function syncTransport() {
    if (!unlocked || !drivingAudio || !stageIn) return;
    if (exitPe() >= 0.999) {
      parkAtEnd();
      return;
    }
    if (userMuted || ended) return;
    ensurePlaying();
    tickGain();
  }

  function breathOf(i, now, lit, atEnd) {
    if (reduced || !lit) return 0;
    if (atEnd) {
      return Math.sin(now / 1000 * Math.PI * 2 * 0.25 + hash(i + 3) * Math.PI * 2) * 0.04;
    }
    const x = now / 1000 * 0.35 + i * 0.19;
    const i0 = Math.floor(x);
    const f = x - i0;
    const u = f * f * (3 - 2 * f);
    const a = hash(i0 * 17 + i * 5) * 2 - 1;
    const b = hash((i0 + 1) * 17 + i * 5) * 2 - 1;
    return (a + (b - a) * u) * 0.04;
  }

  function capsule(x, mid, w, h) {
    const hh = Math.max(1, h);
    const r = Math.min(w / 2, hh / 2);
    const y = mid - hh / 2;
    ctx2d.beginPath();
    if (typeof ctx2d.roundRect === "function") {
      ctx2d.roundRect(x, y, w, hh, r);
    } else {
      ctx2d.moveTo(x + r, y);
      ctx2d.arcTo(x + w, y, x + w, y + hh, r);
      ctx2d.arcTo(x + w, y + hh, x, y + hh, r);
      ctx2d.arcTo(x, y + hh, x, y, r);
      ctx2d.arcTo(x, y, x + w, y, r);
    }
    ctx2d.fill();
  }

  let viewW = 0;
  let viewH = 0;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(1.75, window.devicePixelRatio || 1);
    viewW = Math.max(1, rect.width);
    viewH = Math.max(1, rect.height);
    canvas.width = Math.max(1, Math.round(viewW * dpr));
    canvas.height = Math.max(1, Math.round(viewH * dpr));
    ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function draw(now) {
    if (!envelope) return;
    const w = viewW;
    const h = viewH;
    if (w < 2 || h < 2) return;
    const pe = exitPe();
    const fade = presence();
    const n = envelope.rms.length;
    const bars = w <= 820 ? 100 : 200;
    const time = clockTime();
    const atEnd = ended || time >= duration - 0.05;
    const head = atEnd ? 1 : clamp(time / duration, 0, 1);
    const headIndex = head * bars;
    const gap = w / bars;
    const barW = Math.max(1.5, gap * 0.62);
    const mid = h * 0.5;
    const reach = 2.2 + (h * 0.72 - 2.2) * (1 - pe);
    const enter = reduced ? 1 : fade;
    canvas.style.opacity = reduced ? "1" : fade.toFixed(3);
    if (title) {
      const shown = pe * (reduced ? 1 : fade);
      title.style.opacity = shown.toFixed(3);
      title.style.letterSpacing = reduced
        ? "-0.02em"
        : ((1 - pe) * 0.16 - 0.02).toFixed(3) + "em";
    }

    let live = false;
    if (!reduced && drivingAudio && analyser && !audio.paused && !atEnd) {
      analyser.getByteFrequencyData(freq);
      live = true;
    }

    ctx2d.clearRect(0, 0, w, h);
    const tail = bars * 0.12;
    for (let pass = 0; pass < 2; pass += 1) {
      for (let i = 0; i < bars; i += 1) {
        const bin = Math.min(n - 1, Math.round((i / bars) * n));
        const rms = envelope.rms[bin] || 0;
        const lit = atEnd || (headIndex > 0 && i <= headIndex);
        if (pass === 0 && !lit) continue;
        let bh = Math.max(1.4, (rms || 0.04) * reach);
        const stagger = reduced
          ? 1
          : clamp(enter * 1.28 - (i / bars) * 0.28, 0, 1);
        if (lit) {
          let mod = 0;
          if (live && i >= headIndex - tail && i <= headIndex) {
            const u = (i - (headIndex - tail)) / Math.max(1, tail);
            const idx = Math.min(freq.length - 1, Math.floor(u * (freq.length - 1)));
            mod = (freq[idx] / 255 - 0.35) * 0.1;
          }
          bh *= 1 + breathOf(i, now, true, atEnd) + mod;
        }
        const color = hfColor(envelope.hf[bin] || 0);
        const x = i * gap + (gap - barW) / 2;
        ctx2d.fillStyle = color;
        if (pass === 0) {
          ctx2d.globalAlpha = 0.28 * rms * stagger * (1 - pe * 0.4);
          capsule(x - barW * 0.45, mid, barW * 1.9, bh * 1.08);
        } else {
          ctx2d.globalAlpha = (lit ? 0.94 : 0.12) * stagger;
          capsule(x, mid, barW, bh);
        }
      }
    }
    ctx2d.globalAlpha = 1;
  }

  function paintDebug() {
    if (!debug || !debugEl) return;
    const g = gain ? gain.gain.value : 0;
    debugEl.textContent =
      "unlocked=" + (unlocked ? "1" : "0") +
      " playing=" + (!audio.paused ? "1" : "0") +
      " t=" + clockTime().toFixed(2) +
      " gain=" + g.toFixed(3);
  }

  function frame(now) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    const rect = section.getBoundingClientRect();
    const vh = window.innerHeight || 1;
    if (rect.bottom < -vh || rect.top > vh * 2) return;
    if (!drivingAudio && stageIn && !ended && virtualNow() >= duration) {
      pauseVirtual();
      ended = true;
    }
    syncTransport();
    draw(now);
    paintDebug();
  }

  resize();
  window.addEventListener("resize", resize, { passive: true });
  window.addEventListener(
    "scroll",
    function () {
      if (stageIn) syncTransport();
    },
    { passive: true }
  );
  raf = requestAnimationFrame(frame);

  window.addEventListener("pagehide", function () {
    running = false;
    cancelAnimationFrame(raf);
    try { audio.pause(); } catch (err) { /* already stopped */ }
  });
})();
