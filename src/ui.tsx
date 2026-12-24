import { type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { C, F } from './theme';

export function Button({ title, onPress, kind = 'plain', disabled }: {
  title: string; onPress: () => void; kind?: 'plain' | 'solid' | 'outline' | 'danger'; disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button" disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.button, kind === 'solid' && s.solid, kind === 'outline' && s.outline, (pressed || disabled) && { opacity: 0.55 }]}
    >
      <Text style={[s.buttonText, kind === 'solid' && { color: '#fff' }, kind === 'danger' && { color: C.red }]}>{title}</Text>
    </Pressable>
  );
}

export function Chip({ title, sub, active, onPress }: { title: string; sub?: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityState={{ selected: active }} onPress={onPress}
      style={[s.chip, active && { backgroundColor: C.ink }]}
    >
      <Text style={[s.chipText, active && { color: '#fff' }]}>{title}</Text>
      {sub ? <Text style={[s.chipSub, active && { color: '#D3D6D5' }]}>{sub}</Text> : null}
    </Pressable>
  );
}

/** Label dua warna seperti ujung kotak film. */
export function FilmLabel({ colors }: { colors: [string, string] }) {
  return (
    <View style={{ flexDirection: 'row', height: 6 }}>
      <View style={{ flex: 3, backgroundColor: colors[0] }} />
      <View style={{ flex: 1, backgroundColor: colors[1] }} />
    </View>
  );
}

export const Note = ({ children }: { children: ReactNode }) => <Text style={s.note}>{children}</Text>;

const s = StyleSheet.create({
  button: { minHeight: 44, paddingHorizontal: 14, justifyContent: 'center', borderRadius: 4 },
  outline: { borderWidth: 1, borderColor: C.dim },
  solid: { backgroundColor: C.green },
  buttonText: { fontFamily: F.bold, fontSize: 16, color: C.ink },
  chip: { minHeight: 44, minWidth: 64, paddingHorizontal: 14, justifyContent: 'center', alignItems: 'center', borderRadius: 4 },
  chipText: { fontFamily: F.bold, fontSize: 15, color: C.ink },
  chipSub: { fontFamily: F.text, fontSize: 13, color: C.dim },
  note: { fontFamily: F.text, fontSize: 14, lineHeight: 20, color: C.dim },
});
