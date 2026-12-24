import { AlphaType, ClipOp, ColorType, FilterMode, ImageFormat, MipmapMode, Skia, TileMode, type SkCanvas, type SkImage } from '@shopify/react-native-skia';
import { makeSurface } from './render';

/**
 * Template Street Film. Tiap foto menyusut menjadi gumpalan di sekitar objeknya, berubah jadi siluet, mengecil jadi titik,
 * lalu tumbuh menjadi siluet foto berikutnya. Ukuran dan waktu diikuti dari skill street-film-edit.
 */
export const W = 1080; // semua jarak dihitung pada kanvas selebar ini
export const RATIOS = [
  { id: '9:16', name: 'Reels 9:16', ratio: 9 / 16 }, { id: '4:5', name: '4:5', ratio: 4 / 5 }, { id: '3:4', name: '3:4', ratio: 3 / 4 },
  { id: '1:1', name: '1:1', ratio: 1 }, { id: '3:2', name: '3:2', ratio: 3 / 2 },
] as const;
export type RatioId = (typeof RATIOS)[number]['id'];
export const heightOf = (r: RatioId) => Math.round(W / RATIOS.find((x) => x.id === r)!.ratio / 2) * 2;
export const COLORS = [
  { id: 'hijau', name: 'Hijau', hex: '#128549' }, { id: 'bata', name: 'Bata', hex: '#C2633E' }, { id: 'biru', name: 'Biru laut', hex: '#2F4A7A' },
];
export const CREAM = '#EEEAE0';
export const N = 320; // sisi masukan model pemotong objek
const EDGE = Math.round(W * 0.014);
const CELL = 3; // satu sel data bentuk = 3 piksel kanvas
const FAR = 2400; // jarak terjauh yang bisa dicatat
const DOT = 0.0045 * W;
const AMP = 0.045 * W;
export const STEP = 12; // angka per bingkai
const FPS = 30;
const HOLD = 28;
const TRANS = 42;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

// ---------- objek utama
export type Mask = Float32Array; // N x N menutupi seluruh foto, 0..1

/** Piksel RGBA N x N dari sebagian foto (kotak dalam 0..1) sebagai masukan model. */
export function modelInput(img: SkImage, [x, y, w, h]: number[]): Uint8Array {
  const surface = makeSurface(N, N)!;
  surface.getCanvas().drawImageRectOptions(
    img, Skia.XYWHRect(x * img.width(), y * img.height(), w * img.width(), h * img.height()), Skia.XYWHRect(0, 0, N, N), FilterMode.Linear, MipmapMode.Linear,
  );
  surface.flush();
  return pixels(surface.makeImageSnapshot(), N, N);
}
function pixels(img: SkImage, w: number, h: number): Uint8Array {
  const px = img.readPixels(0, 0, { width: w, height: h, colorType: ColorType.RGBA_8888, alphaType: AlphaType.Unpremul });
  if (!px) throw new Error('Foto tidak bisa dibaca');
  return px as Uint8Array;
}

type Segment = (rgba: Uint8Array) => Promise<Uint8Array>;
const share = (m: ArrayLike<number>) => { let n = 0; for (let i = 0; i < m.length; i++) if (m[i] > 0.5) n++; return n / m.length; };

async function inBox(img: SkImage, box: number[], segment: Segment): Promise<{ part: Mask; full: Mask }> {
  const part = Float32Array.from(await segment(modelInput(img, box)), (v) => v / 255);
  if (box[2] === 1 && box[3] === 1) return { part, full: part };
  const full = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = ((x + 0.5) / N - box[0]) / box[2];
    const v = ((y + 0.5) / N - box[1]) / box[3];
    if (u >= 0 && u < 1 && v >= 0 && v < 1) full[y * N + x] = part[Math.floor(v * N) * N + Math.floor(u * N)];
  }
  return { part, full };
}

