'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { exampleListCreatives, _listCreatives } = require('./index');

const signedIn = (email, verified = true) => ({ auth: { uid: 'u1', token: { email, email_verified: verified } }, data: {} });

test('filters and adds CPI', () => {
  const rows = _listCreatives({ game: 'Game A', status: 'live' });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].cpi, 1.46);
});

test('callable rejects anonymous and off-domain users', async () => {
  await assert.rejects(exampleListCreatives({}), { code: 'unauthenticated' });
  await assert.rejects(exampleListCreatives(signedIn('someone@other.org')), { code: 'permission-denied' });
  await assert.rejects(exampleListCreatives(signedIn('me@example.com', false)), { code: 'permission-denied' });
});

test('callable runs for an allowed user', async () => {
  const res = await exampleListCreatives(signedIn('me@example.com'));
  assert.equal(res.creatives.length, 3);
});
