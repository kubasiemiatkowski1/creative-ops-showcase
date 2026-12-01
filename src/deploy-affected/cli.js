#!/usr/bin/env node
'use strict';

/**
 * CI entry: node src/deploy-affected/cli.js --root functions --base <sha> [--out affected.txt]
 *
 * Expects <root>/functions.json mapping each deployed function name to the
 * file that defines it (generated at build time, or kept by hand).
 * Prints the decision with a reason per function, so the deploy log says
 * what shipped and why. Writes a comma-separated list (or ALL) to --out.
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { decide } = require('./affected');

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : fallback;
}

function main() {
  const root = path.resolve(arg('root', 'functions'));
  const base = arg('base', 'HEAD~1');
  const out = arg('out');

  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'functions.json'), 'utf8'));
  const functions = Object.fromEntries(
    Object.entries(manifest).map(([name, file]) => [name, path.join(root, file)]),
  );
  const repoTop = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
  const changedFiles = execFileSync('git', ['diff', '--name-only', `${base}..HEAD`], { encoding: 'utf8' })
    .split('\n')
    .filter(Boolean)
    .map((f) => path.join(repoTop, f));

  const result = decide({
    functions,
    changedFiles,
    globalFiles: ['package.json', 'package-lock.json', 'index.js'].map((f) => path.join(root, f)),
  });

  for (const [name, why] of Object.entries(result.reasons)) console.log(`${name}: ${why}`);
  if (!result.names.length) console.log('No functions changed.');
  const line = result.all ? 'ALL' : result.names.join(',');
  if (out) fs.writeFileSync(out, line);
  else console.log(line);
}

main();
