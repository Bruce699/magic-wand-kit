import { canvasState, isCanvasNavigating, connectProjectSurface, setProjectRecording, forwardProjectInk } from './surface.js';
import { showLaser, hideLaser, clearLaser, laserPoint, laserInkPoint, finishLaserInk, clearLaserInk } from './laser.js';
import { prepareDictation, requestJSON } from './dictation.js';
import { buildPointingReport, createPointingTrace, recordPoint, rememberTarget } from './pointing.js';
import { interpretInk } from './ink-geometry.js';
import {
  showTranscript as announce, hideTranscript, setTranscriptRecording, showLoadingTranscript, showNoSpeech,
} from './transcript-pill.js';

const viewport = document.querySelector('#viewport');
const projectFrame = document.querySelector('#project-preview');
const recordButton = document.querySelector('#wand-record');
const sampleInterval = 50;
const motionSampleInterval = 20;
const speechDeadline = 3000;
let pointer = null;
let session = null;

const elapsed = (entry) => Math.round(performance.now() - entry.start);
const normalize = (value) => value.trim().replace(/\s+/g, ' ');

function pathFrom(element, root) {
  const parts = [];
  while (element && element !== root) {
    const siblings = [...element.parentElement.children];
    parts.unshift(`${element.localName}:nth-child(${siblings.indexOf(element) + 1})`);
    element = element.parentElement;
  }
  return parts.join(' > ');
}

function withinBounds(point, bounds) {
  if (!bounds.width || !bounds.height) return null;
  const relative = (pixel, size) => Math.round(Math.max(0, Math.min(1, pixel / size)) * 1000) / 1000;
  return [relative(point.x - bounds.x, bounds.width), relative(point.y - bounds.y, bounds.height)];
}

function describe(point, state, hit = null) {
  if (point.target) return { target: point.target, local: point.local };
  hit ||= document.elementFromPoint(point.x, point.y);
  const widget = hit?.closest('[data-widget]');
  if (widget) {
    const part = hit.closest('[data-part]') || widget;
    const path = pathFrom(part, widget);
    const leafPath = pathFrom(hit, widget);
    const bounds = part.getBoundingClientRect();
    const leafBounds = hit === part ? bounds : hit.getBoundingClientRect();
    const card = widget.getBoundingClientRect();
    const { zoom } = state.camera;
    const detail = hit.dataset.component || (hit.hasAttribute('data-widget-icon') ? 'Icon' : '');
    const leafText = detail && normalize(hit.getAttribute('aria-label') || hit.innerText || hit.textContent || '').slice(0, 96);
    return {
      local: withinBounds(point, leafBounds),
      target: {
        key: `widget|${widget.dataset.widget}|${path}|${leafPath}`,
        kind: 'widget',
        widget: widget.dataset.widget,
        title: widget.dataset.title,
        part: part.dataset.part || 'card',
        path,
        leafPath,
        leafLabel: hit === part ? undefined : hit.getAttribute('aria-label') || hit.id || [...hit.classList].slice(0, 2).join(' ') || hit.localName,
        ...(detail && { detail }),
        ...(leafText && { leafText }),
        text: normalize(part.getAttribute('aria-label') || part.innerText || part.textContent || '').slice(0, 240),
        box: { x: (bounds.x - card.x) / zoom, y: (bounds.y - card.y) / zoom, width: bounds.width / zoom, height: bounds.height / zoom },
        leafBox: { x: (leafBounds.x - card.x) / zoom, y: (leafBounds.y - card.y) / zoom,
          width: leafBounds.width / zoom, height: leafBounds.height / zoom },
      },
    };
  }
  const ui = hit?.closest('[data-interface]')?.dataset.interface;
  return ui ? { target: { key: `interface|${ui}`, kind: 'interface', title: ui } } : {};
}

function canvasInkCandidates(points) {
  const xs = points.map(point => point[1]);
  const ys = points.map(point => point[2]);
  const left = Math.min(...xs) - 16, right = Math.max(...xs) + 16;
  const top = Math.min(...ys) - 16, bottom = Math.max(...ys) + 16;
  const state = canvasState();
  const overlaps = bounds => bounds.width > 0 && bounds.height > 0 &&
    bounds.right >= left && bounds.left <= right && bounds.bottom >= top && bounds.top <= bottom;
  const candidates = [];
  function addCandidate(element, bounds) {
    if (!overlaps(bounds)) return;
    const point = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
    const { target } = describe(point, state, element);
    candidates.push({ target, bounds: [bounds.x, bounds.y, bounds.width, bounds.height] });
  }
  for (const widget of viewport.querySelectorAll('[data-widget]')) {
    const bounds = widget.getBoundingClientRect();
    if (!overlaps(bounds)) continue;
    addCandidate(widget, bounds);
    for (const element of widget.querySelectorAll('[data-part], [data-widget-icon], [data-component]')) {
      addCandidate(element, element.getBoundingClientRect());
    }
  }
  return candidates;
}

