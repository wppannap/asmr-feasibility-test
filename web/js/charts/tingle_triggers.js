/* What triggers the tingle. Open editorial waveforms and line glyphs. No buttons. */
import { motionApi, onSceneEnter } from "./entrance.js?v=20261127b";

const SOURCE = "Source: Barratt & Davis (2015), PeerJ. Percentages reflect respondents reporting enjoyment of each trigger category.";
const LEGEND = [
  { cat: "vocal", label: "Vocal & Care (Whisper)", tone: "vocal" },
  { cat: "object", label: "Object & Texture (No Talking)", tone: "object" },
];
const ROWS = [
  {
    name: "Whispering",
    note: "Close-up soft speech and gentle vocal presence",
    value: 75,
    cat: "vocal",
    tone: "vocal",
    glyph: "mic",
  },
  {
    name: "Personal Attention",
    note: "Simulated care, check-ups and one-on-one role-play",
    value: 69,
    cat: "vocal",
    tone: "care",
    glyph: "hand",
  },
  {
    name: "Crisp Sounds",
    note: "Tapping, scratching, brushing and tactile everyday objects",
    value: 64,
    cat: "object",
    tone: "object",
    glyph: "brush",
  },
];
const TICKS = [25, 50, 75, 100];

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

function glyph(kind, tone) {
  const svg = svgEl("svg", {
    class: "tg-glyph tg-glyph--" + tone,
    viewBox: "0 0 32 32",
    width: "30",
    height: "30",
    "aria-hidden": "true",
    focusable: "false",
  });
  if (kind === "mic") {
    svg.append(
      svgEl("rect", { x: "12.4", y: "3", width: "7.2", height: "12.4", rx: "3.6" }),
      svgEl("path", { d: "M10.2 12.4a5.8 5.8 0 0 0 11.6 0" }),
      svgEl("path", { d: "M16 18.2V23.4" }),
      svgEl("path", { d: "M11.4 23.6h9.2" }),
      svgEl("path", { d: "M22.6 6.8c1.4 1.2 1.4 3.4 0 4.6" }),
      svgEl("path", { d: "M25.2 5c2.3 1.9 2.3 5.8 0 7.7" })
    );
  } else if (kind === "hand") {
    svg.append(
      svgEl("path", { d: "M6.4 9.2a12.2 12.2 0 0 1 19.2 0" }),
      svgEl("path", { d: "M9.2 19.2c.3-3.4 1.5-5.4 2.8-5.4 1 0 1.5.8 1.7 1.8" }),
      svgEl("path", { d: "M13.6 14.6V9.4c0-1 .7-1.7 1.5-1.7s1.5.7 1.5 1.7v5.6" }),
      svgEl("path", { d: "M16.6 14.8V9c0-.9.7-1.6 1.5-1.6s1.5.7 1.5 1.6v6.2" }),
      svgEl("path", { d: "M19.6 15.4V11c0-.9.6-1.5 1.4-1.5s1.4.6 1.4 1.5v5.6c0 4.2-2.4 7-6.4 7h-.4c-2.8 0-4.8-1.6-5.2-4.2" })
    );
  } else {
    svg.append(
      svgEl("path", { d: "M8.2 25.2c3.6-1 7.2-5.6 8.8-10.6" }),
      svgEl("path", { d: "M16.4 15.4c1.2-3.2 3.6-5.2 6.6-5.4 1.4 2.4.4 5.6-1.8 7.6-2 1.8-4.2 1.6-4.8-.2z" }),
      svgEl("path", { d: "M18.2 14.2l3.2-2.4M19.4 16.2l3.4-1.6" }),
      svgEl("path", { d: "M22.2 18.6c1.5 1.1 2.1 2.1 2.1 3.2" }),
      svgEl("path", { d: "M24.2 21.6c1.6 1.2 2.3 2.3 2.3 3.6" })
    );
  }
  return svg;
}

function spectrum(value, tone) {
  const wrap = el("div", { class: "tg-spectrum tg-spectrum--" + tone });
  const count = 78;
  const limit = value / 100;
  for (let i = 0; i < count; i += 1) {
    const t = (i + 0.5) / count;
    if (t > limit) break;
    const bit = el("span", { class: "tg-bit" });
    const wave = 0.42 + 0.58 * Math.abs(Math.sin(t * 21.5 + value * 0.02));
    const slow = 0.78 + 0.22 * Math.sin(t * 7);
    bit.style.height = (6 + wave * slow * 16).toFixed(1) + "px";
    wrap.appendChild(bit);
  }
  return wrap;
}

