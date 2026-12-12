/* How listeners experience ASMR. Open editorial trace and tick meters. No buttons. */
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
const METER_TICKS = 50;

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
  const height = 132;
  const mid = 62;
  const steps = 420;
  let phase = 0;
  const pts = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const x = 14 + t * (width - 32);
    const freq = 11 * Math.pow(1 - t, 1.2) + 1.05;
    phase += (freq * Math.PI * 2) / steps;
    const amp = 36 * Math.pow(1 - t, 1.05) + 6;
    let y = mid - Math.sin(phase) * amp;
    const settle = Math.max(0, (t - 0.9) / 0.1);
    y += (mid - y) * settle * settle;
    pts.push([+x.toFixed(2), +y.toFixed(2)]);
  }
  let d = "M " + pts[0][0] + " " + pts[0][1];
  for (let i = 1; i < pts.length; i += 1) d += " L " + pts[i][0] + " " + pts[i][1];
  return { d, end: pts[pts.length - 1], width, height, mid };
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
  const grid = "rgba(255,255,255,0.09)";
  svg.append(
    svgEl("line", {
      x1: "14",
      x2: String(pulse.width - 14),
      y1: String(pulse.mid),
      y2: String(pulse.mid),
      stroke: grid,
      "stroke-width": "1",
    }),
    svgEl("line", {
      x1: "14",
      x2: String(pulse.width - 14),
      y1: String(pulse.mid - 28),
      y2: String(pulse.mid - 28),
      stroke: grid,
      "stroke-width": "1",
    }),
    svgEl("line", {
      x1: "14",
      x2: String(pulse.width - 14),
      y1: String(pulse.mid + 28),
      y2: String(pulse.mid + 28),
      stroke: grid,
      "stroke-width": "1",
    })
  );
  for (let x = 28; x <= pulse.width - 20; x += 36) {
    svg.appendChild(svgEl("line", {
      x1: String(x),
      x2: String(x),
      y1: String(pulse.height - 12),
      y2: String(pulse.height - 6),
      stroke: "rgba(255,255,255,0.16)",
      "stroke-width": "1",
    }));
  }
  const path = svgEl("path", {
    class: "lx-trace",
    d: pulse.d,
    fill: "none",
    stroke: "#8fb4be",
    "stroke-width": "1.6",
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
  });
  const dot = svgEl("circle", {
    class: "lx-dot",
    cx: pulse.end[0],
    cy: pulse.end[1],
    r: "2.6",
    fill: "#8fb4be",
    opacity: "0",
  });
  const ring = svgEl("circle", {
    cx: pulse.end[0],
    cy: pulse.end[1],
    r: "4.6",
    fill: "none",
    stroke: "#8fb4be",
    "stroke-width": "1",
    opacity: "0",
  });
  svg.append(path, ring, dot);
  return { svg, path, dot, ring };
}

export function render(container) {
  if (!container) return;
  container.replaceChildren();
  container.classList.add("lx-root");

  const split = el("div", { class: "lx-split" });
  const body = el("div", { class: "lx-col" });
  body.append(el("p", { class: "lx-kicker" }, BODY_KICKER));
  const metric = el("p", { class: "lx-metric" });
  const num = el("span", { class: "lx-num" }, "0.00");
  const unit = el("span", { class: "lx-unit" }, "bpm");
  metric.append(num, unit);
  body.append(metric, el("p", { class: "lx-caption" }, BODY_CAPTION));
  const wave = buildWave();
  body.append(wave.svg, el("p", { class: "lx-note" }, BODY_NOTE), el("p", { class: "lx-source" }, BODY_SOURCE));

  const why = el("div", { class: "lx-col" });
  const reasons = el("div", { class: "lx-reasons" });
  const rows = REASONS.map((item) => {
    const row = el("div", { class: "lx-row" });
    const top = el("div", { class: "lx-row-top" });
    const pct = el("span", { class: "lx-pct" }, "0%");
    top.append(el("span", { class: "lx-name" }, item.label), pct);
    const meter = el("div", { class: "lx-meter" });
    const lit = Math.round(item.value / 2);
    for (let i = 0; i < METER_TICKS; i += 1) {
      const tick = el("span", { class: i < lit ? "lx-tick is-on" : "lx-tick" });
      tick.style.setProperty("--i", String(i));
      meter.appendChild(tick);
    }
    row.append(top, meter);
    reasons.appendChild(row);
    row.addEventListener("pointerenter", () => {
      reasons.classList.add("is-dim");
      row.classList.add("is-hot");
    });
    row.addEventListener("pointerleave", () => {
      reasons.classList.remove("is-dim");
      row.classList.remove("is-hot");
    });
    return { value: item.value, pct, meter };
  });
  why.append(el("p", { class: "lx-kicker" }, WHY_KICKER), reasons, el("p", { class: "lx-source" }, WHY_SOURCE));
  split.append(body, why);
  container.appendChild(split);

  function showFinal() {
    num.textContent = "-3.41";
    wave.path.setAttribute("stroke-dashoffset", "0");
    wave.dot.setAttribute("opacity", "1");
    wave.ring.setAttribute("opacity", "1");
    rows.forEach((row) => {
      row.meter.classList.add("is-lit");
      row.pct.textContent = row.value + "%";
    });
    body.style.opacity = "1";
    why.style.opacity = "1";
  }

  function play(gsap) {
    const len = wave.path.getTotalLength() || 1;
    gsap.set(wave.path, { attr: { "stroke-dasharray": len, "stroke-dashoffset": len } });
    gsap.fromTo([body, why], { opacity: 0, y: 10 }, {
      opacity: 1,
      y: 0,
      duration: 0.5,
      stagger: 0.1,
      ease: "power2.out",
      onComplete() { gsap.set([body, why], { clearProps: "transform" }); },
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
        wave.dot.setAttribute("opacity", "1");
        wave.ring.setAttribute("opacity", "1");
      },
    });
    rows.forEach((row, index) => {
      const delay = 0.18 + index * 0.1;
      gsap.delayedCall(delay, () => row.meter.classList.add("is-lit"));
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
