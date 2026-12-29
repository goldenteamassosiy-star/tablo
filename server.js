// Zero-dependency server: static files + live rooms over Server-Sent Events.
// A room id is the hash of its secret key, so whoever holds the output link
// can watch but not edit, and no accounts or database are needed.
const http = require('http'), fs = require('fs'), path = require('path');
const { createHash } = require('crypto');

const MAX_BODY = 600 * 1024;          // one match, two logos included
const MAX_TOTAL = 150 * 1024 * 1024;  // memory for all matches
const MAX_VIEWERS = 5000, MAX_ROOM_VIEWERS = 50;
const rooms = new Map();              // id -> {rev, text}; oldest first
const viewers = new Map();            // id -> Set(response)
let total = 0, open = 0;

const PUB = path.join(__dirname, 'public');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.mp4': 'video/mp4', '.woff2': 'font/woff2' };
const files = {};
for (const f of fs.readdirSync(PUB)) if (TYPES[path.extname(f)]) files['/' + f] = f;
files['/'] = 'index.html';

const HEAD = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; worker-src 'self' blob:; object-src 'none'; base-uri 'none'",
};
const idOf = key => createHash('sha256').update(key).digest('hex').slice(0, 24);
const goodKey = k => typeof k === 'string' && /^[0-9a-f]{32}$/.test(k);
const json = (res, code, o) => { res.writeHead(code, { ...HEAD, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); };
const frame = r => `data: {"now":${Date.now()},"state":${r ? r.text : 'null'}}\n\n`;

function store(id, state) {
  const text = JSON.stringify(state), old = rooms.get(id);
  if (old) { total -= old.text.length; rooms.delete(id); }
  rooms.set(id, { rev: state.rev, text });
  total += text.length;
  for (const [k, r] of rooms) {
    if (total <= MAX_TOTAL) break;
    if (k !== id) { total -= r.text.length; rooms.delete(k); }
  }
  for (const v of viewers.get(id) || []) v.write(frame(rooms.get(id)));
}

function save(req, res, id) {
  const key = req.headers['x-key'];
  if (!goodKey(key) || idOf(key) !== id) return json(res, 403, { error: 'key' });
  const parts = []; let size = 0, dead = false;
  req.on('data', c => {
    if (dead) return;
    size += c.length;
    if (size > MAX_BODY) { dead = true; res.setHeader('Connection', 'close'); return json(res, 413, { error: 'size' }); }
    parts.push(c);
  });
  req.on('end', () => {
    if (dead) return;
    let s; try { s = JSON.parse(Buffer.concat(parts)); } catch { return json(res, 400, { error: 'json' }); }
    if (!s || !Number.isSafeInteger(s.rev)) return json(res, 400, { error: 'rev' });
    const cur = rooms.get(id);
    if (cur && s.rev <= cur.rev) return json(res, 409, { now: Date.now(), state: JSON.parse(cur.text) });
    store(id, s);
    json(res, 200, { now: Date.now() });
  });
}

function watch(req, res, id) {
  const set = viewers.get(id) || new Set();
  if (open >= MAX_VIEWERS || set.size >= MAX_ROOM_VIEWERS) return json(res, 503, { error: 'busy' });
  viewers.set(id, set); set.add(res); open++;
  res.writeHead(200, { ...HEAD, 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no' });
  res.write('retry: 2000\n' + frame(rooms.get(id)));
  const ping = setInterval(() => res.write(': ping\n\n'), 20000);
  res.on('close', () => { clearInterval(ping); set.delete(res); open--; if (!set.size) viewers.delete(id); });
}

const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  if (url === '/api/health') return json(res, 200, { ok: true });
  if (url === '/api/id') {
    const k = req.headers['x-key'];
    return goodKey(k) ? json(res, 200, { id: idOf(k), now: Date.now() }) : json(res, 400, { error: 'key' });
  }
  const m = /^\/api\/rooms\/([0-9a-f]{24})$/.exec(url);
  if (m && req.method === 'PUT') return save(req, res, m[1]);
  if (m && req.method === 'GET') return watch(req, res, m[1]);
  const f = /^\/o\/[0-9a-f]{24}$/.test(url) ? 'overlay.html' : Object.hasOwn(files, url) && files[url];
  if (!f || !/^(GET|HEAD)$/.test(req.method)) return json(res, 404, { error: 'not found' });
  const ext = path.extname(f), type = TYPES[ext], full = path.join(PUB, f), size = fs.statSync(full).size;
  const h = { ...HEAD, 'Content-Type': type + (/^text/.test(type) ? '; charset=utf-8' : ''), 'Cache-Control': /^text/.test(type) ? 'no-cache' : 'public, max-age=86400', 'Accept-Ranges': 'bytes' };
  let from = 0, to = size - 1, code = 200;
  const r = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');          // Safari plays video only from ranges
  if (r && +r[1] < size) { from = +r[1]; to = Math.min(to, r[2] ? +r[2] : to); if (to >= from) { code = 206; h['Content-Range'] = `bytes ${from}-${to}/${size}`; } else { from = 0; to = size - 1; } }
  res.writeHead(code, { ...h, 'Content-Length': to - from + 1 });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(full, { start: from, end: to }).pipe(res);
});
if (require.main === module) server.listen(process.env.PORT || 3000, () => console.log('Tablo: http://localhost:' + server.address().port));
module.exports = { server, idOf };
