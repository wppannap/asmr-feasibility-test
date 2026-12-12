/* How listeners experience ASMR. Pulse trace and four reasons. No buttons. */
import { motionApi, onSceneEnter } from "./entrance.js?v=20261127b";

const BODY_KICKER = "01 · THE BODY RESPONSE";
const BODY_CAPTION = "Average heart-rate drop while watching ASMR";
const BODY_NOTE = 'A level of physiological slowing comparable to mindfulness and music therapy, accompanied by scalp-to-spine "tingles" and measurable increases in calmness.';
const BODY_SOURCE = "Source: Poerio et al. (2018), PLOS ONE";
const WHY_KICKER = "02 · WHY AUDIENCES TUNE IN";
const WHY_SOURCE = "Source: Barratt & Davis (2015), PeerJ (N = 475)";
const REASONS = [
  { label: "To relax", value: 98 },
  { label: "To fall asleep", value: 82 },
  { label: "Watch right before bed", value: 81 },
  { label: "To relieve stress", value: 70 },
];

function el(name, attrs, text) {
  const node = document.createElement(name);
  Object.entries(attrs || {}).forEach(([key, value]) => node.setAttribute(key, value));
  if (text != null) node.textContent = text;
  return node;
}

function svgEl(name, attrs) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", name);
  Object.entries(attrs || {}).forEach(([key, value]) => node.setAttribute(key, String(value)));
  return node;
}

function formatBpm(value) {
  if (value > -0.005) return "0.00";
  return value.toFixed(2);
}

function slowingPulse() {
  const width = 640;
  const height = 176;
  const mid = 88;
  const pts = [];
  const push = (x, y) => pts.push([+x.toFixed(2), +y.toFixed(2)]);
  const arch = (x0, x1, amp) => {
    const n = 22;
    for (let i = 0; i <= n; i += 1) {
      const t = i / n;
      push(x0 + (x1 - x0) * t, mid - Math.sin(Math.PI * t) * amp);
    }
  };

  // 0–32%: four tall, narrow ECG spikes packed across the restless baseline.
  for (let i = 0; i < 4; i += 1) {
    const x = 18 + i * 47;
    push(x, mid);
    push(x + 4, mid - 8);
    push(x + 8, mid - 64);
    push(x + 12, mid + 46);
    push(x + 16, mid);
  }
  push(206, mid);

  // 32–65%: wider spacing, lower and rounder crests.
  arch(214, 304, 30);
  push(322, mid);
  arch(322, 408, 20);

  // 65–100%: one slow, low wave that settles onto the terminal dot.
  const x0 = 414;
  const x1 = width - 24;
  const n = 36;
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    const amp = 15 * (1 - t * 0.45);
    let y = mid + Math.sin(t * Math.PI * 1.25) * amp;
    const settle = Math.min(1, Math.max(0, (t - 0.72) / 0.28));
    y += (mid - y) * settle * settle;
    push(x0 + (x1 - x0) * t, y);
  }

  let d = "M " + pts[0][0] + " " + pts[0][1];
  for (let i = 1; i < pts.length; i += 1) d += " L " + pts[i][0] + " " + pts[i][1];
  return { d, end: pts[pts.length - 1], width, height };
}

function buildWave() {
  const pulse = slowingPulse();
  const svg = svgEl("svg", {
    class: "lx-wave",
    viewBox: "0 0 " + pulse.width + " " + pulse.height,
    role: "img",
    "aria-label": "Heart-rate trace slowing from a tighter rhythm into a calmer wave",
    focusable: "false",
  });
  const defs = svgEl("defs");
  const filter = svgEl("filter", {
    id: "lx-pulse-glow",
    x: "-50%",
    y: "-80%",
    width: "200%",
    height: "260%",
  });
  const merge = svgEl("feMerge");
  merge.append(svgEl("feMergeNode", { in: "blur" }), svgEl("feMergeNode", { in: "SourceGraphic" }));
  filter.append(svgEl("feGaussianBlur", { stdDeviation: "3.2", result: "blur" }), merge);
  defs.appendChild(filter);
  svg.appendChild(defs);
  svg.appendChild(svgEl("line", {
    x1: "8",
    y1: "88",
    x2: String(pulse.width - 16),
    y2: "88",
    stroke: "rgba(86, 194, 214, 0.18)",
    "stroke-width": "1",
  }));
  const path = svgEl("path", {
    d: pulse.d,
    fill: "none",
    stroke: "#56c2d6",
    "stroke-width": "2.4",
    "stroke-linecap": "round",
    "stroke-linejoin": "miter",
    "stroke-miterlimit": "2.5",
    filter: "url(#lx-pulse-glow)",
  });
  svg.appendChild(path);
  const halo = svgEl("circle", {
    class: "lx-halo",
    cx: pulse.end[0].toFixed(2),
    cy: pulse.end[1].toFixed(2),
    r: "7.5",
    fill: "#56c2d6",
    opacity: "0",
  });
  const dot = svgEl("circle", {
    class: "lx-dot",
    cx: pulse.end[0].toFixed(2),
    cy: pulse.end[1].toFixed(2),
    r: "3.1",
    fill: "#e7fbff",
    opacity: "0",
  });
  svg.append(halo, dot);
  return { svg, path, halo, dot };
}

