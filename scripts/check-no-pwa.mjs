// §10 "No-install guarantee": fail CI if the build ships PWA/install artifacts.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const dist = 'dist';
const banned = [/manifest\.webmanifest/i, /apple-mobile-web-app-capable/i, /serviceWorker\.register/];
const bannedFiles = [/^sw\.js$/, /^service-worker\.js$/, /^manifest\.(webmanifest|json)$/, /^workbox-/];
const problems = [];

function walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) { walk(path); continue; }
    if (bannedFiles.some((re) => re.test(name))) problems.push(`banned file: ${path}`);
    if (/\.(html|js)$/.test(name)) {
      const text = readFileSync(path, 'utf8');
      for (const re of banned) if (re.test(text)) problems.push(`${re} found in ${path}`);
    }
  }
}

walk(dist);
if (problems.length) {
  console.error('No-install check failed:\n' + problems.join('\n'));
  process.exit(1);
}
console.log('No-install check passed: no service worker, no manifest.');
