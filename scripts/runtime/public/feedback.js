import { canvasState, isCanvasNavigating, connectProjectSurface } from './surface.js';
import { showLaser, hideLaser, clearLaser, laserPoint } from './laser.js';
import { prepareDictation, requestJSON } from './dictation.js';

const caption = document.querySelector('#caption');
const captionState = document.querySelector('#caption-state');
const captionText = document.querySelector('#caption-text');
const wandToggle = document.querySelector('#wand-toggle');
const wandAction = document.querySelector('#wand-action');
const copyPrompt = document.querySelector('#copy-prompt');
const viewport = document.querySelector('#viewport');
let pendingPrompt = '';
let lastLabel = '';
const sampleInterval = 50;
const speechDeadline = 3000;
let pointer = null;
let session = null;
let captionTimer = 0;

const elapsed = (entry) => Math.round(performance.now() - entry.start);
const normalize = (value) => value.trim().replace(/\s+/g, ' ');

function announce(label, detail = '', duration = 0) {
  clearTimeout(captionTimer);
  caption.hidden = false;
  if (lastLabel !== label) {
    captionState.textContent = label;
    lastLabel = label;
  }
  if (captionText.textContent !== detail) {
    captionText.textContent = detail;
    captionText.title = detail;
    captionText.scrollLeft = captionText.scrollWidth;
  }
  if (duration) captionTimer = setTimeout(() => { caption.hidden = true; }, duration);
}

function pathFrom(element, root) {
  const parts = [];
  while (element && element !== root) {
    const siblings = [...element.parentElement.children];
    parts.unshift(`${element.localName}:nth-child(${siblings.indexOf(element) + 1})`);
    element = element.parentElement;
  }
  return parts.join(' > ');
}

function describe(point) {
  if (point.target) return point.target;
  const hit = document.elementFromPoint(point.x, point.y);
  const widget = hit?.closest('[data-widget]');
  if (widget) {
    const part = hit.closest('[data-part]') || widget;
    const path = pathFrom(part, widget);
    const bounds = part.getBoundingClientRect();
    const card = widget.getBoundingClientRect();
    const { zoom } = canvasState().camera;
    return {
      key: `widget|${widget.dataset.widget}|${path}`,
      kind: 'widget',
      widget: widget.dataset.widget,
      title: widget.dataset.title,
      part: part.dataset.part || 'card',
      path,
      text: normalize(part.getAttribute('aria-label') || part.innerText || part.textContent || '').slice(0, 240),
      box: { x: (bounds.x - card.x) / zoom, y: (bounds.y - card.y) / zoom, width: bounds.width / zoom, height: bounds.height / zoom },
    };
  }
  const ui = hit?.closest('[data-interface]')?.dataset.interface;
  if (ui) return { key: `interface|${ui}`, kind: 'interface', title: ui };
  if (hit?.closest('.world-header')) return { key: 'canvas|heading', kind: 'canvas', title: 'Everyday' };
  return { key: 'canvas|empty', kind: 'canvas', title: 'Empty canvas' };
}

function sample(entry, pause = false) {
  const t = elapsed(entry);
  const previous = entry.samples.at(-1);
  if (previous?.key) entry.targets.get(previous.key).dwellMs += t - previous.t;
  if (!pointer || pause || isCanvasNavigating()) {
    if (previous?.key) entry.samples.push({ t, key: null });
    return;
  }
  const target = describe(pointer);
  if (!entry.targets.has(target.key)) entry.targets.set(target.key, { ...target, dwellMs: 0 });
  entry.samples.push({ t, x: Math.round(pointer.x), y: Math.round(pointer.y), key: target.key });
}

function phrases(entry) {
  const result = [];
  for (const segment of entry.segments.values()) {
    if (!segment.text) continue;
    if (!segment.final && result.at(-1)?.text.toLowerCase().endsWith(segment.text.toLowerCase())) continue;
    result.push(segment);
  }
  return result;
}

