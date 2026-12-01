'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { handle } = require('./server');

test('initialize advertises tools', async () => {
  const r = await handle({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} });
  assert.ok(r.result.capabilities.tools);
});

test('tools/list returns names and schemas', async () => {
  const r = await handle({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  assert.deepEqual(r.result.tools.map((t) => t.name), ['list_creatives', 'watchlist']);
  assert.equal(r.result.tools[0].inputSchema.type, 'object');
});

test('tools/call runs the watchlist on demo data', async () => {
  const r = await handle({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'watchlist', arguments: {} } });
  const text = r.result.content[0].text;
  assert.match(text, /cpa-over-target.*Game A \/ US/);
  assert.match(text, /room-to-scale.*Game B/);
});

test('unknown tool and unknown method are errors; notifications get no reply', async () => {
  const a = await handle({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'nope' } });
  assert.equal(a.error.code, -32602);
  const b = await handle({ jsonrpc: '2.0', id: 5, method: 'resources/list' });
  assert.equal(b.error.code, -32601);
  assert.equal(await handle({ jsonrpc: '2.0', method: 'notifications/initialized' }), null);
});
