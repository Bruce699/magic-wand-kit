import { getConfig } from './dictation.js';

const frame = document.querySelector('#project-preview');
const viewport = document.querySelector('#viewport');
let navigationUntil = 0;
let currentPage;
let frameScroll;
let scrollContainer;
let preview;
let recordingPort;
let recordingActive = false;
let activeInk;

function string(value, max) {
  return typeof value === 'string' ? value.slice(0, max) : '';
}

function framePoint(data, rect) {
  if (!Number.isFinite(data?.x) || !Number.isFinite(data?.y) ||
      data.x < 0 || data.y < 0 || data.x > frame.clientWidth || data.y > frame.clientHeight) return null;
  return { x: rect.x + data.x, y: rect.y + data.y };
}

function pair(value, min, max) {
  if (!Array.isArray(value) || value.length !== 2 ||
      !Number.isFinite(value[0]) || !Number.isFinite(value[1]) ||
      value[0] < min || value[0] > max || value[1] < min || value[1] > max) return undefined;
  return [value[0], value[1]];
}

function updateFrame(state) {
  if (!state || typeof state !== 'object') return;
  const page = string(state.page, 280);
  if (page.startsWith('/')) currentPage = page;
  frameScroll = pair(state.scroll, -1e8, 1e8);
  const path = string(state.scrollContainer?.path, 400);
  const scroll = pair(state.scrollContainer?.scroll, -1e8, 1e8);
  scrollContainer = path && scroll ? { path, scroll } : undefined;
}

function spacingBox(box) {
  if (!box || typeof box !== 'object') return undefined;
  const { x, y, width, height } = box;
  if (![x, y, width, height].every(value => Number.isFinite(value) && Math.abs(value) <= 1e6) ||
      width <= 0 || height <= 0) return undefined;
  return { x, y, width, height };
}

function projectTarget(data) {
  if (data?.kind !== 'element') return undefined;
  const reportedPage = string(data.page, 280);
  const page = reportedPage.startsWith('/') ? reportedPage : currentPage || '';
  const path = string(data.path, 400);
  const leafPath = string(data.leafPath, 400) || path;
  if (!path) return undefined;
  const detail = string(data.detail, 96);
  const leafText = string(data.leafText, 96);
  const containerLabel = string(data.containerLabel, 96);
  const spacingGroup = string(data.spacingGroup, 400);
  const leafBox = spacingBox(data.leafBox);
  return {
    key: `project|${page}|${path}|${leafPath}`,
    kind: 'element',
    title: string(data.title, 96),
    path,
    text: string(data.text, 200),
    page,
    leafPath,
    leafLabel: string(data.leafLabel, 96),
    ...(detail && { detail }),
    ...(leafText && { leafText }),
    ...(containerLabel && { containerLabel }),
    ...(spacingGroup && leafBox && { spacingGroup, leafBox }),
  };
}

function projectPoint(data, rect) {
  const point = framePoint(data, rect);
  if (!point) return null;
  const local = pair(data.local, 0, 1);
  if (local) point.local = local;
  const target = projectTarget(data.target);
  if (target) point.target = target;
  return point;
}

function emitInk(detail) {
  dispatchEvent(new CustomEvent('magic-wand:ink', { detail }));
}

function cancelInk(reason) {
  if (!activeInk) return;
  emitInk({ ...activeInk, phase: 'cancel', reason, t: performance.now() });
  activeInk = null;
}

function projectInk(data) {
  const { phase, pointerId } = data;
  if (!recordingActive || !Number.isInteger(pointerId)) return;
  if (phase === 'start') {
    cancelInk('pointer-replaced');
  } else if (activeInk?.pointerId !== pointerId || !['move', 'end', 'cancel'].includes(phase)) return;

  if (phase === 'cancel') {
    cancelInk(string(data.reason, 40));
    return;
  }
  const rect = frame.getBoundingClientRect();
  const now = performance.now();
  function inkPoint(sample) {
    const point = framePoint(sample, rect);
    const t = sample?.time - performance.timeOrigin;
    return point && Number.isFinite(t) && t >= 0 && t <= now + 50 ? { ...point, t: Math.min(now, t) } : null;
  }
  const point = inkPoint(data);
  if (!point) {
    cancelInk('outside');
    return;
  }
  const detail = { ...point, pointerId, phase };
  activeInk = phase === 'end' ? null : { ...point, pointerId };
  if (Array.isArray(data.samples)) detail.samples = data.samples.slice(-32).map(inkPoint).filter(Boolean);
  if (phase === 'end') {
    updateFrame(data.frame);
    if (Array.isArray(data.candidates)) {
      detail.candidates = data.candidates.slice(0, 100).flatMap(candidate => {
        const target = projectTarget(candidate?.target);
        const { bounds } = candidate ?? {};
        if (!target || !Array.isArray(bounds) || bounds.length !== 4 || !bounds.every(Number.isFinite) ||
            bounds[2] <= 0 || bounds[3] <= 0) return [];
        return [{ target, bounds: [bounds[0] + rect.x, bounds[1] + rect.y, bounds[2], bounds[3]] }];
      });
    }
  }
  emitInk(detail);
}

