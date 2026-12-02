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

function projectPoint(data, rect) {
  const point = framePoint(data, rect);
  if (!point) return null;
  const local = pair(data.local, 0, 1);
  if (local) point.local = local;
  if (data.target?.kind === 'element') {
    const reportedPage = string(data.target.page, 280);
    if (reportedPage.startsWith('/')) currentPage = reportedPage;
    const page = currentPage || '';
    const path = string(data.target.path, 400);
    const leafPath = string(data.target.leafPath, 400) || path;
    if (!path) return point;
    point.target = {
      key: `project|${page}|${path}|${leafPath}`,
      kind: 'element',
      title: string(data.target.title, 96),
      path,
      text: string(data.target.text, 200),
      page,
      leafPath,
      leafLabel: string(data.target.leafLabel, 96),
    };
  }
  return point;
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
  recordingPort?.postMessage({ type: 'recording', active });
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
