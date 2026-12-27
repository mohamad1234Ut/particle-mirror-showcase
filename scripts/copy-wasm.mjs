// Copies the MediaPipe tasks-vision WASM bundle from node_modules into
// public/wasm so the app can serve it locally and run 100% offline.
// Runs automatically via the "postinstall" and "predev" npm scripts.

import { cp, mkdir, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const src = join(root, 'node_modules', '@mediapipe', 'tasks-vision', 'wasm');
const dest = join(root, 'public', 'wasm');

if (!existsSync(src)) {
  console.warn('[copy-wasm] MediaPipe wasm source not found, skipping:', src);
  console.warn('[copy-wasm] Run "npm install @mediapipe/tasks-vision" and try again.');
  process.exit(0);
}

await rm(dest, { recursive: true, force: true });
await mkdir(dest, { recursive: true });
await cp(src, dest, { recursive: true });

console.log('[copy-wasm] Synced MediaPipe WASM files -> public/wasm');
