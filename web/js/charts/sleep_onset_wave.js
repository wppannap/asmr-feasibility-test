/* Full-width sleep-aid waveform. Six triggers play on click, loudest at the left. */
const PROPS = [
  {
    caption: "Earpick scratching",
    anchor: 0.09,
    zone: [0, 0.16],
    audio: "audio/earpick_scratching.mp3",
    gain: 1,
    accent: "#f4a259",
    img: "img/soundscape/earpick.jpg?v=20261214c",
    alt: "Bamboo earpick with a fluffy puff",
  },
  {
    caption: "Fingernail tapping",
    anchor: 0.25,
    zone: [0.16, 0.33],
    audio: "audio/fingernail_tapping.mp3",
    gain: 0.9,
    accent: "#e8a04a",
    img: "img/soundscape/fingernail.jpg?v=20261214c",
    alt: "Fingertips tapping concentric ripples",
  },
  {
    caption: "Makeup brush",
    anchor: 0.42,
    zone: [0.33, 0.5],
    audio: "audio/makeup_brush.mp3",
    gain: 0.76,
    accent: "#e87a64",
    img: "img/soundscape/brush.jpg?v=20261214c",
    alt: "A soft fluffy makeup brush",
  },
  {
    caption: "Sponge foam",
    anchor: 0.58,
    zone: [0.5, 0.67],
    audio: "audio/sponge_foam.mp3",
    gain: 0.62,
    accent: "#c98478",
    img: "img/soundscape/sponge.jpg?v=20261214c",
    alt: "A porous teardrop cosmetic sponge",
  },
  {
    caption: "Soft silicone",
    anchor: 0.75,
    zone: [0.67, 0.84],
    audio: "audio/soft_silicone.mp3",
    gain: 0.48,
    accent: "#56c2d6",
    img: "img/soundscape/soft_silicone.png?v=20261214e",
    alt: "An oval soft silicone tactile pad",
  },
  {
    caption: "Whisper fluffy mic",
    anchor: 0.91,
    zone: [0.84, 1],
    audio: "audio/whisper_fluffy_mic.mp3",
    gain: 0.36,
    accent: "#7fd3e2",
    img: "img/soundscape/mic.jpg?v=20261214c",
    alt: "A microphone with a fluffy windscreen",
  },
];

const CLIP = 10;
const FADE_IN = 0.15;
const FADE_OUT = 0.35;
const RING_C = 100;

function clamp(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function svgEl(name, attrs) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", name);
  Object.entries(attrs || {}).forEach(([k, v]) => node.setAttribute(k, String(v)));
  return node;
}

function hash(i) {
  let x = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

function baseEnergy(x) {
  if (x < 0.33) return 1 - (1 - 0.85) * (x / 0.33);
  if (x < 0.66) return 0.55 - (0.55 - 0.25) * ((x - 0.33) / 0.33);
  return 0.18 - (0.18 - 0.04) * ((x - 0.66) / 0.34);
}

function mixHex(a, b, t) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return "#" + pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, "0")).join("");
}

function tone(x) {
  if (x < 0.45) return mixHex("#f4a259", "#e87a64", x / 0.45);
  return mixHex("#e87a64", "#56c2d6", (x - 0.45) / 0.55);
}

function energyAt(x) {
  return baseEnergy(clamp(x));
}

function buildBars(n) {
  const bars = [];
  for (let i = 0; i < n; i += 1) {
    const u = i / (n - 1);
    const x = Math.pow(u, 1.35);
    const h = hash(i + 3);
    let e = baseEnergy(x);
    let spike = false;
    if (x < 0.33 && h < 0.17) {
      e = Math.min(1, e * (2.4 + hash(i + 91) * 2.2));
      spike = true;
    } else if (x < 0.66 && h < 0.05) {
      e = Math.min(0.7, e * (1.5 + hash(i + 17) * 0.7));
    } else if (x >= 0.965) {
      e = 0.045;
    } else if (x >= 0.66) {
      e *= 0.84 + 0.16 * Math.sin(x * 21);
    } else {
      e *= 0.78 + hash(i + 8) * 0.28;
    }
    bars.push({ x, e: Math.max(0.02, Math.min(1, e)), spike, burst: false, node: null });
  }
  return bars;
}