/** Cari objek utama. Bila hampir tidak ada, ulangi pada potongan 60% supaya objek kecil terlihat lebih besar. */
export async function findSubject(img: SkImage, segment: Segment): Promise<Mask> {
  let mask = (await inBox(img, [0, 0, 1, 1], segment)).full;
  const first = share(mask);
  if (first < 0.015) {
    let best = 0;
    for (const x of [0, 0.2, 0.4]) for (const y of [0, 0.2, 0.4]) {
      const { part, full } = await inBox(img, [x, y, 0.6, 0.6], segment);
      const cover = share(part);
      if (cover > best && share(full) > first) { best = cover; mask = full; }
    }
  }
  return clean(mask);
}
/** Cari objek di sekitar titik yang ditunjuk pengguna (0..1). */
export async function subjectAt(img: SkImage, x: number, y: number, segment: Segment): Promise<Mask> {
  const size = 0.5;
  const { full } = await inBox(img, [clamp(x - size / 2, 0, 1 - size), clamp(y - size / 2, 0, 1 - size), size, size], segment);
  return clean(full, Math.floor(y * N) * N + Math.floor(x * N));
}

/** Buang remah dan bagian yang melayang di atas atau bawah objek. Bila tidak ada objek, pakai oval di tengah. */
function clean(a: Mask, seed = -1): Mask {
  const label = new Int32Array(N * N);
  const parts: { area: number; top: number; bottom: number }[] = [];
  const queue = new Int32Array(N * N);
  for (let i = 0; i < a.length; i++) {
    if (a[i] <= 0.5 || label[i]) continue;
    const id = parts.length + 1;
    const part = { area: 0, top: N, bottom: 0 };
    let tail = 1;
    queue[0] = i; label[i] = id;
    for (let head = 0; head < tail; head++) {
      const at = queue[head];
      const x = at % N;
      const y = (at - x) / N;
      part.area++; part.top = Math.min(part.top, y); part.bottom = Math.max(part.bottom, y + 1);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
        const k = ny * N + nx;
        if (a[k] > 0.5 && !label[k]) { label[k] = id; queue[tail++] = k; }
      }
    }
    parts.push(part);
  }
  const biggest = parts.reduce((m, q) => (q.area > m.area ? q : m), { area: 0, top: 0, bottom: 0 });
  if (biggest.area < 40) {
    return Float32Array.from(a, (_, i) => ((((i % N) - N / 2) / (N * 0.3)) ** 2 + ((Math.floor(i / N) - N / 2) / (N * 0.4)) ** 2 < 1 ? 1 : 0));
  }
  // Objek yang ditunjuk langsung selalu menang atas bagian yang lebih besar.
  const main = (seed >= 0 && label[seed] && parts[label[seed] - 1].area >= 40) ? parts[label[seed] - 1] : biggest;
  const keep = parts.map((q) => {
    if (q === main) return true;
    if (main !== biggest) return false;
    const size = q.area / biggest.area;
    const overlap = Math.max(0, Math.min(main.bottom, q.bottom) - Math.max(main.top, q.top)) / Math.max(1, Math.min(q.bottom - q.top, main.bottom - main.top));
    return size >= 0.6 || (size >= 0.12 && overlap >= 0.35);
  });
  const near = new Uint8Array(N * N);
  for (let i = 0; i < a.length; i++) {
    if (!label[i] || !keep[label[i] - 1]) continue;
    const x = i % N;
    const y = (i - x) / N;
    for (let ny = Math.max(0, y - 2); ny <= Math.min(N - 1, y + 2); ny++) for (let nx = Math.max(0, x - 2); nx <= Math.min(N - 1, x + 2); nx++) near[ny * N + nx] = 1;
  }
  return a.map((v, i) => (near[i] ? v : 0));
}

function boxOf(m: ArrayLike<number>, w: number, h: number) {
  let total = 0, sx = 0, sy = 0, x0 = w, x1 = 0, y0 = h, y1 = 0;
  for (let i = 0; i < w * h; i++) {
    const v = m[i];
    if (v <= 0) continue;
    const x = i % w;
    const y = (i - x) / w;
    total += v; sx += x * v; sy += y * v;
    if (v > 0.5) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  }
  if (total < 1 || x1 < x0) return { cx: w / 2, cy: h / 2, w: w * 0.3, h: h * 0.3, top: 0 };
  return { cx: sx / total + 0.5, cy: sy / total + 0.5, w: x1 - x0, h: y1 - y0, top: y0 };
}

