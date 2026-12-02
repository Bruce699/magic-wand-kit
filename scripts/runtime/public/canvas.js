import { renderWidgets, drawCharts } from './widgets.js';
import { drawMap } from './map.js';

const viewport = document.querySelector('#viewport');
const world = document.querySelector('#world');
const grid = document.querySelector('#grid');
const reset = document.querySelector('#reset');
const camera = { x: 0, y: 0, zoom: 1 };
let frame = 0;
let touched = false;
let navigationUntil = 0;

function markNavigation() {
  const now = performance.now();
  const alreadyMoving = now < navigationUntil;
  navigationUntil = now + 180;
  if (!alreadyMoving) viewport.dispatchEvent(new Event('canvasnavigate'));
}

export function isCanvasNavigating() {
  return performance.now() < navigationUntil;
}

renderWidgets();
drawMap(document.querySelector('#street-map'));
drawCharts();

function paint() {
  frame = 0;
  const { x, y, zoom } = camera;
  world.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${zoom})`;
  grid.style.backgroundSize = `${22 * zoom}px ${22 * zoom}px`;
  grid.style.backgroundPosition = `${x}px ${y}px`;
  reset.textContent = `${Math.round(zoom * 100)}%`;
}

const clamp = (number, min, max) => Math.min(max, Math.max(min, number));

function update() {
  const { clientWidth: width, clientHeight: height } = viewport;
  const boardWidth = world.offsetWidth * camera.zoom;
  const boardHeight = world.offsetHeight * camera.zoom;
  camera.x = clamp(camera.x, Math.min(0, width - boardWidth) - width * .55, Math.max(0, width - boardWidth) + width * .55);
  camera.y = clamp(camera.y, Math.min(0, height - boardHeight) - height * .55, Math.max(0, height - boardHeight) + height * .55);
  if (!frame) frame = requestAnimationFrame(paint);
}

function resetView() {
  markNavigation();
  touched = false;
  camera.zoom = clamp((viewport.clientWidth - 64) / world.offsetWidth, .68, 1);
  camera.x = Math.max(19, (viewport.clientWidth - world.offsetWidth * camera.zoom) / 2);
  camera.y = viewport.clientHeight < 530 ? 27 : 39;
  update();
}

function changeZoom(factor, x, y) {
  markNavigation();
  touched = true;
  const zoom = clamp(camera.zoom * factor, .34, 2.5);
  const ratio = zoom / camera.zoom;
  camera.x = x - (x - camera.x) * ratio;
  camera.y = y - (y - camera.y) * ratio;
  camera.zoom = zoom;
  update();
}

function pan(x, y) {
  if (!x && !y) return;
  markNavigation();
  touched = true;
  camera.x += x;
  camera.y += y;
  update();
}

function zoomCenter(factor) {
  changeZoom(factor, viewport.clientWidth / 2, viewport.clientHeight / 2);
}

viewport.addEventListener('wheel', (event) => {
  event.preventDefault();
  const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.clientHeight : 1;
  if (event.ctrlKey || event.metaKey) {
    const bounds = viewport.getBoundingClientRect();
    changeZoom(Math.exp(-event.deltaY * unit * .009), event.clientX - bounds.left, event.clientY - bounds.top);
  } else {
    pan(-event.deltaX * unit, -event.deltaY * unit);
  }
}, { passive: false });

let nativeGestureScale = 1;
viewport.addEventListener('gesturestart', (event) => {
  event.preventDefault();
  nativeGestureScale = event.scale || 1;
});
viewport.addEventListener('gesturechange', (event) => {
  event.preventDefault();
  const bounds = viewport.getBoundingClientRect();
  changeZoom(event.scale / nativeGestureScale, event.clientX - bounds.left, event.clientY - bounds.top);
  nativeGestureScale = event.scale;
});

const touches = new Map();
function touchGeometry() {
  const [a, b] = touches.values();
  if (!b) return null;
  const bounds = viewport.getBoundingClientRect();
  return { x: (a.x + b.x) / 2 - bounds.left, y: (a.y + b.y) / 2 - bounds.top, distance: Math.hypot(a.x - b.x, a.y - b.y) };
}
viewport.addEventListener('pointerdown', (event) => {
  viewport.focus({ preventScroll: true });
  if (event.pointerType !== 'touch') return;
  viewport.setPointerCapture(event.pointerId);
  touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
});
viewport.addEventListener('pointermove', (event) => {
  if (!touches.has(event.pointerId)) return;
  const previous = touchGeometry();
  touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
  if (!previous) return;
  const current = touchGeometry();
  pan(current.x - previous.x, current.y - previous.y);
  if (previous.distance > 0 && current.distance > 0) {
    changeZoom(current.distance / previous.distance, current.x, current.y);
  }
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  viewport.addEventListener(type, event => touches.delete(event.pointerId));
}
viewport.addEventListener('keydown', (event) => {
  const actions = {
    ArrowLeft: () => pan(70, 0),
    ArrowRight: () => pan(-70, 0),
    ArrowUp: () => pan(0, 70),
    ArrowDown: () => pan(0, -70),
    '+': () => zoomCenter(1.2),
    '=': () => zoomCenter(1.2),
    '-': () => zoomCenter(1 / 1.2),
    '0': resetView,
  };
  const action = actions[event.key];
  if (!action || event.metaKey || event.ctrlKey || event.altKey) return;
  event.preventDefault();
  action();
});
document.querySelector('#zoom-in').onclick = () => zoomCenter(1.2);
document.querySelector('#zoom-out').onclick = () => zoomCenter(1 / 1.2);
reset.onclick = resetView;
window.addEventListener('resize', () => touched ? update() : resetView());
resetView();

export function canvasState() {
  return {
    camera: { ...camera },
    viewport: { width: viewport.clientWidth, height: viewport.clientHeight, top: viewport.offsetTop, devicePixelRatio },
    layout: { width: world.offsetWidth, height: world.offsetHeight, columns: 12, widgets: document.querySelectorAll('[data-widget]').length },
  };
}