function startVoice(entry) {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) {
    entry.speechError = 'unsupported';
    announce('Pointing only', 'Speech recognition is unavailable in this browser.');
    return;
  }

  const recognition = new Recognition();
  entry.recognition = recognition;
  recognition.lang = navigator.language || 'en-US';
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.onstart = () => {
    if (!entry.stopping) announce('Listening', 'Press R to finish.');
  };
  recognition.onaudiostart = () => { if (entry.stopping) stopVoice(entry); };
  recognition.onresult = (event) => {
    const t = elapsed(entry);
    for (const index of entry.segments.keys()) {
      if (index >= event.results.length) entry.segments.delete(index);
    }
    for (let index = event.resultIndex; index < event.results.length; index++) {
      const result = event.results[index];
      const segment = entry.segments.get(index);
      entry.segments.set(index, {
        text: normalize(result[0].transcript),
        start: segment?.start ?? t,
        end: t,
        final: result.isFinal,
        confidence: result.isFinal ? result[0].confidence : null,
      });
    }
    if (!entry.stopping) announce('Listening', transcriptFor(entry));
  };
  recognition.onerror = (event) => {
    entry.speechError = event.error || 'recognition-error';
    if (!entry.stopping) announce('Pointing only', speechMessage(entry.speechError));
  };
  recognition.onend = () => {
    entry.voiceEnded = true;
    entry.resolveVoice?.();
  };
  try {
    recognition.start();
  } catch (error) {
    entry.voiceEnded = true;
    entry.speechError = error.name;
    announce('Pointing only', speechMessage(entry.speechError));
  }
}

function speechMessage(error) {
  if (error === 'unsupported') return 'Speech recognition is unavailable in this browser.';
  if (['not-allowed', 'service-not-allowed', 'NotAllowedError'].includes(error)) return 'The browser blocked speech or microphone access.';
  if (error === 'audio-capture') return 'The browser could not access a microphone.';
  if (error === 'network') return 'The browser speech service could not connect.';
  if (error === 'no-speech') return 'No speech was recognized.';
  if (error === 'timeout') return 'The speech service timed out.';
  return `Speech recognition failed (${error}).`;
}

const transcriptFor = entry => phrases(entry).map(segment => segment.text).join(' ');

function start() {
  if (session) return;
  copyPrompt.hidden = true;
  pendingPrompt = '';
  wandToggle.setAttribute('aria-pressed', 'true');
  wandAction.textContent = 'Stop and send';
  const entry = session = {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    start: performance.now(),
    startWall: Date.now(),
    startPage: canvasState(),
    samples: [],
    targets: new Map(),
    segments: new Map(),
    speechError: null,
  };
  showLaser(pointer);
  announce('Magic Wand', 'Starting microphone…');
  sample(entry);
  entry.sampler = setInterval(() => sample(entry), sampleInterval);
  entry.voiceReady = prepareDictation(entry, {
    caption: (label, detail) => { if (!entry.stopping) announce(label, detail); },
    update: () => announce(entry.stopping ? 'Finishing' : 'Listening', transcriptFor(entry)),
  }, startVoice);
}

function stopVoice(entry) {
  try { entry.recognition.stop(); } catch {}
}

async function finishVoice(entry) {
  const native = await entry.voiceReady;
  if (native) return native.stop();
  if (!entry.recognition || entry.voiceEnded) return Promise.resolve();
  return new Promise(resolve => {
    const timer = setTimeout(() => {
      entry.speechError ||= 'timeout';
      entry.resolveVoice = null;
      try { entry.recognition.abort(); } catch {}
      resolve();
    }, speechDeadline);
    entry.resolveVoice = () => {
      clearTimeout(timer);
      resolve();
    };
    stopVoice(entry);
  });
}

