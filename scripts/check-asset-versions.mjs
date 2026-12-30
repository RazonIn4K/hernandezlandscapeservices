#!/usr/bin/env node
// The service worker serves CSS and JS cache-first by full address, so a file
// that changes under its old "?v=" keeps returning visitors on the old copy.
// scripts/asset-versions.json records each versioned file's content and version.
//   node scripts/check-asset-versions.mjs           (test:ci: fails on a missed bump)
//   node scripts/check-asset-versions.mjs --write   (record the files after a bump)
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LOCK = path.join(ROOT, 'scripts/asset-versions.json');
const files = execFileSync('git', ['ls-files', '*.html', '*.js', '*.mjs', ':!tests', ':!docs'], { cwd: ROOT, encoding: 'utf8' }).trim().split('\n');
const versions = new Map();
for (const file of files) {
  const text = fs.readFileSync(path.join(ROOT, file), 'utf8');
  for (const [, ref, version] of text.matchAll(/(?<=[("'`])([\w./${}-]+\.(?:css|js))\?v=(\w+)/g)) {
    // A page may write the address from the root, relative to itself, or as an import.
    const asset = ref.includes('assets/') ? ref.slice(ref.indexOf('assets/')) : path.posix.join(path.posix.dirname(file), ref);
    if (!versions.has(asset)) versions.set(asset, new Map());
    versions.get(asset).set(version, file);
  }
}

const lock = fs.existsSync(LOCK) ? JSON.parse(fs.readFileSync(LOCK, 'utf8')) : {};
const next = {};
const problems = [];
for (const asset of [...versions.keys()].sort()) {
  const used = versions.get(asset);
  if (used.size > 1) {
    problems.push(`${asset} is asked for under ${used.size} versions: ${[...used].map(([v, file]) => `${v} (${file})`).join(', ')}`);
    continue;
  }
  const [version] = used.keys();
  const hash = createHash('sha256').update(fs.readFileSync(path.join(ROOT, asset))).digest('hex').slice(0, 16);
  next[asset] = { version, hash };
  if (lock[asset] && lock[asset].hash !== hash && lock[asset].version === version) {
    problems.push(`${asset} changed but is still ?v=${version}. Give it a new version everywhere, then run with --write.`);
  }
}
if (!problems.length && process.argv.includes('--write')) {
  fs.writeFileSync(LOCK, `${JSON.stringify(next, null, 2)}\n`);
} else if (!problems.length && JSON.stringify(lock) !== JSON.stringify(next)) {
  problems.push('scripts/asset-versions.json is out of date. Run: node scripts/check-asset-versions.mjs --write');
}
if (problems.length) {
  console.error(problems.map((problem) => `asset versions: ${problem}`).join('\n'));
  process.exit(1);
}
console.log(`asset versions: ${Object.keys(next).length} files, each with one current version.`);