// ---------- bentuk di atas kanvas
export type Shape = {
  H: number; scale: number; x: number; y: number; // letak foto: piksel foto = (kanvas - EDGE + x) / scale
  gw: number; gh: number; mask: Uint8Array; far: Uint8Array; // tekstur RGBA
  cx: number; cy: number; size: number; reach: number;
};

/** Potong foto supaya memenuhi kanvas, dengan objek dan kepalanya tetap masuk. */
function crop(img: SkImage, m: Mask, H: number) {
  const iw = W - 2 * EDGE;
  const ih = H - 2 * EDGE;
  const w = img.width();
  const h = img.height();
  const scale = Math.max(iw / w, ih / h);
  const b = boxOf(m, N, N);
  const cropH = ih / scale / h;
  const fy = Math.min(b.cy / N, Math.max(b.top / N - 0.08 * cropH, 0) + cropH / 2);
  return { scale, x: clamp((b.cx / N) * w * scale - iw / 2, 0, w * scale - iw), y: clamp(fy * h * scale - ih / 2, 0, h * scale - ih) };
}

/** Jarak tiap sel ke objek terdekat (transformasi jarak Euclid, dua lintasan). */
function distance(inside: Uint8Array, w: number, h: number): Float32Array {
  const INF = 1e12;
  const out = new Float32Array(w * h);
  const n = Math.max(w, h);
  const f = new Float64Array(n), d = new Float64Array(n), z = new Float64Array(n + 1), v = new Int32Array(n);
  const grid = Float64Array.from(inside, (q) => (q ? 0 : INF));
  const line = (len: number) => {
    let k = 0;
    v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
    for (let q = 1; q < len; q++) {
      let s = 0;
      do { const p = v[k]; s = (f[q] + q * q - f[p] - p * p) / (2 * q - 2 * p); } while (s <= z[k] && --k >= 0);
      k++; v[k] = q; z[k] = s; z[k + 1] = Infinity;
    }
    k = 0;
    for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) ** 2 + f[v[k]]; }
  };
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = grid[y * w + x]; line(h); for (let y = 0; y < h; y++) grid[y * w + x] = d[y]; }
  for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) f[x] = grid[y * w + x]; line(w); for (let x = 0; x < w; x++) out[y * w + x] = Math.sqrt(d[x]); }
  return out;
}

/** Kabur mendekati Gauss: tiga kali rata-rata kotak. */
function blur(src: Float32Array, w: number, h: number, sigma: number): Float32Array {
  const r = Math.max(1, Math.round(sigma));
  let a = src;
  for (let pass = 0; pass < 6; pass++) {
    const across = pass % 2 === 0;
    const [len, lines, step, jump] = across ? [w, h, 1, w] : [h, w, w, 1];
    const b = new Float32Array(w * h);
    for (let l = 0; l < lines; l++) {
      const o = l * jump;
      let sum = 0;
      for (let i = 0; i <= r && i < len; i++) sum += a[o + i * step];
      for (let i = 0; i < len; i++) {
        b[o + i * step] = sum / (2 * r + 1);
        if (i + r + 1 < len) sum += a[o + (i + r + 1) * step];
        if (i - r >= 0) sum -= a[o + (i - r) * step];
      }
    }
    a = b;
  }
  return a;
}

