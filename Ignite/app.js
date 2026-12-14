// The same dot spacing as the logotype, carried across a folded surface.
// Draw once at the rendered size. No render loop or scroll listener.
const canvas = document.querySelector(".tide");
const context = canvas.getContext("2d");
const compact = window.matchMedia("(max-width: 900px)");

function drawTide() {
  if (!context) return;
  const { width, height } = canvas.getBoundingClientRect();
  if (!width || !height) return;
  const scale = Math.min(window.devicePixelRatio || 1, 2, 4096 / width, 4096 / height);
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  context.scale(scale, scale);

  const mobile = compact.matches;
  const step = Math.max(3.35, Math.min(5.8, width / 285));
  const rows = mobile ? 69 : 92;
  const columns = Math.ceil(width / step);
  const amplitude = mobile ? Math.min(width * .32, height * .16) : height * .27;

  for (let j = 0; j < rows; j++) {
    const t = j / (rows - 1);
    const depth = Math.sin(t * Math.PI) ** .68;
    const thickness = step * (.105 + .18 * Math.pow(t, .84));
    context.fillStyle = "#f7f6f1";
    context.beginPath();
    for (let i = -2; i < columns + 3; i++) {
      const u = (i + .32 * j) / columns;
      const x = width * u;
      if (x < -5 || x > width + 5) continue;
      const turn = 6.9 * u + 2.85 * t;
      const twist = Math.sin(turn) + .36 * Math.sin(2.1 * turn + .45 * t);
      const y = mobile
        ? .395 * height + amplitude * (.67 * twist + 2.45 * (t - .5) - .5 * u)
        : height * (.950 - .62 * u) + amplitude * (.48 * twist + 1.89 * (t - .5) + .44 * Math.sin(4.1 * u - 1.7 * t));
      const size = thickness * (.9 + .2 * Math.cos(turn));
      context.moveTo(x + size, y);
      context.arc(x, y, size, 0, Math.PI * 2);
    }
    context.globalAlpha = depth * (.45 + .47 * (1 - t));
    context.fill();
  }
  // Fade the mesh into the near-black field around the type.
  const mask = context.createLinearGradient(0, 0, width, 0);
  mask.addColorStop(0, mobile ? "#fff" : "#ffffff42");
  mask.addColorStop(.25, mobile ? "#fff" : "#ffffff32");
  mask.addColorStop(.53, "#fff");
  context.globalCompositeOperation = "destination-in";
  context.globalAlpha = 1;
  context.fillStyle = mask;
  context.fillRect(0, 0, width, height);
  const falloff = context.createLinearGradient(0, 0, 0, height);
  falloff.addColorStop(.06, "transparent");
  falloff.addColorStop(mobile ? .21 : .3, "#fff");
  falloff.addColorStop(mobile ? .48 : .73, "#fff");
  falloff.addColorStop(mobile ? .63 : .925, "transparent");
  context.fillStyle = falloff;
  context.fillRect(0, 0, width, height);
}

if (window.ResizeObserver) {
  new ResizeObserver(drawTide).observe(canvas);
} else {
  drawTide();
}

// Adapted from Cube/scripts/display-apps.js. The document scrolls normally.
// Only the section's scene sticks, with a still app capture in place of video.
const section = document.querySelector(".tour");
const scene = section.querySelector(".tour-scene");
const layout = scene.querySelector(".tour-layout");
const viewer = layout.querySelector(".tour-figure");
const screens = [...viewer.querySelectorAll("img")];
const list = layout.querySelector(".stories");
const entries = [...list.children];
const cards = entries.map((entry) => entry.firstElementChild);
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (x) => Math.min(1, Math.max(0, x));
const ease = (x) => x * x * (3 - 2 * x);
let frame = 0;
let active = -1;
let stacked = false;
let start = 0;
let offset = 0;
let heights = [];
let positions = [];
let lastScroll = -1;

function select(index) {
  if (index === active) return;
  active = index;
  entries.forEach((entry, i) => {
    if (i === index) {
      entry.setAttribute("aria-current", "true");
      screens[i].removeAttribute("aria-hidden");
    } else {
      entry.removeAttribute("aria-current");
      screens[i].setAttribute("aria-hidden", "true");
    }
    screens[i].classList.toggle("current", i === index);
  });
}

