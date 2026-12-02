const canvas = document.querySelector('#laser');
const ctx = canvas.getContext('2d');
const lifetime = 450;
let trail = [];
let frame = 0;
let previousBounds = null;
let head = null;
let pointing = false;
let ratio = 1;

function resize() {
  ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.ceil(innerWidth * ratio);
  canvas.height = Math.ceil(innerHeight * ratio);
  ctx.scale(ratio, ratio);
  previousBounds = null;
}

addEventListener('resize', resize);
resize();

const sprite = document.createElement('canvas');
sprite.width = sprite.height = 64;
const pen = sprite.getContext('2d');
const glow = pen.createRadialGradient(32, 32, .2, 32, 32, 32);
glow.addColorStop(0, '#fffdf0');
glow.addColorStop(.12, '#fff4cf');
glow.addColorStop(.22, '#ffab67');
glow.addColorStop(.42, '#ff75349c');
glow.addColorStop(1, '#ff592500');
pen.fillStyle = glow;
pen.fillRect(0, 0, 64, 64);

function smooth(points) {
  if (points.length < 3) return points;
  const result = [points[0]];
  for (let index = 1; index < points.length; index++) {
    const a = points[index - 1];
    const b = points[index];
    for (const w of [.25, .75]) {
      result.push({
        x: a.x + (b.x - a.x) * w,
        y: a.y + (b.y - a.y) * w,
        t: a.t + (b.t - a.t) * w,
      });
    }
  }
  result.push(points.at(-1));
  return result;
}

function draw(now) {
  frame = 0;
  if (previousBounds) ctx.clearRect(...previousBounds);
  while (trail.length && now - trail[0].t >= lifetime) trail.shift();
  const activeHead = pointing && head;
  const bounds = activeHead ? [...trail, head] : trail;
  if (!bounds.length) {
    previousBounds = null;
    return;
  }
  const xs = bounds.map(point => point.x);
  const ys = bounds.map(point => point.y);
  const [left, top] = [Math.min(...xs) - 20, Math.min(...ys) - 20];
  previousBounds = [left, top, Math.max(...xs) + 20 - left, Math.max(...ys) + 20 - top];

  const points = smooth(smooth(trail));
  for (const [width, color, opacity] of [[15, '#ff6329', .13], [6, '#ffa155', .7], [2, '#fff3dc', .95]]) {
    ctx.lineCap = 'round';
    ctx.strokeStyle = color;
    for (let index = 1; index < points.length; index++) {
      const a = points[index - 1];
      const b = points[index];
      const life = Math.max(0, 1 - (now - b.t) / lifetime);
      ctx.lineWidth = Math.max(.2, width * Math.sqrt(life));
      ctx.globalAlpha = life * opacity;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  if (activeHead) ctx.drawImage(sprite, head.x - 16, head.y - 16, 32, 32);
  if (trail.length) frame = requestAnimationFrame(draw);
}

export function laserPoint(x, y) {
  if (!pointing) return;
  const last = trail.at(-1);
  head = { x, y, t: performance.now() };
  if (!last || Math.hypot(x - last.x, y - last.y) >= 1.5) trail.push(head);
  if (!frame) frame = requestAnimationFrame(draw);
}

export function showLaser(point) {
  trail = [];
  head = null;
  pointing = true;
  document.body.classList.add('is-pointing');
  if (point) laserPoint(point.x, point.y);
}

export function clearLaser() {
  head = null;
  if (pointing && !frame) frame = requestAnimationFrame(draw);
}

export function hideLaser() {
  pointing = false;
  document.body.classList.remove('is-pointing');
  if (!frame) frame = requestAnimationFrame(draw);
}
