import Slider from '@react-native-community/slider';
import { type SkImage } from '@shopify/react-native-skia';
import { type ReactNode, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ADJUSTMENTS, ASPECTS, TEXT_STYLES, newCaption, newEdit, type AdjustId, type Edit } from './edit';
import { PresetStrip } from './PresetStrip';
import { presetById } from './presets';
import { C, F } from './theme';
import { Button, Chip, Note } from './ui';

type Change = (fn: (e: Edit) => Edit) => void;
type Props = { edit: Edit; onChange: Change };

export function PresetPanel({ image, edit, onChange }: Props & { image?: SkImage }) {
  const off = edit.preset === 'original';
  return (
    <>
      <PresetStrip image={image} edit={edit} selected={edit.preset} onSelect={(id) => onChange((e) => ({ ...e, preset: id }))} />
      <View style={p.body}>
        <Row><Note>{presetById(edit.preset).note}</Note><Text style={p.value}>{edit.strength}%</Text></Row>
        <Slide label="Kekuatan preset" min={0} max={100} value={edit.strength} disabled={off}
          onChange={(v) => onChange((e) => ({ ...e, strength: Math.round(v) }))} />
      </View>
    </>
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
        <Button title="Putar" onPress={() => onChange((e) => ({ ...e, rotation: ((e.rotation + 1) % 4) as Edit['rotation'], cx: 0.5, cy: 0.5 }))} />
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
        placeholder="Tulis teks" placeholderTextColor={C.dim} accessibilityLabel="Teks"
      />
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

export function DeleteButton({ onDelete }: { onDelete: () => void }) {
  const [asking, setAsking] = useState(false);
  if (!asking) return <View style={{ alignItems: 'flex-start' }}><Button title="Hapus" kind="danger" onPress={() => setAsking(true)} /></View>;
  return (
    <Row>
      <Button title="Batal" onPress={() => setAsking(false)} />
      <Button title="Ya, hapus dari feed" kind="danger" onPress={onDelete} />
    </Row>
  );
}

export function Tabs<T extends string>({ items, value, onChange }: { items: [T, string][]; value: T; onChange: (t: T) => void }) {
  return (
    <View style={p.tabs} accessibilityRole="tablist">
      {items.map(([id, name]) => (
        <Pressable key={id} accessibilityRole="tab" accessibilityState={{ selected: value === id }} onPress={() => onChange(id)} style={p.tab}>
          <Text style={[p.tabText, value === id && p.tabActive]}>{name}</Text>
        </Pressable>
      ))}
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
    minimumTrackTintColor={C.ink} maximumTrackTintColor={C.line} thumbTintColor={C.ink}
  />
);

const p = StyleSheet.create({
  chips: { gap: 4, paddingHorizontal: 12, alignItems: 'center', height: 64 },
  body: { paddingHorizontal: 16, paddingTop: 10 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  value: { fontFamily: F.bold, fontSize: 15, color: C.ink },
  input: { fontFamily: F.text, fontSize: 16, color: C.ink, backgroundColor: C.paper, height: 64, padding: 10, borderRadius: 4, textAlignVertical: 'top' },
  tabs: { flexDirection: 'row', backgroundColor: C.paper },
  tab: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center' },
  tabText: { fontFamily: F.text, fontSize: 16, color: C.dim },
  tabActive: { fontFamily: F.bold, color: C.green },
});