export async function connectProjectSurface(callbacks) {
  ({ preview } = await getConfig());
  if (!preview) {
    callbacks.unavailable();
    return;
  }
  let port;
  addEventListener('message', (event) => {
    if (event.source !== frame.contentWindow || event.origin !== preview.origin ||
        !event.isTrusted || event.data?.type !== 'magic-wand-ready') return;
    const authenticated = Boolean(preview.bridgeKey && event.data.bridgeKey === preview.bridgeKey && event.ports[0]);
    if (!authenticated && (event.data.bridgeKey || event.ports.length)) return;
    port?.close();
    const readOnly = authenticated ? null : new MessageChannel();
    port = authenticated ? event.ports[0] : readOnly.port1;
    port.onmessage = ({ data }) => {
      if (data?.type === 'connected') {
        cancelInk('preview-changed');
        currentPage = undefined;
        frameScroll = undefined;
        scrollContainer = undefined;
        navigationUntil = 0;
        callbacks.clear();
        updateFrame(data.frame);
      } else if (data?.type === 'pointer') {
        updateFrame(data.frame);
        const rect = frame.getBoundingClientRect();
        const point = projectPoint(data, rect);
        if (!point) return;
        const now = performance.now();
        const samples = Array.isArray(data.motion) ? data.motion.slice(-32).flatMap(sample => {
          const position = framePoint(sample, rect);
          if (!position || !Number.isFinite(sample.age) || sample.age < 0 || sample.age > 450) return [];
          return [{ ...position, t: now - sample.age }];
        }) : [];
        callbacks.point(point, samples);
      } else if (data?.type === 'clear') {
        callbacks.clear();
      } else if (data?.type === 'navigation') {
        updateFrame(data.frame);
        if (data.active === false) {
          navigationUntil = 0;
        } else {
          const wasNavigating = isCanvasNavigating();
          navigationUntil = performance.now() + 180;
          if (!wasNavigating) {
            callbacks.navigate();
            callbacks.clear();
          }
        }
      } else if (data?.type === 'toggle-recording' && authenticated) {
        callbacks.toggleRecording();
      } else if (data?.type === 'ink' && authenticated) {
        projectInk(data);
      }
    };
    if (readOnly) frame.contentWindow.postMessage({ type: 'magic-wand-port' }, preview.origin, [readOnly.port2]);
    recordingPort = authenticated ? port : null;
    if (recordingActive) recordingPort?.postMessage({ type: 'recording', active: true });
  });
  frame.src = preview.url;
}

export function setProjectRecording(active) {
  recordingActive = active;
  if (!active) activeInk = null;
  recordingPort?.postMessage({ type: 'recording', active });
}

export function forwardProjectInk({ phase, pointerId, x, y, t, samples }) {
  if (!recordingActive || !recordingPort) return;
  const rect = frame.getBoundingClientRect();
  const toFrame = point => ({ x: point.x - rect.x, y: point.y - rect.y, time: performance.timeOrigin + point.t });
  recordingPort.postMessage({ type: 'preview-ink', phase, pointerId, ...toFrame({ x, y, t }), samples: samples.map(toFrame) });
}

export function isCanvasNavigating() {
  return performance.now() < navigationUntil;
}

export function canvasState() {
  const rect = frame.getBoundingClientRect();
  return {
    project: preview?.displayUrl,
    page: currentPage,
    frame: {
      width: frame.clientWidth,
      height: frame.clientHeight,
      left: rect.left,
      top: rect.top,
      scroll: frameScroll,
      scrollContainer,
    },
    viewport: { width: viewport.clientWidth, height: viewport.clientHeight, top: viewport.offsetTop, devicePixelRatio },
  };
}