export function shapeOf(img: SkImage, m: Mask, H: number): Shape {
  const at = crop(img, m, H);
  const gw = W / CELL;
  const gh = Math.ceil(H / CELL);
  const soft = new Float32Array(gw * gh);
  const inside = new Uint8Array(gw * gh);
  const kx = N / (img.width() * at.scale);
  const ky = N / (img.height() * at.scale);
  let any = 0;
  for (let y = 0; y < gh; y++) {
    const py = (y + 0.5) * CELL;
    if (py < EDGE || py > H - EDGE) continue;
    const sy = clamp((py - EDGE + at.y) * ky - 0.5, 0, N - 1.001);
    const y0 = Math.floor(sy);
    for (let x = 0; x < gw; x++) {
      const px = (x + 0.5) * CELL;
      if (px < EDGE || px > W - EDGE) continue;
      const sx = clamp((px - EDGE + at.x) * kx - 0.5, 0, N - 1.001);
      const x0 = Math.floor(sx);
      const fx = sx - x0;
      const fy = sy - y0;
      const o = y0 * N + x0;
      const v = (m[o] * (1 - fx) + m[o + 1] * fx) * (1 - fy) + (m[o + N] * (1 - fx) + m[o + N + 1] * fx) * fy;
      const i = y * gw + x;
      soft[i] = clamp((v - 0.5) * 2 + 0.5, 0, 1);
      if (v > 0.5) { inside[i] = 1; any++; }
    }
  }
  if (!any) inside[Math.floor(gh / 2) * gw + Math.floor(gw / 2)] = 1;
  const b = boxOf(soft, gw, gh);
  const size = Math.max(b.w, b.h, 8);
  const round = blur(soft, gw, gh, 0.1 * size);
  let peak = 0;
  for (const v of round) if (v > peak) peak = v;
  const lift = peak < 0.55 ? 1 / Math.max(peak, 1e-3) : 1;
  const d = distance(inside, gw, gh);
  const mask = new Uint8Array(gw * gh * 4);
  const far = new Uint8Array(gw * gh * 4);
  let reach = 0;
  for (let i = 0; i < d.length; i++) {
    const v = Math.min(65535, Math.round((d[i] * CELL * 65535) / FAR));
    if (d[i] > reach) reach = d[i];
    mask.set([Math.round(soft[i] * 255), Math.round(clamp(round[i] * lift, 0, 1) * 255), 0, 255], i * 4);
    far.set([v >> 8, v & 255, 0, 255], i * 4);
  }
  return { H, ...at, gw, gh, mask, far, cx: b.cx * CELL, cy: b.cy * CELL, size: size * CELL, reach: reach * CELL + AMP * 1.1 + 3 };
}

// ---------- warna
const HASH = `
float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}`;

const gradeEffect = Skia.RuntimeEffect.Make(`
uniform shader image;
uniform vec4 light; uniform vec3 tone; uniform float seed; uniform float zoom;
${HASH}
const vec3 LUM = vec3(0.299, 0.587, 0.114);
vec3 toLinear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c)); }
vec3 toGamma(vec3 c) { c = max(c, vec3(0.0)); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }
vec3 bend(vec3 t) { return mix(7.787 * t + 16.0 / 116.0, pow(max(t, vec3(1e-6)), vec3(1.0 / 3.0)), step(vec3(0.008856), t)); }
vec3 unbend(vec3 f) { return mix((f - 16.0 / 116.0) / 7.787, f * f * f, step(vec3(0.2068966), f)); }
half4 main(vec2 p) {
  vec3 l = toLinear(image.eval(p).rgb);
  vec3 f = bend(vec3(dot(l, vec3(0.412453, 0.357580, 0.180423)) / 0.950456, dot(l, vec3(0.212671, 0.715160, 0.072169)), dot(l, vec3(0.019334, 0.119193, 0.950227)) / 1.088754));
  float L = 116.0 * f.y - 16.0;
  vec2 ab = vec2(500.0 * (f.x - f.y), 200.0 * (f.y - f.z));
  L = (L - light.x) * light.y + light.z;
  L = 100.0 * pow(clamp(L / 100.0, 0.0, 1.0), light.w);
  ab = (ab + tone.xy) * tone.z;
  float fy = (L + 16.0) / 116.0;
  vec3 xyz = unbend(vec3(fy + ab.x / 500.0, fy, fy - ab.y / 200.0)) * vec3(0.950456, 1.0, 1.088754);
  vec3 c = clamp(toGamma(vec3(dot(xyz, vec3(3.240479, -1.537150, -0.498535)), dot(xyz, vec3(-0.969256, 1.875991, 0.041556)), dot(xyz, vec3(0.055648, -0.204043, 1.057311)))), 0.0, 1.0);
  float y = dot(c, LUM);
  float k = y + 0.24 * sin((y - 0.5) * 3.14159265) * y * (1.0 - y);
  c = clamp(c * (y > 0.0001 ? (0.03 + k * 0.92) / y : 1.0), 0.0, 1.0);
  y = dot(c, LUM);
  c = y + (c - y) * 0.86;
  c += (1.0 - y) * (1.0 - y) * vec3(-0.010, 0.004, 0.004) + y * y * vec3(0.010, 0.005, -0.006);
  vec2 g = p * zoom;
  c += (noise(g * 0.9 + seed * 17.0) * 0.6 + noise(g * 0.47 + seed * 29.0) * 0.4 - 0.5) * 0.045;
  return half4(half3(clamp(c, 0.0, 1.0)), 1.0);
}`)!;

