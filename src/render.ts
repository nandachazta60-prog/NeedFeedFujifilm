import {
  ClipOp, FilterMode, ImageFormat, MipmapMode, Skia, TileMode,
  type SkCanvas, type SkImage,
} from '@shopify/react-native-skia';
import { Platform } from 'react-native';
import { type Edit, ratioOf } from './edit';
import { presetById } from './presets';

const source = `
uniform shader image;
uniform vec2 size;
uniform float exposure; uniform float contrast; uniform float highlights; uniform float shadows;
uniform float temp; uniform float tint; uniform float saturation;
uniform float fade; uniform float grain; uniform float vignette;
uniform float strength;
uniform float pContrast; uniform float pToe; uniform float pShoulder; uniform float pSat;
uniform vec3 pBlack; uniform vec3 pWhite; uniform vec3 pShadowTint; uniform vec3 pHighTint;
uniform vec3 bands[6];
uniform float pMono; uniform vec3 pMonoMix; uniform float pGrain;

const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);

vec3 toLinear(vec3 c) {
  return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c));
}
vec3 toGamma(vec3 c) {
  c = max(c, vec3(0.0));
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c));
}
vec3 toLab(vec3 c) {
  vec3 m = vec3(
    dot(c, vec3(0.4122214708, 0.5363325363, 0.0514459929)),
    dot(c, vec3(0.2119034982, 0.6806995451, 0.1073969566)),
    dot(c, vec3(0.0883024619, 0.2817188376, 0.6299787005)));
  m = pow(max(m, vec3(0.0)), vec3(1.0 / 3.0));
  return vec3(
    dot(m, vec3(0.2104542553, 0.7936177850, -0.0040720468)),
    dot(m, vec3(1.9779984951, -2.4285922050, 0.4505937099)),
    dot(m, vec3(0.0259040371, 0.7827717662, -0.8086757660)));
}
vec3 fromLab(vec3 c) {
  vec3 m = vec3(
    c.x + 0.3963377774 * c.y + 0.2158037573 * c.z,
    c.x - 0.1055613458 * c.y - 0.0638541728 * c.z,
    c.x - 0.0894841775 * c.y - 1.2914855480 * c.z);
  m = m * m * m;
  return vec3(
    dot(m, vec3(4.0767416621, -3.3077115913, 0.2309699292)),
    dot(m, vec3(-1.2684380046, 2.6097574011, -0.3413193965)),
    dot(m, vec3(-0.0041960863, -0.7034186147, 1.7076147010)));
}
vec3 sCurve(vec3 c, float k) {
  if (k < 0.0) { return 0.5 + (c - 0.5) * (1.0 + 0.6 * k); }
  return mix(c, c * c * (3.0 - 2.0 * c), k);
}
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
}

vec3 userTone(vec3 c) {
  vec3 l = toLinear(c) * exp2(exposure * 1.6);
  vec3 gain = vec3(1.0 + 0.28 * temp + 0.08 * tint, 1.0 - 0.14 * tint, 1.0 - 0.28 * temp + 0.08 * tint);
  l *= gain / dot(gain, LUMA);
  // Lembutkan highlight yang lewat batas supaya tidak putus mendadak.
  vec3 over = max(l - 0.8, vec3(0.0));
  l = min(l, vec3(0.8)) + 0.2 * (1.0 - exp(-over / 0.2)) * step(0.001, abs(exposure) + abs(temp) + abs(tint))
      + over * (1.0 - step(0.001, abs(exposure) + abs(temp) + abs(tint)));
  c = clamp(toGamma(l), 0.0, 1.0);
  float y = dot(c, LUMA);
  c += highlights * 0.28 * smoothstep(0.4, 1.0, y) * (1.0 - 0.4 * y);
  c += shadows * 0.24 * (1.0 - smoothstep(0.0, 0.55, y)) * smoothstep(-0.02, 0.18, y);
  c = clamp(sCurve(clamp(c, 0.0, 1.0), contrast * 0.8), 0.0, 1.0);
  return clamp(mix(vec3(dot(c, LUMA)), c, 1.0 + saturation), 0.0, 1.0);
}

vec3 film(vec3 c) {
  if (pMono > 0.5) { c = vec3(dot(c, pMonoMix)); }
  c = sCurve(c, pContrast);
  vec3 inv = 1.0 - c;
  c -= pToe * c * inv * inv * inv;
  c -= pShoulder * 0.45 * c * c * c * inv;
  if (pMono < 0.5) {
    vec3 lab = toLab(toLinear(clamp(c, 0.0, 1.0)));
    float chroma = length(lab.yz);
    float hue = degrees(atan(lab.z, lab.y + 1e-6));
    vec3 shift = vec3(0.0); float total = 0.0;
    for (int i = 0; i < 6; i++) {
      float center = 29.0;
      if (i == 1) { center = 100.0; } else if (i == 2) { center = 142.0; }
      else if (i == 3) { center = 200.0; } else if (i == 4) { center = 260.0; }
      else if (i == 5) { center = 328.0; }
      float d = abs(mod(hue - center + 540.0, 360.0) - 180.0);
      float w = exp(-d * d / 900.0) + 1e-4;
      shift += bands[i] * w; total += w;
    }
    shift /= total;
    // Abu-abu hampir tidak punya hue, jadi jangan ikut digeser.
    float amount = smoothstep(0.01, 0.07, chroma);
    float h = radians(hue + shift.x * amount);
    chroma *= pSat * mix(1.0, shift.y, amount);
    lab = vec3(lab.x + shift.z * amount, chroma * cos(h), chroma * sin(h));
    c = clamp(toGamma(fromLab(lab)), 0.0, 1.0);
  }
  float y = dot(c, LUMA);
  c += pShadowTint * (1.0 - smoothstep(0.0, 0.6, y)) + pHighTint * smoothstep(0.35, 0.95, y);
  return mix(pBlack, pWhite, clamp(c, 0.0, 1.0));
}

half4 main(vec2 p) {
  vec3 c = userTone(image.eval(p).rgb);
  c = mix(c, film(c), strength);
  c = mix(c, c * 0.84 + 0.11, fade);
  vec2 uv = p / size - 0.5;
  c *= 1.0 - vignette * 0.75 * smoothstep(0.15, 0.75, length(uv) * 1.05);
  float y = dot(c, LUMA);
  // Butiran diukur terhadap lebar foto 1080 px, jadi sama di pratinjau dan hasil akhir.
  vec2 g = p / size.x * 1080.0;
  float n = noise(g * 0.75) * 0.65 + noise(g * 0.37 + 19.0) * 0.35 - 0.5;
  c += n * (grain + pGrain * strength) * 0.34 * (1.0 - 0.75 * abs(y * 2.0 - 1.0));
  return half4(half3(clamp(c, 0.0, 1.0)), 1.0);
}`;

