/* The Fade-Out — mirrored editor waveform. Scroll starts a strong-to-soft clip sequence. */
const PROPS = [
  {
    name: "Earpick",
    caption: "Bamboo earpick",
    at: 0.16,
    anchor: 0.16,
    lift: 228,
    zone: [0, 0.3],
    audio: "audio/stage1_earpick.mp3",
    gain: 1,
    hold: 4.5,
    fade: 0.65,
    accent: "#f4a259",
    img: "img/props/stage1_props.jpg?v=20261127c",
    alt: "Bamboo earpick beside a glowing picking pad",
  },
  {
    name: "Brush",
    caption: "Brush and sponge",
    at: 0.5,
    anchor: 0.5,
    lift: 196,
    zone: [0.3, 0.7],
    audio: "audio/stage2_brush.mp3",
    gain: 0.65,
    hold: 4.5,
    fade: 0.65,
    accent: "#e87a64",
    img: "img/props/stage2_props.jpg?v=20261127c",
    alt: "Fluffy makeup brush beside a soft foam sponge",
  },
  {
    name: "Whisper",
    caption: "Snow mic whisper",
    at: 0.82,
    anchor: 0.74,
    lift: 262,
    zone: [0.7, 1],
    audio: "audio/stage3_snow_whisper.mp3",
    gain: 0.38,
    hold: 5,
    fade: 0.6,
    accent: "#56c2d6",
    img: "img/props/stage3_props.jpg?v=20261127c",
    alt: "A bag of snow beads beside a microphone with a fluffy windscreen",
  },
];

const SEGMENTS = [
  ["Earpick", "1.00", "0.85"],
  ["Brush", "0.55", "0.25"],
  ["Whisper", "0.18", "0.04"],
];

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

function buildBars(n) {
  const bars = [];
  for (let i = 0; i < n; i += 1) {
    const u = i / (n - 1);
    const x = Math.pow(u, 1.48);
    const h = hash(i + 3);
    let e = baseEnergy(x);
    let spike = false;
    if (x < 0.33 && h < 0.17) {
      e = Math.min(1, e * (3 + hash(i + 91) * 3));
      spike = true;
    } else if (x < 0.66 && h < 0.05) {
      e = Math.min(0.7, e * (1.5 + hash(i + 17) * 0.7));
    } else if (x >= 0.965) {
      e = 0.04;
    } else if (x >= 0.66) {
      e *= 0.84 + 0.16 * Math.sin(x * 21);
    } else {
      e *= 0.78 + hash(i + 8) * 0.28;
    }
    bars.push({ x, e: Math.max(0.02, e), spike, burst: false });
  }
  return bars;
}

function energyAt(x) {
  return baseEnergy(clamp(x));
}

