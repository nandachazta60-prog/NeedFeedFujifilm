import {
  AlphaType, BlurStyle, ClipOp, ColorType, FilterMode, ImageFormat, MipmapMode, PaintStyle, Skia, TextAlign, TileMode,
  type SkCanvas, type SkImage, type SkTypeface, type SkTypefaceFontProvider,
} from '@shopify/react-native-skia';
import { Platform } from 'react-native';
import { type Clip, type Edit, LENSES, ratioOf } from './edit';
import { FONTS } from './fonts';
import { presetById } from './presets';

const source = `
uniform shader image;
uniform vec2 size;
uniform float exposure; uniform float contrast; uniform float highlights; uniform float shadows;
uniform float temp; uniform float tint; uniform float saturation;
uniform float fade; uniform float grain; uniform float vignette;
uniform float strength;
uniform float pContrast; uniform float pToe; uniform float pShoulder; uniform float pSat;
uniform vec3 pBlack; uniform vec3 pWhite; uniform vec3 pShadowTint; uniform vec3 pMidTint; uniform vec3 pHighTint;
uniform vec3 bands[6];
uniform float pMono; uniform vec3 pMonoMix; uniform float pGrain;
uniform float pGain; uniform float pFall; uniform float pGlow;
uniform float pScan; uniform float pLeak; uniform float lens;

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

// Cahaya flash: yang sudah terang menyala, yang gelap tetap gelap, dan putih melandai tanpa putus.
vec3 flash(vec3 c) {
  vec3 l = toLinear(c);
  float g = exp2(pGain * mix(0.25, 1.0, smoothstep(0.01, 0.16, dot(l, LUMA))));
  return toGamma(l * g / (1.0 + l * (g - 1.0)));
}
float bright(vec3 c) { return smoothstep(0.72, 0.98, dot(c, LUMA)); }
// Foto seperti terlihat lewat lensa efek.
vec3 through(vec2 p) {
  vec2 mid = size * 0.5;
  if (lens > 0.5 && lens < 1.5) {
    vec2 uv = (p - mid) / (size.x * 0.5);
    return image.eval(mid + uv * size.x * 0.5 * (0.62 + 0.62 * dot(uv, uv))).rgb;
  }
  vec3 c = image.eval(p).rgb;
  if (pScan > 0.0) {
    float wob = (hash(vec2(floor(p.y / size.y * 240.0), 7.0)) - 0.5) * size.x * 0.004;
    vec2 d = vec2(size.x * 0.007, 0.0);
    vec2 q = p + vec2(wob, 0.0);
    vec3 a = image.eval(q + d).rgb; vec3 b = image.eval(q - d).rgb; vec3 m = image.eval(q).rgb;
    c = mix(c, vec3(mix(a.r, m.r, 0.25), (a.g + b.g + m.g) / 3.0, mix(b.b, m.b, 0.25)), pScan * strength);
  }
  if (lens > 1.5 && lens < 2.5) {
    vec2 d = vec2(0.13, -0.05) * size.x;
    vec3 ghost = vec3(image.eval(p + d).r, image.eval(p + d * 1.12).g, image.eval(p + d * 1.24).b);
    vec3 other = vec3(image.eval(p - d * 1.24).r, image.eval(p - d * 1.12).g, image.eval(p - d).b);
    float k = 0.25 + 0.6 * smoothstep(0.1, 0.6, length((p - mid) / size));
    c = mix(c, max(c * 0.75, max(ghost, other) * 0.9), k);
  }
  if (lens > 2.5 && lens < 3.5) {
    vec3 sum = vec3(0.0);
    for (int i = 0; i < 4; i++) {
      float a = 0.26 + float(i) * 1.5708;
      vec2 dir = vec2(cos(a), sin(a)) * size.x * 0.011;
      for (int j = 1; j < 11; j++) {
        vec3 t = image.eval(p + dir * float(j)).rgb;
        sum += t * bright(t) * (1.0 - float(j) / 11.0);
      }
    }
    c = 1.0 - (1.0 - c) * (1.0 - clamp(sum * 0.32, 0.0, 1.0));
  }
  if (lens > 3.5 && lens < 4.5) { c = mix(c, vec3(dot(c, LUMA)) * vec3(1.25, 0.2, 0.12) + vec3(0.1, 0.0, 0.0), 0.86 - 0.3 * p.y / size.y); }
  if (lens > 4.5) { c *= mix(0.28, 1.0, smoothstep(0.05, 0.7, p.y / size.y)); }
  return c;
}
// Pendar halus di sekitar bagian terang, seperti lensa kamera saku.
vec3 glow(vec2 p) {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 16; i++) {
    float a = float(i) * 2.39996;
    vec3 c = image.eval(p + vec2(cos(a), sin(a)) * sqrt((float(i) + 0.5) / 16.0) * size.x * 0.035).rgb;
    sum += c * smoothstep(0.55, 1.0, dot(c, LUMA));
  }
  return sum / 16.0;
}

vec3 film(vec3 c) {
  if (pGain > 0.0) { c = clamp(flash(c), 0.0, 1.0); }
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
  c += pMidTint * 4.0 * y * (1.0 - y);
  return mix(pBlack, pWhite, clamp(c, 0.0, 1.0));
}

half4 main(vec2 p) {
  vec3 c = userTone(through(p));
  if (pGlow > 0.0) { c = 1.0 - (1.0 - c) * (1.0 - glow(p) * pGlow * strength); }
  c = mix(c, film(c), strength);
  c = mix(c, c * 0.84 + 0.11, fade);
  if (pLeak > 0.0) {
    vec2 u = p / size;
    float side = (1.0 - smoothstep(0.0, 0.34, u.x + 0.12 * noise(vec2(3.0, u.y * 3.0)))) * (0.35 + 0.65 * noise(vec2(u.y * 2.2, 5.0)));
    side += 0.7 * (1.0 - smoothstep(0.0, 0.2, 1.0 - u.x + 0.16 * noise(vec2(9.0, u.y * 2.0)))) * (1.0 - smoothstep(0.15, 0.75, u.y));
    c = 1.0 - (1.0 - c) * (1.0 - side * pLeak * strength * vec3(1.0, 0.42, 0.1));
  }
  if (pScan > 0.0) { c *= 1.0 - pScan * strength * 0.16 * step(0.5, fract(p.y / size.y * 240.0)); }
  vec2 uv = p / size - 0.5;
  c *= 1.0 - pFall * strength * smoothstep(0.2, 0.78, length(uv + vec2(0.0, 0.05)));
  c *= 1.0 - vignette * 0.75 * smoothstep(0.15, 0.75, length(uv) * 1.05);
  float y = dot(c, LUMA);
  // Butiran diukur terhadap lebar foto 1080 px, jadi sama di pratinjau dan hasil akhir.
  vec2 g = p / size.x * 1080.0;
  float n = noise(g * 0.75) * 0.65 + noise(g * 0.37 + 19.0) * 0.35 - 0.5;
  c += n * (grain + pGrain * strength) * 0.34 * (1.0 - 0.75 * abs(y * 2.0 - 1.0));
  if (lens > 0.5 && lens < 1.5) { c *= 1.0 - smoothstep(0.965, 0.99, length((p - size * 0.5) / (size.x * 0.5))); }
  return half4(half3(clamp(c, 0.0, 1.0)), 1.0);
}`;

