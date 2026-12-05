let configuration;

export function getConfig(fresh = false) {
  if (fresh) configuration = null;
  configuration ??= fetch('/config', { signal: AbortSignal.timeout(6500) }).then(response => {
    if (!response.ok) throw new Error('The local server is unavailable.');
    return response.json();
  }).catch(() => {
    configuration = null;
    return {};
  });
  return configuration;
}

void getConfig();

export async function requestJSON(path, { body, timeout = 4000 } = {}) {
  const send = async () => {
    const { browserKey } = await getConfig();
    const headers = { 'X-Wand-Key': browserKey || '' };
    if (body) headers['Content-Type'] = 'application/json';
    return fetch(path, {
      method: body ? 'POST' : 'GET',
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(timeout),
    });
  };
  let response = await send();
  // A restarted server rejects the old browser key before doing any work.
  if (response.status === 403) {
    await getConfig(true);
    response = await send();
  }
  const data = await response.json();
  if (!response.ok) {
    const error = new Error(data.error || `HTTP ${response.status}`);
    error.status = response.status;
    throw error;
  }
  return data;
}

function wordSegments(words, offset, final) {
  const segments = [];
  let previous;
  for (const word of words) {
    if (typeof word?.text !== 'string' || !word.text.trim() || !Number.isFinite(word.start) || !Number.isFinite(word.end)) continue;
    const start = Math.max(0, Math.round(offset + word.start * 1000));
    const end = Math.max(start, Math.round(offset + word.end * 1000));
    const timed = { text: word.text, start, end, estimated: word.estimated !== false || end <= start };
    if (!previous || start - previous.end > 650 || /[.!?]$/.test(previous.text)) {
      previous = { start, end, text: word.text, final, confidence: null, words: [timed] };
      segments.push(previous);
    } else {
      previous.text += ' ' + word.text;
      previous.end = end;
      previous.words.push(timed);
    }
  }
  return segments;
}

function makeNativeVoice(entry, { caption, loading, update }) {
  let closed = false;
  let timer;
  let resolveDone;
  const done = new Promise(resolve => { resolveDone = resolve; });
  const finish = () => {
    closed = true;
    clearTimeout(timer);
    resolveDone();
  };
  const fail = (error) => {
    entry.speechError = 'native-dictation';
    entry.speechDetail = error.message;
    caption('Dictation unavailable', error.message);
    finish();
  };
  const poll = async () => {
    if (closed) return;
    try {
      const state = await requestJSON('/voice?id=' + encodeURIComponent(entry.id));
      if (closed) return;
      if (state.engine) entry.speechEngine = state.engine;
      if (state.error) {
        // Older running servers expose the helper's message without its code.
        const legacyNoSpeech = !state.errorCode && /^Audio was captured from .+, but no speech could be transcribed\./.test(state.error);
        entry.speechError = state.errorCode === 'no_speech' || legacyNoSpeech ? 'no-speech' : 'native-dictation';
        entry.speechDetail = state.error;
      }
      const offset = Number.isFinite(state.readyAt) ? state.readyAt - entry.startWall : 0;
      entry.segments = new Map(wordSegments(state.words || [], offset, state.state === 'done').map((segment, index) => [index, segment]));
      if (entry.segments.size) update();
      else if (state.state === 'listening' && !entry.stopping) loading('Listening…');
      else if (state.state === 'starting' && state.status && !entry.stopping) loading(state.status);
      if (state.state === 'done') {
        if (state.error && entry.speechError !== 'no-speech') caption('Dictation unavailable', state.error);
        finish();
      } else {
        timer = setTimeout(poll, 170);
      }
    } catch (error) {
      if (!closed) fail(error);
    }
  };
  const started = (async () => {
    const deadline = performance.now() + 2000;
    const body = { id: entry.id, locale: navigator.language };
    while (!entry.stopping) {
      try {
        await requestJSON('/voice/start', { body });
        void poll();
        return true;
      } catch (error) {
        // The previous helper can report completion just before its process exits.
        if (error.status !== 409 || performance.now() >= deadline) {
          fail(error);
          return false;
        }
        loading(error.message);
        await new Promise(resolve => setTimeout(resolve, 200));
      }
    }
    return false;
  })();
  return {
    async stop() {
      if (!await started || closed) return;
      try {
        await requestJSON('/voice/stop', { body: { id: entry.id } });
        const watchdog = setTimeout(() => {
          entry.speechError ||= 'timeout';
          finish();
        }, 9500);
        await done;
        clearTimeout(watchdog);
      } catch (error) {
        fail(error);
      }
    },
  };
}

export function prepareDictation(entry, ui, useBrowserVoice) {
  return getConfig(true).then(({ voice }) => {
    if (entry.stopping) return null;
    if (!voice) {
      useBrowserVoice(entry);
      return null;
    }
    entry.localSpeech = true;
    return makeNativeVoice(entry, ui);
  });
}
