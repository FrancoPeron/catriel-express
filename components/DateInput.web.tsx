import React, { useState } from 'react';
import { View } from 'react-native';
import { Text, fonts } from './Typography';
import { colors, styles } from './native';
import type { DateInputProps } from './DateInput';

// @react-native-community/datetimepicker no funciona en la web: se usa el selector de fecha del navegador.
const toInputValue = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const DateInput = ({ label, value, onChange, maximumDate }: DateInputProps) => {
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 5 }}>
      <Text style={styles.label}>{label}</Text>
      <input
        type="date"
        aria-label={label}
        value={value ? toInputValue(value) : ''}
        max={maximumDate ? toInputValue(maximumDate) : undefined}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChange={event => {
          const [year, month, day] = event.target.value.split('-').map(Number);
          if (year && month && day) onChange(new Date(year, month - 1, day));
        }}
        style={{
          boxSizing: 'border-box',
          width: '100%',
          minHeight: 48,
          padding: '11px 14px',
          border: `1px solid ${focused ? colors.primaryDark : colors.border}`,
          borderRadius: 10,
          outline: 'none',
          backgroundColor: colors.surface,
          color: value ? colors.text : colors.placeholder,
          fontSize: 16,
          fontFamily: fonts.regular,
        }}
      />
    </View>
  );
};

export default DateInput;
