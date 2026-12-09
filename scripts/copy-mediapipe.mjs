// Copies the MediaPipe wasm runtime from node_modules into public/ so the app can load it
// from our own server instead of a CDN. Runs automatically after `npm install` and before dev/build.
// The face model (public/mediapipe/face_landmarker.task) is committed to the repo.
import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = resolve(root, 'node_modules/@mediapipe/tasks-vision/wasm');
const dest = resolve(root, 'public/mediapipe/wasm');

if (!existsSync(src)) {
  console.warn('[copy-mediapipe] @mediapipe/tasks-vision not installed yet, skipping');
  process.exit(0);
}
mkdirSync(dest, { recursive: true });
cpSync(src, dest, { recursive: true });
console.log('[copy-mediapipe] wasm copied to public/mediapipe/wasm');

// Speech-to-text runtime (ONNX Runtime, used by transformers.js for voice notes): same idea, no CDN.
const ortSrc = resolve(root, 'node_modules/@huggingface/transformers/dist');
const ortDest = resolve(root, 'public/ort');
if (existsSync(ortSrc)) {
  mkdirSync(ortDest, { recursive: true });
  for (const f of ['ort-wasm-simd-threaded.jsep.mjs', 'ort-wasm-simd-threaded.jsep.wasm']) {
    if (existsSync(resolve(ortSrc, f))) cpSync(resolve(ortSrc, f), resolve(ortDest, f));
  }
  console.log('[copy-mediapipe] speech runtime copied to public/ort');
}
