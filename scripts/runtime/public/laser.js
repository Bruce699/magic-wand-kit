const PEN = { head: 18, width: 3.6, fade: 450, inkHold: 5000, inkFade: 300 };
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

const canvas = document.querySelector('#laser');
const ctx = canvas.getContext('2d');
const sprite = document.createElement('canvas');
const spriteContext = sprite.getContext('2d');
const trail = [];
const ink = [];
const padding = Math.ceil(Math.max(PEN.head / 2, PEN.width * layers[0][0] / 2)) + 2;

let frame = 0;
let previousBounds = null;
let head = null;
let pointing = false;
let spriteRatio;
let activeInk = null;
let inkTimer = 0;

function requestDraw() {
  if (!frame) frame = requestAnimationFrame(draw);
}

function resize() {
  const ratio = devicePixelRatio || 1;
  canvas.width = Math.ceil(innerWidth * ratio);
  canvas.height = Math.ceil(innerHeight * ratio);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  previousBounds = null;

  if (ratio !== spriteRatio) {
    spriteRatio = ratio;
    sprite.width = sprite.height = Math.ceil(PEN.head * ratio);
    const radius = sprite.width / 2;
    const glow = spriteContext.createRadialGradient(radius, radius, 0, radius, radius, radius);
    glow.addColorStop(0, 'white');
    glow.addColorStop(.2, `rgb(${COLOR.white})`);
    glow.addColorStop(.42, `rgba(${COLOR.amber}, .96)`);
    glow.addColorStop(.68, `rgba(${COLOR.orange}, .5)`);
    glow.addColorStop(1, `rgba(${COLOR.orange}, 0)`);
    spriteContext.fillStyle = glow;
    spriteContext.fillRect(0, 0, sprite.width, sprite.height);
  }
  if (head || trail.length || activeInk || ink.length) requestDraw();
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
      });
    }
  }
  result.push(points.at(-1));
  return result;
}

function drawRibbon(now) {
  const points = smooth(smooth(trail));
  const first = points[0];
  const last = points.at(-1);
  // If the stroke loops back to its start, use the newest segment as the axis.
  const start = Math.hypot(last.x - first.x, last.y - first.y) >= 1
    ? first : points.at(-2);
  const brightness = Math.max(0, 1 - (now - last.t) / PEN.fade);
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
    const life = Math.max(0, 1 - (now - point.t) / PEN.fade);
    const radius = PEN.width * .5 * Math.sqrt(life);
    return { x: point.x, y: point.y, nx: -dy / distance * radius, ny: dx / distance * radius };
  });

  for (const [scale, color, opacity] of layers) {
    const gradient = ctx.createLinearGradient(start.x, start.y, last.x, last.y);
    const alpha = opacity * brightness;
    gradient.addColorStop(0, `rgba(${color}, 0)`);
    gradient.addColorStop(.6, `rgba(${color}, ${alpha * .5})`);
    gradient.addColorStop(1, `rgba(${color}, ${alpha})`);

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
  for (const [scale, color, alpha] of layers) {
    ctx.lineWidth = PEN.width * scale;
    ctx.strokeStyle = `rgba(${color}, ${opacity * alpha})`;
    ctx.stroke(stroke.path);
  }
}

function draw() {
  frame = 0;
  const now = performance.now();
  if (previousBounds) ctx.clearRect(...previousBounds);
  while (trail.length && now - trail[0].t >= PEN.fade) trail.shift();
  while (ink.length && now >= ink[0].fadeAt + PEN.inkFade) ink.shift();

  const activeHead = pointing && head;
  const visible = activeHead ? [...trail, head] : [...trail];
  for (const stroke of ink) {
    visible.push(stroke.min, stroke.max);
    drawInk(stroke, Math.min(1, (stroke.fadeAt + PEN.inkFade - now) / PEN.inkFade));
  }
  if (activeInk) {
    visible.push(activeInk.min, activeInk.max);
    drawInk(activeInk, 1);
  }
  previousBounds = visible.length ? boundsFor(visible) : null;
  if (trail.length > 1) drawRibbon(now);
  if (activeHead) {
    const radius = PEN.head / 2;
    ctx.drawImage(sprite, head.x - radius, head.y - radius, PEN.head, PEN.head);
  }
  clearTimeout(inkTimer);
  if (trail.length || (ink.length && ink[0].fadeAt <= now)) requestDraw();
  else if (ink.length) inkTimer = setTimeout(requestDraw, Math.ceil(ink[0].fadeAt - now));
}

export function laserPoint(x, y, timestamp = performance.now()) {
  if (!pointing) return;
  const last = trail.at(-1);
  head = { x, y, t: Math.max(last?.t ?? 0, timestamp) };
  if (!activeInk && (!last || Math.hypot(x - last.x, y - last.y) >= 1.5)) trail.push(head);
  requestDraw();
}

export function laserInkPoint(x, y) {
  if (!activeInk) {
    const path = new Path2D();
    path.moveTo(x, y);
    activeInk = { path, min: { x, y }, max: { x, y } };
    trail.length = 0;
  } else {
    activeInk.path.lineTo(x, y);
    activeInk.min.x = Math.min(activeInk.min.x, x);
    activeInk.min.y = Math.min(activeInk.min.y, y);
    activeInk.max.x = Math.max(activeInk.max.x, x);
    activeInk.max.y = Math.max(activeInk.max.y, y);
  }
  requestDraw();
}

export function finishLaserInk(keep) {
  if (activeInk && keep) ink.push({ ...activeInk, fadeAt: performance.now() + PEN.inkHold });
  activeInk = null;
  requestDraw();
}

export function clearLaserInk() {
  activeInk = null;
  ink.length = 0;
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
