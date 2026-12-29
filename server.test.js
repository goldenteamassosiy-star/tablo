const test = require('node:test'), assert = require('node:assert');
const { server, idOf } = require('./server');
test('rooms: only the key holder writes, viewers get live updates', async () => {
  await new Promise(r => server.listen(0, r));
  const base = 'http://localhost:' + server.address().port, key = 'ab'.repeat(16), id = idOf(key), room = `${base}/api/rooms/${id}`;
  const put = (k, body) => fetch(room, { method: 'PUT', headers: { 'x-key': k }, body });
  const ac = new AbortController();
  try {
    assert.equal((await put('cd'.repeat(16), '{"rev":1}')).status, 403);
    const rd = (await fetch(room, { signal: ac.signal })).body.getReader();
    const next = async () => new TextDecoder().decode((await rd.read()).value);
    assert.match(await next(), /"state":null/);
    assert.equal((await put(key, '{"rev":1,"x":"gol"}')).status, 200);
    assert.match(await next(), /"x":"gol"/);
    const stale = await put(key, '{"rev":1}');
    assert.equal(stale.status, 409); assert.equal((await stale.json()).state.x, 'gol');
    assert.equal((await put(key, 'nope')).status, 400);
    assert.equal((await put(key, JSON.stringify({ rev: 2, x: 'a'.repeat(700000) }))).status, 413);
    assert.equal((await fetch(base + '/o/' + id)).status, 200);
    const part = await fetch(base + '/app.js', { headers: { range: 'bytes=0-9' } });
    assert.equal(part.status, 206); assert.equal((await part.text()).length, 10);
    for (const p of ['/server.js', '/..%2fserver.js', '/constructor']) assert.equal((await fetch(base + p)).status, 404);
  } finally { ac.abort(); server.closeAllConnections(); server.close(); }
});
