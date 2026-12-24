import Feather from '@expo/vector-icons/Feather';
import { type ComponentProps, type ReactNode, useRef } from 'react';
import { ActivityIndicator, Animated, Modal, Platform, Pressable, type PressableProps, type StyleProp, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { C, F, R } from './theme';

export const Icon = Feather;
export type IconName = ComponentProps<typeof Feather>['name'];
type Kind = 'plain' | 'solid' | 'soft' | 'outline' | 'white' | 'danger' | 'dangerSolid';

/** Tombol yang mengecil sedikit saat ditekan lalu membal kembali. style untuk isi, outer untuk letak di induknya. */
export function Press({ style, outer, children, disabled, ...rest }: Omit<PressableProps, 'style' | 'children'> & {
  style?: StyleProp<ViewStyle>; outer?: StyleProp<ViewStyle>; children?: ReactNode;
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const to = (toValue: number) => Animated.spring(scale, { toValue, speed: 40, bounciness: toValue === 1 ? 12 : 0, useNativeDriver: Platform.OS !== 'web' }).start();
  return (
    <Pressable accessibilityRole="button" {...rest} disabled={disabled} style={outer} onPressIn={() => to(0.94)} onPressOut={() => to(1)}>
      <Animated.View style={[style, { transform: [{ scale }] }, disabled && { opacity: 0.45 }]}>{children}</Animated.View>
    </Pressable>
  );
}

export function Button({ title, onPress, kind = 'plain', disabled, icon, color }: {
  title: string; onPress: () => void; kind?: Kind; disabled?: boolean; icon?: IconName; color?: string;
}) {
  const tint = color ?? (kind === 'solid' || kind === 'dangerSolid' ? '#fff' : kind === 'danger' ? C.red : kind === 'white' || kind === 'soft' ? C.green : C.ink);
  return (
    <Press accessibilityLabel={title} disabled={disabled} onPress={onPress} style={[s.button, s[kind]]}>
      {icon && <Icon name={icon} size={19} color={tint} />}
      <Text style={[s.buttonText, { color: tint }]}>{title}</Text>
    </Press>
  );
}

export function IconButton({ icon, label, onPress, disabled, color = C.ink }: {
  icon: IconName; label: string; onPress: () => void; disabled?: boolean; color?: string;
}) {
  return (
    <Press accessibilityLabel={label} disabled={disabled} onPress={onPress} style={s.iconButton}><Icon name={icon} size={21} color={color} /></Press>
  );
}

export function Chip({ title, sub, active, onPress }: { title: string; sub?: string; active: boolean; onPress: () => void }) {
  return (
    <Press accessibilityState={{ selected: active }} onPress={onPress} style={[s.chip, active && { backgroundColor: C.green }]}>
      <Text style={[s.chipText, active && { color: '#fff' }]}>{title}</Text>
      {sub ? <Text style={[s.chipSub, active && { color: C.leaf }]}>{sub}</Text> : null}
    </Press>
  );
}

/** Pertanyaan sebelum tindakan yang tidak bisa diurungkan. */
export function Confirm({ open, title, note, action, onConfirm, onCancel }: {
  open: boolean; title: string; note: string; action: string; onConfirm: () => void; onCancel: () => void;
}) {
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onCancel} statusBarTranslucent navigationBarTranslucent>
      <Pressable style={s.scrim} onPress={onCancel} accessibilityLabel="Batal" />
      <View style={{ backgroundColor: 'rgba(23,35,29,0.5)' }}>
        <SafeAreaView edges={['bottom']} style={s.sheet}>
          <Text style={s.sheetTitle} accessibilityRole="header">{title}</Text>
          <Note>{note}</Note>
          <View style={s.sheetActions}>
            <Button title="Batal" kind="outline" onPress={onCancel} />
            <Button title={action} kind="dangerSolid" icon="trash-2" onPress={onConfirm} />
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

/** Kabar singkat di atas bilah bawah. */
export const Toast = ({ busy, message }: { busy: string; message: string }) => ((busy || message) !== '' ? (
  <View style={s.toast} accessibilityLiveRegion="polite" pointerEvents="none">
    {busy ? <ActivityIndicator color="#fff" /> : null}
    <Text style={s.toastText}>{busy || message}</Text>
  </View>
) : null);

export const Note = ({ children }: { children: ReactNode }) => <Text style={s.note}>{children}</Text>;

const s = StyleSheet.create({
  button: { minHeight: 46, paddingHorizontal: 18, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', borderRadius: R.full },
  plain: { paddingHorizontal: 12 },
  danger: { paddingHorizontal: 12 },
  outline: { borderWidth: 1.5, borderColor: C.line, backgroundColor: C.paper },
  solid: { backgroundColor: C.green },
  soft: { backgroundColor: C.mint },
  white: { backgroundColor: '#fff' },
  dangerSolid: { backgroundColor: C.red },
  buttonText: { fontFamily: F.bold, fontSize: 16 },
  iconButton: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  chip: { minHeight: 46, minWidth: 64, paddingHorizontal: 16, justifyContent: 'center', alignItems: 'center', borderRadius: R.m },
  chipText: { fontFamily: F.bold, fontSize: 15, color: C.ink },
  chipSub: { fontFamily: F.text, fontSize: 13, color: C.dim },
  note: { flexShrink: 1, fontFamily: F.text, fontSize: 15, lineHeight: 21, color: C.dim },
  scrim: { flex: 1, backgroundColor: 'rgba(23,35,29,0.5)' },
  sheet: { width: '100%', maxWidth: 560, alignSelf: 'center', padding: 24, gap: 8, backgroundColor: C.paper, borderTopLeftRadius: R.l, borderTopRightRadius: R.l },
  sheetTitle: { fontFamily: F.title, fontSize: 24, color: C.ink },
  sheetActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, paddingTop: 14, paddingBottom: 8 },
  toast: { position: 'absolute', left: 16, right: 16, bottom: 104, padding: 16, gap: 10, flexDirection: 'row', backgroundColor: C.ink, borderRadius: R.m },
  toastText: { flex: 1, fontFamily: F.text, fontSize: 15, color: '#fff' },
});