function appendInk(entry, stroke, { t, x, y }) {
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(t)) return;
  const previous = stroke.points.at(-1);
  if (previous && Math.hypot(x - previous[1], y - previous[2]) < 1.2) return;
  if (stroke.points.length >= 1024) stroke.points = stroke.points.filter((_, index) => index % 2 === 0);
  const time = Math.max(previous?.[0] ?? 0, Math.round(t - entry.start));
  stroke.points.push([time, Math.round(x * 10) / 10, Math.round(y * 10) / 10]);
  laserInkPoint(x, y);
}

function finishInk(entry, phase, detail = {}) {
  const stroke = entry.activeInk;
  if (!stroke) return;
  entry.activeInk = null;
  const [start, x, y] = stroke.points[0];
  const keep = phase === 'end' && stroke.points.some(point => Math.hypot(point[1] - x, point[2] - y) >= 4);
  finishLaserInk(keep);
  if (!keep) return;
  const boxes = detail.candidates ?? (connectProjectSurface ? [] : canvasInkCandidates(stroke.points));
  const candidates = boxes.filter(box => box.target).map(({ target, bounds }) => ({
    targetId: rememberTarget(entry.pointing, target), bounds,
  }));
  const end = Math.max(stroke.points.at(-1)[0], Math.round((detail.t ?? performance.now()) - entry.start));
  const [result] = interpretInk([{ start, end, points: stroke.points, candidates }]);
  entry.ink.push({ start, end, points: stroke.points, ...result });
}

function receiveInk(detail) {
  const entry = session;
  if (!entry || entry.stopping) return;
  if (detail.phase === 'start') {
    if (entry.activeInk || entry.ink.length >= 96 || !Number.isFinite(detail.t) ||
        !Number.isFinite(detail.x) || !Number.isFinite(detail.y)) return;
    entry.activeInk = { pointerId: detail.pointerId, points: [] };
  }
  const stroke = entry.activeInk;
  if (!stroke || stroke.pointerId !== detail.pointerId) return;
  if (detail.phase !== 'cancel') {
    for (const point of detail.samples ?? []) appendInk(entry, stroke, point);
    appendInk(entry, stroke, detail);
  }
  if (detail.phase === 'end' || detail.phase === 'cancel') finishInk(entry, detail.phase, detail);
}

function sample(entry, pause = false) {
  const t = elapsed(entry);
  if (pause || isCanvasNavigating()) {
    recordPoint(entry.pointing, { t, gap: 'navigation' });
    return;
  }
  if (!pointer) {
    recordPoint(entry.pointing, { t, gap: 'outside' });
    return;
  }
  const state = canvasState();
  const { target, local } = describe(pointer, state);
  recordPoint(entry.pointing, { t, state, point: pointer, target, local, gap: target ? null : 'no-target' });
}

