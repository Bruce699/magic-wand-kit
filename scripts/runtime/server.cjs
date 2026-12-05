const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs/promises');
const { homedir } = require('node:os');
const { randomUUID } = require('node:crypto');
const { parseArgs } = require('node:util');
const { validThreadId, isFeedbackReport, createChatBridge } = require('./chat.cjs');

const { values } = parseArgs({ options: {
  port: { type: 'string', default: '0' },
  url: { type: 'string' },
  'chat-name': { type: 'string' },
  'check-chat': { type: 'boolean' },
  help: { type: 'boolean', short: 'h' },
} });
const port = Number(values.port);
const publicRoot = path.join(__dirname, 'public');
const runtimeRoot = path.join(process.env.CODEX_HOME || path.join(homedir(), '.codex'), 'magic-wand-kit');
const threadId = process.env.CODEX_THREAD_ID;
const feedbackRoot = path.join(runtimeRoot, validThreadId.test(threadId || '') ? threadId.toLowerCase() : '_unbound');
const inbox = path.join(feedbackRoot, 'inbox');
const validId = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.jpg': 'image/jpeg' };
const chat = createChatBridge(feedbackRoot, values['chat-name']);
const browserKey = randomUUID();
let host;
let preview;
let projectDisplayUrl;
let recording = null;
let voice;

function receiveVoiceEvent(event) {
  if (event.id !== recording?.id) return;
  if (event.type === 'level') return;
  if (event.type === 'permission' && typeof event.message === 'string') recording.status = event.message;
  if (event.type === 'engine') recording.engine = event.name;
  if (event.type === 'ready') Object.assign(recording, { readyAt: event.startedAt, state: 'listening', status: undefined });
  if (event.type === 'words') recording.words = event.words;
  if (event.type === 'error') {
    recording.error = event.message;
    recording.errorCode = event.code;
  }
  if (event.type === 'done') Object.assign(recording, { words: event.words ?? recording.words, state: 'done' });
}

function json(response, status, body) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(body));
}

async function readBody(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 8 * 1024 * 1024) throw new Error('The feedback report is too large.');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

async function saveReport(report) {
  await fs.mkdir(inbox, { recursive: true, mode: 0o700 });
  const file = path.join(inbox, report.id + '.json');
  const temp = path.join(inbox, '.' + randomUUID() + '.tmp');
  try {
    const indentation = report.version === 1 ? 2 : 0;
    await fs.writeFile(temp, JSON.stringify(report, null, indentation) + '\n', { mode: 0o600 });
    try {
      await fs.link(temp, file);
      return report;
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      return JSON.parse(await fs.readFile(file, 'utf8'));
    }
  } finally {
    await fs.unlink(temp).catch(() => {});
  }
}