export function render(container) {
  if (!container) return;
  if (container._fadeStop) container._fadeStop();
  container.replaceChildren();
  container.classList.add("fx-stage");

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mobileQuery = window.matchMedia("(max-width: 767px)");
  const track = container.closest(".onset-scroll");

  const wrap = document.createElement("div");
  wrap.className = "fx-canvas-wrap";
  const vignette = document.createElement("div");
  vignette.className = "fx-vignette";
  const canvas = document.createElement("canvas");
  canvas.className = "fx-sparks";
  canvas.setAttribute("aria-hidden", "true");
  const svg = svgEl("svg", {
    class: "fx-wave",
    viewBox: "0 0 1600 520",
    preserveAspectRatio: "xMidYMid meet",
    role: "img",
    "aria-label": "Sensory stimulation over the video timeline, loudest on the left and fading toward sleep on the right",
  });
  const leaders = svgEl("svg", { class: "fx-leaders", "aria-hidden": "true" });
  const zoneLayer = svgEl("g", { class: "fx-zones" });
  const barLayer = svgEl("g", { class: "fx-bars" });
  svg.append(zoneLayer, barLayer);

  const G = { W: 1600, H: 520, left: 78, right: 1548, mid: 240, amp: 150, base: 444 };
  let bars = [];
  let barKey = "";

  const breath = svgEl("line", {
    stroke: "#56c2d6", "stroke-width": "1.2", "stroke-linecap": "round", "stroke-opacity": "0.12",
  });
  const playhead = svgEl("line", {
    stroke: "#f4a259", "stroke-width": "1.4", "stroke-linecap": "round",
  });
  svg.append(breath, playhead);

  const vu = svgEl("g", { class: "fx-vu" });
  const vuSegs = [];
  for (let i = 0; i < 10; i += 1) {
    const seg = svgEl("rect", { width: 8, height: 8, rx: 2, fill: "#f0ece3", "fill-opacity": "0.06" });
    vu.appendChild(seg);
    vuSegs.push(seg);
  }
  svg.appendChild(vu);

  const axis = svgEl("g", { class: "fx-axes", "aria-hidden": "true" });
  const axisLine = svgEl("line", { stroke: "#98a4be", "stroke-width": "1.15", "stroke-linecap": "round" });
  const axisArrow = svgEl("path", { fill: "#98a4be" });
  const baseLine = svgEl("line", { stroke: "#98a4be", "stroke-width": "1.15", "stroke-linecap": "round" });
  const baseArrow = svgEl("path", { fill: "none", stroke: "#98a4be", "stroke-width": "1.15", "stroke-linecap": "round", "stroke-linejoin": "round" });
  axis.append(axisLine, axisArrow, baseLine, baseArrow);
  function axisText(text, attrs) {
    const node = svgEl("text", Object.assign({
      fill: "#f0ece3",
      "font-family": "system-ui, -apple-system, sans-serif",
      "font-weight": "400",
    }, attrs));
    node.textContent = text;
    return node;
  }
  const highLab = axisText("High Sensory Intensity", { "text-anchor": "middle", "font-size": "13" });
  const lowLab = axisText("Low Intensity", { "text-anchor": "middle", "font-size": "13" });
  axis.append(highLab, lowLab);
  const ticks = [0, 0.3, 0.7, 1].map(() => svgEl("line", { stroke: "#98a4be", "stroke-width": "1.15" }));
  ticks.forEach((tick) => axis.appendChild(tick));
  const stageLabs = [
    [0.15, "0%\u201330%", "High Stimulation \u00b7 Grab Attention"],
    [0.5, "30%\u201370%", "Moderate \u00b7 Rhythmic & Soothing"],
    [0.85, "70%\u2013100%", "Low Stimulation \u00b7 Drift to Sleep"],
  ].map(([t, range, name]) => {
    const a = axisText(range, { "text-anchor": "middle", "font-size": "13", "font-weight": "650" });
    const b = axisText(name, { "text-anchor": "middle", "font-size": "12", fill: "#98a4be" });
    axis.append(a, b);
    return { t, a, b };
  });
  const xTitle = axisText("Video Timeline & Sensory Stimulation Level", { "text-anchor": "middle", "font-size": "13" });
  axis.appendChild(xTitle);
  svg.appendChild(axis);

  const knob = svgEl("g");
  knob.appendChild(svgEl("circle", { r: 16, fill: "none", stroke: "#98a4be", "stroke-width": "1.25" }));
  knob.appendChild(svgEl("circle", { r: 2.4, fill: "#f0ece3" }));
  const needle = svgEl("line", { x1: 0, y1: 0, x2: 0, y2: -10, stroke: "#f0ece3", "stroke-width": "1.6", "stroke-linecap": "round" });
  knob.appendChild(needle);
  svg.appendChild(knob);

  const triggers = document.createElement("div");
  triggers.className = "fx-triggers";

  function ring() {
    const node = svgEl("svg", { class: "fx-ring", viewBox: "0 0 26 26", "aria-hidden": "true" });
    node.appendChild(svgEl("circle", {
      cx: "13", cy: "13", r: "11.2", fill: "none", stroke: "currentColor", "stroke-width": "1.15", "stroke-opacity": "0.55",
    }));
    const prog = svgEl("circle", {
      class: "fx-ring-prog",
      cx: "13", cy: "13", r: "11.2", fill: "none", stroke: "currentColor", "stroke-width": "1.6",
      "stroke-linecap": "round", pathLength: "100", "stroke-dasharray": "100", "stroke-dashoffset": "100",
      transform: "rotate(-90 13 13)",
    });
    node.appendChild(prog);
    return { node, prog };
  }

  const propEls = PROPS.map((prop) => {
    const zone = svgEl("rect", {
      class: "fx-zone", fill: prop.accent, "fill-opacity": "0.14", opacity: "0",
    });
    zoneLayer.appendChild(zone);
    const el = document.createElement("figure");
    el.className = "fx-prop";
    el.style.color = prop.accent;
    const img = document.createElement("img");
    img.src = prop.img;
    img.alt = prop.alt;
    const cap = document.createElement("figcaption");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "fx-play";
    btn.setAttribute("aria-label", "Play " + prop.caption);
    btn.setAttribute("aria-pressed", "false");
    const rings = ring();
    btn.appendChild(rings.node);
    const play = svgEl("svg", { class: "fx-glyph fx-glyph-play", viewBox: "0 0 12 12", "aria-hidden": "true" });
    play.appendChild(svgEl("path", { d: "M3.6 1.8 L10 6 L3.6 10.2 Z", fill: "currentColor" }));
    const pause = svgEl("svg", { class: "fx-glyph fx-glyph-pause", viewBox: "0 0 12 12", "aria-hidden": "true" });
    pause.appendChild(svgEl("path", { d: "M2.8 1.8 h2.1 v8.4 h-2.1 Z M7.1 1.8 h2.1 v8.4 h-2.1 Z", fill: "currentColor" }));
    btn.append(play, pause);
    const label = document.createElement("span");
    label.textContent = prop.caption;
    cap.append(btn, label);
    const note = document.createElement("p");
    note.className = "fx-prop-note";
    note.hidden = true;
    note.textContent = "Audio pending";
    const media = document.createElement("audio");
    media.preload = "none";
    el.append(img, cap, note, media);
    return { ...prop, el, img, btn, note, media, zoneEl: zone, ring: rings.prog, level: 0, playing: false, stopping: false };
  });
  triggers.append(...propEls.map((p) => p.el));

  const table = document.createElement("table");
  table.className = "sr-only";
  const caption = document.createElement("caption");
  caption.textContent = "Six sleep-aid triggers from loudest to softest";
  const tbody = document.createElement("tbody");
  PROPS.forEach((prop) => {
    const tr = document.createElement("tr");
    [prop.caption, prop.gain.toFixed(2)].forEach((cell) => {
      const td = document.createElement("td");
      td.textContent = String(cell);
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });
  table.append(caption, tbody);

  wrap.append(vignette, canvas, svg, leaders);
  container.append(wrap, triggers, table);

  propEls.forEach((prop) => {
    prop.media.addEventListener("error", function () {
      if (!prop.media.getAttribute("src")) return;
      markMissing(prop);
    });
    prop.el.addEventListener("click", function (event) {
      if (event.target && event.target.closest && event.target.closest(".fx-prop-note")) return;
      toggle(prop);
    });
  });

  let active = null;

  function audioBus() {
    return window.__asmrAudio || null;
  }

  function claimMix() {
    const bus = audioBus();
    if (!bus) return;
    bus.suppressOpen = true;
    try { bus.duckOpen(); } catch (err) { /* hero already quiet */ }
  }

  function releaseMix() {
    if (active) return;
    const bus = audioBus();
    if (bus) bus.suppressOpen = false;
  }

  function setRing(prop, u) {
    prop.ring.setAttribute("stroke-dashoffset", (RING_C * (1 - clamp(u))).toFixed(2));
  }

  function hardStop(prop) {
    prop.playing = false;
    prop.stopping = false;
    prop.el.classList.remove("is-playing");
    prop.btn.setAttribute("aria-pressed", "false");
    prop.btn.setAttribute("aria-label", "Play " + prop.caption);
    prop.zoneEl.setAttribute("opacity", "0");
    prop.level = 0;
    setRing(prop, 0);
    try {
      prop.media.pause();
      prop.media.currentTime = 0;
      prop.media.volume = 0;
    } catch (err) { /* not seekable */ }
  }

  function markMissing(prop) {
    if (prop._failed) return;
    prop._failed = true;
    hardStop(prop);
    if (active === prop) active = null;
    releaseMix();
    prop.note.hidden = false;
    clearTimeout(prop._noteT);
    prop._noteT = setTimeout(function () { prop.note.hidden = true; }, 2200);
  }

  function toggle(prop) {
    if (prop.playing && !prop.stopping) {
      prop.stopping = true;
      prop.stopAt = performance.now() + FADE_OUT * 1000;
      return;
    }
    if (prop.stopping) return;
    propEls.forEach(function (other) {
      if (other !== prop && (other.playing || other.stopping)) hardStop(other);
    });
    prop._failed = false;
    prop.note.hidden = true;
    try {
      if (!prop.media.getAttribute("src") || prop.media.error) prop.media.src = prop.audio;
      prop.media.currentTime = 0;
    } catch (err) { /* not seekable yet */ }
    prop.playing = true;
    prop.stopping = false;
    prop.t0 = performance.now();
    prop.level = 0;
    active = prop;
    prop.el.classList.add("is-playing");
    prop.btn.setAttribute("aria-pressed", "true");
    prop.btn.setAttribute("aria-label", "Pause " + prop.caption);
    prop.zoneEl.setAttribute("opacity", "1");
    claimMix();
    const pending = prop.media.play();
    if (pending && typeof pending.catch === "function") {
      pending.catch(function () {
        if (prop.media.error) markMissing(prop);
      });
    }
  }

  function tickAudio(now) {
    if (!active || !active.playing) return;
    const prop = active;
    const elapsed = (now - prop.t0) / 1000;
    const known = prop.media.duration;
    const dur = known && isFinite(known) ? Math.min(CLIP, known) : CLIP;
    const bus = audioBus();
    const muted = bus && bus.muted && bus.muted();
    let target = muted ? 0 : prop.gain;
    if (elapsed < FADE_IN) target *= clamp(elapsed / FADE_IN);
    if (!prop.stopping && elapsed > dur - FADE_OUT) target *= clamp((dur - elapsed) / FADE_OUT);
    if (prop.stopping) target = 0;
    prop.level += (target - prop.level) * 0.42;
    if (prop.level < 0.004) prop.level = 0;
    try { prop.media.volume = clamp(prop.level); } catch (err) { /* not ready */ }
    setRing(prop, prop.stopping ? 0 : elapsed / dur);
    const done = prop.stopping ? (now >= prop.stopAt || prop.level === 0) : elapsed >= dur;
    if (!done) return;
    hardStop(prop);
    if (active === prop) active = null;
    releaseMix();
  }

  function hotZone() {
    if (!active || !active.playing || active.stopping) return null;
    return active.zone;
  }

  function positionBar(bar) {
    const px = G.left + bar.x * (G.right - G.left);
    const h = Math.max(1.6, bar.e * G.amp);
    const w = 3.1 * (1 - bar.x) + 0.85;
    const node = bar.node;
    node.setAttribute("x", (px - w / 2).toFixed(2));
    node.setAttribute("y", (G.mid - h / 2).toFixed(2));
    node.setAttribute("width", w.toFixed(2));
    node.setAttribute("height", h.toFixed(2));
    node.setAttribute("rx", (w / 2).toFixed(2));
  }

  function ensureBars() {
    const span = Math.max(1, G.right - G.left);
    const n = Math.max(170, Math.round(span / 5.8));
    const key = n + ":" + Math.round(span);
    if (key === barKey) {
      bars.forEach(positionBar);
      return;
    }
    barKey = key;
    bars = buildBars(n);
    barLayer.replaceChildren();
    bars.forEach((bar) => {
      const rect = svgEl("rect", { fill: "#f0ece3", "fill-opacity": "0.12" });
      bar.node = rect;
      barLayer.appendChild(rect);
      positionBar(bar);
    });
  }

  function layoutFrame() {
    const W = wrap.clientWidth;
    const H = wrap.clientHeight;
    if (W < 40 || H < 40) return false;
    G.W = W;
    G.H = H;
    G.left = Math.max(72, Math.min(96, W * 0.055));
    G.right = W - Math.max(44, Math.min(64, W * 0.04));
    const labelRoom = 72;
    const iconRoom = 136;
    G.base = H - labelRoom;
    const barRoom = Math.max(120, G.base - 18 - iconRoom);
    G.amp = Math.min(200, barRoom * 0.86);
    G.mid = iconRoom + (G.base - 18 - iconRoom) / 2;
    svg.setAttribute("viewBox", "0 0 " + W.toFixed(1) + " " + H.toFixed(1));
    ensureBars();
    propEls.forEach((prop) => {
      const x0 = G.left + prop.zone[0] * (G.right - G.left);
      const x1 = G.left + prop.zone[1] * (G.right - G.left);
      const midU = (prop.zone[0] + prop.zone[1]) / 2;
      const reach = Math.max(16, energyAt(midU) * G.amp * 0.52);
      prop.zoneEl.setAttribute("x", x0.toFixed(1));
      prop.zoneEl.setAttribute("y", (G.mid - reach).toFixed(1));
      prop.zoneEl.setAttribute("width", Math.max(1, x1 - x0).toFixed(1));
      prop.zoneEl.setAttribute("height", (reach * 2).toFixed(1));
    });
    breath.setAttribute("x1", (G.left + 0.965 * (G.right - G.left)).toFixed(1));
    breath.setAttribute("x2", G.right.toFixed(1));
    playhead.setAttribute("y1", (G.mid - G.amp * 0.58).toFixed(1));
    playhead.setAttribute("y2", (G.mid + G.amp * 0.58).toFixed(1));
    const vuX = G.left - 22;
    vuSegs.forEach((seg, i) => {
      seg.setAttribute("x", vuX.toFixed(1));
      seg.setAttribute("y", (G.mid - 52 + (9 - i) * 11).toFixed(1));
    });
    axisLine.setAttribute("x1", "42");
    axisLine.setAttribute("x2", "42");
    axisLine.setAttribute("y1", (G.mid - G.amp * 0.62).toFixed(1));
    axisLine.setAttribute("y2", (G.mid + G.amp * 0.5).toFixed(1));
    const tip = G.mid - G.amp * 0.7;
    axisArrow.setAttribute("d", "M42 " + tip.toFixed(1) + " L49 " + (tip + 12).toFixed(1) + " L35 " + (tip + 12).toFixed(1) + " Z");
    const highY = G.mid - Math.max(72, G.amp * 0.28);
    const lowY = G.mid + Math.max(78, G.amp * 0.32);
    highLab.setAttribute("x", "16");
    highLab.setAttribute("y", highY.toFixed(1));
    highLab.setAttribute("transform", "rotate(-90 16 " + highY.toFixed(1) + ")");
    lowLab.setAttribute("x", "16");
    lowLab.setAttribute("y", lowY.toFixed(1));
    lowLab.setAttribute("transform", "rotate(-90 16 " + lowY.toFixed(1) + ")");
    baseLine.setAttribute("x1", G.left.toFixed(1));
    baseLine.setAttribute("x2", (G.right - 12).toFixed(1));
    baseLine.setAttribute("y1", G.base.toFixed(1));
    baseLine.setAttribute("y2", G.base.toFixed(1));
    const ax = G.right - 8;
    baseArrow.setAttribute("d", "M" + (ax - 12).toFixed(1) + " " + (G.base - 4.5).toFixed(1) + " L" + (ax + 4).toFixed(1) + " " + G.base.toFixed(1) + " L" + (ax - 12).toFixed(1) + " " + (G.base + 4.5).toFixed(1));
    ticks.forEach((tick, i) => {
      const t = [0, 0.3, 0.7, 1][i];
      const x = G.left + t * (G.right - G.left);
      tick.setAttribute("x1", x.toFixed(1));
      tick.setAttribute("x2", x.toFixed(1));
      tick.setAttribute("y1", (G.base - 5).toFixed(1));
      tick.setAttribute("y2", (G.base + 5).toFixed(1));
    });
    stageLabs.forEach((lab) => {
      const x = (G.left + lab.t * (G.right - G.left)).toFixed(1);
      lab.a.setAttribute("x", x);
      lab.a.setAttribute("y", (G.base + 22).toFixed(1));
      lab.b.setAttribute("x", x);
      lab.b.setAttribute("y", (G.base + 40).toFixed(1));
    });
    xTitle.setAttribute("x", ((G.left + G.right) / 2).toFixed(1));
    xTitle.setAttribute("y", (G.base + 60).toFixed(1));
    knob.setAttribute("transform", "translate(" + (W - 28).toFixed(1) + " 26)");
    return true;
  }

  const ctx = canvas.getContext("2d");
  const sparks = [];

  function paintBar(bar, lit, hot) {
    const node = bar.node;
    if (!node) return;
    if (!lit && !hot) {
      node.setAttribute("fill", "#f0ece3");
      node.setAttribute("fill-opacity", "0.12");
      node.removeAttribute("stroke");
      return;
    }
    const color = tone(bar.x);
    node.setAttribute("fill", color);
    node.setAttribute("fill-opacity", hot ? "1" : "0.92");
    node.setAttribute("stroke", color);
    node.setAttribute("stroke-width", hot ? "1.2" : (bar.x < 0.33 ? "1" : "0.45"));
  }

  function lightTo(p, zone) {
    bars.forEach((bar) => {
      const lit = bar.x <= p + 0.002;
      const hot = zone && bar.x >= zone[0] && bar.x < zone[1] + 0.001;
      paintBar(bar, lit, hot);
    });
  }

  function placeLeaders(p) {
    if (mobileQuery.matches) {
      propEls.forEach((prop) => {
        prop.el.style.left = "";
        prop.el.style.top = "";
        prop.el.style.opacity = "";
        prop.el.style.transform = "";
      });
      leaders.replaceChildren();
      return;
    }
    const box = container.getBoundingClientRect();
    const wave = wrap.getBoundingClientRect();
    if (box.width < 2 || wave.width < 2) return;
    leaders.setAttribute("viewBox", "0 0 " + wave.width.toFixed(1) + " " + wave.height.toFixed(1));
    leaders.replaceChildren();
    const reveal = clamp(p / 0.2);
    propEls.forEach((prop, i) => {
      const local = clamp((reveal - i * 0.07) / 0.16);
      prop.el.style.opacity = (local < 0.02 && !prop.playing ? 0 : Math.max(local, prop.playing ? 1 : 0)).toFixed(3);
      prop.el.style.pointerEvents = local > 0.35 || prop.playing ? "auto" : "none";
      const slide = (1 - local) * 8;
      const span = G.right - G.left;
      const cx = wave.left - box.left + G.left + prop.anchor * span;
      const crest = G.mid - energyAt(prop.anchor) * G.amp * 0.5;
      const w = prop.el.offsetWidth || 148;
      const h = prop.el.offsetHeight || 108;
      const left = Math.max(28, Math.min(box.width - w - 8, cx - w / 2));
      const top = Math.max(2, crest - 36 - h);
      prop.el.style.left = left.toFixed(1) + "px";
      prop.el.style.top = (top + slide).toFixed(1) + "px";
      if (local <= 0.04) return;
      const pr = prop.el.getBoundingClientRect();
      const x1 = pr.left + pr.width * 0.5 - wave.left;
      const y1 = pr.bottom - wave.top;
      const x2 = G.left + prop.anchor * span;
      const y2 = crest;
      const bend = (prop.anchor - 0.5) * -22;
      leaders.appendChild(svgEl("path", {
        d: "M " + x1.toFixed(1) + " " + y1.toFixed(1) + " Q " + ((x1 + x2) / 2 + bend).toFixed(1) + " " + ((y1 + y2) / 2).toFixed(1) + " " + x2.toFixed(1) + " " + y2.toFixed(1),
        fill: "none",
        stroke: prop.accent,
        "stroke-width": "1",
        "stroke-opacity": (0.5 * Math.max(local, prop.playing ? 0.8 : 0)).toFixed(3),
      }));
    });
  }

  function resizeCanvas() {
    const box = wrap.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(box.width * dpr));
    canvas.height = Math.max(1, Math.round(box.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function drawSparks(dt, p, e) {
    const box = wrap.getBoundingClientRect();
    ctx.clearRect(0, 0, box.width, box.height);
    if (reduced || p > 0.96) {
      sparks.length = 0;
      return;
    }
    for (let i = sparks.length - 1; i >= 0; i -= 1) {
      const s = sparks[i];
      s.life -= dt * 0.7;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.life <= 0) {
        sparks.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = Math.max(0, s.life) * 0.7;
      ctx.fillStyle = tone(s.x);
      ctx.beginPath();
      ctx.arc(s.x * box.width, G.mid + (s.y - 0.5) * G.amp, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (e > 0.2 && sparks.length < 40 && hash(Math.floor(performance.now() / 90)) < 0.35) {
      sparks.push({
        x: p, y: 0.5, vx: (Math.random() - 0.5) * 0.08, vy: (Math.random() - 0.5) * 0.05, life: 1,
      });
    }
  }

  let last = performance.now();
  let running = true;
  let wasSeen = false;

  function apply(p, now) {
    if (!layoutFrame()) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    container.style.setProperty("--p", p.toFixed(4));
    const head = G.left + p * (G.right - G.left);
    const reach = energyAt(p) * G.amp * 0.5;
    playhead.setAttribute("x1", head.toFixed(1));
    playhead.setAttribute("x2", head.toFixed(1));
    playhead.setAttribute("y1", (G.mid - reach).toFixed(1));
    playhead.setAttribute("y2", (G.mid + reach).toFixed(1));
    playhead.setAttribute("stroke", tone(p));
    const e = p >= 0.965 ? 0.04 : energyAt(p);
    vuSegs.forEach((seg, i) => {
      seg.setAttribute("fill-opacity", i < Math.round(clamp(e) * 10) ? "0.28" : "0.05");
    });
    const breathe = reduced ? 0 : Math.sin(now / 1000 * Math.PI * 2 * 0.25) * 4;
    breath.setAttribute("y1", (G.mid + breathe).toFixed(2));
    breath.setAttribute("y2", (G.mid + breathe).toFixed(2));
    breath.setAttribute("stroke-opacity", p >= 0.9 ? "0.85" : "0.12");
    needle.setAttribute("transform", "rotate(" + (-140 + p * 280).toFixed(1) + ")");
    lightTo(p, hotZone());
    placeLeaders(p);
    drawSparks(dt || 0.016, p, e);
  }

  function progress() {
    if (!track) return reduced ? 1 : 0;
    const rect = track.getBoundingClientRect();
    const total = track.offsetHeight - window.innerHeight;
    if (total <= 1) return 0;
    return clamp(-rect.top / total);
  }

  function chartInView() {
    const host = track || container;
    const rect = host.getBoundingClientRect();
    const vh = window.innerHeight || 1;
    return rect.bottom > vh * 0.18 && rect.top < vh * 0.78;
  }

  function frame(now) {
    if (!running) return;
    requestAnimationFrame(frame);
    const seen = chartInView();
    if (wasSeen && !seen && active && active.playing && !active.stopping) {
      active.stopping = true;
      active.stopAt = now + 480;
    }
    wasSeen = seen;
    tickAudio(now);
    if (!seen && track && !active) {
      const rect = track.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      if (rect.bottom < -40 || rect.top > vh + 40) return;
    }
    const scrollP = reduced ? 1 : progress();
    apply(Number.isFinite(scrollP) ? scrollP : 0, now);
  }

  function onHero() {
    if (active && active.playing) claimMix();
  }

  document.addEventListener("soundbath-playing", onHero);
  resizeCanvas();
  requestAnimationFrame(frame);

  function onResize() {
    barKey = "";
    resizeCanvas();
    apply(reduced ? 1 : progress(), performance.now());
  }
  window.addEventListener("resize", onResize, { passive: true });
  container._fadeStop = function () {
    running = false;
    propEls.forEach(hardStop);
    active = null;
    releaseMix();
    document.removeEventListener("soundbath-playing", onHero);
    window.removeEventListener("resize", onResize);
  };
}
