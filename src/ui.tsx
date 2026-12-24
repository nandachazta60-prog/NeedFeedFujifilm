import Feather from '@expo/vector-icons/Feather';
import { type ComponentProps, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { C, F } from './theme';

export const Icon = Feather;
export type IconName = ComponentProps<typeof Feather>['name'];
type Kind = 'plain' | 'solid' | 'outline' | 'danger' | 'dangerSolid';

export function Button({ title, onPress, kind = 'plain', disabled, icon, color }: {
  title: string; onPress: () => void; kind?: Kind; disabled?: boolean; icon?: IconName; color?: string;
}) {
  const tint = color ?? (kind === 'solid' || kind === 'dangerSolid' ? '#fff' : kind === 'danger' ? C.red : C.ink);
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={title} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.button, kind === 'solid' && s.solid, kind === 'dangerSolid' && { backgroundColor: C.red },
        kind === 'outline' && s.outline, (pressed || disabled) && { opacity: 0.55 }]}
    >
      {icon && <Icon name={icon} size={19} color={tint} />}
      <Text style={[s.buttonText, { color: tint }]}>{title}</Text>
    </Pressable>
  );
}

export function IconButton({ icon, label, onPress, disabled, color = C.ink }: {
  icon: IconName; label: string; onPress: () => void; disabled?: boolean; color?: string;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.iconButton, (pressed || disabled) && { opacity: 0.45 }]}>
      <Icon name={icon} size={21} color={color} />
    </Pressable>
  );
}

export function Chip({ title, sub, active, onPress }: { title: string; sub?: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityState={{ selected: active }} onPress={onPress}
      style={[s.chip, active && { backgroundColor: C.green }]}
    >
      <Text style={[s.chipText, active && { color: '#fff' }]}>{title}</Text>
      {sub ? <Text style={[s.chipSub, active && { color: C.leaf }]}>{sub}</Text> : null}
    </Pressable>
  );
}

/** Pertanyaan sebelum tindakan yang tidak bisa diurungkan. */
export function Confirm({ open, title, note, action, onConfirm, onCancel }: {
  open: boolean; title: string; note: string; action: string; onConfirm: () => void; onCancel: () => void;
}) {
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onCancel} statusBarTranslucent navigationBarTranslucent>
      <Pressable style={s.scrim} onPress={onCancel} accessibilityLabel="Batal" />
      <SafeAreaView edges={['bottom']} style={s.sheet}>
        <Text style={s.sheetTitle} accessibilityRole="header">{title}</Text>
        <Note>{note}</Note>
        <View style={s.sheetActions}>
          <Button title="Batal" kind="outline" onPress={onCancel} />
          <Button title={action} kind="dangerSolid" icon="trash-2" onPress={onConfirm} />
        </View>
      </SafeAreaView>
    </Modal>
  );
}

export const Note = ({ children }: { children: ReactNode }) => <Text style={s.note}>{children}</Text>;

const s = StyleSheet.create({
  button: { minHeight: 44, paddingHorizontal: 14, flexDirection: 'row', gap: 7, alignItems: 'center', justifyContent: 'center', borderRadius: 6 },
  outline: { borderWidth: 1, borderColor: C.dim },
  solid: { backgroundColor: C.green },
  buttonText: { fontFamily: F.bold, fontSize: 16 },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  chip: { minHeight: 44, minWidth: 64, paddingHorizontal: 14, justifyContent: 'center', alignItems: 'center', borderRadius: 6 },
  chipText: { fontFamily: F.bold, fontSize: 15, color: C.ink },
  chipSub: { fontFamily: F.text, fontSize: 13, color: C.dim },
  note: { flexShrink: 1, fontFamily: F.text, fontSize: 14, lineHeight: 20, color: C.dim },
  scrim: { flex: 1, backgroundColor: 'rgba(20,32,27,0.6)' },
  sheet: { width: '100%', maxWidth: 560, alignSelf: 'center', padding: 20, gap: 8, backgroundColor: C.paper },
  sheetTitle: { fontFamily: F.title, fontSize: 22, color: C.ink },
  sheetActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, paddingTop: 12, paddingBottom: 8 },
});
