const fs = require('node:fs/promises');
const http = require('node:http');
const https = require('node:https');
const path = require('node:path');
const { promisify } = require('node:util');
const zlib = require('node:zlib');
const { randomBytes } = require('node:crypto');

const bridgePath = '/__magic_wand__/project-bridge.js';
const maxHtmlBytes = 12 * 1024 * 1024;
const metaPattern = /<meta\b(?:[^'"<>]|"[^"]*"|'[^']*')*>/gi;
const loopback = new Set(['localhost', '127.0.0.1', '[::1]']);
const decompress = new Map([
  ['gzip', promisify(zlib.gunzip)],
  ['br', promisify(zlib.brotliDecompress)],
  ['deflate', promisify(zlib.inflate)],
]);

function localUrl(value) {
  const url = new URL(value);
  if (!['http:', 'https:'].includes(url.protocol) ||
      !loopback.has(url.hostname) || url.username || url.password) {
    throw new Error('Magic Wand previews require a local HTTP or HTTPS URL.');
  }
  return url;
}

function bridgeMarkup(html, origin, parentOrigin) {
  const head = /<head\b[^>]*>/i.exec(html);
  const doctype = /^\s*<!doctype\b[^>]*>/i.exec(html);
  const contentStart = head ? head.index + head[0].length : (doctype?.[0].length || 0);
  const firstScript = html.search(/<script\b/i);
  if (firstScript !== -1 && firstScript < contentStart) return html;

  // Inserting after HTTP-equiv declarations also preserves CSP policy names
  // encoded with HTML character references.
  let insertAt = contentStart;
  for (const match of html.matchAll(metaPattern)) {
    if (!/\shttp-equiv(?:\s|=|[/>])/i.test(match[0])) continue;
    if (firstScript !== -1 && match.index > firstScript) return html;
    insertAt = Math.max(insertAt, match.index + match[0].length);
  }
  const script = `<script src="${origin}${bridgePath}" data-parent-origin="${parentOrigin}"></script>`;
  return html.slice(0, insertAt) + script + html.slice(insertAt);
}

function mayUseKeyboard(html, request, upstreamHeaders, parentOrigin) {
  return request.headers['sec-fetch-dest'] === 'iframe' &&
    request.headers['sec-fetch-mode'] === 'navigate' &&
    request.headers.referer === parentOrigin + '/' &&
    !upstreamHeaders['content-security-policy'] &&
    ![...html.matchAll(metaPattern)].some(([tag]) => /\shttp-equiv(?:\s|=|[/>])/i.test(tag));
}

function injectKeyboardBridge(html, origin, parentOrigin, ticket) {
  const prefix = /^(?:\xef\xbb\xbf)?\s*(?:<!doctype\s+html\s*>)?/i.exec(html)[0];
  // A nonstandard legacy doctype may contain a quoted identifier. Use the
  // ordinary pointing bridge instead of inserting code into an uncertain tag.
  if (/^<!doctype[\s>]/i.test(html.slice(prefix.length))) return null;
  const markup = `<script src="${origin}${bridgePath}?ticket=${ticket}" data-parent-origin="${parentOrigin}"></script>`;
  return prefix + markup + html.slice(prefix.length);
}

function relayHeaders(headers, origin, target) {
  const outgoing = { ...headers, host: target.host };
  delete outgoing['x-wand-key'];
  if (outgoing.origin === origin) outgoing.origin = target.origin;
  if (outgoing.referer?.startsWith(origin + '/')) {
    outgoing.referer = target.origin + outgoing.referer.slice(origin.length);
  }
  return outgoing;
}

async function previewHtml(upstream, encoding) {
  const chunks = [];
  let length = 0;
  for await (const chunk of upstream) {
    length += chunk.length;
    if (length > maxHtmlBytes) throw new Error('Preview HTML exceeds the size limit.');
    chunks.push(chunk);
  }
  const body = Buffer.concat(chunks, length);
  if (!encoding || encoding === 'identity') return body;
  const decode = decompress.get(encoding);
  if (!decode) throw new Error('Unsupported preview transfer encoding.');
  return decode(body, { maxOutputLength: maxHtmlBytes });
}

function bridgeError(response, message, status = 502) {
  if (response.destroyed || response.writableEnded) return;
  if (response.headersSent) {
    response.destroy();
    return;
  }
  response.writeHead(status, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  response.end(message);
}

async function createProjectProxy({ projectUrl, parentOrigin }) {
  const target = localUrl(projectUrl);
  const parent = localUrl(parentOrigin);
  if (parent.origin !== parentOrigin) throw new Error('Invalid Magic Wand preview parent origin.');
  if (target.port === parent.port && target.protocol === parent.protocol) {
    throw new Error('Choose a project URL on a separate port from Magic Wand.');
  }
  const bridgeSource = await fs.readFile(path.join(__dirname, 'public', 'project-bridge.js'), 'utf8');
  const bridgeKey = randomBytes(32).toString('base64url');
  const keyboardSource = bridgeSource.replace(
    '/* server-provided bridge key */ null',
    JSON.stringify(bridgeKey)
  );
  const keyboardTickets = new Map();
  const transport = target.protocol === 'https:' ? https : http;
  const hostname = target.hostname.replace(/^\[|\]$/g, '');
  const sockets = new Set();
  let origin;
  let host;

  function relativeUrl(request) {
    if (request.headers.host !== host) return null;
    try {
      const url = new URL(request.url, origin);
      return url.origin === origin ? url : null;
    } catch {
      return null;
    }
  }

  function responseHeaders(upstream) {
    const outgoing = { ...upstream.headers };
    if (typeof outgoing.location === 'string') {
      try {
        const redirect = new URL(outgoing.location, target.origin);
        if (redirect.origin === target.origin) {
          outgoing.location = origin + redirect.pathname + redirect.search + redirect.hash;
        }
      } catch {}
    }
    return outgoing;
  }

  const server = http.createServer((request, response) => {
    const url = relativeUrl(request);
    if (!url) return bridgeError(response, 'Invalid Magic Wand preview request.', 403);
    if (request.headers['sec-fetch-dest'] === 'serviceworker') {
      return bridgeError(response, 'Service workers are disabled in this project preview.', 403);
    }
    if (url.pathname === bridgePath) {
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        return bridgeError(response, 'Method not allowed.', 405);
      }
      let source = bridgeSource;
      if (url.searchParams.has('ticket')) {
        const ticket = url.searchParams.get('ticket');
        const expires = keyboardTickets.get(ticket);
        if (!expires || expires < Date.now() || request.method !== 'GET' ||
            request.headers['sec-fetch-dest'] !== 'script' ||
            request.headers['sec-fetch-mode'] !== 'no-cors' ||
            request.headers['sec-fetch-site'] !== 'same-origin') {
          return bridgeError(response, 'Magic Wand keyboard bridge unavailable.', 403);
        }
        keyboardTickets.delete(ticket);
        source = keyboardSource;
      }
      response.writeHead(200, {
        'Content-Type': 'text/javascript; charset=utf-8',
        'X-Content-Type-Options': 'nosniff',
        'Cross-Origin-Resource-Policy': 'same-origin',
        'Cache-Control': 'no-store',
      });
      return response.end(request.method === 'HEAD' ? undefined : source);
    }

    const headers = relayHeaders(request.headers, origin, target);
    headers['accept-encoding'] = 'identity';
    const upstream = transport.request({
      hostname,
      port: target.port || undefined,
      path: url.pathname + url.search,
      method: request.method,
      headers,
    }, incoming => {
      const outgoing = responseHeaders(incoming);
      const type = outgoing['content-type'] || '';
      const isHtml = /^text\/html\b/i.test(type) && !/charset="?utf-16/i.test(type);
      if (request.method === 'HEAD' || !isHtml || incoming.statusCode >= 300) {
        response.writeHead(incoming.statusCode, outgoing);
        incoming.on('error', () => response.destroy());
        incoming.pipe(response);
        return;
      }
      // Latin-1 preserves source bytes so adding the ASCII bridge markup does not
      // alter characters in pages that use a legacy encoding.
      void previewHtml(incoming, outgoing['content-encoding']).then(body => {
        const source = body.toString('latin1');
        let html;
        if (mayUseKeyboard(source, request, outgoing, parentOrigin)) {
          const ticket = randomBytes(24).toString('base64url');
          html = injectKeyboardBridge(source, origin, parentOrigin, ticket);
          if (html) {
            if (keyboardTickets.size >= 16) keyboardTickets.delete(keyboardTickets.keys().next().value);
            keyboardTickets.set(ticket, Date.now() + 30000);
          }
        }
        html ??= bridgeMarkup(source, origin, parentOrigin);
        for (const key of ['content-length', 'content-encoding', 'etag', 'last-modified']) {
          delete outgoing[key];
        }
        outgoing['cache-control'] = 'no-store';
        if (!response.destroyed) {
          response.writeHead(incoming.statusCode, outgoing);
          response.end(Buffer.from(html, 'latin1'));
        }
      }).catch(() => bridgeError(response, 'Unable to prepare the local project preview.'));
    });

    upstream.setTimeout(10000, () => {
      bridgeError(response, 'The local project did not respond in time.', 504);
      upstream.destroy();
    });
    upstream.on('error', () => bridgeError(response, 'The local project is unavailable.'));
    response.on('close', () => {
      if (!response.writableEnded) upstream.destroy();
    });
    request.pipe(upstream);
  });

  server.on('connection', socket => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
  });

  server.on('upgrade', (request, socket, head) => {
    const url = relativeUrl(request);
    if (!url || (request.headers.origin && request.headers.origin !== origin)) {
      socket.destroy();
      return;
    }
    const upstream = transport.request({
      hostname,
      port: target.port || undefined,
      path: url.pathname + url.search,
      method: request.method,
      headers: relayHeaders(request.headers, origin, target),
    });
    upstream.setTimeout(10000, () => upstream.destroy());
    upstream.on('upgrade', (response, remote, remoteHead) => {
      remote.setTimeout(0);
      let headers = '';
      for (let index = 0; index < response.rawHeaders.length; index += 2) {
        headers += response.rawHeaders[index] + ': ' + response.rawHeaders[index + 1] + '\r\n';
      }
      socket.write('HTTP/1.1 101 Switching Protocols\r\n' + headers + '\r\n');
      if (head.length) remote.write(head);
      if (remoteHead.length) socket.write(remoteHead);
      socket.pipe(remote).pipe(socket);
      socket.on('close', () => remote.destroy());
      remote.on('close', () => socket.destroy());
      remote.on('error', () => socket.destroy());
    });
    upstream.on('response', incoming => {
      incoming.resume();
      socket.destroy();
    });
    upstream.on('error', () => socket.destroy());
    socket.on('error', () => upstream.destroy());
    socket.on('close', () => upstream.destroy());
    upstream.end();
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      server.removeListener('error', reject);
      resolve();
    });
  });
  host = 'localhost:' + server.address().port;
  origin = 'http://' + host;
  return {
    origin,
    bridgeKey,
    url: origin + target.pathname + target.search + target.hash,
    close() {
      for (const socket of sockets) socket.destroy();
      server.close();
    },
  };
}

module.exports = { createProjectProxy };
