import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, space, themed, type } from '../lib/theme';

type Props = { label: string; mode: 'date' | 'time'; value: Date; onChange: (d: Date) => void; minimumDate?: Date };

const pad = (n: number) => String(n).padStart(2, '0');
export const fieldText = (d: Date, mode: 'date' | 'time') =>
  mode === 'date' ? `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}` : `${pad(d.getHours())}:${pad(d.getMinutes())}`;

// A date or a time, chosen on the phone's own picker.
export function DateField({ label, mode, value, onChange, minimumDate }: Props) {
  return (
    <View style={s.field}>
      <Text style={type.muted}>{label}</Text>
      {Platform.OS === 'ios' ? (
        <DateTimePicker value={value} mode={mode} display="compact" minimumDate={minimumDate} minuteInterval={5} onChange={(_, d) => d && onChange(d)} style={s.ios} />
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${fieldText(value, mode)}`}
          style={s.pill}
          onPress={() =>
            Platform.OS === 'android'
              ? DateTimePickerAndroid.open({ value, mode, is24Hour: true, minimumDate, onChange: (_, d) => d && onChange(d) })
              : undefined
          }
        >
          <Text style={type.strong}>{fieldText(value, mode)}</Text>
        </Pressable>
      )}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  field: { flex: 1, gap: space.xs },
  ios: { alignSelf: 'flex-start', marginLeft: -8 },
  pill: { minHeight: 46, borderRadius: radius.md, backgroundColor: colors.page, paddingHorizontal: space.md, justifyContent: 'center' },
}));
