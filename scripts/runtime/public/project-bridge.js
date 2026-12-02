(() => {
  const bridgeKey = /* server-provided bridge key */ null;
  const parentOrigin = document.currentScript?.dataset.parentOrigin;
  if (!parentOrigin || parent === window) return;

  const editSelector = 'input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="textbox"]';
  const interactiveSelector = 'button,a,[role="button"],[role="link"],label,summary,input,textarea,select';
  const postToPort = Function.call.bind(MessagePort.prototype.postMessage);
  let channel;
  let position;
  let pendingFrame;
  let navigationTimer;
  let scrolling = false;
  let cursorStyle;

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
      postToPort(channel, { type: 'clear' });
      return;
    }
    const selectable = element.matches(editSelector) || element.isContentEditable;
    const title = tidy(element.getAttribute('aria-label') || element.getAttribute('title'), 96) || element.localName;
    const text = selectable ? '' : tidy(element.innerText, 200);
    postToPort(channel, {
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
    if (channel) postToPort(channel, { type: 'clear' });
  }

  function trackNavigation(event) {
    if (!event.isTrusted) return;
    if (!scrolling && channel) postToPort(channel, { type: 'navigation' });
    scrolling = true;
    clearTimeout(navigationTimer);
    navigationTimer = setTimeout(() => {
      scrolling = false;
      requestPointer();
    }, 160);
  }

  function setRecording(active) {
    if (!active) {
      cursorStyle?.remove();
      cursorStyle = null;
    } else if (!cursorStyle && document.documentElement) {
      cursorStyle = document.createElement('style');
      cursorStyle.textContent = ':root, :root * { cursor: none !important; }';
      document.documentElement.append(cursorStyle);
    }
  }

  function attachPort(port) {
    channel = port;
    port.onmessage = ({ data }) => {
      if (data?.type === 'recording' && typeof data.active === 'boolean') setRecording(data.active);
    };
    postToPort(channel, { type: 'connected' });
    requestPointer();
  }

  function acceptPort(event) {
    if (bridgeKey || !event.isTrusted || event.source !== parent || event.origin !== parentOrigin ||
        event.data?.type !== 'magic-wand-port' || !event.ports[0]) return;
    event.stopImmediatePropagation();
    if (channel) return;
    attachPort(event.ports[0]);
  }

  function listenForRecordKey() {
    const bind = Function.call.bind(Function.call);
    const get = (prototype, property) => {
      const getter = Object.getOwnPropertyDescriptor(prototype, property).get;
      return value => bind(getter, value);
    };
    const keyboard = KeyboardEvent.prototype;
    const code = get(keyboard, 'code');
    const repeat = get(keyboard, 'repeat');
    const composing = get(keyboard, 'isComposing');
    const shift = get(keyboard, 'shiftKey');
    const alt = get(keyboard, 'altKey');
    const control = get(keyboard, 'ctrlKey');
    const meta = get(keyboard, 'metaKey');
    const preventDefault = Function.call.bind(Event.prototype.preventDefault);
    const composedPath = Function.call.bind(Event.prototype.composedPath);
    const closest = Function.call.bind(Element.prototype.closest);
    const isElement = Function.call.bind(Function.prototype[Symbol.hasInstance], Element);

    addEventListener('keydown', event => {
      if (!event.isTrusted || code(event) !== 'KeyR' || repeat(event) || composing(event) ||
          shift(event) || alt(event) || control(event) || meta(event)) return;
      const inputPath = composedPath(event);
      for (let index = 0; index < inputPath.length; index++) {
        const element = inputPath[index];
        if (isElement(element) && closest(element, editSelector)) return;
      }
      preventDefault(event);
      postToPort(channel, { type: 'toggle-recording' });
    }, { capture: true });
  }

  if (!bridgeKey) addEventListener('message', acceptPort, { capture: true });
  addEventListener('pointermove', event => {
    if (!event.isTrusted) return;
    position = { x: event.clientX, y: event.clientY };
    requestPointer();
  }, { passive: true });
  document.documentElement?.addEventListener('pointerleave', clearPointer, { passive: true });
  addEventListener('pagehide', () => {
    clearPointer();
    setRecording(false);
  });
  addEventListener('scroll', trackNavigation, { capture: true, passive: true });
  addEventListener('wheel', trackNavigation, { passive: true });
  if (!bridgeKey) {
    parent.postMessage({ type: 'magic-wand-ready' }, parentOrigin);
  } else if (parent === top) {
    const ports = new MessageChannel();
    parent.postMessage({ type: 'magic-wand-ready', bridgeKey }, parentOrigin, [ports.port2]);
    attachPort(ports.port1);
    listenForRecordKey();
  }
})();