function sync() {
  frame = 0;
  let next = 0;
  if (stacked) {
    const cursor = Math.max(0, Math.min(positions.at(-1), start - section.getBoundingClientRect().top));
    if (cursor === lastScroll) return;
    lastScroll = cursor;
    // The same midpoint and small dead band as Cube, in either direction.
    next = Math.max(0, active);
    while (next < cards.length - 1 && cursor >= positions[next + 1] - heights[next] * .46) next++;
    while (next > 0 && cursor < positions[next] - heights[next - 1] * .54) next--;
    cards.forEach((card, index) => {
      const y = offset + Math.max(0, positions[index] - cursor);
      entries[index].style.transform = `translate3d(0, ${y.toFixed(2)}px, 0)`;
      let depth = 0;
      for (let incoming = index + 1; incoming < cards.length; incoming++) {
        depth += ease(clamp((cursor + heights[index] - positions[incoming]) / heights[index]));
      }
      card.style.transform = `translate3d(0, ${(-depth * (compact.matches ? 9 : 12)).toFixed(2)}px, 0) scale(${(1 - depth * .08).toFixed(4)})`;
      card.style.filter = `brightness(${(1 - depth * .065).toFixed(3)})`;
    });
  } else {
    const top = compact.matches && innerHeight > 448 ? Math.min(innerHeight, Math.max(0, viewer.getBoundingClientRect().bottom)) : 0;
    const midpoint = (top + innerHeight) / 2;
    let closest = Infinity;
    cards.forEach((card, i) => {
      const rect = card.getBoundingClientRect();
      const distance = Math.abs((rect.top + rect.bottom) / 2 - midpoint);
      if (distance < closest) {
        closest = distance;
        next = i;
      }
    });
  }
  select(next);
}

function queueSync() {
  if (!frame) frame = requestAnimationFrame(sync);
}

function measure() {
  const mobile = compact.matches;
  const stickyTop = mobile ? 16 : 24;
  section.style.setProperty("--scene-top", stickyTop + "px");
  section.classList.add("stacked");
  const style = getComputedStyle(section);
  const padding = parseFloat(style.paddingTop);
  const bottom = parseFloat(style.paddingBottom);
  start = stickyTop - padding - parseFloat(style.borderTopWidth);

  // Derive geometry from the small viewport so Safari's toolbar cannot change
  // which card is active halfway through a scroll.
  const sceneHeight = scene.clientHeight;
  const viewportHeight = sceneHeight + stickyTop + 24;
  heights = cards.map((card) => card.offsetHeight);
  const tallest = Math.max(...heights);
  const available = layout.clientHeight;
  const mediaHeight = mobile ? Math.min(530, available - tallest - 88) : available - 12;
  stacked = !reducedMotion.matches && (mobile ? mediaHeight >= 195 && viewportHeight > 448 : available >= tallest + 64);
  section.classList.toggle("stacked", stacked);
  if (stacked) {
    section.style.setProperty("--media-height", mediaHeight + "px");
    offset = Math.max(36, (list.clientHeight - tallest) / 2);
    const step = tallest + viewportHeight * (mobile ? .18 : .24);
    positions = cards.map((_, i) => i * step);
    const runway = positions.at(-1) + Math.max(80, viewportHeight * .12);
    section.style.setProperty("--section-height", (padding + sceneHeight + runway + bottom + 2) + "px");
  } else {
    entries.forEach((entry, i) => {
      entry.style.removeProperty("transform");
      cards[i].style.removeProperty("transform");
      cards[i].style.removeProperty("filter");
    });
  }
  lastScroll = -1;
  queueSync();
}

// Prepare the screenshots before the first card arrives. The hero is the
// only high-priority image on first paint.
if (window.IntersectionObserver) {
  const pair = document.querySelector(".hero-figure");
  const floatVisibility = new IntersectionObserver(([entry]) => {
    pair.classList.toggle("away", !entry.isIntersecting);
  });
  floatVisibility.observe(pair);

  const preload = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    preload.disconnect();
    screens.forEach((screen) => { screen.loading = "eager"; });
  }, { rootMargin: "260px" });
  preload.observe(viewer);
}
window.addEventListener("scroll", queueSync, { passive: true });
window.addEventListener("resize", measure, { passive: true });
window.addEventListener("pageshow", measure);
reducedMotion.addEventListener("change", measure);
document.fonts?.ready.then(measure);
if (window.ResizeObserver) {
  const observer = new ResizeObserver(measure);
  observer.observe(scene.querySelector("h2"));
  cards.forEach((card) => observer.observe(card));
}
measure();
