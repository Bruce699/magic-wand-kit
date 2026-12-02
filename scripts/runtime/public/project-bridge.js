(() => {
  const parentOrigin = document.currentScript?.dataset.parentOrigin;
  if (!parentOrigin || parent === window) return;

  const editSelector = 'input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="textbox"]';
  const interactiveSelector = 'button,a,[role="button"],[role="link"],label,summary,input,textarea,select';
  let channel;
  let position;
  let pendingFrame;
  let navigationTimer;
  let scrolling = false;

  function tidy(value, limit) {
    return value?.trim().replace(/\s+/g, ' ').slice(0, limit) || '';
  }

  function elementPath(element) {
    const parts = [];
    for (let current = element; current && parts.length < 6; current = current.parentElement) {
      if (current.id) {
        parts.unshift('#' + CSS.escape(current.id));
        break;
      }
      const index = current.parentElement ? [...current.parentElement.children].indexOf(current) + 1 : 0;
      parts.unshift(CSS.escape(current.localName) + (index ? `:nth-child(${index})` : ''));
    }
    return parts.join(' > ').slice(0, 400);
  }

  function sendPointer() {
    pendingFrame = null;
    if (!channel || !position || scrolling) return;
    const { x, y } = position;
    const hit = document.elementFromPoint(x, y);
    const element = hit?.closest(interactiveSelector) || hit;
    if (!element || element === document.body || element === document.documentElement) {
      channel.postMessage({ type: 'clear' });
      return;
    }
    const selectable = element.matches(editSelector) || element.isContentEditable;
    const title = tidy(element.getAttribute('aria-label') || element.getAttribute('title'), 96) || element.localName;
    const text = selectable ? '' : tidy(element.innerText, 200);
    channel.postMessage({
      type: 'pointer',
      x, y,
      target: { kind: 'element', title, path: elementPath(element), text, page: location.pathname.slice(0, 300) },
    });
  }

  function requestPointer() {
    if (pendingFrame == null) pendingFrame = requestAnimationFrame(sendPointer);
  }

  function clearPointer() {
    position = null;
    channel?.postMessage({ type: 'clear' });
  }

  function trackNavigation(event) {
    if (!event.isTrusted) return;
    if (!scrolling) channel?.postMessage({ type: 'navigation' });
    scrolling = true;
    clearTimeout(navigationTimer);
    navigationTimer = setTimeout(() => {
      scrolling = false;
      requestPointer();
    }, 160);
  }

  function acceptPort(event) {
    if (!event.isTrusted || event.source !== parent || event.origin !== parentOrigin ||
        event.data?.type !== 'magic-wand-port' || !event.ports[0]) return;
    event.stopImmediatePropagation();
    if (channel) return;
    channel = event.ports[0];
    channel.postMessage({ type: 'connected' });
    requestPointer();
  }

  addEventListener('message', acceptPort, { capture: true });
  addEventListener('pointermove', event => {
    if (!event.isTrusted) return;
    position = { x: event.clientX, y: event.clientY };
    requestPointer();
  }, { passive: true });
  document.documentElement?.addEventListener('pointerleave', clearPointer, { passive: true });
  addEventListener('pagehide', clearPointer);
  addEventListener('scroll', trackNavigation, { capture: true, passive: true });
  addEventListener('wheel', trackNavigation, { passive: true });
  parent.postMessage({ type: 'magic-wand-ready' }, parentOrigin);
})();
