// Downloads the speech-to-text model (Whisper tiny, English, int8, about 44 MB) into public/models/
// so voice notes work with no internet (for example at the venue). Run once: npm run fetch-models
// Without this, the app downloads the same files from Hugging Face the first time someone records a
// voice note, and the browser keeps them. Audio is never uploaded either way: only the model comes down.
import { mkdirSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const MODEL = 'onnx-community/whisper-tiny.en';
const FILES = [
  'config.json', 'generation_config.json', 'preprocessor_config.json', 'tokenizer.json', 'tokenizer_config.json',
  'special_tokens_map.json', 'added_tokens.json', 'vocab.json', 'merges.txt', 'normalizer.json',
  'onnx/encoder_model_quantized.onnx', 'onnx/decoder_model_merged_quantized.onnx',
];
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dest = resolve(root, 'public/models', MODEL);

for (const f of FILES) {
  const out = resolve(dest, f);
  if (existsSync(out) && statSync(out).size > 0) { console.log(`have ${f}`); continue; }
  const res = await fetch(`https://huggingface.co/${MODEL}/resolve/main/${f}`);
  if (!res.ok) { console.warn(`skip ${f} (${res.status})`); continue; }
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, Buffer.from(await res.arrayBuffer()));
  console.log(`got  ${f} (${(statSync(out).size / 1e6).toFixed(1)} MB)`);
}
console.log(`Done. Voice notes now load from public/models/${MODEL}`);
