import Slider from '@react-native-community/slider';
import { type SkImage } from '@shopify/react-native-skia';
import { type ReactNode, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ADJUSTMENTS, ASPECTS, FRAME_COLORS, FRAMES, TEXT_STYLES, newCaption, newEdit, newFrame, type AdjustId, type Edit, type Frame } from './edit';
import { stampOf } from './cameras';
import { FONTS } from './fonts';
import { LensRow } from './LensRow';
import { PresetStrip, useThumbs } from './PresetStrip';
import { presetById } from './presets';
import { C, F, R } from './theme';
import { Button, Chip, Icon, Note, Press, type IconName } from './ui';

type Change = (fn: (e: Edit) => Edit) => void;
type Props = { edit: Edit; onChange: Change };

export function PresetPanel({ image, edit, onChange }: Props & { image?: SkImage }) {
  return (
    <>
      <PresetStrip image={image} edit={edit} selected={edit.preset} onSelect={(id) => onChange((e) => ({ ...e, preset: id }))} />
      <View style={p.body}>
        <Row><Note>{presetById(edit.preset).note}</Note><Text style={p.value}>{edit.strength}%</Text></Row>
        <Slide label="Kekuatan preset" min={0} max={100} value={edit.strength} disabled={edit.preset === 'original'}
          onChange={(v) => onChange((e) => ({ ...e, strength: Math.round(v) }))} />
      </View>
    </>
  );
}