export const effect = Skia.RuntimeEffect.Make(source)!;

/** clean mematikan grain, pendar, dan pinggiran flash (dipakai untuk video; pinggiran flash ikut drawOverlay). Nilai shader dengan nama dan urutan yang sama seperti deklarasi di atas. */
export function uniformMap(e: Edit, w: number, h: number, clean = false) {
  const a = e.adjust;
  const l = presetById(e.preset).look;
  const b = l.bands;
  return {
    size: [w, h],
    exposure: a.exposure / 100, contrast: a.contrast / 100, highlights: a.highlights / 100, shadows: a.shadows / 100,
    temp: a.temp / 100, tint: a.tint / 100, saturation: a.saturation / 100,
    fade: a.fade / 100, grain: a.grain / 100, vignette: a.vignette / 100,
    strength: e.strength / 100,
    pContrast: l.contrast, pToe: l.toe, pShoulder: l.shoulder, pSat: l.sat,
    pBlack: l.black, pWhite: l.white, pShadowTint: l.shadowTint, pMidTint: l.midTint, pHighTint: l.highTint,
    bands: [...b.red, ...b.yellow, ...b.green, ...b.cyan, ...b.blue, ...b.magenta],
    pMono: l.mono, pMonoMix: l.monoMix, pGrain: clean ? 0 : l.grain,
    pGain: l.gain, pFall: clean ? 0 : l.fall, pGlow: clean ? 0 : l.glow,
    pScan: clean ? 0 : l.scan, pLeak: clean ? 0 : l.leak, lens: clean ? 0 : LENSES.findIndex((x) => x.id === e.lens) + 1,
  };
}
const uniforms = (e: Edit, w: number, h: number, clean: boolean): number[] => Object.values(uniformMap(e, w, h, clean)).flat();