function reportFrom(entry) {
  const segments = phrases(entry).map(segment => {
    const dwell = new Map();
    for (const [index, { t, key }] of entry.samples.entries()) {
      if (!key) continue;
      const next = entry.samples[index + 1]?.t ?? entry.duration;
      const overlap = Math.min(next, segment.end) - Math.max(t, segment.start - (entry.localSpeech ? 350 : 1500));
      if (overlap > 0) dwell.set(key, (dwell.get(key) || 0) + overlap);
    }
    const pointedAt = [...dwell.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([key, dwellMs]) => ({
      ...entry.targets.get(key), dwellMs,
    }));
    return { ...segment, pointedAt };
  });
  const transcript = segments.map(segment => segment.text).join(' ');
  return {
    version: 1,
    id: entry.id,
    createdAt: entry.createdAt,
    durationMs: entry.duration,
    transcript,
    speech: { error: entry.speechError || (transcript ? null : 'no-speech'), detail: entry.speechDetail || null },
    segments,
    targets: [...entry.targets.values()].sort((a, b) => b.dwellMs - a.dwellMs),
    trail: entry.samples.filter((sample, index) => sample.key && index % 2 === 0),
    page: { start: entry.startPage, end: entry.endPage },
  };
}

function download(report) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }));
  link.download = `wand-${report.id}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}

async function stop() {
  const entry = session;
  if (!entry || entry.stopping) return;
  entry.stopping = true;
  wandToggle.setAttribute('aria-pressed', 'false');
  wandToggle.disabled = true;
  wandAction.textContent = 'Finishing…';
  entry.duration = elapsed(entry);
  const last = entry.samples.at(-1);
  if (last?.key) entry.targets.get(last.key).dwellMs += entry.duration - last.t;
  entry.endPage = canvasState();
  clearInterval(entry.sampler);
  hideLaser();
  announce('Finishing', transcriptFor(entry));
  await finishVoice(entry);
  const report = reportFrom(entry);
  const detail = report.transcript || report.speech.detail || speechMessage(report.speech.error);
  try {
    if (report.transcript) announce('Sending to this chat', report.transcript);
    const result = await requestJSON('/feedback', { body: report, timeout: 30000 });
    if (result.status === 'queued') {
      announce('Queued in this chat', detail, 5500);
    } else if (result.status === 'sent') {
      announce('Sent to this chat', detail, 4800);
    } else if (result.status === 'no-transcript') {
      announce('No transcript to send', detail, 6500);
    } else {
      pendingPrompt = result.status === 'disconnected' ? (result.prompt || report.transcript) : '';
      copyPrompt.hidden = !pendingPrompt;
      announce(result.status === 'unconfirmed' ? 'Chat delivery unconfirmed' : 'Chat unavailable · Saved locally', detail);
    }
  } catch {
    download(report);
    announce('Chat delivery unconfirmed · Backup exported', detail, 6500);
  } finally {
    session = null;
    wandToggle.disabled = false;
    wandAction.textContent = 'Start recording';
  }
}

function toggleRecording() {
  if (session) void stop();
  else start();
}

wandToggle.addEventListener('click', toggleRecording);
copyPrompt.addEventListener('click', async () => {
  if (!pendingPrompt) return;
  try {
    await navigator.clipboard.writeText(pendingPrompt);
    copyPrompt.hidden = true;
    announce('Copied · Paste into this chat', captionText.textContent, 4800);
  } catch {
    announce('Clipboard unavailable · Saved locally', captionText.textContent);
  }
});

function canvasNavigated() {
  if (session && !session.stopping) {
    sample(session, true);
    clearLaser();
  }
}

viewport.addEventListener('canvasnavigate', canvasNavigated);
addEventListener('pointermove', (event) => {
  pointer = { x: event.clientX, y: event.clientY };
  if (isCanvasNavigating()) return;
  const events = event.getCoalescedEvents?.();
  for (const point of events?.length ? events : [event]) laserPoint(point.clientX, point.clientY);
});
document.documentElement.addEventListener('pointerleave', () => { pointer = null; clearLaser(); });
addEventListener('keydown', (event) => {
  if (!event.isTrusted || event.code !== 'KeyR' || event.repeat || event.isComposing || event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.target instanceof Element && event.target.closest('input,textarea,select,[contenteditable]:not([contenteditable="false"])')) return;
  event.preventDefault();
  toggleRecording();
});


if (connectProjectSurface) {
  void connectProjectSurface({
    point: (position) => {
      pointer = position;
      if (!isCanvasNavigating()) laserPoint(position.x, position.y);
    },
    clear: () => { pointer = null; clearLaser(); },
    navigate: canvasNavigated,
  });
}
