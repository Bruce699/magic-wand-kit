import { createDialKit, createDialRoot } from './dialkit-2.2.1.js';
import { showTranscript, setTranscriptRecording } from './transcript-pill.js';

const sample = 'Keep the heading aligned with the text below it, and leave a little more room around the chart so the whole card feels easier to scan.'.split(' ');
const root = document.documentElement;
const statusText = document.querySelector('#caption-text');
let timer;
let wordInterval = 100;

const panelId = 'magic-wand-pill-playground';
// Preserve the indicator color in versions saved before it had its own control.
try {
  const key = 'dialkit:' + panelId;
  const saved = JSON.parse(localStorage.getItem(key));
  if (saved?.version === 1) {
    let changed = false;
    for (const values of [saved.values, saved.baseValues, ...(saved.presets ?? []).map(preset => preset.values)]) {
      if (typeof values?.['color.purple'] === 'string') {
        values['color.recordingDot'] ??= values['color.purple'];
        delete values['color.purple'];
        changed = true;
      }
    }
    if (changed) localStorage.setItem(key, JSON.stringify(saved));
  }
} catch {
  // The controls can still start with defaults when storage is unavailable.
}

const controls = createDialKit('Transcript pill', {
  theme: { type: 'select', options: ['Dark', 'Light'], default: 'Dark' },
  surface: {
    'opacity (%)': [90, 50, 100, 1],
    'blur (px)': [16, 0, 40, 1],
  },
  color: {
    recordingDot: { type: 'color', default: '#b3001f' },
  },
  layout: {
    'max width (px)': [660, 200, 900, 10],
    'top inset (px)': [16, 4, 85, 1],
    'padding x (px)': [14, 4, 32, 1],
    'padding y (px)': [8, 2, 18, 1],
    'text size (px)': [13, 10, 24, 1],
    'corner radius (px)': [40, 4, 40, 1],
  },
  motion: {
    'word interval (ms)': [wordInterval, 60, 800, 10],
    'word reveal (ms)': [80, 0, 1000, 10],
    'indicator pulse (ms)': [1500, 400, 3000, 50],
  },
  replaySample: { type: 'action', label: 'Replay sample' },
  resetDefaults: { type: 'action', label: 'Reset defaults' },
}, {
  id: panelId,
  persist: true,
  onAction(action) {
    if (action === 'replaySample') replay();
    if (action === 'resetDefaults') controls.resetValues();
  },
});

controls.subscribe(({ theme, layout, surface, motion, color }) => {
  wordInterval = motion['word interval (ms)'];
  root.dataset.surface = root.dataset.captionTheme = theme.toLowerCase();
  const variables = {
    'width': layout['max width (px)'] + 'px',
    'top': layout['top inset (px)'] + 'px',
    'padding-x': layout['padding x (px)'] + 'px',
    'padding-y': layout['padding y (px)'] + 'px',
    'font': layout['text size (px)'] + 'px',
    'radius': layout['corner radius (px)'] + 'px',
    'opacity': surface['opacity (%)'] + '%',
    'blur': surface['blur (px)'] + 'px',
    'enter-duration': motion['word reveal (ms)'] + 'ms',
    'dot-color': color.recordingDot,
    'pulse-duration': motion['indicator pulse (ms)'] + 'ms',
  };
  for (const [name, value] of Object.entries(variables)) root.style.setProperty('--caption-' + name, value);
  statusText.scrollLeft = statusText.scrollWidth;
});

function replay() {
  clearTimeout(timer);
  setTranscriptRecording(true);
  showTranscript('Listening…');
  let count = 0;
  function nextWord() {
    showTranscript('Listening…', sample.slice(0, ++count).join(' '));
    if (count < sample.length) timer = setTimeout(nextWord, wordInterval);
  }
  timer = setTimeout(nextWord, wordInterval);
}

createDialRoot({ theme: 'dark', position: 'bottom-right' });
replay();