export function render(container) {
  if (!container) return;
  container.replaceChildren();
  container.classList.add("lx-root");

  const grid = el("div", { class: "lx-grid" });
  const body = el("article", { class: "lx-panel lx-panel--body" });
  const head = el("div", { class: "lx-head" });
  const heart = el("img", {
    class: "lx-heart",
    src: "img/heartbeat.png?v=20261212q",
    alt: "",
    width: "64",
    height: "28",
  });
  heart.setAttribute("aria-hidden", "true");
  head.append(el("p", { class: "lx-kicker" }, BODY_KICKER), heart);
  body.append(head, el("p", { class: "lx-metric" }));
  const num = el("span", { class: "lx-num" }, "0.00");
  const unit = el("span", { class: "lx-unit" }, "bpm");
  body.querySelector(".lx-metric").append(num, unit);
  body.append(el("p", { class: "lx-caption" }, BODY_CAPTION));
  const wave = buildWave();
  body.append(wave.svg, el("p", { class: "lx-note" }, BODY_NOTE), el("p", { class: "lx-source" }, BODY_SOURCE));

  const why = el("article", { class: "lx-panel lx-panel--why" });
  const reasons = el("div", { class: "lx-reasons" });
  const rows = REASONS.map((item) => {
    const row = el("div", { class: "lx-row" });
    const top = el("div", { class: "lx-row-top" });
    const pct = el("span", { class: "lx-pct" }, "0%");
    top.append(el("span", { class: "lx-name" }, item.label), pct);
    const track = el("div", { class: "lx-track" });
    const bar = el("span", { class: "lx-bar" });
    bar.style.width = "0%";
    track.appendChild(bar);
    row.append(top, track);
    reasons.appendChild(row);
    row.addEventListener("pointerenter", () => {
      reasons.classList.add("is-dim");
      row.classList.add("is-hot");
    });
    row.addEventListener("pointerleave", () => {
      reasons.classList.remove("is-dim");
      row.classList.remove("is-hot");
    });
    return { value: item.value, pct, bar };
  });
  why.append(el("p", { class: "lx-kicker" }, WHY_KICKER), reasons, el("p", { class: "lx-source" }, WHY_SOURCE));
  grid.append(body, why);
  container.appendChild(grid);

  function showFinal() {
    num.textContent = "-3.41";
    wave.path.setAttribute("stroke-dashoffset", "0");
    wave.halo.setAttribute("opacity", "0.45");
    wave.dot.setAttribute("opacity", "1");
    rows.forEach((row) => {
      row.bar.style.width = row.value + "%";
      row.pct.textContent = row.value + "%";
    });
    body.style.opacity = "1";
    why.style.opacity = "1";
  }

  function play(gsap) {
    const len = wave.path.getTotalLength() || 1;
    gsap.set(wave.path, { attr: { "stroke-dasharray": len, "stroke-dashoffset": len } });
    gsap.fromTo(body, { opacity: 0, y: 12 }, {
      opacity: 1,
      y: 0,
      duration: 0.55,
      ease: "power2.out",
      onComplete() { gsap.set(body, { clearProps: "transform" }); },
    });
    gsap.fromTo(why, { opacity: 0, y: 12 }, {
      opacity: 1,
      y: 0,
      duration: 0.55,
      delay: 0.12,
      ease: "power2.out",
      onComplete() { gsap.set(why, { clearProps: "transform" }); },
    });
    const bpm = { n: 0 };
    gsap.to(bpm, {
      n: -3.41,
      duration: 1.2,
      ease: "power2.out",
      onUpdate() { num.textContent = formatBpm(bpm.n); },
      onComplete() { num.textContent = "-3.41"; },
    });
    gsap.to(wave.path, {
      attr: { "stroke-dashoffset": 0 },
      duration: 1.55,
      ease: "power2.inOut",
      onComplete() {
        wave.halo.classList.add("is-alive");
        wave.dot.setAttribute("opacity", "1");
      },
    });
    gsap.to(wave.halo, { attr: { opacity: 0.45 }, duration: 0.4, delay: 1.25 });
    rows.forEach((row, index) => {
      const delay = 0.2 + index * 0.11;
      gsap.to(row.bar, { width: row.value + "%", duration: 0.9, delay, ease: "power2.out" });
      const count = { n: 0 };
      gsap.to(count, {
        n: row.value,
        duration: 0.9,
        delay,
        ease: "power2.out",
        onUpdate() { row.pct.textContent = Math.round(count.n) + "%"; },
        onComplete() { row.pct.textContent = row.value + "%"; },
      });
    });
  }

  const motion = motionApi();
  if (!motion) {
    showFinal();
    return;
  }
  const len = wave.path.getTotalLength() || 1;
  wave.path.setAttribute("stroke-dasharray", String(len));
  wave.path.setAttribute("stroke-dashoffset", String(len));
  motion.gsap.set([body, why], { opacity: 0, y: 10 });
  const armed = onSceneEnter(container, play);
  if (!armed) showFinal();
}
