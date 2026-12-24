import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { C, F } from './theme';
import { Note, Press } from './ui';

export function Templates({ onStreet }: { onStreet: () => void }) {
  return (
    <ScrollView contentContainerStyle={s.page} showsVerticalScrollIndicator={false}>
      <Text style={s.title} accessibilityRole="header">Template</Text>
      <Press accessibilityLabel="Buka template Street Film" onPress={onStreet} style={s.card}>
        <View style={s.art}><Image source={require('../assets/templates/street-film.jpg')} style={{ width: '100%', height: '100%' }} resizeMode="cover" /></View>
        <View style={s.text}>
          <Text style={s.name}>Street Film</Text>
          <Note>Kumpulan foto jadi video. Tiap foto menyusut menjadi siluet, lalu mekar ke foto berikutnya.</Note>
        </View>
      </Press>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 24, gap: 16 },
  title: { fontFamily: F.title, fontSize: 36, color: C.ink, paddingLeft: 4 },
  card: { borderRadius: 28, overflow: 'hidden', backgroundColor: C.paper },
  art: { width: '100%', aspectRatio: 1.5 },
  text: { padding: 18, gap: 6 },
  name: { fontFamily: F.title, fontSize: 24, color: C.ink },
});