/** Angka penyama warna: titik hitam dan putih, terang rata-rata, warna dasar, dan kepekatan ditarik ke acuan. */
export type Tone = { light: number[]; tone: number[] };
export function toneOf(img: SkImage, u = 0.7): Tone {
  const k = Math.min(1, 200 / Math.max(img.width(), img.height()));
  const w = Math.max(1, Math.round(img.width() * k));
  const h = Math.max(1, Math.round(img.height() * k));
  const surface = makeSurface(w, h)!;
  surface.getCanvas().drawImageRectOptions(img, Skia.XYWHRect(0, 0, img.width(), img.height()), Skia.XYWHRect(0, 0, w, h), FilterMode.Linear, MipmapMode.Linear);
  surface.flush();
  const px = pixels(surface.makeImageSnapshot(), w, h);
  const n = w * h;
  const L = new Float32Array(n), A = new Float32Array(n), B = new Float32Array(n);
  const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  for (let i = 0; i < n; i++) {
    const r = lin(px[i * 4] / 255), g = lin(px[i * 4 + 1] / 255), b = lin(px[i * 4 + 2] / 255);
    const x = f((0.412453 * r + 0.35758 * g + 0.180423 * b) / 0.950456), y = f(0.212671 * r + 0.71516 * g + 0.072169 * b), z = f((0.019334 * r + 0.119193 * g + 0.950227 * b) / 1.088754);
    L[i] = 116 * y - 16; A[i] = 500 * (x - y); B[i] = 200 * (y - z);
  }
  const sorted = Float32Array.from(L).sort();
  const lo = sorted[Math.floor(n * 0.02)], hi = sorted[Math.min(n - 1, Math.floor(n * 0.98))];
  const nlo = lo + (2 - lo) * 0.6 * u, nhi = hi + (91 - hi) * 0.6 * u;
  const stretch = (nhi - nlo) / Math.max(hi - lo, 1);
  let mean = 0, wa = 0, wb = 0, ws = 0, ma = 0, mb = 0;
  for (let i = 0; i < n; i++) {
    mean += (L[i] - lo) * stretch + nlo;
    const q = L[i] > 15 ? clamp(1 - Math.hypot(A[i], B[i]) / 25, 0, 1) : 0;
    ws += q; wa += A[i] * q; wb += B[i] * q; ma += A[i]; mb += B[i];
  }
  const m = clamp(mean / n, 2, 98) / 100;
  const gamma = Math.log(m + (0.45 - m) * 0.6 * u) / Math.log(m);
  const [ca, cb] = ws > 50 ? [wa / ws, wb / ws] : [ma / n, mb / n];
  const da = clamp((1 - ca) * u, -14, 14), db = clamp((0.4 - cb) * u, -14, 14);
  let chroma = 0;
  for (let i = 0; i < n; i++) chroma += Math.hypot(A[i] + da, B[i] + db);
  return { light: [lo, stretch, nlo, gamma], tone: [da, db, clamp((9.3 / Math.max(chroma / n, 1)) ** (0.8 * u), 0.55, 1.25)] };
}

