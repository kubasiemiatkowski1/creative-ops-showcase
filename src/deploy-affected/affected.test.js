'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { decide } = require('./affected');

const F = (p) => path.join(__dirname, 'fixture', p);
const functions = {
  alphaReport: F('tools/alpha/index.js'),
  betaJob: F('tools/beta/index.js'),
};
const globalFiles = [F('package.json')];

test('a shared helper change deploys only the functions that require it', () => {
  const r = decide({ functions, changedFiles: [F('shared/format.js')], globalFiles });
  assert.deepEqual(r.names, ['alphaReport']);
  assert.equal(r.reasons.alphaReport, 'depends on format.js');
});

test('follows requires inside a tool folder', () => {
  const r = decide({ functions, changedFiles: [F('tools/beta/helpers.js')], globalFiles });
  assert.deepEqual(r.names, ['betaJob']);
});

test('a file nobody requires deploys nothing', () => {
  const r = decide({ functions, changedFiles: [F('shared/unused.js'), F('README.md')], globalFiles });
  assert.deepEqual(r.names, []);
});

test('a global file change deploys everything', () => {
  const r = decide({ functions, changedFiles: [F('package.json')], globalFiles });
  assert.equal(r.all, true);
  assert.deepEqual(r.names, ['alphaReport', 'betaJob']);
});
