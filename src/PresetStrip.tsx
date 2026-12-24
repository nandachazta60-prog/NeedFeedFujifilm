import { type SkImage } from '@shopify/react-native-skia';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { type Edit } from './edit';
import { cameraOf } from './cameras';
import { GROUPS, PRESETS, type GroupId } from './presets';
import { renderJpeg, shrink } from './render';
import { C, F, R, inkOn } from './theme';
import { Icon, Press } from './ui';

let small: { from?: SkImage; image?: SkImage } = {}; // foto terakhir, dikecilkan
const kept = new Map<string, Record<string, string>>(); // gambar kecil foto terakhir, dipakai lagi saat pindah tab

/** Gambar kecil untuk tiap pilihan. Satu per satu dan setelah jeda, supaya tidak menahan geseran jari. */
export function useThumbs<T>(image: SkImage | undefined, crop: string, items: T[], id: (x: T) => string, edit: (x: T) => Edit) {
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!image) return;
    if (small.from !== image) { small = { from: image, image: shrink(image, 480) }; kept.clear(); }
    const source = small.image!;
    const done = { ...kept.get(crop) };
    setThumbs((t) => ({ ...t, ...done }));
    const left = items.filter((x) => !done[id(x)]);
    let i = 0;
    let timer = setTimeout(function step() {
      if (i >= left.length) return;
      const x = left[i++];
      done[id(x)] = `data:image/jpeg;base64,${renderJpeg(source, edit(x), 168, 80)}`;
      if (kept.size > 6) kept.clear();
      kept.set(crop, { ...done });
      setThumbs((t) => ({ ...t, ...done }));
      timer = setTimeout(step, 8);
    }, 200);
    return () => clearTimeout(timer);
  }, [image, crop, items.map(id).join()]);
  return thumbs;
}

const WIDTH = 104;
const GAP = 8;
/** Flash memuat semua preset berlampu kilat, juga yang ada di kelompok Ricoh. */
const inGroup = (g: GroupId) => PRESETS.filter((p) => g === 'semua' || p.id === 'original' || p.group === g
  || (g === 'flash' && p.look.gain > 0) || (g === 'kamera' && cameraOf(p.id)));

/** Deretan kotak film. Bila ada foto, tiap kotak memperlihatkan foto itu sendiri. */
export function PresetStrip({ image, edit, selected, onSelect }: {
  image?: SkImage; edit?: Edit; selected?: string; onSelect: (id: string) => void;
}) {
  const [group, setGroup] = useState<GroupId>('semua');
  const strip = useRef<ComponentRef<typeof ScrollView>>(null);
  const crop = edit ? [edit.rotation, edit.zoom, edit.cx, edit.cy].join() : '';
  const thumbs = useThumbs(edit && image, crop, inGroup(group), (p) => p.id,
    (p) => ({ ...edit!, aspect: '1:1', preset: p.id, strength: 100, text: undefined, frame: undefined, lens: undefined, stamp: undefined }));

  // Buka dengan preset terpilih sudah terlihat.
  const start = useRef(Math.max(0, inGroup('semua').findIndex((p) => p.id === selected) * (WIDTH + GAP) - 60)).current;

  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.groups}>
        {GROUPS.map((g) => (
          <Pressable key={g.id} accessibilityRole="button" accessibilityState={{ selected: g.id === group }} style={[s.group, g.id === group && { backgroundColor: C.mint }]}
            onPress={() => { setGroup(g.id); strip.current?.scrollTo({ x: 0, animated: false }); }}>
            <Text style={[s.groupText, g.id === group && s.groupOn]}>{g.name}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <ScrollView ref={strip} horizontal showsHorizontalScrollIndicator={false} contentOffset={{ x: start, y: 0 }} contentContainerStyle={s.row}>
        {inGroup(group).map((p) => {
          const active = p.id === selected;
          const camera = group === 'kamera' ? cameraOf(p.id) : undefined;
          return (
            <Press
              key={p.id} onPress={() => onSelect(p.id)} style={[s.box, active && s.active]}
              accessibilityLabel={`${p.name}. ${p.note}`} accessibilityState={{ selected: active }}
            >
              {image && edit && <View style={s.photo}>{thumbs[p.id] && <Image source={{ uri: thumbs[p.id] }} style={s.photo} />}</View>}
              <View style={{ height: 5, backgroundColor: p.label[1] }} />
              <View style={[s.lid, { backgroundColor: p.label[0] }]}>
                <Text numberOfLines={2} style={[s.name, { color: inkOn(p.label[0]) }]}>{camera?.name ?? p.name}</Text>
              </View>
              {camera && image && edit && <Image source={camera.art} style={s.art} resizeMode="contain" />}
              {active && <View style={s.check}><Icon name="check" size={14} color="#fff" /></View>}
            </Press>
          );
        })}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  groups: { paddingHorizontal: 14, height: 54, gap: 2, alignItems: 'center' },
  group: { minHeight: 38, paddingHorizontal: 13, justifyContent: 'center', borderRadius: R.full },
  groupText: { fontFamily: F.text, fontSize: 15, color: C.dim },
  groupOn: { fontFamily: F.bold, color: C.green },
  row: { alignItems: 'flex-start', gap: GAP, paddingHorizontal: 14 },
  box: { width: WIDTH, borderRadius: 16, overflow: 'hidden', borderWidth: 2.5, borderColor: 'transparent' },
  active: { borderColor: C.green },
  photo: { width: WIDTH - 5, height: 76, backgroundColor: C.line },
  lid: { height: 44, paddingHorizontal: 8, justifyContent: 'center' },
  name: { fontFamily: F.bold, fontSize: 13, lineHeight: 15 },
  art: { position: 'absolute', left: 2, top: 38, width: 48, height: 42 },
  check: { position: 'absolute', top: 4, right: 4, width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: C.green },
});