type Size = { width: number; height: number };

/** Ukuran foto setelah diputar, dan skala agar menutupi bingkai w x h. */
export function cover(img: Size, e: Edit, w: number, h: number) {
  const turned = e.rotation % 2 === 1;
  const iw = turned ? img.height : img.width;
  const ih = turned ? img.width : img.height;
  const scale = Math.max(w / iw, h / ih) * e.zoom;
  return { scale, spareX: iw * scale - w, spareY: ih * scale - h };
}
export const sizeOf = (img: SkImage): Size => ({ width: img.width(), height: img.height() });

/** Matriks dari piksel gambar ke bingkai w x h. */
export function placement(img: Size, e: Edit, w: number, h: number) {
  const { scale, spareX, spareY } = cover(img, e, w, h);
  const m = Skia.Matrix();
  m.translate(-spareX * e.cx, -spareY * e.cy);
  m.scale(scale, scale);
  if (e.rotation === 1) { m.translate(img.height, 0); m.rotate(Math.PI / 2); }
  if (e.rotation === 2) { m.translate(img.width, img.height); m.rotate(Math.PI); }
  if (e.rotation === 3) { m.translate(0, img.width); m.rotate(-Math.PI / 2); }
  return m;
}

let fonts: SkTypefaceFontProvider | null = null;
export function addTypeface(typeface: SkTypeface, family: string) {
  fonts ??= Skia.TypefaceFontProvider.Make();
  fonts.registerFont(typeface, family);
}

export function drawText(canvas: SkCanvas, e: Edit, w: number, h: number) {
  const t = e.text;
  if (!t?.value.trim() || !fonts) return;
  const dark = t.style !== 'putih';
  const fontSize = w * (0.045 + (t.size / 100) * 0.11);
  const p = Skia.ParagraphBuilder.Make({ textAlign: TextAlign.Center }, fonts)
    .pushStyle({
      fontFamilies: [t.font ?? FONTS[0].id, FONTS[0].id], fontSize, heightMultiplier: 1.12,
      color: Skia.Color(dark ? '#18211D' : '#FFFFFF'),
      shadows: t.style === 'putih' ? [{ color: Skia.Color('rgba(0,0,0,0.45)'), offset: { x: 0, y: fontSize * 0.03 }, blurRadius: fontSize * 0.16 }] : [],
    })
    .addText(t.value.trim())
    .build();
  const wide = w * 0.84;
  p.layout(wide);
  const tall = p.getHeight();
  const x = (w - wide) / 2;
  const y = (h - tall) * (0.05 + 0.9 * (t.y / 100));
  if (t.style === 'kotak') {
    const paint = Skia.Paint();
    paint.setColor(Skia.Color('#FFFFFF'));
    const pad = fontSize * 0.28;
    for (const r of p.getLineMetrics()) {
      canvas.drawRect(Skia.XYWHRect(x + r.left - pad, y + r.baseline - r.ascent - pad * 0.25, r.width + pad * 2, r.height + pad * 0.5), paint);
    }
  }
  p.paint(canvas, x, y);
}

const fill = (color: string) => { const p = Skia.Paint(); p.setAntiAlias(true); p.setColor(Skia.Color(color)); return p; };

/** Letak foto di dalam bingkai. Ukuran hasil tetap w x h, jadi petak feed tidak berubah. */
export function frameBox(e: Edit, w: number, h: number) {
  const k = (e.frame?.size ?? 0) / 100;
  const inset = (side: number, top: number, bottom: number, r = 0) => ({ x: side, y: top, w: w - side * 2, h: h - top - bottom, r });
  switch (e.frame?.id) {
    case 'polos': return inset(w * (0.02 + 0.13 * k), w * (0.02 + 0.13 * k), w * (0.02 + 0.13 * k));
    case 'bulat': return inset(w * (0.02 + 0.13 * k), w * (0.02 + 0.13 * k), w * (0.02 + 0.13 * k), w * 0.055);
    case 'instan': { const m = w * (0.035 + 0.05 * k); return inset(m, m, m * 3.4); }
    case 'film': return inset(w * (0.075 + 0.06 * k), w * 0.022, w * 0.022);
    default: return inset(0, 0, 0);
  }
}
/** Lubang di kedua sisi film 35 mm. */
function drawHoles(canvas: SkCanvas, side: number, w: number, h: number) {
  const hw = side * 0.5;
  const hh = hw * 0.72;
  const count = Math.round(h / (hh * 2.2));
  const paint = fill('#E9ECEA');
  for (let i = 0; i < count; i++) {
    const y = ((i + 0.5) * h) / count - hh / 2;
    for (const x of [(side - hw) / 2, w - (side + hw) / 2]) canvas.drawRRect(Skia.RRectXY(Skia.XYWHRect(x, y, hw, hh), hh * 0.24, hh * 0.24), paint);
  }
}

