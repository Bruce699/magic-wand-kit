import { getConfig } from './dictation.js';

const frame = document.querySelector('#project-preview');
const viewport = document.querySelector('#viewport');
let navigationUntil = 0;
let currentPage;
let preview;
let recordingPort;
let recordingActive = false;

function string(value, max) {
  return typeof value === 'string' ? value.slice(0, max) : '';
}

function projectPoint(data) {
  if (!Number.isFinite(data.x) || !Number.isFinite(data.y) ||
      data.x < 0 || data.y < 0 || data.x > frame.clientWidth || data.y > frame.clientHeight) return null;
  const rect = frame.getBoundingClientRect();
  const point = { x: rect.x + data.x, y: rect.y + data.y };
  if (data.target?.kind === 'element') {
    const page = string(data.target.page, 280);
    const path = string(data.target.path, 380);
    currentPage = page || currentPage;
    point.target = {
      key: `project|${page}|${path}`,
      kind: 'element',
      title: string(data.target.title, 90),
      path,
      text: string(data.target.text, 160),
      page,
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
      if (data?.type === 'pointer') {
        const point = projectPoint(data);
        if (point) callbacks.point(point);
      } else if (data?.type === 'clear') {
        callbacks.clear();
      } else if (data?.type === 'navigation') {
        navigationUntil = performance.now() + 180;
        callbacks.navigate();
        callbacks.clear();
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
  return {
    project: preview?.displayUrl,
    page: currentPage,
    viewport: { width: viewport.clientWidth, height: viewport.clientHeight, top: viewport.offsetTop, devicePixelRatio },
  };
}
