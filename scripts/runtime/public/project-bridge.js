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
  let activeInk;
  let suppressClickUntil = 0;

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

  function describeTarget(hit, page) {
    const element = closestComposed(hit, interactiveSelector) || hit;
    if (!element || element === document.body || element === document.documentElement) return undefined;
    const privateLeaf = containsEditable(hit);
    const privateElement = privateLeaf || containsEditable(element);
    return {
      kind: 'element',
      title: (!privateElement && label(element, 96)) || element.localName,
      path: elementPath(element),
      text: privateElement ? '' : tidy(element.innerText, 200),
      page,
      leafPath: elementPath(hit),
      leafLabel: privateLeaf ? '' : label(hit, 96) || tidy(hit.innerText, 96),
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
    const state = frameState();
    const message = { type: 'pointer', x, y, motion, frame: state };
    const target = describeTarget(hit, state.page);
    if (target) {
      message.local = leafRegion(hit, x, y);
      message.target = target;
    }
    postToPort(channel, message);
  }

  function inkPoint(event) {
    const x = event.clientX;
    const y = event.clientY;
    return { x, y, time: performance.timeOrigin + event.timeStamp };
  }

  function collectInkCandidates(ink, page) {
    const { left, top, right, bottom, points } = ink;
    const candidates = [];
    const seen = new Set();
    function probe(x, y) {
      const hit = findLeaf(x, y);
      if (!hit || seen.has(hit)) return;
      seen.add(hit);
      const { x: left, y: top, width, height } = hit.getBoundingClientRect();
      if (width <= 0 || height <= 0) return;
      const target = describeTarget(hit, page);
      if (target) candidates.push({ target, bounds: [left, top, width, height] });
    }
    probe((left + right) / 2, (top + bottom) / 2);
    const columns = Math.min(9, Math.max(1, Math.ceil((right - left) / 14)));
    const rows = Math.min(9, Math.max(1, Math.ceil((bottom - top) / 14)));
    for (let row = 0; row < rows; row++) {
      const y = top + (bottom - top) * (row + 0.5) / rows;
      for (let column = 0; column < columns; column++) {
        probe(left + (right - left) * (column + 0.5) / columns, y);
      }
    }
    const last = points.length - 1;
    const probes = Math.min(15, last);
    for (let index = 0; index <= probes; index++) {
      const point = points[probes ? Math.round(index * last / probes) : 0];
      probe(point.x, point.y);
    }
    probe(ink.last.x, ink.last.y);
    return candidates;
  }

  function startInk(pointerId, point) {
    suppressClickUntil = 0;
    if (!bridgeKey || !cursorStyle || !channel || activeInk) return;
    activeInk = {
      pointerId,
      dragged: false,
      start: point,
      last: point,
      left: point.x,
      right: point.x,
      top: point.y,
      bottom: point.y,
      points: [point],
    };
    postToPort(channel, { type: 'ink', phase: 'start', pointerId, ...point });
  }

  function addInkPoint(ink, point) {
    ink.last = point;
    ink.left = Math.min(ink.left, point.x);
    ink.right = Math.max(ink.right, point.x);
    ink.top = Math.min(ink.top, point.y);
    ink.bottom = Math.max(ink.bottom, point.y);
    ink.dragged ||= Math.hypot(point.x - ink.start.x, point.y - ink.start.y) >= 4;
    const last = ink.points.at(-1);
    if (Math.hypot(last.x - point.x, last.y - point.y) >= 3) {
      // Keep probes distributed across the full stroke during a long press.
      if (ink.points.length >= 256) ink.points = ink.points.filter((_, index) => index % 2 === 0);
      ink.points.push(point);
    }
  }

  function finishInk(phase, reason, endPoint) {
    const ink = activeInk;
    if (!ink) return;
    activeInk = null;
    if (endPoint) addInkPoint(ink, endPoint);
    if (ink.dragged) suppressClickUntil = performance.now() + 450;
    const frame = frameState();
    const candidates = phase === 'end' && ink.dragged ? collectInkCandidates(ink, frame.page) : undefined;
    postToPort(channel, { type: 'ink', phase, reason, pointerId: ink.pointerId, ...ink.last, frame, candidates });
  }

  function moveInk(pointerId, point, samples) {
    const ink = activeInk;
    if (!ink || pointerId !== ink.pointerId) return false;
    for (const sample of samples) addInkPoint(ink, sample);
    addInkPoint(ink, point);
    postToPort(channel, { type: 'ink', phase: 'move', pointerId, ...point, samples });
    return ink.dragged;
  }

  function receivePreviewInk(data) {
    const { phase, pointerId } = data;
    const validPoint = point => Number.isFinite(point?.x) && Number.isFinite(point?.y) && Number.isFinite(point?.time);
    if (!Number.isInteger(pointerId) || !validPoint(data)) return;
    const point = { x: data.x, y: data.y, time: data.time };
    if (phase === 'start') startInk(pointerId, point);
    else if (activeInk?.pointerId === pointerId) {
      if (phase === 'move') moveInk(pointerId, point, Array.isArray(data.samples) ? data.samples.slice(-32).filter(validPoint) : []);
      else if (phase === 'end' || phase === 'cancel') finishInk(phase, undefined, point);
    }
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
    finishInk('cancel', 'navigation');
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
      finishInk('cancel', 'recording-ended');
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
      if (bridgeKey && data?.type === 'preview-ink') receivePreviewInk(data);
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
  addEventListener('pointerdown', event => {
    if (event.isTrusted && event.isPrimary && event.button === 0 && event.pointerType !== 'touch') {
      startInk(event.pointerId, inkPoint(event));
    }
  }, { capture: true, passive: true });
  addEventListener('pointermove', event => {
    if (!event.isTrusted) return;
    position = { x: event.clientX, y: event.clientY };
    if (cursorStyle && (activeInk || !scrolling)) {
      const coalesced = event.getCoalescedEvents?.();
      const points = (coalesced?.length ? coalesced : [event]).slice(-32);
      if (activeInk?.pointerId === event.pointerId) {
        if (!(event.buttons & 1)) finishInk('cancel', 'release');
        else if (moveInk(event.pointerId, inkPoint(event), points.map(inkPoint))) event.preventDefault();
      }
      if (!scrolling) {
        pendingPoints.push(...points);
        if (pendingPoints.length > 32) pendingPoints.splice(0, pendingPoints.length - 32);
      }
    }
    requestPointer();
  }, { capture: true, passive: false });
  addEventListener('pointerup', event => {
    if (event.isTrusted && event.button === 0 && event.pointerId === activeInk?.pointerId) {
      finishInk('end', undefined, inkPoint(event));
    }
  }, { capture: true, passive: true });
  addEventListener('pointercancel', event => {
    if (event.isTrusted && event.pointerId === activeInk?.pointerId) finishInk('cancel', 'pointer-cancelled');
  }, { capture: true, passive: true });
  addEventListener('dragstart', event => {
    if (event.isTrusted && activeInk) event.preventDefault();
  }, { capture: true });
  addEventListener('click', event => {
    if (!event.isTrusted || event.detail === 0 || performance.now() >= suppressClickUntil) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, { capture: true });
  document.documentElement?.addEventListener('pointerleave', event => {
    if (!event.isTrusted) return;
    if (event.pointerId === activeInk?.pointerId) finishInk('cancel', 'outside');
    clearPointer();
  }, { passive: true });
  addEventListener('blur', () => finishInk('cancel', 'blur'));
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
