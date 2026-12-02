import { laserDefaults } from './laser-settings.js';
export { laserDefaults } from './laser-settings.js';

const PEN = { ...laserDefaults };
const COLOR = {
  orange: '255, 128, 48',
  amber: '255, 180, 84',
  white: '255, 249, 231',
};
const layers = [
  [3.2, COLOR.orange, .22],
  [1.55, COLOR.amber, .78],
  [.55, COLOR.white, .96],
];
const defaultColors = layers.map(([, color]) => `rgb(${color})`);
let laserColors = paletteFor(PEN.cursorColor);

const canvas = document.querySelector('#laser');
const ctx = canvas.getContext('2d');
const sprite = document.createElement('canvas');
const spriteContext = sprite.getContext('2d');
const trail = [];

let frame = 0;
let previousBounds = null;
let head = null;
let pointing = false;
let spriteRatio;
let activeInk = null;
let finishedInk = null;
let inkReleasedAt = 0;
let inkTimer = 0;

function requestDraw() {
  if (!frame) frame = requestAnimationFrame(draw);
}

function withOpacity(color, opacity) {
  if (defaultColors.includes(color)) return `rgba(${color.slice(4, -1)}, ${opacity})`;
  return `color-mix(in srgb, ${color} ${opacity * 100}%, transparent)`;
}

function paletteFor(color) {
  return color.toLowerCase() !== '#ffb454' && CSS.supports('color', color)
    ? [color, color, `color-mix(in srgb, ${color} 55%, white)`] : defaultColors;
}

function resize() {
  const ratio = devicePixelRatio || 1;
  canvas.width = Math.ceil(innerWidth * ratio);
  canvas.height = Math.ceil(innerHeight * ratio);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  previousBounds = null;

  if (ratio !== spriteRatio) updateSprite(ratio);
  if (head || trail.length || activeInk || finishedInk) requestDraw();
}

function updateSprite(ratio) {
  spriteRatio = ratio;
  sprite.width = sprite.height = Math.ceil(PEN.head * ratio);
  const radius = sprite.width / 2;
  const glow = spriteContext.createRadialGradient(radius, radius, 0, radius, radius, radius);
  glow.addColorStop(0, 'white');
  const [outer, tint, core] = laserColors;
  glow.addColorStop(.2, core);
  glow.addColorStop(.42, withOpacity(tint, .96 * PEN.glow));
  glow.addColorStop(.68, withOpacity(outer, .5 * PEN.glow));
  glow.addColorStop(1, withOpacity(outer, 0));
  spriteContext.fillStyle = glow;
  spriteContext.fillRect(0, 0, sprite.width, sprite.height);
}

export function configureLaser(settings) {
  const { head, glow, cursorColor } = PEN;
  Object.assign(PEN, settings);
  if (cursorColor !== PEN.cursorColor) laserColors = paletteFor(PEN.cursorColor);
  if (head !== PEN.head || glow !== PEN.glow || cursorColor !== PEN.cursorColor) updateSprite(spriteRatio);
  requestDraw();
}

function smooth(points) {
  const result = [points[0]];
  for (let index = 1; index < points.length; index++) {
    const a = points[index - 1];
    const b = points[index];
    for (const mix of [.25, .75]) {
      result.push({
        x: a.x + (b.x - a.x) * mix,
        y: a.y + (b.y - a.y) * mix,
        t: a.t + (b.t - a.t) * mix,
        distance: a.distance + (b.distance - a.distance) * mix,
      });
    }
  }
  result.push(points.at(-1));
  return result;
}

