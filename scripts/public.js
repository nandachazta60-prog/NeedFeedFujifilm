// Berkas besar untuk versi web disalin dari paketnya, jadi tidak perlu ikut disimpan dua kali di repo.
const { copyFileSync, mkdirSync } = require('fs');
mkdirSync('public', { recursive: true });
for (const [from, to] of [
  ['node_modules/canvaskit-wasm/bin/full/canvaskit.wasm', 'canvaskit.wasm'],
  ['node_modules/onnxruntime-web/dist/ort.wasm.bundle.min.mjs', 'ort.js'],
  ['node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm', 'ort.wasm'],
  ['modules/selaras-video/android/src/main/assets/u2netp.onnx', 'u2netp.onnx'],
]) copyFileSync(from, `public/${to}`);