// Ruas angka digital: atas, kiri atas, kanan atas, tengah, kiri bawah, kanan bawah, bawah.
const DIGITS = ['1110111', '0010010', '1011101', '1011011', '0111010', '1101011', '1101111', '1010010', '1111111', '1111011'];
/** Cap tanggal jingga di pojok kanan bawah foto, seperti kamera film. */
function drawStamp(canvas: SkCanvas, text: string, w: number, h: number) {
  const tall = w * 0.042;
  const wide = tall * 0.52;
  const step = wide * 1.5;
  const thick = tall * 0.13;
  const glowing = fill('rgba(255,90,20,0.55)');
  glowing.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, tall * 0.13, true));
  const x0 = w * 0.94 - text.length * step;
  const y0 = h - w * 0.06 - tall;
  for (const paint of [glowing, fill('#FFA24A')]) {
    [...text].forEach((ch, i) => {
      const x = x0 + i * step;
      const bar = (bx: number, by: number, bw: number, bh: number) => canvas.drawRRect(Skia.RRectXY(Skia.XYWHRect(x + bx, y0 + by, bw, bh), thick * 0.35, thick * 0.35), paint);
      if (ch === "'") { bar(wide - thick, 0, thick, tall * 0.28); return; }
      const on = DIGITS[Number(ch)];
      if (ch === ' ' || !on) return;
      const half = tall / 2;
      const flat = (y: number) => bar(thick * 0.7, y, wide - thick * 1.4, thick);
      const up = (bx: number, y: number) => bar(bx, y + thick * 0.35, thick, half - thick * 0.7);
      if (on[0] === '1') flat(0);
      if (on[1] === '1') up(0, 0);
      if (on[2] === '1') up(wide - thick, 0);
      if (on[3] === '1') flat(half - thick / 2);
      if (on[4] === '1') up(0, half);
      if (on[5] === '1') up(wide - thick, half);
      if (on[6] === '1') flat(tall - thick);
    });
  }
}

/** Satu-satunya jalur gambar: dipakai pratinjau, thumbnail, dan hasil akhir. */
export function drawEdit(canvas: SkCanvas, img: SkImage, e: Edit, x: number, y: number, w: number, h: number, clean = false) {
  const f = e.frame;
  const b = frameBox(e, w, h);
  const m = placement(sizeOf(img), e, b.w, b.h);
  const child = img.makeShaderOptions(TileMode.Clamp, TileMode.Clamp, FilterMode.Linear, MipmapMode.None, m);
  const paint = Skia.Paint();
  paint.setShader(effect.makeShaderWithChildren(uniforms(e, b.w, b.h, clean), [child]));
  canvas.save();
  canvas.translate(x, y);
  canvas.clipRect(Skia.XYWHRect(0, 0, w, h), ClipOp.Intersect, true);
  if (f && f.id !== 'garis') canvas.drawRect(Skia.XYWHRect(0, 0, w, h), fill(f.id === 'film' ? '#141615' : f.color));
  canvas.save();
  canvas.translate(b.x, b.y);
  if (b.r) canvas.drawRRect(Skia.RRectXY(Skia.XYWHRect(0, 0, b.w, b.h), b.r, b.r), paint);
  else canvas.drawRect(Skia.XYWHRect(0, 0, b.w, b.h), paint);
  if (e.stamp) drawStamp(canvas, e.stamp, b.w, b.h);
  canvas.restore();
  if (f?.id === 'film') drawHoles(canvas, b.x, w, h);
  if (f?.id === 'garis') {
    const line = fill(f.color);
    const inset = w * (0.025 + 0.06 * (f.size / 100));
    line.setStyle(PaintStyle.Stroke);
    line.setStrokeWidth(w * 0.005);
    canvas.drawRect(Skia.XYWHRect(inset, inset, w - inset * 2, h - inset * 2), line);
  }
  drawText(canvas, e, w, h);
  canvas.restore();
}