function clipTrail(now) {
  const last = trail.at(-1);
  if (!last) return;
  const oldest = now - PEN.trailFade;
  if (last.t <= oldest) {
    trail.length = 0;
    return;
  }
  const distanceCutoff = last.distance - PEN.maxTrail;
  while (trail.length > 1 && (trail[1].t <= oldest || trail[1].distance <= distanceCutoff)) trail.shift();

  const [first, next] = trail;
  if (!next || (first.t >= oldest && first.distance >= distanceCutoff)) return;
  // Cut inside the oldest segment so fast sweeps never jump by a whole sample.
  const timeCut = first.t < oldest ? (oldest - first.t) / (next.t - first.t) : 0;
  const lengthCut = first.distance < distanceCutoff ? (distanceCutoff - first.distance) / (next.distance - first.distance) : 0;
  const mix = Math.max(timeCut, lengthCut);
  trail[0] = {
    x: first.x + (next.x - first.x) * mix,
    y: first.y + (next.y - first.y) * mix,
    t: first.t + (next.t - first.t) * mix,
    distance: first.distance + (next.distance - first.distance) * mix,
  };
}

function drawRibbon(now) {
  const points = smooth(smooth(trail));
  const first = points[0];
  const last = points.at(-1);
  // If the stroke loops back to its start, use the newest segment as the axis.
  const start = Math.hypot(last.x - first.x, last.y - first.y) >= 1
    ? first : points.at(-2);
  const brightness = Math.max(0, 1 - (now - last.t) / PEN.trailFade);
  const length = (last.distance - first.distance) || 1;
  const edges = points.map((point, index) => {
    const before = points[index - 1] ?? point;
    const after = points[index + 1] ?? point;
    let dx = after.x - before.x;
    let dy = after.y - before.y;
    if (Math.hypot(dx, dy) < .01) {
      dx = after.x - point.x;
      dy = after.y - point.y;
    }
    const distance = Math.hypot(dx, dy) || 1;
    const life = Math.max(0, 1 - (now - point.t) / PEN.trailFade);
    const taper = (point.distance - first.distance) / length;
    const radius = PEN.width * .5 * Math.sqrt(life * taper);
    return { x: point.x, y: point.y, nx: -dy / distance * radius, ny: dx / distance * radius };
  });

  for (const [index, [scale, , opacity]] of layers.entries()) {
    const gradient = ctx.createLinearGradient(start.x, start.y, last.x, last.y);
    const color = laserColors[index];
    const alpha = opacity * brightness * (index === 2 ? 1 : PEN.glow);
    gradient.addColorStop(0, withOpacity(color, 0));
    gradient.addColorStop(.6, withOpacity(color, alpha * .5));
    gradient.addColorStop(1, withOpacity(color, alpha));

    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(edges[0].x + edges[0].nx * scale, edges[0].y + edges[0].ny * scale);
    for (const point of edges.slice(1)) ctx.lineTo(point.x + point.nx * scale, point.y + point.ny * scale);
    for (let index = edges.length - 1; index >= 0; index--) {
      const point = edges[index];
      ctx.lineTo(point.x - point.nx * scale, point.y - point.ny * scale);
    }
    ctx.closePath();
    ctx.fill();
  }
}

function boundsFor(points) {
  const padding = Math.ceil(Math.max(PEN.head, PEN.width * layers[0][0], PEN.inkWidth * layers[0][0]) / 2) + 2;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const { x, y } of points) {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  const left = Math.floor(minX - padding);
  const top = Math.floor(minY - padding);
  return [left, top, Math.ceil(maxX + padding) - left, Math.ceil(maxY + padding) - top];
}

function drawInk(stroke, opacity) {
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const [index, [scale, , alpha]] of layers.entries()) {
    ctx.lineWidth = PEN.inkWidth * scale;
    ctx.strokeStyle = withOpacity(laserColors[index], opacity * alpha * (index === 2 ? 1 : PEN.glow));
    ctx.stroke(stroke.path);
  }
}

