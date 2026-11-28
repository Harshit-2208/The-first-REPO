const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT) || 3000;
const FILES_DIR = __dirname;

const BLOCKED_FILES = new Set([
  'server.js',
  'package.json',
  'package-lock.json',
  'README.md',
]);

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Content-Security-Policy':
    "default-src 'self'; img-src 'self' data:; media-src 'self'; style-src 'self'; script-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
};

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.mp3': 'audio/mpeg',
  '.svg': 'image/svg+xml',
};

function sendError(res, status, message, extraHeaders = {}) {
  res.writeHead(status, {
    ...SECURITY_HEADERS,
    ...extraHeaders,
    'Content-Type': 'text/plain; charset=utf-8',
  });
  res.end(message);
}

const server = http.createServer((req, res) => {
  const method = (req.method || 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') {
    sendError(res, 405, '405 Method Not Allowed', { Allow: 'GET, HEAD' });
    return;
  }

  const rawUrl = req.url || '/';
  if (rawUrl.length > 2048) {
    sendError(res, 414, '414 URI Too Long');
    return;
  }

  const rawPath = rawUrl.split('?')[0];
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(rawPath);
  } catch {
    sendError(res, 400, '400 Bad Request');
    return;
  }

  if (decodedPath.includes('\0')) {
    sendError(res, 400, '400 Bad Request');
    return;
  }

  const relPath = decodedPath === '/' ? 'index.html' : decodedPath.replace(/^\/+/, '');
  const normalizedRel = path.posix.normalize(relPath);

  if (
    !normalizedRel ||
    normalizedRel === '.' ||
    normalizedRel.startsWith('..') ||
    normalizedRel.split('/').some((seg) => seg.startsWith('.')) ||
    normalizedRel.startsWith('tests/') ||
    BLOCKED_FILES.has(normalizedRel)
  ) {
    sendError(res, 403, '403 Forbidden');
    return;
  }

  const filePath = path.resolve(FILES_DIR, normalizedRel);
  if (!filePath.startsWith(FILES_DIR + path.sep)) {
    sendError(res, 403, '403 Forbidden');
    return;
  }

  fs.stat(filePath, (statErr, stats) => {
    if (statErr) {
      if (statErr.code === 'ENOENT' || statErr.code === 'ENOTDIR') {
        sendError(res, 404, '404 Not Found');
      } else {
        sendError(res, 500, '500 Internal Server Error');
      }
      return;
    }

    if (!stats.isFile()) {
      sendError(res, 404, '404 Not Found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = mimeTypes[ext] || 'application/octet-stream';
    const cacheControl = ext === '.png' || ext === '.mp3' ? 'public, max-age=3600' : 'no-cache';

    if (method === 'HEAD') {
      res.writeHead(200, {
        ...SECURITY_HEADERS,
        'Content-Type': contentType,
        'Content-Length': stats.size,
        'Cache-Control': cacheControl,
      });
      res.end();
      return;
    }

    fs.readFile(filePath, (readErr, data) => {
      if (readErr) {
        sendError(res, 500, '500 Internal Server Error');
        return;
      }
      res.writeHead(200, {
        ...SECURITY_HEADERS,
        'Content-Type': contentType,
        'Content-Length': data.length,
        'Cache-Control': cacheControl,
      });
      res.end(data);
    });
  });
});

if (require.main === module) {
  server.listen(PORT, () => {
    console.log(`Game running at http://localhost:${PORT}`);
  });
}

module.exports = { server };