// Di web, tiap surface GPU memakan satu konteks WebGL yang jumlahnya terbatas.
export const makeSurface = (w: number, h: number) =>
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
  const box = frameBox(e, 1, 1 / ratio);
  const native = 1 / cover(sizeOf(img), e, box.w, box.h).scale;
  const w = Math.max(1, Math.round(Math.min(maxWidth, native)));
  const h = Math.floor(w / ratio); // ke bawah, karena Instagram menolak foto yang sedikit saja lebih tinggi dari 4:5
  const surface = makeSurface(w, h);
  if (!surface) throw new Error('Memori tidak cukup untuk memproses foto');
  drawEdit(surface.getCanvas(), img, e, 0, 0, w, h);
  surface.flush();
  const shot = surface.makeImageSnapshot().makeNonTextureImage();
  if (!shot) throw new Error('Foto gagal diproses');
  return shot.encodeToBase64(ImageFormat.JPEG, quality);
}

const N = 33;
let ramp: SkImage | null = null;

/** Warna preset dan pengaturan sebagai tabel 33x33x33 (RGBA, merah tercepat) untuk video. */
export function colorTable(e: Edit): Uint8Array {
  if (!ramp) {
    const px = new Uint8Array(N * N * N * 4);
    const v = (i: number) => Math.round((i * 255) / (N - 1));
    for (let b = 0, i = 0; b < N; b++) for (let g = 0; g < N; g++) for (let r = 0; r < N; r++) px.set([v(r), v(g), v(b), 255], i++ * 4);
    ramp = Skia.Image.MakeImage(
      { width: N, height: N * N, alphaType: AlphaType.Opaque, colorType: ColorType.RGBA_8888 }, Skia.Data.fromBytes(px), N * 4,
    );
  }
  const plain: Edit = {
    ...e, rotation: 0, zoom: 1, cx: 0, cy: 0, text: undefined, frame: undefined, lens: undefined, stamp: undefined, adjust: { ...e.adjust, vignette: 0, grain: 0 },
  };
  const surface = Skia.Surface.Make(N, N * N)!;
  drawEdit(surface.getCanvas(), ramp!, plain, 0, 0, N, N * N, true);
  surface.flush();
  const px = surface.makeImageSnapshot().readPixels(0, 0, { width: N, height: N * N, alphaType: AlphaType.Unpremul, colorType: ColorType.RGBA_8888 });
  return new Uint8Array(px!.buffer as ArrayBuffer, px!.byteOffset, px!.byteLength);
}

const shade = Skia.RuntimeEffect.Make(`
uniform vec2 size; uniform float amount; uniform float fall;
half4 main(vec2 p) {
  vec2 uv = p / size - 0.5;
  float light = 1.0 - amount * 0.75 * smoothstep(0.15, 0.75, length(uv) * 1.05);
  light *= 1.0 - fall * smoothstep(0.2, 0.78, length(uv + vec2(0.0, 0.05)));
  return half4(0.0, 0.0, 0.0, 1.0 - light);
}`)!;

/** Vignette, pinggiran flash, dan teks di atas latar transparan, dipakai pratinjau dan ekspor video. */
export function drawOverlay(canvas: SkCanvas, e: Edit, w: number, h: number) {
  const fall = (presetById(e.preset).look.fall * e.strength) / 100;
  if (e.adjust.vignette > 0 || fall > 0) {
    const paint = Skia.Paint();
    paint.setShader(shade.makeShader([w, h, e.adjust.vignette / 100, fall]));
    canvas.drawRect(Skia.XYWHRect(0, 0, w, h), paint);
  }
  drawText(canvas, e, w, h);
}
export function overlayPng(e: Edit, w: number, h: number): string {
  const surface = Skia.Surface.Make(w, h)!;
  drawOverlay(surface.getCanvas(), e, w, h);
  surface.flush();
  return surface.makeImageSnapshot().encodeToBase64(ImageFormat.PNG, 100);
}

/** Bagian video yang masuk bingkai, 0..1: x, y, lebar, tinggi. */
export function cropOf(video: Size, e: Edit, ratio: number): [number, number, number, number] {
  const { scale, spareX, spareY } = cover(video, e, ratio, 1);
  const w = video.width * scale;
  const h = video.height * scale;
  return [(spareX * e.cx) / w, (spareY * e.cy) / h, ratio / w, 1 / h];
}

/** Semua yang dibutuhkan untuk membuat Reels 1080x1920. */
export const reelJob = (uri: string, clip: Clip, e: Edit) => ({
  uri, start: clip.start, end: clip.end, muted: clip.muted,
  crop: cropOf(clip, e, 9 / 16), lut: colorTable(e), overlay: overlayPng(e, 1080, 1920), width: 1080, height: 1920,
});