const effect = Skia.RuntimeEffect.Make(source)!;

function uniforms(e: Edit, w: number, h: number): number[] {
  const a = e.adjust;
  const l = presetById(e.preset).look;
  const b = l.bands;
  return [
    w, h,
    a.exposure, a.contrast, a.highlights, a.shadows, a.temp, a.tint, a.saturation, a.fade, a.grain, a.vignette,
    e.strength,
  ].map((v, i) => (i < 2 ? v : v / 100)).concat(
    [l.contrast, l.toe, l.shoulder, l.sat],
    l.black, l.white, l.shadowTint, l.highTint,
    b.red, b.yellow, b.green, b.cyan, b.blue, b.magenta,
    [l.mono], l.monoMix, [l.grain],
  );
}

/** Ukuran foto setelah diputar, dan skala agar menutupi bingkai w x h. */
export function cover(img: SkImage, e: Edit, w: number, h: number) {
  const turned = e.rotation % 2 === 1;
  const iw = turned ? img.height() : img.width();
  const ih = turned ? img.width() : img.height();
  const scale = Math.max(w / iw, h / ih) * e.zoom;
  return { scale, spareX: iw * scale - w, spareY: ih * scale - h };
}

/** Satu-satunya jalur gambar: dipakai pratinjau, thumbnail, dan hasil akhir. */
export function drawEdit(canvas: SkCanvas, img: SkImage, e: Edit, x: number, y: number, w: number, h: number) {
  const { scale, spareX, spareY } = cover(img, e, w, h);
  const m = Skia.Matrix();
  m.translate(-spareX * e.cx, -spareY * e.cy);
  m.scale(scale, scale);
  if (e.rotation === 1) { m.translate(img.height(), 0); m.rotate(Math.PI / 2); }
  if (e.rotation === 2) { m.translate(img.width(), img.height()); m.rotate(Math.PI); }
  if (e.rotation === 3) { m.translate(0, img.width()); m.rotate(-Math.PI / 2); }
  const child = img.makeShaderOptions(TileMode.Clamp, TileMode.Clamp, FilterMode.Linear, MipmapMode.None, m);
  const paint = Skia.Paint();
  paint.setShader(effect.makeShaderWithChildren(uniforms(e, w, h), [child]));
  canvas.save();
  canvas.translate(x, y);
  canvas.clipRect(Skia.XYWHRect(0, 0, w, h), ClipOp.Intersect, true);
  canvas.drawRect(Skia.XYWHRect(0, 0, w, h), paint);
  canvas.restore();
}

// Di web, tiap surface GPU memakan satu konteks WebGL yang jumlahnya terbatas.
const makeSurface = (w: number, h: number) =>
  (Platform.OS === 'web' ? Skia.Surface.Make(w, h) : Skia.Surface.MakeOffscreen(w, h));

export function decode(base64: string): SkImage {
  const img = Skia.Image.MakeImageFromEncoded(Skia.Data.fromBase64(base64));
  if (!img) throw new Error('Foto tidak bisa dibuka');
  return img;
}

/** Salinan kecil supaya geseran slider tetap mulus. */
export function shrink(img: SkImage, longEdge: number): SkImage {
  const k = longEdge / Math.max(img.width(), img.height());
  if (k >= 1) return img;
  const w = Math.round(img.width() * k);
  const h = Math.round(img.height() * k);
  const surface = makeSurface(w, h);
  if (!surface) return img;
  surface.getCanvas().drawImageRectOptions(
    img, Skia.XYWHRect(0, 0, img.width(), img.height()), Skia.XYWHRect(0, 0, w, h),
    FilterMode.Linear, MipmapMode.Linear,
  );
  surface.flush();
  return surface.makeImageSnapshot().makeNonTextureImage() ?? img;
}

/** Hasil JPEG base64. Lebar mengikuti piksel asli yang tersisa, maksimal maxWidth. */
export function renderJpeg(img: SkImage, e: Edit, maxWidth: number, quality: number): string {
  const ratio = ratioOf(e.aspect);
  const native = 1 / cover(img, e, 1, 1 / ratio).scale;
  const w = Math.max(1, Math.round(Math.min(maxWidth, native)));
  const h = Math.round(w / ratio);
  const surface = makeSurface(w, h);
  if (!surface) throw new Error('Memori tidak cukup untuk memproses foto');
  drawEdit(surface.getCanvas(), img, e, 0, 0, w, h);
  surface.flush();
  const shot = surface.makeImageSnapshot().makeNonTextureImage();
  if (!shot) throw new Error('Foto gagal diproses');
  return shot.encodeToBase64(ImageFormat.JPEG, quality);
}
