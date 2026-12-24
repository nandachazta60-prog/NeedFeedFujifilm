import { type Edit, type FrameId, type LensId, newEdit, newFrame } from './edit';

/** Kamera klasik: gabungan preset, flash HP, cap tanggal, dan bingkai. Gambarnya buatan sendiri. */
export type ClassicCamera = { id: string; name: string; preset: string; art: number; flash: boolean; stamp: boolean; frame?: FrameId };
export const CAMERAS: ClassicCamera[] = [
  { id: 'grflash', name: 'GR Flash', preset: 'ricoh-flash', art: require('../assets/cameras/grflash.png'), flash: true, stamp: false },
  { id: 'xklasik', name: 'X Klasik', preset: 'cam-x', art: require('../assets/cameras/xklasik.png'), flash: false, stamp: false },
  { id: 'slr', name: 'SLR 35', preset: 'cam-slr', art: require('../assets/cameras/slr.png'), flash: false, stamp: false },
  { id: 'sekali', name: 'Sekali Pakai', preset: 'kodak-flash', art: require('../assets/cameras/sekali.png'), flash: true, stamp: true },
  { id: 't2', name: 'T2 Flash', preset: 'contax-flash', art: require('../assets/cameras/t2.png'), flash: true, stamp: true },
  { id: 'mju', name: 'Saku 90-an', preset: 'olympus-flash', art: require('../assets/cameras/mju.png'), flash: true, stamp: true },
  { id: 'digicam', name: 'Digicam', preset: 'digicam-flash', art: require('../assets/cameras/digicam.png'), flash: true, stamp: true },
  { id: 'instan', name: 'Instan', preset: 'polaroid-flash', art: require('../assets/cameras/instan.png'), flash: true, stamp: false, frame: 'instan' },
  { id: 'super8', name: 'Super 8', preset: 'cam-super8', art: require('../assets/cameras/super8.png'), flash: false, stamp: false },
  { id: 'vhs', name: 'VHS', preset: 'cam-vhs', art: require('../assets/cameras/vhs.png'), flash: false, stamp: true },
];
export const cameraOf = (preset: string) => CAMERAS.find((c) => c.preset === preset);

const two = (n: number) => String(n).padStart(2, '0');
/** Cap tanggal gaya kamera film: '26 12 24. */
export const stampOf = (d = new Date()) => `'${two(d.getFullYear() % 100)} ${two(d.getMonth() + 1)} ${two(d.getDate())}`;

export const shotEdit = (c: ClassicCamera, stamp: boolean, lens?: LensId): Edit => ({
  ...newEdit(c.preset), lens, stamp: stamp ? stampOf() : undefined, frame: c.frame && newFrame(c.frame),
});
