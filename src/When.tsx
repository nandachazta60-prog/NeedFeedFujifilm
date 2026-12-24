import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Platform, View } from 'react-native';
import { C } from './theme';
import { Button } from './ui';

const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
export const dayText = (d: Date) => `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`;
export const timeText = (d: Date) => `${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}`;

/** Tanggal dan jam posting, memakai pemilih bawaan HP. */
export function When({ value, onChange }: { value: Date; onChange: (d: Date) => void }) {
  if (Platform.OS === 'ios') {
    return <DateTimePicker value={value} mode="datetime" minimumDate={new Date()} accentColor={C.green} onValueChange={(_, d) => onChange(d)} />;
  }
  const open = (mode: 'date' | 'time') => DateTimePickerAndroid.open({
    value, mode, is24Hour: true, ...(mode === 'date' && { minimumDate: new Date() }),
    onValueChange: (_, d) => {
      const n = new Date(value);
      if (mode === 'date') n.setFullYear(d.getFullYear(), d.getMonth(), d.getDate());
      else n.setHours(d.getHours(), d.getMinutes(), 0, 0);
      onChange(n);
    },
  });
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      <Button title={dayText(value)} kind="outline" onPress={() => open('date')} />
      <Button title={timeText(value)} kind="outline" onPress={() => open('time')} />
    </View>
  );
}