/** Foto yang sudah diwarnai di atas kertas krem, selebar `width` piksel. */
export function bake(img: SkImage, shape: Shape, tone: Tone, seed: number, width: number): SkImage {
  const k = width / W;
  const h = Math.round(shape.H * k);
  const surface = makeSurface(width, h);
  if (!surface) throw new Error('Memori tidak cukup untuk memproses foto');
  const canvas = surface.getCanvas();
  canvas.clear(Skia.Color(CREAM));
  // Kecilkan dulu dengan mipmap supaya detail halus tidak bergerigi.
  const s = shape.scale * k;
  const small = makeSurface(Math.max(1, Math.round(img.width() * s)), Math.max(1, Math.round(img.height() * s)));
  let source = img;
  if (s < 0.75 && small) {
    small.getCanvas().drawImageRectOptions(img, Skia.XYWHRect(0, 0, img.width(), img.height()), Skia.XYWHRect(0, 0, small.width(), small.height()), FilterMode.Linear, MipmapMode.Linear);
    small.flush();
    source = small.makeImageSnapshot().makeNonTextureImage() ?? img;
  }
  const m = Skia.Matrix().translate((EDGE - shape.x) * k, (EDGE - shape.y) * k).scale((s * img.width()) / source.width(), (s * img.height()) / source.height());
  const paint = Skia.Paint();
  paint.setShader(gradeEffect.makeShaderWithChildren([...tone.light, ...tone.tone, seed, 1 / k], [source.makeShaderOptions(TileMode.Clamp, TileMode.Clamp, FilterMode.Linear, MipmapMode.None, m)]));
  canvas.drawRect(Skia.XYWHRect(EDGE * k, EDGE * k, width - 2 * EDGE * k, h - 2 * EDGE * k), paint);
  surface.flush();
  return surface.makeImageSnapshot().makeNonTextureImage()!;
}

// ---------- satu bingkai. Isi shader sama untuk pratinjau (Skia) dan video (OpenGL).
const BODY = `
${HASH}
float wobble(vec2 p, float s) {
  vec2 q = p / size.x * 5.0 + s;
  return ((noise(q) * 2.0 - 1.0) + 0.45 * (noise(q * 2.0 + 31.0) * 2.0 - 1.0)) / 1.45;
}
float cell(vec2 i) {
  vec4 t = floor(FAR_AT((clamp(i, vec2(0.0), grid - 1.0) + 0.5) / grid) * 255.0 + 0.5);
  return (t.r * 256.0 + t.g) / 65535.0 * ${FAR}.0;
}
float distanceTo(vec2 p) {
  vec2 q = p / size * grid - 0.5; vec2 i = floor(q); vec2 f = q - i;
  return mix(mix(cell(i), cell(i + vec2(1.0, 0.0)), f.x), mix(cell(i + vec2(0.0, 1.0)), cell(i + vec2(1.0, 1.0)), f.x), f.y);
}
vec3 street(vec2 p) {
  if (u0.y < 0.5) {
    vec3 photo = PHOTO_AT(p / size).rgb;
    float m = MASK_AT(p / size).r;
    vec2 low = step(vec2(${EDGE}.0), p); vec2 high = step(p, size - ${EDGE}.0);
    float r = u0.z;
    float n = wobble(p, u0.x * 7.3 + 1.0) * cos(u1.y) + wobble(p, u0.x * 7.3 + 53.0) * sin(u1.y);
    float amp = ${AMP.toFixed(2)} * min(1.0, r / (0.22 * size.x));
    float a = clamp(r - distanceTo(p) - amp * n + 0.5, 0.0, 1.0) * low.x * low.y * high.x * high.y * (1.0 - m);
    vec3 around = photo * (1.0 - u0.w * (1.0 - vec3(0.10, 0.22, 0.15)));
    return cream * (1.0 - a - m) + around * a + mix(photo, flat_, u1.x) * m;
  }
  vec2 pos = vec2(u1.w, u2.x);
  float m = 0.0;
  if (u1.z > 0.0) {
    vec2 q = (u2.zw + (p - pos) / u1.z) / size;
    if (q.x > 0.0 && q.y > 0.0 && q.x < 1.0 && q.y < 1.0) {
      vec4 t = MASK_AT(q);
      m = t.r;
      if (u1.z < 0.97) { m = clamp((mix(t.r, t.g, 1.0 - u1.z) - 0.5) * 8.0 + 0.5, 0.0, 1.0); }
    }
  }
  return mix(cream, flat_, max(m, clamp(u2.y - length(p - pos) + 0.5, 0.0, 1.0)));
}`;
const frameEffect = Skia.RuntimeEffect.Make(`
uniform shader photo; uniform shader mask; uniform shader far;
uniform vec4 u0; uniform vec4 u1; uniform vec4 u2; uniform vec3 cream; uniform vec3 flat_; uniform vec2 size; uniform vec2 grid; uniform vec2 pic; uniform float zoom;
vec4 PHOTO_AT(vec2 uv) { return vec4(photo.eval(uv * pic)); }
vec4 MASK_AT(vec2 uv) { return vec4(mask.eval(uv * grid)); }
vec4 FAR_AT(vec2 uv) { return vec4(far.eval(uv * grid)); }
${BODY}
half4 main(vec2 p) { return half4(half3(street(p * zoom)), 1.0); }`)!;
export const VERTEX = `attribute vec2 at; void main() { gl_Position = vec4(at * 2.0 - 1.0, 0.0, 1.0); }`;
export const FRAGMENT = `precision highp float;
uniform sampler2D photo; uniform sampler2D mask; uniform sampler2D far;
uniform vec4 u0; uniform vec4 u1; uniform vec4 u2; uniform vec3 cream; uniform vec3 flat_; uniform vec2 size; uniform vec2 grid;
vec4 PHOTO_AT(vec2 uv) { return texture2D(photo, uv); }
vec4 MASK_AT(vec2 uv) { return texture2D(mask, uv); }
vec4 FAR_AT(vec2 uv) { return texture2D(far, uv); }
${BODY}
void main() { gl_FragColor = vec4(street(vec2(gl_FragCoord.x, size.y - gl_FragCoord.y)), 1.0); }`;