async function handle(request, response) {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('X-Frame-Options', 'DENY');
  const origin = `http://${host}`;
  const url = new URL(request.url, origin);
  if (request.headers.host !== host || url.origin !== origin) {
    return json(response, 403, { error: 'Local host required.' });
  }
  if (request.method === 'GET') {
    if (url.pathname === '/config') {
      return json(response, 200, {
        browserKey,
        voice: Boolean(voice),
        chat: { ready: await chat.connect(), name: chat.name },
        preview: preview && {
          origin: preview.origin,
          url: preview.url,
          bridgeKey: preview.bridgeKey,
          displayUrl: projectDisplayUrl,
        },
      });
    }
    if (url.pathname === '/voice') {
      if (request.headers['x-wand-key'] !== browserKey || !recording || url.searchParams.get('id') !== recording.id) {
        return json(response, 404, { error: 'Recording unavailable.' });
      }
      recording.lastPoll = Date.now();
      return json(response, 200, recording);
    }
    const name = url.pathname === '/' ? (preview ? '/project.html' : '/index.html') : url.pathname;
    const type = types[path.extname(name)];
    if (!type || !/^\/(?:assets\/)?[\w.-]+$/.test(name)) return json(response, 404, { error: 'File not found.' });
    const file = await fs.readFile(path.join(publicRoot, name));
    response.writeHead(200, { 'Content-Type': type });
    return response.end(file);
  }

  if (request.method !== 'POST' || request.headers.origin !== url.origin ||
      request.headers['x-wand-key'] !== browserKey ||
      request.headers['content-type']?.split(';')[0] !== 'application/json') {
    return json(response, 403, { error: 'Open the Magic Wand canvas to make this request.' });
  }

  const body = await readBody(request);
  if (typeof body?.id !== 'string' || !validId.test(body.id)) return json(response, 400, { error: 'Invalid session.' });
  if (url.pathname === '/voice/start' && voice) {
    if (voice.child) return json(response, 409, { error: 'The previous recording is still closing.' });
    const locale = typeof body.locale === 'string' && /^[a-z]{2,3}(?:[-_][A-Za-z0-9]{2,8})*$/.test(body.locale) ?
      body.locale : 'en-US';
    recording = { id: body.id, state: 'starting', words: [], lastPoll: Date.now() };
    voice.start({ id: body.id, locale });
    return json(response, 201, { id: body.id });
  }
  if (url.pathname === '/voice/stop' && voice) {
    voice.stop(body.id);
    return json(response, 200, { id: body.id });
  }
  if (url.pathname === '/feedback') {
    if (!isFeedbackReport(body)) return json(response, 400, { error: 'Invalid feedback report.' });
    const report = await saveReport(body);
    const result = await chat.submit(report);
    return json(response, 201, { saved: report.id, ...result });
  }
  return json(response, 404, { error: 'Route not found.' });
}

async function main() {
  if (values.help) {
    console.log('Usage: node server.cjs [--url http://127.0.0.1:3000] [--chat-name NAME] [--check-chat]');
    return;
  }
  if (!await chat.connect()) throw new Error(chat.detail);
  if (values['check-chat']) {
    console.log(`Codex queue ready for chat ${chat.threadId}.`);
    return;
  }
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('Invalid port.');
  if (values.url) {
    const target = new URL(values.url);
    if (!['http:', 'https:'].includes(target.protocol) ||
        !['127.0.0.1', 'localhost', '[::1]'].includes(target.hostname) ||
        target.username || target.password) throw new Error('Use a loopback HTTP(S) project URL.');
    projectDisplayUrl = target.origin + target.pathname;
  }

  if (process.platform === 'darwin') {
    try {
      const bundle = await require('./build-voice.cjs').buildVoice(runtimeRoot);
      const { VoiceSession } = require('./voice-session.cjs');
      voice = new VoiceSession(receiveVoiceEvent, feedbackRoot, bundle);
    } catch {
      console.error('On-device Mac dictation is unavailable. The browser will handle speech recognition when supported.');
    }
  }

  const server = http.createServer((request, response) => {
    handle(request, response).catch(error => {
      if (!response.headersSent) json(response, error.code === 'ENOENT' ? 404 : 500, {
        error: error.code === 'ENOENT' ? 'File not found.' : 'The local request failed.',
      });
      if (error.code !== 'ENOENT') console.error('Local request failed:', error.message);
    });
  });
  const close = () => {
    voice?.close();
    preview?.close();
    server.close();
  };

  try {
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(port, '127.0.0.1', resolve);
    });
    host = `127.0.0.1:${server.address().port}`;
    if (values.url) {
      const { createProjectProxy } = require('./project-proxy.cjs');
      preview = await createProjectProxy({ projectUrl: values.url, parentOrigin: `http://${host}` });
    }
    process.once('SIGINT', close);
    process.once('SIGTERM', close);
    setInterval(() => {
      if (recording && recording.state !== 'done' && Date.now() - recording.lastPoll > 12000) voice.stop(recording.id, true);
    }, 1000).unref();
    console.log(`Open Magic Wand overlay in Codex: http://${host}/`);
    console.log(`Linked to Codex chat ${chat.threadId}. Local reports: ${inbox}`);
    console.log(voice ? 'Using on-device Mac dictation.' : 'Using browser speech recognition.');
  } catch (error) {
    close();
    throw error;
  }
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