export function render(container) {
  if (!container) return;
  if (container._fadeStop) container._fadeStop();
  container.replaceChildren();
  container.classList.add("fx-stage");

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const narrow = window.matchMedia("(max-width: 820px)").matches;
  const bars = buildBars(narrow ? 120 : 220);
  const track = container.closest(".onset-scroll");

  const vignette = document.createElement("div");
  vignette.className = "fx-vignette";
  const canvas = document.createElement("canvas");
  canvas.className = "fx-sparks";
  canvas.setAttribute("aria-hidden", "true");
  const svg = svgEl("svg", {
    class: "fx-wave",
    viewBox: "0 0 1200 720",
    preserveAspectRatio: "xMidYMin meet",
    role: "img",
    "aria-label": "Sensory stimulation over the video timeline, high on the left and fading toward sleep on the right",
  });
  const leaders = svgEl("svg", { class: "fx-leaders", "aria-hidden": "true" });

  const VB_W = 1200;
  const VB_H = 720;
  const MID = 430;
  const LEFT = 108;
  const RIGHT = 1136;

  const vu = svgEl("g", { class: "fx-vu" });
  const vuSegs = [];
  for (let i = 0; i < 10; i += 1) {
    const seg = svgEl("rect", {
      x: 64,
      y: MID - 108 + (9 - i) * 16,
      width: 10,
      height: 11,
      rx: 2,
      fill: "#f0ece3",
      "fill-opacity": "0.06",
    });
    vu.appendChild(seg);
    vuSegs.push(seg);
  }
  svg.appendChild(vu);

  function geom(bar) {
    const px = LEFT + bar.x * (RIGHT - LEFT);
    const h = Math.max(1.4, bar.e * 292);
    const w = 3.6 * (1 - bar.x) + 0.65;
    return { px, y: MID - h / 2, h, w };
  }

  const nodes = bars.map((bar) => {
    const g = geom(bar);
    const rect = svgEl("rect", {
      x: (g.px - g.w / 2).toFixed(2),
      y: g.y.toFixed(2),
      width: g.w.toFixed(2),
      height: g.h.toFixed(2),
      rx: (g.w / 2).toFixed(2),
      fill: "#f0ece3",
      "fill-opacity": "0.12",
    });
    svg.appendChild(rect);
    return rect;
  });

  const breath = svgEl("line", {
    x1: LEFT + 0.965 * (RIGHT - LEFT),
    x2: RIGHT,
    y1: MID,
    y2: MID,
    stroke: "#56c2d6",
    "stroke-width": "1.2",
    "stroke-linecap": "round",
    "stroke-opacity": "0.12",
  });
  svg.appendChild(breath);

  const playhead = svgEl("line", {
    x1: LEFT, x2: LEFT, y1: MID - 168, y2: MID + 150,
    stroke: "#f4a259", "stroke-width": "1.4", "stroke-linecap": "round",
  });
  svg.appendChild(playhead);

  const knob = svgEl("g", { transform: "translate(1118 56)" });
  knob.appendChild(svgEl("circle", { r: 20, fill: "none", stroke: "#98a4be", "stroke-width": "1.25" }));
  knob.appendChild(svgEl("circle", { r: 3, fill: "#f0ece3" }));
  const needle = svgEl("line", { x1: 0, y1: 0, x2: 0, y2: -13, stroke: "#f0ece3", "stroke-width": "2", "stroke-linecap": "round" });
  knob.appendChild(needle);
  svg.appendChild(knob);

  const propEls = PROPS.map((prop) => {
    const x0 = LEFT + prop.zone[0] * (RIGHT - LEFT);
    const x1 = LEFT + prop.zone[1] * (RIGHT - LEFT);
    const zone = svgEl("rect", {
      class: "fx-zone",
      x: x0.toFixed(1),
      y: (MID - 170).toFixed(1),
      width: (x1 - x0).toFixed(1),
      height: "340",
      fill: prop.accent,
      "fill-opacity": "0.1",
      opacity: "0",
    });
    svg.insertBefore(zone, svg.firstChild);

    const el = document.createElement("figure");
    el.className = "fx-prop";
    el.style.color = prop.accent;
    const img = document.createElement("img");
    img.src = prop.img;
    img.alt = prop.alt;
    const cap = document.createElement("figcaption");
    cap.textContent = prop.caption;
    const media = document.createElement("audio");
    media.preload = "none";
    el.append(img, cap, media);
    return { ...prop, el, img, media, zoneEl: zone, level: 0 };
  });

  const table = document.createElement("table");
  table.className = "sr-only";
  const caption = document.createElement("caption");
  caption.textContent = "Sensory stimulation by timeline segment, from high intensity to low";
  const thead = document.createElement("thead");
  const hr = document.createElement("tr");
  ["Segment", "Energy start", "Energy end"].forEach((label) => {
    const th = document.createElement("th");
    th.textContent = label;
    hr.appendChild(th);
  });
  thead.appendChild(hr);
  const tbody = document.createElement("tbody");
  SEGMENTS.forEach((row) => {
    const tr = document.createElement("tr");
    row.forEach((cell) => {
      const td = document.createElement("td");
      td.textContent = cell;
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });
  table.append(caption, thead, tbody);

  const axis = svgEl("g", { class: "fx-axes", "aria-hidden": "true" });
  axis.appendChild(svgEl("line", {
    x1: "56", y1: String(MID - 168), x2: "56", y2: String(MID + 148),
    stroke: "#98a4be", "stroke-width": "1.15", "stroke-linecap": "round",
  }));
  axis.appendChild(svgEl("path", {
    d: "M56 " + (MID - 188) + " L64 " + (MID - 166) + " L48 " + (MID - 166) + " Z",
    fill: "#98a4be",
  }));
  function axisText(text, attrs) {
    const node = svgEl("text", Object.assign({
      fill: "#f0ece3",
      "font-family": "system-ui, -apple-system, sans-serif",
    }, attrs));
    node.textContent = text;
    return node;
  }
  axis.appendChild(axisText("High Sensory Intensity", {
    x: "22", y: String(MID - 78), "text-anchor": "middle", "font-size": "15",
    transform: "rotate(-90 22 " + (MID - 78) + ")",
  }));
  axis.appendChild(axisText("Low Intensity", {
    x: "22", y: String(MID + 96), "text-anchor": "middle", "font-size": "15",
    transform: "rotate(-90 22 " + (MID + 96) + ")",
  }));
  const span = RIGHT - LEFT;
  const baseY = 602;
  axis.appendChild(svgEl("line", {
    x1: String(LEFT), y1: String(baseY), x2: String(RIGHT - 16), y2: String(baseY),
    stroke: "#98a4be", "stroke-width": "1.15", "stroke-linecap": "round",
  }));
  axis.appendChild(svgEl("path", {
    d: "M" + (RIGHT - 20) + " " + (baseY - 5) + " L" + RIGHT + " " + baseY + " L" + (RIGHT - 20) + " " + (baseY + 5),
    fill: "none",
    stroke: "#98a4be",
    "stroke-width": "1.15",
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
  }));
  [0, 0.3, 0.7, 1].forEach((t) => {
    const x = LEFT + span * t;
    axis.appendChild(svgEl("line", {
      x1: x.toFixed(1), x2: x.toFixed(1), y1: baseY - 5, y2: baseY + 5,
      stroke: "#98a4be", "stroke-width": "1.15",
    }));
  });
  [
    [0.15, "0%\u201330%", "High Stimulation \u00b7 Grab Attention"],
    [0.5, "30%\u201370%", "Moderate \u00b7 Rhythmic & Soothing"],
    [0.85, "70%\u2013100%", "Low Stimulation \u00b7 Drift to Sleep"],
  ].forEach(([t, range, name]) => {
    const x = (LEFT + span * t).toFixed(1);
    axis.appendChild(axisText(range, {
      x: x, y: baseY + 24, "text-anchor": "middle", "font-size": "14", "font-weight": "650",
    }));
    axis.appendChild(axisText(name, {
      x: x, y: baseY + 42, "text-anchor": "middle", "font-size": "13", fill: "#98a4be",
    }));
  });
  axis.appendChild(axisText("Video Timeline & Sensory Stimulation Level", {
    x: (LEFT + span / 2).toFixed(1), y: baseY + 68, "text-anchor": "middle", "font-size": "15",
  }));
  svg.appendChild(axis);

  let seq = null;

  function audioBus() {
    return window.__asmrAudio || null;
  }

  function canHear() {
    const bus = audioBus();
    return !!(bus && bus.unlocked() && !bus.muted());
  }

  function markDead(prop) {
    prop._dead = true;
    try { prop.media.pause(); } catch (err) { /* missing clip */ }
  }

  propEls.forEach(function (prop) {
    prop.media.addEventListener("error", function () {
      if (!prop.media.getAttribute("src")) return;
      markDead(prop);
    });
  });

  function startClip(prop, fromStart) {
    if (prop._dead || !canHear()) return;
    try {
      if (!prop.media.getAttribute("src") || prop.media.error) prop.media.src = prop.audio;
      if (fromStart) prop.media.currentTime = 0;
    } catch (err) { /* not seekable yet */ }
    if (!prop.media.paused && prop.media.getAttribute("src")) return;
    const pending = prop.media.play();
    if (pending && typeof pending.catch === "function") {
      pending.catch(function () { markDead(prop); });
    }
  }

  function claimMix() {
    const bus = audioBus();
    if (!bus) return;
    bus.suppressOpen = true;
    bus.duckOpen();
  }

  function releaseMix() {
    const bus = audioBus();
    if (bus) bus.suppressOpen = false;
  }

  function paintHighlight() {
    const active = seq && !seq.done && !seq.leaving && !seq.holding ? seq.index : -1;
    propEls.forEach(function (prop, i) {
      const on = i === active;
      prop.el.classList.toggle("is-playing", on);
      prop.zoneEl.setAttribute("opacity", on ? "1" : "0");
    });
  }

  function stageGain(i, index, elapsed) {
    const current = propEls[index];
    const prop = propEls[i];
    if (i === index) {
      const intro = index === 0 ? clamp(elapsed / 0.45) : 1;
      const tail = elapsed > current.hold - current.fade
        ? 1 - clamp((elapsed - (current.hold - current.fade)) / current.fade)
        : 1;
      return prop.gain * intro * tail;
    }
    if (i === index + 1 && elapsed > current.hold - current.fade) {
      const into = clamp((elapsed - (current.hold - current.fade)) / current.fade);
      return prop.gain * into;
    }
    return 0;
  }

  function paintLevels() {
    if (!seq) return;
    const elapsed = seq.holding || seq.leaving ? 0 : (performance.now() - seq.stageT0) / 1000;
    const audible = canHear() && !seq.leaving && !seq.holding && !seq.done;
    propEls.forEach(function (prop, i) {
      const target = audible ? stageGain(i, seq.index, elapsed) : 0;
      prop.level += (target - prop.level) * (seq.leaving ? 0.22 : 0.18);
      if (prop.level < 0.004) prop.level = 0;
      try { prop.media.volume = clamp(prop.level); } catch (err) { /* not ready */ }
      if (prop.level === 0 && !prop.media.paused) {
        try { prop.media.pause(); } catch (err) { /* already stopped */ }
      }
    });
  }

  function enterSeq(now) {
    if (seq && !seq.leaving && !seq.done) return;
    seq = { stageT0: now, index: 0, floor: 0, done: false, leaving: false, holding: !canHear(), heldAt: now, bridged: false };
    paintHighlight();
    if (!seq.holding) {
      claimMix();
      startClip(propEls[0], true);
    }
  }

  function finishLeave() {
    propEls.forEach(function (prop) {
      prop.level = 0;
      try {
        prop.media.pause();
        prop.media.currentTime = 0;
      } catch (err) { /* not seekable */ }
      prop.el.classList.remove("is-playing");
      prop.zoneEl.setAttribute("opacity", "0");
      prop._dead = false;
      try { prop.media.removeAttribute("src"); } catch (err) { /* already clear */ }
    });
    seq = null;
    releaseMix();
  }

  function leaveSeq(now) {
    if (!seq) return;
    if (seq.leaving) return;
    seq.leaving = true;
    seq.leaveT = now;
    propEls.forEach(function (prop) {
      prop.el.classList.remove("is-playing");
      prop.zoneEl.setAttribute("opacity", "0");
    });
  }

  function tickSeq(now) {
    if (!seq) return;
    if (seq.leaving) {
      paintLevels();
      if (now - seq.leaveT > 560) finishLeave();
      return;
    }
    if (seq.done) {
      paintLevels();
      return;
    }
    if (!canHear()) {
      if (!seq.holding) {
        seq.holding = true;
        seq.heldAt = now;
      }
      paintLevels();
      paintHighlight();
      return;
    }
    if (seq.holding) {
      seq.stageT0 += now - (seq.heldAt || now);
      seq.holding = false;
      claimMix();
      startClip(propEls[seq.index], false);
    }
    const elapsed = (now - seq.stageT0) / 1000;
    const prop = propEls[seq.index];
    const u = clamp(elapsed / prop.hold);
    seq.floor = prop.zone[0] + (prop.zone[1] - prop.zone[0]) * u;
    if (!seq.bridged && seq.index < propEls.length - 1 && elapsed >= prop.hold - prop.fade) {
      seq.bridged = true;
      startClip(propEls[seq.index + 1], true);
    }
    if (elapsed >= prop.hold) {
      if (seq.index < propEls.length - 1) {
        seq.index += 1;
        seq.stageT0 = now;
        seq.bridged = false;
        if (!propEls[seq.index].media.getAttribute("src")) startClip(propEls[seq.index]);
      } else {
        seq.done = true;
        seq.floor = 1;
        releaseMix();
      }
    }
    paintHighlight();
    paintLevels();
  }

  container.append(vignette, canvas, svg, leaders, ...propEls.map((p) => p.el), table);

  const ctx = canvas.getContext("2d");
  const sparks = [];
  let litUntil = -1;

  function paintBar(i, lit) {
    const bar = bars[i];
    const node = nodes[i];
    if (!lit) {
      node.setAttribute("fill", "#f0ece3");
      node.setAttribute("fill-opacity", "0.12");
      node.removeAttribute("stroke");
      node.style.filter = "";
      return;
    }
    const color = tone(bar.x);
    node.setAttribute("fill", color);
    node.setAttribute("fill-opacity", "0.94");
    node.setAttribute("stroke", color);
    node.setAttribute("stroke-width", (bar.x < 0.33 ? 1.15 : bar.x < 0.66 ? 0.7 : 0.35).toFixed(2));
    node.style.filter = "";
  }

  function lightTo(p) {
    let idx = -1;
    for (let i = 0; i < bars.length; i += 1) if (bars[i].x <= p) idx = i;
    const from = Math.min(litUntil, idx);
    const to = Math.max(litUntil, idx);
    for (let i = Math.max(0, from); i <= to; i += 1) paintBar(i, i <= idx);
    litUntil = idx;
    if (!reduced) {
      for (let i = 0; i <= idx; i += 1) {
        const bar = bars[i];
        if (!bar.spike || bar.burst) continue;
        bar.burst = true;
        const g = geom(bar);
        for (let k = 0; k < 4 && sparks.length < 120; k += 1) {
          sparks.push({
            x: g.px / VB_W, y: 0.5 + (hash(i * 13 + k) - 0.5) * bar.e * 0.45,
            vx: (hash(k + 4) - 0.5) * 0.35,
            vy: (hash(k + 9) - 0.5) * 0.55,
            life: 1, kind: 1,
          });
        }
      }
    }
  }

  function placeLeaders(p) {
    const box = container.getBoundingClientRect();
    if (box.width < 2) return;
    leaders.setAttribute("viewBox", "0 0 " + box.width.toFixed(1) + " " + box.height.toFixed(1));
    const wave = svg.getBoundingClientRect();
    leaders.replaceChildren();
    propEls.forEach((prop) => {
      const local = clamp((p - prop.at) / 0.06);
      prop.el.style.opacity = local.toFixed(3);
      const slide = (1 - local) * 8;
      const w = prop.el.offsetWidth;
      const h = prop.el.offsetHeight;
      const cx = wave.left - box.left + (wave.width * (LEFT + prop.anchor * (RIGHT - LEFT))) / VB_W;
      const bottom = wave.top - box.top + (wave.height * prop.lift) / VB_H;
      if (w > 2 && h > 2) {
        const left = Math.max(10, Math.min(box.width - w - 10, cx - w / 2));
        const top = Math.max(6, Math.min(box.height - h - 8, bottom - h));
        prop.el.style.left = left.toFixed(1) + "px";
        prop.el.style.top = top.toFixed(1) + "px";
      }
      prop.el.style.transform = "translateY(" + slide.toFixed(1) + "px)";
      const eHere = energyAt(Math.min(p, 0.999));
      prop.img.style.filter = "saturate(" + (0.15 + 0.85 * eHere).toFixed(3) + ")";
      if (local <= 0.02 || w < 2) return;
      const pr = prop.el.getBoundingClientRect();
      const x1 = pr.left + pr.width * 0.5 - box.left;
      const y1 = pr.bottom - box.top + slide * 0.15;
      const x2 = wave.left - box.left + (wave.width * (LEFT + prop.anchor * (RIGHT - LEFT))) / VB_W;
      const crest = MID - energyAt(prop.anchor) * 146;
      const y2 = wave.top - box.top + (wave.height * crest) / VB_H;
      const bend = (prop.anchor - 0.5) * -28;
      const path = svgEl("path", {
        d: "M " + x1.toFixed(1) + " " + y1.toFixed(1) + " Q " + ((x1 + x2) / 2 + bend).toFixed(1) + " " + ((y1 + y2) / 2).toFixed(1) + " " + x2.toFixed(1) + " " + y2.toFixed(1),
        fill: "none",
        stroke: prop.accent,
        "stroke-width": "1",
        "stroke-opacity": (0.55 * local).toFixed(3),
      });
      leaders.appendChild(path);
    });
  }

  function resizeCanvas() {
    const box = container.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(box.width * dpr));
    canvas.height = Math.max(1, Math.round(box.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function drawSparks(dt, p, e) {
    const box = container.getBoundingClientRect();
    ctx.clearRect(0, 0, box.width, box.height);
    if (reduced || p > 0.96) {
      sparks.length = 0;
      return;
    }
    const seg = p < 0.33 ? 1 : p < 0.66 ? 2 : 3;
    let spawn = 0;
    if (seg === 1) spawn = Math.round(e * 1.5);
    else if (seg === 2) spawn = e > 0.3 && hash(Math.floor(performance.now() / 80)) < 0.4 ? 1 : 0;
    else spawn = e > 0.06 && hash(Math.floor(performance.now() / 180)) < 0.25 ? 1 : 0;
    for (let s = 0; s < spawn && sparks.length < 120; s += 1) {
      sparks.push({
        x: p, y: 0.5,
        vx: seg === 1 ? (Math.random() - 0.5) * 0.25 : (Math.random() - 0.5) * 0.04,
        vy: seg === 3 ? -0.02 : (Math.random() - 0.5) * 0.08,
        life: 1,
        kind: seg,
      });
    }
    for (let i = sparks.length - 1; i >= 0; i -= 1) {
      const s = sparks[i];
      s.life -= dt * (s.kind === 1 ? 0.85 : s.kind === 2 ? 0.35 : 0.18);
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.life <= 0) {
        sparks.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = Math.max(0, s.life) * (s.kind === 1 ? 0.85 : 0.45);
      ctx.fillStyle = s.kind === 3 ? "#56c2d6" : s.kind === 2 ? "#e7d7c4" : "#f4a259";
      const px = s.x * box.width;
      const py = s.y * box.height;
      ctx.beginPath();
      ctx.arc(px, py, s.kind === 1 ? 1.7 : 1.15, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  let last = performance.now();
  let running = true;

  function apply(p, now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    container.style.setProperty("--p", p.toFixed(4));
    const head = LEFT + p * (RIGHT - LEFT);
    playhead.setAttribute("x1", head.toFixed(1));
    playhead.setAttribute("x2", head.toFixed(1));
    playhead.setAttribute("stroke", tone(p));
    const e = p >= 0.965 ? 0.04 * (reduced ? 1 : 0.65 + 0.35 * Math.sin(now / 1000 * Math.PI * 2 * 0.25)) : energyAt(p);
    vuSegs.forEach((seg, i) => {
      const on = i < Math.round(clamp(e) * 10);
      seg.setAttribute("fill-opacity", on ? "0.28" : "0.05");
    });
    const breathe = reduced ? 0 : Math.sin(now / 1000 * Math.PI * 2 * 0.25) * 5;
    breath.setAttribute("y1", (MID + breathe).toFixed(2));
    breath.setAttribute("y2", (MID + breathe).toFixed(2));
    breath.setAttribute("stroke-opacity", p >= 0.9 ? "0.85" : "0.12");
    breath.setAttribute("stroke-width", p >= 0.9 ? "1.1" : "1.2");
    const angle = -140 + p * 280;
    needle.setAttribute("transform", "rotate(" + angle.toFixed(1) + ")");
    lightTo(p);
    placeLeaders(p);
    drawSparks(dt || 0.016, p, e);
  }

  function progress() {
    if (!track) return 0;
    const rect = track.getBoundingClientRect();
    const total = track.offsetHeight - window.innerHeight;
    if (total <= 1) return 0;
    return clamp(-rect.top / total);
  }

  let wasSeen = false;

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
    if (seen !== wasSeen) {
      wasSeen = seen;
      if (seen) enterSeq(now);
      else leaveSeq(now);
    }
    tickSeq(now);
    if (!seen && track) {
      const rect = track.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      if (rect.bottom < -40 || rect.top > vh + 40) return;
    }
    const scrollP = reduced ? 1 : progress();
    const floor = seq && !seq.leaving ? seq.floor : 0;
    const sweep = reduced ? 1 : Math.max(scrollP, floor);
    apply(Number.isFinite(sweep) ? sweep : 0, now);
  }

  function onAudioState() {
    if (chartInView() && !seq) enterSeq(performance.now());
  }

  function onHero(event) {
    if (event.type === "soundbath-playing" && chartInView()) {
      const bus = audioBus();
      if (bus) bus.duckOpen();
    }
  }

  document.addEventListener("asmr-audio-state", onAudioState);
  document.addEventListener("soundbath-playing", onHero);

  resizeCanvas();
  if (reduced) bars.forEach((bar) => { bar.burst = true; });
  requestAnimationFrame(frame);

  function onResize() {
    resizeCanvas();
    if (reduced) apply(1, performance.now());
  }
  window.addEventListener("resize", onResize, { passive: true });
  container._fadeStop = () => {
    running = false;
    finishLeave();
    document.removeEventListener("asmr-audio-state", onAudioState);
    document.removeEventListener("soundbath-playing", onHero);
    window.removeEventListener("resize", onResize);
  };
}