export type Ready = { shape: Shape; photo: SkImage; mask: SkImage; far: SkImage };
const texture = (px: Uint8Array, w: number, h: number) =>
  Skia.Image.MakeImage({ width: w, height: h, alphaType: AlphaType.Opaque, colorType: ColorType.RGBA_8888 }, Skia.Data.fromBytes(px), w * 4)!;
export const ready = (shape: Shape, photo: SkImage): Ready =>
  ({ shape, photo, mask: texture(shape.mask, shape.gw, shape.gh), far: texture(shape.far, shape.gw, shape.gh) });

export function drawFrame(canvas: SkCanvas, r: Ready, u: ArrayLike<number>, color: string, w: number, h: number) {
  const { shape: s, photo } = r;
  const child = (i: SkImage, filter: FilterMode) => i.makeShaderOptions(TileMode.Clamp, TileMode.Clamp, filter, MipmapMode.None);
  const paint = Skia.Paint();
  paint.setShader(frameEffect.makeShaderWithChildren(
    [...Array.from(u), ...rgb(CREAM), ...rgb(color), W, s.H, s.gw, s.gh, photo.width(), photo.height(), W / w],
    [child(photo, FilterMode.Linear), child(r.mask, FilterMode.Linear), child(r.far, FilterMode.Nearest)],
  ));
  canvas.save();
  canvas.clipRect(Skia.XYWHRect(0, 0, w, h), ClipOp.Intersect, true);
  canvas.drawRect(Skia.XYWHRect(0, 0, w, h), paint);
  canvas.restore();
}

// ---------- urutan waktu
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const line = (a: number, b: number, x: number) => clamp((x - a) / (b - a), 0, 1);
const reveal = (shot: number, r: number, dark: number, green: number, turn: number) => [shot, 0, r, dark, green, turn, 0, 0, 0, 0, 0, 0];
const flat = (shot: number, s: Shape, scale: number, x: number, y: number) =>
  [shot, 1, 0, 0, 0, 0, scale, x, y, scale * s.size < 4 * DOT ? DOT : -1, s.cx, s.cy];
export const still = (shot: number) => reveal(shot, 1e5, 0, 0, 0);

