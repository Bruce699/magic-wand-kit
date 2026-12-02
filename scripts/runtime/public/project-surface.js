import { getConfig } from './dictation.js';

const frame = document.querySelector('#project-preview');
const status = document.querySelector('#preview-status');
const projectLink = document.querySelector('#original-project');
const viewport = document.querySelector('#viewport');
const fallbackStatus = 'Use the Wand button if keyboard or pointing is unavailable.';
let navigationUntil = 0;
let currentPage;
let preview;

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
    status.textContent = 'Project preview unavailable';
    return;
  }
  projectLink.href = preview.projectUrl;
  projectLink.hidden = false;
  status.textContent = fallbackStatus;
  let channel;
  addEventListener('message', (event) => {
    if (event.source !== frame.contentWindow || event.origin !== preview.origin ||
        !event.isTrusted || event.data?.type !== 'magic-wand-ready') return;
    channel?.port1.close();
    channel = new MessageChannel();
    channel.port1.onmessage = ({ data }) => {
      if (data?.type === 'pointer') {
        const point = projectPoint(data);
        if (point) callbacks.point(point);
      } else if (data?.type === 'clear') {
        callbacks.clear();
      } else if (data?.type === 'navigation') {
        navigationUntil = performance.now() + 180;
        callbacks.navigate();
        callbacks.clear();
      } else if (data?.type === 'connected') {
        status.textContent = 'Point at the project while you speak';
      }
    };
    frame.contentWindow.postMessage({ type: 'magic-wand-port' }, preview.origin, [channel.port2]);
  });
  frame.src = preview.url;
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