export function FramePanel({ image, edit, onChange }: Props & { image?: SkImage }) {
  const f = edit.frame;
  const crop = [edit.rotation, edit.zoom, edit.cx, edit.cy, edit.aspect, edit.preset, 'bingkai'].join();
  const thumbs = useThumbs(image, crop, [undefined, ...FRAMES], (x) => x?.id ?? 'tanpa',
    (x) => ({ ...edit, text: undefined, frame: x && newFrame(x.id) }));
  const set = (patch: Partial<Frame>) => onChange((e) => (e.frame ? { ...e, frame: { ...e.frame, ...patch } } : e));
  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={p.frames}>
        {[undefined, ...FRAMES].map((x) => {
          const on = f?.id === x?.id;
          const name = x?.name ?? 'Tanpa bingkai';
          return (
            <Pressable key={name} accessibilityRole="button" accessibilityLabel={name} accessibilityState={{ selected: on }} style={p.frame}
              onPress={() => onChange((e) => ({ ...e, frame: x && newFrame(x.id) }))}>
              <View style={[p.frameShot, on && { borderColor: C.green }]}>
                {thumbs[x?.id ?? 'tanpa'] && <Image source={{ uri: thumbs[x?.id ?? 'tanpa'] }} style={{ flex: 1 }} resizeMode="contain" />}
              </View>
              <Text style={[p.frameName, on && { color: C.green }]} numberOfLines={1}>{x?.name ?? 'Tanpa'}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <View style={p.body}>
        {!f ? <Note>Pilih bingkai. Ukuran foto di feed tidak berubah.</Note> : (
          <>
            {f.id !== 'film' && (
              <View style={p.swatches}>
                {FRAME_COLORS.map((c) => (
                  <Pressable key={c.id} hitSlop={4} accessibilityRole="button" accessibilityLabel={`Bingkai ${c.name}`} accessibilityState={{ selected: f.color === c.id }}
                    onPress={() => set({ color: c.id })} style={[p.swatch, f.color === c.id && { borderColor: C.green }]}>
                    <View style={[p.swatchFill, { backgroundColor: c.id }]} />
                  </Pressable>
                ))}
              </View>
            )}
            <Labeled label={f.id === 'garis' ? 'Jarak' : 'Tebal'}><Slide label="Tebal bingkai" min={0} max={100} value={f.size} onChange={(v) => set({ size: Math.round(v) })} /></Labeled>
          </>
        )}
      </View>
    </>
  );
}

export function EffectPanel({ edit, onChange }: Props) {
  return (
    <View style={{ paddingTop: 16, gap: 14 }}>
      <LensRow value={edit.lens} onChange={(lens) => onChange((e) => ({ ...e, lens }))} />
      <View style={{ paddingHorizontal: 16, gap: 8, alignItems: 'flex-start' }}>
        <Note>Lensa mengubah bentuk dan cahaya. Cap tanggal memakai tanggal hari ini.</Note>
        <Button title={edit.stamp ? 'Hapus cap tanggal' : 'Pasang cap tanggal'} icon="calendar" kind={edit.stamp ? 'soft' : 'outline'}
          onPress={() => onChange((e) => ({ ...e, stamp: e.stamp ? undefined : stampOf() }))} />
      </View>
    </View>
  );
}

export function AdjustPanel({ edit, onChange, hide = [] }: Props & { hide?: AdjustId[] }) {
  const [id, setId] = useState<AdjustId>('exposure');
  const current = ADJUSTMENTS.find((a) => a.id === id)!;
  const set = (v: number) => onChange((e) => ({ ...e, adjust: { ...e.adjust, [id]: Math.round(v) } }));
  return (
    <>
      <Chips>
        {ADJUSTMENTS.filter((a) => !hide.includes(a.id)).map((a) => (
          <Chip key={a.id} title={a.name} sub={String(edit.adjust[a.id])} active={a.id === id} onPress={() => setId(a.id)} />
        ))}
      </Chips>
      <View style={p.body}>
        <Slide key={id} label={current.name} min={current.min} max={100} value={edit.adjust[id]} onChange={set} />
        <Row>
          <Button title={`Nolkan ${current.name}`} disabled={!edit.adjust[id]} onPress={() => set(0)} />
          <Button title="Nolkan semua" onPress={() => onChange((e) => ({ ...e, adjust: newEdit().adjust }))} />
        </Row>
      </View>
    </>
  );
}

export function CropPanel({ edit, onChange, children }: Props & { children?: ReactNode }) {
  return (
    <>
      <Chips>
        {ASPECTS.map((a) => (
          <Chip key={a.id} title={a.id} sub={a.hint} active={a.id === edit.aspect} onPress={() => onChange((e) => ({ ...e, aspect: a.id }))} />
        ))}
        <Button title="Putar" icon="rotate-cw" onPress={() => onChange((e) => ({ ...e, rotation: ((e.rotation + 1) % 4) as Edit['rotation'], cx: 0.5, cy: 0.5 }))} />
      </Chips>
      <View style={p.body}><Zoom edit={edit} onChange={onChange} />{children}</View>
    </>
  );
}

export const Zoom = ({ edit, onChange }: Props) => (
  <>
    <Row><Note>Perbesar</Note><Text style={p.value}>{edit.zoom.toFixed(1)}x</Text></Row>
    <Slide label="Perbesar" min={1} max={3} value={edit.zoom} onChange={(v) => onChange((e) => ({ ...e, zoom: v }))} />
  </>
);

export function TextPanel({ edit, onChange }: Props) {
  const t = edit.text ?? newCaption();
  const set = (patch: Partial<typeof t>) => onChange((e) => ({ ...e, text: { ...(e.text ?? newCaption()), ...patch } }));
  return (
    <View style={[p.body, { gap: 4 }]}>
      <TextInput
        value={t.value} onChangeText={(value) => set({ value })} multiline maxLength={160} style={p.input}
        placeholder="Tulis teks" placeholderTextColor={C.dim} accessibilityLabel="Isi teks"
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ flexGrow: 0, marginHorizontal: -16 }} contentContainerStyle={{ paddingHorizontal: 16 }}>
        {FONTS.map((f) => {
          const on = (t.font ?? FONTS[0].id) === f.id;
          return (
            <Press key={f.id} accessibilityLabel={`Huruf ${f.name}`} accessibilityState={{ selected: on }} onPress={() => set({ font: f.id })} style={[p.font, on && { backgroundColor: C.mint }]}>
              <Text style={{ fontFamily: f.id, fontSize: 17, color: on ? C.green : C.ink }}>{f.name}</Text>
            </Press>
          );
        })}
      </ScrollView>
      <View style={{ flexDirection: 'row' }}>
        {TEXT_STYLES.map((s) => <Chip key={s.id} title={s.name} active={t.style === s.id} onPress={() => set({ style: s.id })} />)}
      </View>
      <Labeled label="Posisi"><Slide label="Posisi teks" min={0} max={100} value={t.y} onChange={(y) => set({ y })} /></Labeled>
      <Labeled label="Ukuran"><Slide label="Ukuran teks" min={0} max={100} value={t.size} onChange={(size) => set({ size })} /></Labeled>
    </View>
  );
}

const Labeled = ({ label, children }: { label: string; children: ReactNode }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
    <View style={{ width: 64 }}><Note>{label}</Note></View>
    <View style={{ flex: 1 }}>{children}</View>
  </View>
);

export type TabItem<T extends string> = [id: T, name: string, icon: IconName];
export function Tabs<T extends string>({ items, value, onChange }: { items: TabItem<T>[]; value: T; onChange: (t: T) => void }) {
  return (
    <View style={p.tabs} accessibilityRole="tablist">
      {items.map(([id, name, icon]) => {
        const on = value === id;
        return (
          <Pressable key={id} accessibilityRole="tab" accessibilityLabel={name} accessibilityState={{ selected: on }} onPress={() => onChange(id)} style={p.tab}>
            <View style={[p.tabPill, on && { backgroundColor: C.mint }]}><Icon name={icon} size={20} color={on ? C.green : C.dim} /></View>
            <Text style={[p.tabText, on && p.tabActive]}>{name}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export const Row = ({ children }: { children: ReactNode }) => <View style={p.row}>{children}</View>;
const Chips = ({ children }: { children: ReactNode }) => (
  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={p.chips}>{children}</ScrollView>
);

export const Slide = ({ label, min, max, value, onChange, disabled }: {
  label: string; min: number; max: number; value: number; onChange: (v: number) => void; disabled?: boolean;
}) => (
  <Slider
    accessibilityLabel={label} style={{ height: 40, width: '100%' }} disabled={disabled}
    minimumValue={min} maximumValue={max} value={value} onValueChange={onChange}
    minimumTrackTintColor={C.green} maximumTrackTintColor={C.line} thumbTintColor={C.green}
  />
);

const p = StyleSheet.create({
  chips: { gap: 4, paddingHorizontal: 12, alignItems: 'center', height: 72, paddingTop: 8 },
  body: { paddingHorizontal: 16, paddingTop: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  value: { fontFamily: F.bold, fontSize: 15, color: C.ink },
  input: { fontFamily: F.text, fontSize: 16, color: C.ink, backgroundColor: C.card, height: 52, padding: 12, borderRadius: R.m, textAlignVertical: 'top' },
  font: { height: 42, paddingHorizontal: 13, justifyContent: 'center', borderRadius: R.full },
  frames: { gap: 10, paddingHorizontal: 16, paddingTop: 18 },
  frame: { width: 80, gap: 5 },
  frameShot: { height: 96, padding: 7, backgroundColor: C.card, borderRadius: 16, borderWidth: 2.5, borderColor: 'transparent' },
  frameName: { fontFamily: F.bold, fontSize: 13, color: C.ink, textAlign: 'center' },
  swatches: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 2 },
  swatch: { width: 36, height: 36, borderRadius: 18, padding: 3, borderWidth: 2, borderColor: 'transparent' },
  swatchFill: { flex: 1, borderRadius: 14, borderWidth: 1, borderColor: C.line },
  tabs: { flexDirection: 'row', backgroundColor: C.paper, paddingBottom: 6 },
  tab: { flex: 1, minHeight: 58, alignItems: 'center', justifyContent: 'center', gap: 2 },
  tabPill: { width: 52, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  tabText: { fontFamily: F.text, fontSize: 12.5, color: C.dim },
  tabActive: { fontFamily: F.bold, color: C.green },
});
