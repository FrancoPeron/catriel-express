// Campo de fecha con el calendario nativo de Android. En la web se usa DateInput.web.tsx.
import { useState } from 'react';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Pressable } from 'react-native';
import { Text } from './Typography';
import { colors, styles } from './native';

export type DateInputProps = {
  label: string;
  value: Date | null;
  onChange: (date: Date) => void;
  maximumDate?: Date;
};

const DateInput = ({ label, value, onChange, maximumDate }: DateInputProps) => {
  const [open, setOpen] = useState(false);

  const handleChange = (event: DateTimePickerEvent, date?: Date) => {
    setOpen(false);
    if (event.type !== 'dismissed' && date) onChange(date);
  };

  return (
    <Pressable style={{ gap: 5 }} onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={`${label}: ${value ? value.toLocaleDateString('es-AR') : 'sin fecha'}`}>
      <Text style={styles.label}>{label}</Text>
      <Text style={[styles.field, !value && { color: colors.placeholder }]}>
        {value ? value.toLocaleDateString('es-AR') : 'Seleccionar fecha'}
      </Text>
      {open && (
        <DateTimePicker value={value || new Date()} mode="date" display="default" onChange={handleChange} maximumDate={maximumDate} />
      )}
    </Pressable>
  );
};

export default DateInput;