function draw() {
  frame = 0;
  const now = performance.now();
  if (previousBounds) ctx.clearRect(...previousBounds);
  clipTrail(now);
  const inkFadeAt = inkReleasedAt + PEN.inkHold;
  const inkOpacity = activeInk ? 1 : Math.min(1, (inkFadeAt + PEN.inkFade - now) / PEN.inkFade);
  if (inkOpacity <= 0) finishedInk = null;

  const activeHead = pointing && head;
  const visible = activeHead ? [...trail, head] : [...trail];
  if (finishedInk) {
    visible.push(finishedInk.min, finishedInk.max);
    drawInk(finishedInk, inkOpacity);
  }
  if (activeInk) {
    visible.push(activeInk.min, activeInk.max);
    drawInk(activeInk, 1);
  }
  previousBounds = visible.length ? boundsFor(visible) : null;
  if (!activeInk && trail.length > 1) drawRibbon(now);
  if (activeHead) {
    const radius = PEN.head / 2;
    ctx.drawImage(sprite, head.x - radius, head.y - radius, PEN.head, PEN.head);
  }
  clearTimeout(inkTimer);
  const idleInk = finishedInk && !activeInk;
  if ((!activeInk && trail.length) || (idleInk && inkFadeAt <= now)) requestDraw();
  else if (idleInk) inkTimer = setTimeout(requestDraw, Math.ceil(inkFadeAt - now));
}

export function laserPoint(x, y, timestamp = performance.now()) {
  if (!pointing) return;
  let last = trail.at(-1);
  // Start fresh after a pause, even if the browser has not painted an idle frame.
  if (last && timestamp - last.t >= PEN.trailFade) {
    trail.length = 0;
    last = null;
  }
  const step = last ? Math.hypot(x - last.x, y - last.y) : 0;
  head = { x, y, t: Math.max(last?.t ?? 0, timestamp), distance: (last?.distance ?? 0) + step };
  // Keep motion history while drawing so the hover trail can resume immediately on release.
  if (!last || step >= 1.5) {
    trail.push(head);
    clipTrail(head.t);
  }
  requestDraw();
}

export function laserInkPoint(x, y) {
  if (!activeInk) {
    // A new press revives the group only while it is still visible.
    if (performance.now() >= inkReleasedAt + PEN.inkHold + PEN.inkFade) finishedInk = null;
    const path = new Path2D();
    path.moveTo(x, y);
    activeInk = { path, min: { x, y }, max: { x, y }, last: { x, y }, hasSegment: false };
    trail.length = 0;
  } else {
    const { path, last, hasSegment } = activeInk;
    const dx = x - last.x;
    const dy = y - last.y;
    const length = Math.hypot(dx, dy);
    if (!length) return;
    // Round only the last few pixels at each turn, keeping the rest of the stroke literal.
    const cut = Math.min(.35, PEN.inkRounding / length);
    if (hasSegment) path.quadraticCurveTo(last.x, last.y, last.x + dx * cut, last.y + dy * cut);
    path.lineTo(x - dx * cut, y - dy * cut);
    activeInk.last = { x, y };
    activeInk.hasSegment = true;
    expandInkBounds(activeInk, x, y);
  }
  requestDraw();
}

function expandInkBounds(stroke, x, y) {
  stroke.min.x = Math.min(stroke.min.x, x);
  stroke.min.y = Math.min(stroke.min.y, y);
  stroke.max.x = Math.max(stroke.max.x, x);
  stroke.max.y = Math.max(stroke.max.y, y);
}

export function finishLaserInk(keep) {
  if (!activeInk) return;
  if (keep && activeInk.hasSegment) {
    const { path, last, min, max } = activeInk;
    path.lineTo(last.x, last.y);
    if (finishedInk) {
      finishedInk.path.addPath(path);
      expandInkBounds(finishedInk, min.x, min.y);
      expandInkBounds(finishedInk, max.x, max.y);
    } else finishedInk = { path, min, max };
  }
  activeInk = null;
  if (finishedInk) inkReleasedAt = performance.now();
  requestDraw();
}

export function clearLaserInk() {
  activeInk = null;
  finishedInk = null;
  clearTimeout(inkTimer);
  requestDraw();
}

export function showLaser(point) {
  trail.length = 0;
  head = null;
  pointing = true;
  document.body.classList.add('is-pointing');
  if (point) laserPoint(point.x, point.y);
}

export function clearLaser() {
  trail.length = 0;
  head = null;
  requestDraw();
}

export function hideLaser() {
  pointing = false;
  head = null;
  document.body.classList.remove('is-pointing');
  clearLaserInk();
}

addEventListener('resize', resize);
resize();
