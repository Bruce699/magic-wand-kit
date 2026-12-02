import { createDialKit, createDialRoot } from './dialkit-2.2.1.js';
import {
  clearLaser, clearLaserInk, configureLaser, finishLaserInk, laserDefaults,
  laserInkPoint, laserPoint, showLaser,
} from './laser.js';

const playground = document.querySelector('#playground');
const settings = createDialKit('Laser controls', {
  cursor: {
    color: { type: 'color', default: laserDefaults.cursorColor },
    'size (px)': [laserDefaults.head, 8, 42, 1],
    'glow (%)': [laserDefaults.glow * 100, 0, 100, 1],
  },
  'hover trail': {
    'max length (px)': [laserDefaults.maxTrail, 0, 240, 1],
    'linger (ms)': [laserDefaults.trailFade, 20, 500, 5],
    'width (px)': [laserDefaults.width, .5, 10, .1],
  },
  'drawn ink': {
    'width (px)': [laserDefaults.inkWidth, .5, 10, .1],
    'hold (ms)': [laserDefaults.inkHold, 0, 5000, 50],
    'fade (ms)': [laserDefaults.inkFade, 50, 2500, 50],
    'corner rounding (px)': [laserDefaults.inkRounding, 0, 10, .5],
  },
  background: { type: 'select', options: ['Dark', 'Light'], default: 'Dark' },
  clearInk: { type: 'action', label: 'Clear ink' },
  resetDefaults: { type: 'action', label: 'Reset defaults' },
}, {
  id: 'magic-wand-laser-playground',
  persist: true,
  onAction(action) {
    if (action === 'clearInk') clearLaserInk();
    if (action === 'resetDefaults') settings.resetValues();
  },
});

settings.subscribe(values => {
  const { cursor, 'hover trail': trail, 'drawn ink': ink } = values;
  document.documentElement.dataset.surface = values.background.toLowerCase();
  configureLaser({
    cursorColor: cursor.color,
    head: cursor['size (px)'],
    glow: cursor['glow (%)'] / 100,
    maxTrail: trail['max length (px)'],
    trailFade: trail['linger (ms)'],
    width: trail['width (px)'],
    inkWidth: ink['width (px)'],
    inkHold: ink['hold (ms)'],
    inkFade: ink['fade (ms)'],
    inkRounding: ink['corner rounding (px)'],
  });
});
createDialRoot({ theme: 'dark' });

let pointerId = null;
showLaser();

function point(event) {
  if (event.pointerId === pointerId) laserInkPoint(event.clientX, event.clientY);
  laserPoint(event.clientX, event.clientY, event.timeStamp);
}

function releaseStroke() {
  if (pointerId === null) return;
  const id = pointerId;
  pointerId = null;
  finishLaserInk(true);
  if (playground.hasPointerCapture(id)) playground.releasePointerCapture(id);
}

playground.addEventListener('pointermove', event => {
  if (!event.isPrimary) return;
  for (const sample of [...(event.getCoalescedEvents?.() ?? []), event]) {
    // Some trackpad releases first appear as a move with the button already up.
    if (sample.pointerId === pointerId && !(sample.buttons & 1)) releaseStroke();
    point(sample);
  }
});
playground.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0 || pointerId !== null) return;
  pointerId = event.pointerId;
  playground.setPointerCapture(pointerId);
  point(event);
});
playground.addEventListener('pointerup', event => {
  if (event.pointerId !== pointerId) return;
  point(event);
  releaseStroke();
});
for (const eventName of ['lostpointercapture', 'pointercancel']) {
  playground.addEventListener(eventName, event => {
    if (event.pointerId === pointerId) releaseStroke();
  });
}
addEventListener('blur', releaseStroke);
playground.addEventListener('pointerleave', clearLaser);
