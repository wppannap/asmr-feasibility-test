/* What triggers the tingle. Three trigger bars on a quiet scale. No buttons. */
import { motionApi, onSceneEnter } from "./entrance.js?v=20261127b";

const SOURCE = "Source: Barratt & Davis (2015), PeerJ. Percentages reflect respondents reporting enjoyment of each trigger category.";
const LEGEND = [
  { cat: "vocal", label: "Vocal & Care (Whisper)", color: "#f4a259" },
  { cat: "object", label: "Object & Texture (No Talking)", color: "#56c2d6" },
];
const ROWS = [
  {
    name: "Whispering",
    note: "Close-up soft speech and gentle vocal presence",
    value: 75,
    cat: "vocal",
    tone: "vocal",
    src: "img/whisper-mic.png?v=20261212q",
  },
  {
    name: "Personal Attention",
    note: "Simulated care, check-ups and one-on-one role-play",
    value: 69,
    cat: "vocal",
    tone: "care",
    src: "img/personal-attention.png?v=20261212q",
  },
  {
    name: "Crisp Sounds",
    note: "Tapping, scratching, brushing and tactile everyday objects",
    value: 64,
    cat: "object",
    tone: "object",
    src: "img/crisp-brush.png?v=20261212q",
  },
];
const TICKS = [25, 50, 75, 100];

function el(name, attrs, text) {
  const node = document.createElement(name);
  Object.entries(attrs || {}).forEach(([key, value]) => node.setAttribute(key, value));
  if (text != null) node.textContent = text;
  return node;
}

export function render(container) {
  if (!container) return;
  container.replaceChildren();
  container.classList.add("tg-root");

  const legend = el("div", { class: "tg-legend" });
  const keys = LEGEND.map((item) => {
    const key = el("div", { class: "tg-key", "data-cat": item.cat });
    const swatch = el("span", { class: "tg-swatch" });
    swatch.style.background = item.color;
    swatch.style.boxShadow = "0 0 8px " + item.color;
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
  scale.append(
    el("span", { class: "tg-pad" }),
    el("span", { class: "tg-pad" }),
    ticks,
    el("span", { class: "tg-pad" })
  );

  const rows = ROWS.map((item) => {
    const row = el("div", { class: "tg-row", "data-cat": item.cat });
    const icon = el("div", { class: "tg-icon tg-icon--" + item.tone });
    const img = el("img", { src: item.src, alt: "", width: "52", height: "52" });
    img.setAttribute("aria-hidden", "true");
    icon.appendChild(img);
    const copy = el("div", { class: "tg-copy" });
    copy.append(el("span", { class: "tg-name" }, item.name), el("span", { class: "tg-note" }, item.note));
    const track = el("div", { class: "tg-track" });
    TICKS.forEach((tick) => {
      const guide = el("span", { class: "tg-guide" });
      guide.style.left = tick + "%";
      track.appendChild(guide);
    });
    const bar = el("span", { class: "tg-bar tg-bar--" + item.tone });
    bar.style.width = "0%";
    track.appendChild(bar);
    const num = el("span", { class: "tg-num tg-num--" + item.tone }, "0%");
    row.append(icon, copy, track, num);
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
    return { value: item.value, cat: item.cat, row, bar, num, icon };
  });

  keys.forEach((key) => {
    key.addEventListener("pointerenter", () => {
      const cat = key.getAttribute("data-cat");
      legend.classList.add("is-dim");
      key.classList.add("is-hot");
      plot.classList.add("is-focus");
      plot.classList.remove("is-dim");
      rows.forEach((item) => {
        item.row.classList.toggle("is-hot", item.cat === cat);
      });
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
  container.append(
    legend,
    plot,
    el("p", { class: "tg-source" }, SOURCE)
  );

  const guides = container.querySelectorAll(".tg-guide, .tg-ticks");

  function showFinal() {
    rows.forEach((item) => {
      item.bar.style.width = item.value + "%";
      item.num.textContent = item.value + "%";
    });
    guides.forEach((node) => { node.style.opacity = "1"; });
    legend.style.opacity = "1";
    plot.classList.add("is-ready");
    rows.forEach((item) => {
      item.row.style.opacity = "";
      item.icon.style.opacity = "";
      item.icon.style.transform = "";
    });
  }

  function play(gsap) {
    gsap.fromTo(legend, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.45, ease: "power2.out" });
    gsap.fromTo(guides, { opacity: 0 }, { opacity: 1, duration: 0.7, delay: 0.08, ease: "power1.out" });
    rows.forEach((item, index) => {
      const delay = 0.16 + index * 0.12;
      gsap.fromTo(item.row, { opacity: 0, y: 10 }, {
        opacity: 1,
        y: 0,
        duration: 0.45,
        delay,
        ease: "power2.out",
        onComplete() {
          gsap.set(item.row, { clearProps: "opacity,transform" });
        },
      });
      gsap.fromTo(item.icon, { opacity: 0, scale: 0.88 }, {
        opacity: 1,
        scale: 1,
        duration: 0.95,
        delay,
        ease: "power2.out",
        onComplete() {
          gsap.set(item.icon, { clearProps: "opacity,transform" });
          if (index === rows.length - 1) plot.classList.add("is-ready");
        },
      });
      gsap.to(item.bar, { width: item.value + "%", duration: 0.95, delay, ease: "power2.out" });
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
  motion.gsap.set(rows.map((item) => item.icon), { opacity: 0, scale: 0.88 });
  const armed = onSceneEnter(container, play);
  if (!armed) showFinal();
}
