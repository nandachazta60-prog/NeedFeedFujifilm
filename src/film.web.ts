import type { FilmJob } from './film.types';

let session: Promise<{ ort: any; model: any }> | null = null;
/** Mesin model (15 MB) baru diunduh saat template dipakai. */
const load = () => (session ??= (async () => {
  const w = window as any;
  if (!w.ort) await new Promise<void>((resolve, reject) => {
    const el = document.createElement('script');
    el.type = 'module';
    el.src = 'ort-load.js';
    el.onerror = () => reject(new Error('Pemotong objek gagal dimuat. Periksa internet lalu coba lagi.'));
    window.addEventListener('ort-siap', () => resolve(), { once: true });
    document.head.append(el);
  });
  const { ort } = w;
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmPaths = { wasm: new URL('ort.wasm', document.baseURI).href };
  return { ort, model: await ort.InferenceSession.create(new URL('u2netp.onnx', document.baseURI).href, { executionProviders: ['wasm'] }) };
})().catch((e) => { session = null; throw e; }));

export async function segment(rgba: Uint8Array): Promise<Uint8Array> {
  const { ort, model } = await load();
  const n = rgba.length / 4;
  let top = 1;
  for (let i = 0; i < rgba.length; i++) if (i % 4 < 3 && rgba[i] > top) top = rgba[i];
  const x = new Float32Array(n * 3);
  [[0.485, 0.229], [0.456, 0.224], [0.406, 0.225]].forEach(([mean, std], c) => { for (let i = 0; i < n; i++) x[c * n + i] = (rgba[i * 4 + c] / top - mean) / std; });
  const out = await model.run({ [model.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, Math.sqrt(n), Math.sqrt(n)]) });
  const d: Float32Array = out[model.outputNames[0]].data;
  let lo = Infinity, hi = -Infinity;
  for (const v of d) { if (v < lo) lo = v; if (v > hi) hi = v; }
  return Uint8Array.from(d, (v) => ((v - lo) / Math.max(hi - lo, 1e-6)) * 255);
}

let stop: (() => void) | null = null;
export const cancelFilm = () => stop?.();

/** Browser merekam sambil memutar, jadi lamanya sama dengan durasi video. */
export async function exportFilm(job: FilmJob, onProgress: (v: number) => void) {
  const types = ['video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1', 'video/webm;codecs=vp9', 'video/webm'];
  const mime = typeof MediaRecorder === 'undefined' ? undefined : types.find((t) => MediaRecorder.isTypeSupported(t));
  if (!mime) throw new Error('Browser ini tidak bisa membuat video. Pakai aplikasi Android.');
  const canvas = document.createElement('canvas');
  canvas.width = job.width;
  canvas.height = job.height;
  const gl = canvas.getContext('webgl', { preserveDrawingBuffer: true, alpha: false });
  if (!gl) throw new Error('Browser ini tidak mendukung WebGL');
  try {
    const program = gl.createProgram()!;
    for (const [type, text] of [[gl.VERTEX_SHADER, job.vertex], [gl.FRAGMENT_SHADER, job.fragment]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, text);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`Gambar gagal disiapkan: ${gl.getShaderInfoLog(s)}`);
      gl.attachShader(program, s);
    }
    gl.linkProgram(program);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(program, 'at');
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    const u = (name: string) => gl.getUniformLocation(program, name);
    ['photo', 'mask', 'far'].forEach((name, i) => gl.uniform1i(u(name), i));
    gl.uniform3fv(u('cream'), job.colors.slice(0, 3));
    gl.uniform3fv(u('flat_'), job.colors.slice(3, 6));
    gl.uniform2f(u('size'), job.width, job.height);
    gl.uniform2f(u('grid'), job.grid[0], job.grid[1]);
    const texture = (filter: number) => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    };
    const loaded: (WebGLTexture | null)[][] = [];
    for (const s of job.shots) {
      const img = new Image();
      img.src = `data:image/jpeg;base64,${s.photo()}`;
      await img.decode();
      const photo = texture(gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      const mask = texture(gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, job.grid[0], job.grid[1], 0, gl.RGBA, gl.UNSIGNED_BYTE, s.mask);
      const far = texture(gl.NEAREST);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, job.grid[0], job.grid[1], 0, gl.RGBA, gl.UNSIGNED_BYTE, s.far);
      loaded.push([photo, mask, far]);
      onProgress((loaded.length / job.shots.length) * 0.3);
      await new Promise((r) => setTimeout(r, 0));
    }
    const count = job.frames.length / 12;
    const draw = (i: number) => {
      const f = job.frames.subarray(i * 12, i * 12 + 12);
      loaded[f[0]].forEach((t, k) => { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, t); });
      [0, 1, 2].forEach((k) => gl.uniform4fv(u(`u${k}`), f.subarray(k * 4, k * 4 + 4)));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    draw(0);
    const recorder = new MediaRecorder(canvas.captureStream(job.fps), { mimeType: mime, videoBitsPerSecond: 12_000_000 });
    const parts: Blob[] = [];
    recorder.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    const finished = new Promise<void>((r) => { recorder.onstop = () => r(); });
    let cancelled = false;
    stop = () => { cancelled = true; };
    recorder.start(1000);
    const begin = performance.now();
    await new Promise<void>((resolve) => {
      const tick = () => {
        const i = Math.floor(((performance.now() - begin) / 1000) * job.fps);
        if (cancelled || i >= count) return resolve();
        draw(i);
        onProgress(0.3 + (0.7 * i) / count);
        requestAnimationFrame(tick);
      };
      tick();
    });
    recorder.stop();
    await finished;
    if (cancelled) throw new Error('Dibatalkan');
    const type = mime.split(';')[0];
    return { uri: URL.createObjectURL(new Blob(parts, { type })), mime: type };
  } finally {
    stop = null;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