export function render(container) {
  if (!container) return;
  container.replaceChildren();
  container.classList.add("tg-root");

  const legend = el("div", { class: "tg-legend" });
  const keys = LEGEND.map((item) => {
    const key = el("div", { class: "tg-key", "data-cat": item.cat });
    const swatch = el("span", { class: "tg-swatch tg-swatch--" + item.tone });
    key.append(swatch, el("span", {}, item.label));
    legend.appendChild(key);
    return key;
  });

  const plot = el("div", { class: "tg-plot" });
  const board = el("div", { class: "tg-board" });
  const scale = el("div", { class: "tg-scale", "aria-hidden": "true" });
  const ticks = el("div", { class: "tg-ticks" });
  TICKS.forEach((tick) => {
    const mark = el("span", {}, tick + "%");
    mark.style.left = tick + "%";
    if (tick === 100) mark.style.transform = "translateX(-100%)";
    ticks.appendChild(mark);
  });
  scale.append(el("span", { class: "tg-pad" }), el("span", { class: "tg-pad" }), ticks, el("span", { class: "tg-pad" }));

  const rows = ROWS.map((item) => {
    const row = el("div", { class: "tg-row", "data-cat": item.cat });
    const mark = glyph(item.glyph, item.tone);
    const copy = el("div", { class: "tg-copy" });
    copy.append(el("span", { class: "tg-name" }, item.name), el("span", { class: "tg-note" }, item.note));
    const lane = el("div", { class: "tg-lane" });
    TICKS.forEach((tick) => {
      const guide = el("span", { class: "tg-guide" });
      guide.style.left = tick + "%";
      lane.appendChild(guide);
    });
    const bars = spectrum(item.value, item.tone);
    const end = el("span", { class: "tg-end" });
    end.style.left = item.value + "%";
    lane.append(bars, end);
    const num = el("span", { class: "tg-num tg-num--" + item.tone }, "0%");
    row.append(mark, copy, lane, num);
    row.addEventListener("pointerenter", () => {
      plot.classList.add("is-dim");
      plot.classList.remove("is-focus");
      keys.forEach((key) => key.classList.remove("is-hot"));
      legend.classList.remove("is-dim");
      row.classList.add("is-hot");
    });
    row.addEventListener("pointerleave", () => {
      plot.classList.remove("is-dim");
      row.classList.remove("is-hot");
    });
    return { value: item.value, cat: item.cat, row, bars, end, num, mark };
  });

  keys.forEach((key) => {
    key.addEventListener("pointerenter", () => {
      const cat = key.getAttribute("data-cat");
      legend.classList.add("is-dim");
      key.classList.add("is-hot");
      plot.classList.add("is-focus");
      plot.classList.remove("is-dim");
      rows.forEach((item) => item.row.classList.toggle("is-hot", item.cat === cat));
    });
    key.addEventListener("pointerleave", () => {
      legend.classList.remove("is-dim");
      key.classList.remove("is-hot");
      plot.classList.remove("is-focus");
      rows.forEach((item) => item.row.classList.remove("is-hot"));
    });
  });

  board.append(scale);
  rows.forEach((item) => board.appendChild(item.row));
  plot.appendChild(board);
  container.append(legend, plot, el("p", { class: "tg-source" }, SOURCE));

  const guides = container.querySelectorAll(".tg-guide, .tg-ticks");

  function showFinal() {
    rows.forEach((item) => {
      item.bars.style.width = item.value + "%";
      item.end.style.opacity = "1";
      item.num.textContent = item.value + "%";
      item.mark.style.opacity = "1";
      item.row.style.opacity = "";
    });
    guides.forEach((node) => { node.style.opacity = "1"; });
    legend.style.opacity = "1";
    plot.classList.add("is-ready");
  }

  function play(gsap) {
    gsap.fromTo(legend, { opacity: 0 }, { opacity: 1, duration: 0.4, ease: "power1.out" });
    gsap.fromTo(guides, { opacity: 0 }, { opacity: 1, duration: 0.7, delay: 0.06, ease: "power1.out" });
    rows.forEach((item, index) => {
      const delay = 0.14 + index * 0.12;
      gsap.fromTo(item.row, { opacity: 0 }, {
        opacity: 1,
        duration: 0.4,
        delay,
        ease: "power1.out",
        onComplete() { gsap.set(item.row, { clearProps: "opacity" }); },
      });
      gsap.fromTo(item.mark, { opacity: 0 }, {
        opacity: 1,
        duration: 0.45,
        delay,
        ease: "power1.out",
        onComplete() {
          gsap.set(item.mark, { clearProps: "opacity" });
          if (index === rows.length - 1) plot.classList.add("is-ready");
        },
      });
      gsap.to(item.bars, { width: item.value + "%", duration: 0.95, delay, ease: "power2.out" });
      gsap.to(item.end, { opacity: 1, duration: 0.25, delay: delay + 0.82 });
      const count = { n: 0 };
      gsap.to(count, {
        n: item.value,
        duration: 0.95,
        delay,
        ease: "power2.out",
        onUpdate() { item.num.textContent = Math.round(count.n) + "%"; },
        onComplete() { item.num.textContent = item.value + "%"; },
      });
    });
  }

  const motion = motionApi();
  if (!motion) {
    showFinal();
    return;
  }
  motion.gsap.set(legend, { opacity: 0 });
  motion.gsap.set(guides, { opacity: 0 });
  motion.gsap.set(rows.map((item) => item.row), { opacity: 0 });
  motion.gsap.set(rows.map((item) => item.mark), { opacity: 0 });
  rows.forEach((item) => {
    item.bars.style.width = "0%";
    item.end.style.opacity = "0";
  });
  const armed = onSceneEnter(container, play);
  if (!armed) showFinal();
}
