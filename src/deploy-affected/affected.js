'use strict';

/**
 * Decide which cloud functions a merge actually changed, so CI deploys those
 * and nothing else.
 *
 * Inputs:
 *   functions:    { functionName: absolute path of the file that defines it }
 *   changedFiles: absolute paths from `git diff --name-only <prev>..<head>`
 *
 * A function is affected when its file, or anything that file requires
 * (followed recursively through relative requires), changed. Changes to files
 * that shape every deploy (package.json, lockfile, the entry point) mean ALL.
 */

const fs = require('fs');
const path = require('path');

const REQUIRE_RE = /require\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*\)/g;
const EXTENSIONS = ['', '.js', '.cjs', '.json', '/index.js'];

function resolveLocal(fromFile, spec) {
  const base = path.resolve(path.dirname(fromFile), spec);
  for (const ext of EXTENSIONS) {
    const candidate = base + ext;
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
  }
  return null;
}

function localRequires(file) {
  if (!file.endsWith('.js') && !file.endsWith('.cjs')) return [];
  const src = fs.readFileSync(file, 'utf8');
  const out = [];
  for (const m of src.matchAll(REQUIRE_RE)) {
    const resolved = resolveLocal(file, m[1]);
    if (resolved) out.push(resolved);
  }
  return out;
}

/** Every local file reachable from `entry`, including itself. */
function dependencyClosure(entry, cache = new Map()) {
  const seen = new Set();
  const stack = [entry];
  while (stack.length) {
    const file = stack.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    if (!cache.has(file)) cache.set(file, localRequires(file));
    stack.push(...cache.get(file));
  }
  return seen;
}

function decide({ functions, changedFiles, globalFiles = [] }) {
  const changed = new Set(changedFiles.map((f) => path.resolve(f)));
  const globalHit = globalFiles.map((f) => path.resolve(f)).find((f) => changed.has(f));
  if (globalHit) {
    return { all: true, names: Object.keys(functions).sort(), reasons: { '*': `${path.basename(globalHit)} changed` } };
  }

  const cache = new Map();
  const names = [];
  const reasons = {};
  for (const [name, entry] of Object.entries(functions)) {
    const hit = [...dependencyClosure(path.resolve(entry), cache)].find((f) => changed.has(f));
    if (hit) {
      names.push(name);
      reasons[name] = hit === path.resolve(entry) ? 'own file changed' : `depends on ${path.basename(hit)}`;
    }
  }
  return { all: false, names: names.sort(), reasons };
}

module.exports = { decide, dependencyClosure };