function between(a: number, A: Shape, b: number, B: Shape, f: number): number[] {
  const u = f / TRANS;
  const turn = (2 * Math.PI * 0.35 * f) / FPS;
  if (u < 0.3) return reveal(a, A.reach * (1 - smooth(0.02, 0.25, u)), smooth(0.08, 0.25, u), smooth(0.17, 0.3, u), turn);
  if (u < 0.34) return flat(a, A, 1, A.cx, A.cy);
  const k = smooth(0.38, 0.56, u);
  const x = A.cx + (B.cx - A.cx) * k;
  const y = A.cy + (B.cy - A.cy) * k;
  if (u < 0.46) return flat(a, A, 1 - (1 - (2.2 * DOT) / A.size) * line(0.34, 0.46, u) ** 1.5, x, y);
  if (u < 0.54) return flat(a, A, -1, x, y);
  const s = (2.2 * DOT) / B.size;
  if (u < 0.71) return flat(b, B, s + (1 - s) * (1 - (1 - line(0.54, 0.68, u)) ** 1.6), B.cx, B.cy);
  const e = line(0.79, 1, u);
  return reveal(b, B.reach * (0.5 * e ** 1.6 + 0.5 * (1 - (1 - e) ** 1.6)), 1 - smooth(0.79, 0.97, u), 1 - smooth(0.71, 0.84, u), turn);
}

/** Semua bingkai video, berputar: foto terakhir kembali ke foto pertama. */
export function timeline(shapes: Shape[]): Float32Array {
  const out: number[][] = [];
  const first = Math.round(HOLD * 0.7);
  for (let i = 0; i < first; i++) out.push(still(0));
  if (shapes.length > 1) shapes.forEach((A, a) => {
    const b = (a + 1) % shapes.length;
    for (let f = 1; f <= TRANS; f++) out.push(between(a, A, b, shapes[b], f));
    for (let i = 0; i < (b === 0 ? HOLD - first : HOLD); i++) out.push(still(b));
  });
  return Float32Array.from(out.flat());
}
export const secondsFor = (photos: number) => (photos * (HOLD + TRANS)) / FPS;
/** Bingkai tempat foto ke-i sedang diam, untuk melompat ke sana di pratinjau. */
export const holdAt = (i: number) => (i === 0 ? 0 : i * (HOLD + TRANS) - Math.round(HOLD * 0.3) + 4);

// ---------- hasil foto
export const STILLS = [{ id: 'krem', name: 'Bingkai krem' }, { id: 'siluet', name: 'Siluet' }, { id: 'warna', name: 'Objek berwarna' }, { id: 'gumpalan', name: 'Gumpalan' }] as const;
export type StillId = (typeof STILLS)[number]['id'];
export function stillFrame(id: StillId, s: Shape): number[] {
  if (id === 'siluet') return flat(0, s, 1, s.cx, s.cy);
  if (id === 'warna') return reveal(0, -1e4, 0, 0.5, 0);
  if (id === 'gumpalan') return reveal(0, 0.12 * W, 0, 0, 0.6);
  return still(0);
}
/** Foto dengan objeknya diwarnai, untuk memeriksa potongan. */
export const checkFrame = [0, 0, 1e5, 0.45, 0.6, 0, 0, 0, 0, 0, 0, 0];

export function frameJpeg(r: Ready, u: number[], color: string): string {
  const surface = makeSurface(W, r.shape.H);
  if (!surface) throw new Error('Memori tidak cukup untuk memproses foto');
  drawFrame(surface.getCanvas(), r, u, color, W, r.shape.H);
  surface.flush();
  return surface.makeImageSnapshot().makeNonTextureImage()!.encodeToBase64(ImageFormat.JPEG, 95);
}
/** Titik di kanvas (0..1) menjadi titik di foto (0..1). */
export const toPhoto = (s: Shape, img: SkImage, x: number, y: number) => [
  clamp((x * W - EDGE + s.x) / s.scale / img.width(), 0, 0.999), clamp((y * s.H - EDGE + s.y) / s.scale / img.height(), 0, 0.999),
];