function updatePointer(point) {
  pointer = point;
  if (!session || session.stopping) return;
  const previous = session.pointing.samples.at(-1);
  if (!point || !previous || elapsed(session) - previous.t >= motionSampleInterval) sample(session);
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
    if (!entry.stopping) showVoiceTranscript(entry);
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
    if (!entry.stopping) showVoiceTranscript(entry);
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

function showVoiceTranscript(entry) {
  const transcript = transcriptFor(entry);
  const status = entry.stopping ? 'Finishing' : 'Listening';
  if (transcript) announce(status, transcript);
  else showLoadingTranscript(`${status}…`);
}

function setRecordButton(state) {
  if (!recordButton) return;
  const recording = state === 'recording';
  const finishing = state === 'finishing';
  recordButton.setAttribute('aria-pressed', String(recording));
  recordButton.disabled = finishing;
  recordButton.title = finishing ? 'Finishing recording…' : recording ? 'Stop recording (R)' : 'Start recording (R)';
}

function start() {
  if (session) return;
  const entry = session = {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    start: performance.now(),
    startWall: Date.now(),
    startPage: canvasState(),
    pointing: createPointingTrace(),
    ink: [],
    segments: new Map(),
    speechError: null,
  };
  showLaser(pointer);
  setProjectRecording?.(true);
  setRecordButton('recording');
  setTranscriptRecording(true);
  showLoadingTranscript('Starting microphone…');
  sample(entry);
  entry.sampler = setInterval(() => sample(entry), sampleInterval);
  entry.voiceReady = prepareDictation(entry, {
    caption: (label, detail) => { if (!entry.stopping) announce(label, detail); },
    loading: label => { if (!entry.stopping) showLoadingTranscript(label); },
    update: () => showVoiceTranscript(entry),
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

async function stop() {
  const entry = session;
  if (!entry || entry.stopping) return;
  finishInk(entry, 'end');
  entry.stopping = true;
  entry.duration = elapsed(entry);
  entry.endPage = canvasState();
  clearInterval(entry.sampler);
  setProjectRecording?.(false);
  hideLaser();
  setRecordButton('finishing');
  setTranscriptRecording(false);
  showVoiceTranscript(entry);
  let report;
  try {
    await finishVoice(entry);
    report = buildPointingReport(entry, phrases(entry));
    if (entry.ink.length) report.ink = entry.ink;
    const silent = !report.transcript && report.speech.error === 'no-speech';
    if (silent) showNoSpeech();
    const { status } = await requestJSON('/feedback', { body: report, timeout: 30000 });
    if (status === 'queued' || status === 'sent') {
      if (!silent) hideTranscript();
    } else if (status === 'no-transcript') {
      if (!silent) announce(report.speech.detail || speechMessage(report.speech.error), '', 4500);
    } else {
      announce(status === 'unconfirmed' ? 'Saved locally · Chat delivery unconfirmed' : 'Saved locally · Chat unavailable', '', 5000);
    }
  } catch {
    if (!report) {
      announce('Could not save the recording', '', 5000);
      return;
    }
    // Keep unsaved feedback available without triggering a download or another surface.
    try {
      localStorage.setItem('magic-wand-unsent-' + report.id, JSON.stringify(report));
      announce('Saved in this browser · Connection unavailable', '', 5000);
    } catch {
      announce('Could not save the recording', '', 5000);
    }
  } finally {
    session = null;
    setRecordButton('idle');
  }
}

function toggleRecording() {
  if (session) void stop();
  else start();
}

function canvasNavigated() {
  if (session && !session.stopping) {
    finishInk(session, 'cancel');
    clearLaserInk();
    sample(session, true);
    clearLaser();
  }
}

viewport.addEventListener('canvasnavigate', canvasNavigated);
addEventListener('magic-wand:ink', event => receiveInk(event.detail));
function pointerInk(phase, event, samples = []) {
  const input = {
    phase, pointerId: event.pointerId, x: event.clientX, y: event.clientY, t: event.timeStamp,
    samples: samples.slice(-32).map(point => ({ x: point.clientX, y: point.clientY, t: point.timeStamp })),
  };
  if (projectFrame) {
    forwardProjectInk(input);
    if (phase === 'end' || phase === 'cancel') session.previewPointer = null;
  } else receiveInk(input);
}

viewport.addEventListener('pointerdown', event => {
  if (!session || session.stopping || !event.isTrusted || !event.isPrimary || event.pointerType === 'touch' || event.button !== 0) return;
  if (projectFrame) {
    // The in-app browser can deliver drag events on the iframe element in the parent.
    if (event.target !== projectFrame) return;
    session.previewPointer = event.pointerId;
  }
  pointerInk('start', event);
});
const inkPointerId = entry => projectFrame ? entry?.previewPointer : entry?.activeInk?.pointerId;
function finishPointerInk(phase, event) {
  if (event.isTrusted && inkPointerId(session) === event.pointerId) pointerInk(phase, event);
}
addEventListener('pointerup', event => { if (event.button === 0) finishPointerInk('end', event); });
addEventListener('pointercancel', event => finishPointerInk('cancel', event));
addEventListener('pointermove', (event) => {
  if (event.isTrusted && inkPointerId(session) === event.pointerId) {
    pointerInk(event.buttons & 1 ? 'move' : 'end', event, event.getCoalescedEvents?.() ?? []);
  }
  updatePointer({ x: event.clientX, y: event.clientY });
  const events = event.getCoalescedEvents?.();
  for (const point of events?.length ? events : [event]) laserPoint(point.clientX, point.clientY, point.timeStamp);
});
document.documentElement.addEventListener('pointerleave', event => {
  finishPointerInk('cancel', event);
  updatePointer(null);
  clearLaser();
});
addEventListener('blur', () => { if (session) finishInk(session, 'cancel'); });
recordButton?.addEventListener('click', toggleRecording);
addEventListener('keydown', (event) => {
  if (!event.isTrusted || event.code !== 'KeyR' || event.repeat || event.isComposing || event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.target instanceof Element && event.target.closest('input,textarea,select,[contenteditable]:not([contenteditable="false"])')) return;
  event.preventDefault();
  toggleRecording();
});


if (connectProjectSurface) {
  void connectProjectSurface({
    point: (position, samples) => {
      updatePointer(position);
      for (const point of samples) laserPoint(point.x, point.y, point.t);
      laserPoint(position.x, position.y);
    },
    clear: () => { updatePointer(null); clearLaser(); },
    navigate: canvasNavigated,
    toggleRecording,
    unavailable: () => announce('Project preview unavailable', '', 4500),
  });
}
