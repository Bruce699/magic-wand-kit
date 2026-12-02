(() => {
  const bridgeKey = /* server-provided bridge key */ null;
  const parentOrigin = document.currentScript?.dataset.parentOrigin;
  if (!parentOrigin || parent === window) return;

  const editSelector = 'input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="textbox"],[role="searchbox"],[role="combobox"],[role="spinbutton"]';
  const interactiveSelector = 'button,a,[role="button"],[role="link"],label,summary,input,textarea,select';
  const postToPort = Function.call.bind(MessagePort.prototype.postMessage);
  let channel;
  let position;
  const pendingPoints = [];
  let pendingFrame;
  let navigationTimer;
  let navigationFrame;
  let scrollContainer;
  let scrolling = false;
  let cursorStyle;

  function tidy(value, limit) {
    return value?.trim().replace(/\s+/g, ' ').slice(0, limit) || '';
  }

  function elementPath(element) {
    const scopes = [];
    for (let rootElement = element; rootElement; rootElement = rootElement.getRootNode().host) {
      const root = rootElement.getRootNode();
      const parts = [];
      for (let current = rootElement; current; current = current.parentElement) {
        if (current.id && root.getElementById?.(current.id) === current) {
          parts.unshift('#' + CSS.escape(current.id));
          break;
        }
        const index = current.parentElement ? Array.prototype.indexOf.call(current.parentElement.children, current) + 1 : 0;
        parts.unshift(CSS.escape(current.localName) + (index ? `:nth-child(${index})` : ''));
      }
      scopes.unshift(parts.join(' > '));
    }
    const path = scopes.join(' >>> ');
    return path.length <= 400 ? path : '…' + path.slice(-399);
  }

  function findLeaf(x, y) {
    let hit = document.elementFromPoint(x, y);
    while (hit?.shadowRoot) {
      const inner = hit.shadowRoot.elementFromPoint?.(x, y);
      if (!inner || inner === hit ||
          (inner.getRootNode() !== hit.shadowRoot && inner.assignedSlot?.getRootNode() !== hit.shadowRoot)) break;
      hit = inner;
    }
    return hit;
  }

  function composedParent(element) {
    return element.assignedSlot || element.parentElement || element.getRootNode().host;
  }

  function closestComposed(element, selector) {
    for (let current = element; current; current = composedParent(current)) {
      if (current.matches(selector)) return current;
    }
    return null;
  }

  function containsEditable(element) {
    return element.isContentEditable || closestComposed(element, editSelector) || element.querySelector(editSelector);
  }

  function label(element, limit) {
    return tidy(element.getAttribute('aria-label') || element.getAttribute('title') || element.getAttribute('alt'), limit);
  }

  function leafRegion(element, x, y) {
    const { left, top, width, height } = element.getBoundingClientRect();
    if (width <= 0 || height <= 0) return undefined;
    const relative = (offset, length) => Math.max(0, Math.min(1, offset / length));
    return [relative(x - left, width), relative(y - top, height)];
  }

  function frameState() {
    const container = scrollContainer?.isConnected ? scrollContainer : null;
    return {
      page: location.pathname.slice(0, 300),
      scroll: [window.scrollX, window.scrollY],
      ...(container && { scrollContainer: {
        path: elementPath(container),
        scroll: [container.scrollLeft, container.scrollTop],
      } }),
    };
  }

  function sendPointer() {
    pendingFrame = null;
    if (!channel || !position || scrolling) return;
    const { x, y } = position;
    const now = performance.now();
    const motion = pendingPoints.splice(0).map(point => ({
      x: point.clientX,
      y: point.clientY,
      age: Math.max(0, now - point.timeStamp),
    }));
    const hit = findLeaf(x, y);
    const element = closestComposed(hit, interactiveSelector) || hit;
    const state = frameState();
    const message = { type: 'pointer', x, y, motion, frame: state };
    if (element && element !== document.body && element !== document.documentElement) {
      const privateLeaf = containsEditable(hit);
      const privateElement = privateLeaf || containsEditable(element);
      message.local = leafRegion(hit, x, y);
      message.target = {
        kind: 'element',
        title: (!privateElement && label(element, 96)) || element.localName,
        path: elementPath(element),
        text: privateElement ? '' : tidy(element.innerText, 200),
        page: state.page,
        leafPath: elementPath(hit),
        leafLabel: privateLeaf ? '' : label(hit, 96) || tidy(hit.innerText, 96),
      };
    }
    postToPort(channel, message);
  }

  function requestPointer() {
    if (pendingFrame == null) pendingFrame = requestAnimationFrame(sendPointer);
  }

  function clearPointer() {
    position = null;
    pendingPoints.length = 0;
    if (channel) postToPort(channel, { type: 'clear' });
  }

  function announceNavigation() {
    navigationFrame = null;
    if (channel) postToPort(channel, { type: 'navigation', active: scrolling, frame: frameState() });
  }

  function trackNavigation(event) {
    if (!event.isTrusted) return;
    if (event.type === 'scroll') {
      const target = event.target;
      scrollContainer = target?.nodeType === 1 && target !== document.scrollingElement ? target : null;
    }
    scrolling = true;
    if (navigationFrame == null) navigationFrame = requestAnimationFrame(announceNavigation);
    pendingPoints.length = 0;
    clearTimeout(navigationTimer);
    navigationTimer = setTimeout(() => {
      scrolling = false;
      if (navigationFrame != null) cancelAnimationFrame(navigationFrame);
      announceNavigation();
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
    postToPort(channel, { type: 'connected', frame: frameState() });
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
    if (!scrolling && cursorStyle) {
      const coalesced = event.getCoalescedEvents?.();
      pendingPoints.push(...(coalesced?.length ? coalesced : [event]).slice(-32));
      if (pendingPoints.length > 32) pendingPoints.splice(0, pendingPoints.length - 32);
    }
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
