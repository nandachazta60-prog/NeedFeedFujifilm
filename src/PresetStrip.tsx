import { type SkImage } from '@shopify/react-native-skia';
import { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { type Edit } from './edit';
import { PRESETS } from './presets';
import { renderJpeg } from './render';
import { C, F } from './theme';
import { FilmLabel } from './ui';

/** Deretan preset. Bila ada foto, tiap preset memperlihatkan foto itu sendiri. */
export function PresetStrip({ image, edit, selected, onSelect }: {
  image?: SkImage; edit?: Edit; selected?: string; onSelect: (id: string) => void;
}) {
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const crop = edit && [edit.rotation, edit.zoom, edit.cx, edit.cy].join();

  useEffect(() => {
    if (!image || !edit) return;
    // Satu per satu dan setelah jeda, supaya tidak menahan geseran jari.
    let i = 0;
    let timer = setTimeout(function step() {
      const p = PRESETS[i++];
      if (!p) return;
      const jpeg = renderJpeg(image, { ...edit, aspect: '1:1', preset: p.id, strength: 100, text: undefined }, 168, 80);
      setThumbs((t) => ({ ...t, [p.id]: `data:image/jpeg;base64,${jpeg}` }));
      timer = setTimeout(step, 0);
    }, 200);
    return () => clearTimeout(timer);
  }, [image, crop]);

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>
      {PRESETS.map((p) => {
        const active = p.id === selected;
        return (
          <Pressable
            key={p.id} onPress={() => onSelect(p.id)} style={[s.box, active && s.active]}
            accessibilityRole="button" accessibilityLabel={`${p.name}. ${p.note}`} accessibilityState={{ selected: active }}
          >
            {image && <View style={s.photo}>{thumbs[p.id] && <Image source={{ uri: thumbs[p.id] }} style={s.photo} />}</View>}
            <FilmLabel colors={p.label} />
            <Text numberOfLines={2} style={[s.name, active && { color: '#fff' }]}>{p.name}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  row: { alignItems: 'flex-start', gap: 6, paddingHorizontal: 16 },
  box: { width: 98, backgroundColor: C.paper },
  active: { backgroundColor: C.ink },
  photo: { width: 98, height: 84, backgroundColor: C.line },
  name: { fontFamily: F.bold, fontSize: 13, lineHeight: 16, height: 44, padding: 6, color: C.ink },
});
