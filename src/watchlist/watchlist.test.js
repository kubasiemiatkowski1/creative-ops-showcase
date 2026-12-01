'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { run } = require('./engine');
const { findingsMessage, appliedBlock } = require('./slack');
const { createActions, MemoryLedger } = require('./actions');

const row = (over) => ({
  id: 'c1', network: 'net-a', campaign: 'Game A / US / Video', spend: 500, installs: 200,
  conversions: 20, cpa: 10, targetCpa: 10, dailyBudget: 100, ...over,
});

test('flags CPA over target with a budget cut', () => {
  const { findings } = run([row({ cpa: 15 })]);
  assert.equal(findings.length, 1);
  assert.equal(findings[0].ruleId, 'cpa-over-target');
  assert.deepEqual(findings[0].proposal, { type: 'budget', from: 100, to: 80 });
});

test('a thin sample becomes a hold, not an action', () => {
  const { findings, holds } = run([row({ cpa: 15, installs: 5 })]);
  assert.equal(findings.length, 0);
  assert.equal(holds[0].ruleId, 'cpa-over-target');
});

test('keeps only the most severe finding per campaign', () => {
  const { findings } = run([row({ cpa: 40, conversions: 0, installs: 5 })]);
  assert.equal(findings.length, 1);
  assert.equal(findings[0].ruleId, 'no-conversions');
});

test('Slack message has one Apply button per finding', () => {
  const { findings } = run([row({ id: 'c1', cpa: 15 }), row({ id: 'c2', campaign: 'Game B / UK', cpa: 5 })]);
  const msg = findingsMessage(findings);
  const buttons = msg.blocks.filter((b) => b.accessory?.action_id === 'watchlist_apply');
  assert.equal(buttons.length, 2);
  assert.equal(buttons[0].accessory.value, 'c1:cpa-over-target');
});

function fakeNetwork(initial) {
  const state = { ...initial };
  return {
    state,
    adapter: {
      read: async (rowId, type) => state[`${rowId}:${type}`],
      write: async (rowId, type, value) => { state[`${rowId}:${type}`] = value; },
    },
  };
}

test('apply, apply again, undo', async () => {
  const net = fakeNetwork({ 'c1:budget': 100 });
  const actions = createActions({ adapters: { 'net-a': net.adapter }, ledger: new MemoryLedger() });
  const [finding] = run([row({ cpa: 15 })]).findings;

  const first = await actions.apply(finding, 'U1');
  assert.equal(first.status, 'applied');
  assert.equal(net.state['c1:budget'], 80);

  const second = await actions.apply(finding, 'U2');
  assert.equal(second.status, 'already-applied');
  assert.equal(appliedBlock(first.entry).accessory.action_id, 'watchlist_undo');

  const undone = await actions.undo(first.entry.id, 'U1');
  assert.equal(undone.status, 'undone');
  assert.equal(net.state['c1:budget'], 100);
});

test('refuses to apply over a manual change', async () => {
  const net = fakeNetwork({ 'c1:budget': 140 });
  const actions = createActions({ adapters: { 'net-a': net.adapter }, ledger: new MemoryLedger() });
  const [finding] = run([row({ cpa: 15 })]).findings;
  const r = await actions.apply(finding, 'U1');
  assert.equal(r.status, 'drifted');
  assert.equal(net.state['c1:budget'], 140);
});

test('refuses to undo after someone changed the value again', async () => {
  const net = fakeNetwork({ 'c1:budget': 100 });
  const actions = createActions({ adapters: { 'net-a': net.adapter }, ledger: new MemoryLedger() });
  const [finding] = run([row({ cpa: 15 })]).findings;
  const { entry } = await actions.apply(finding, 'U1');
  net.state['c1:budget'] = 60;
  const r = await actions.undo(entry.id, 'U1');
  assert.equal(r.status, 'drifted');
  assert.equal(net.state['c1:budget'], 60);
});
