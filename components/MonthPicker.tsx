// Selector de mes (pestaña Entregados): un campo que abre una grilla de meses por año.
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { Text } from './Typography';
import { CloseButton, Icon, colors, styles } from './native';

const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const SHORT = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

/** 'YYYY-MM' → número comparable (año * 12 + mes). */
const toIndex = (value: string) => {
  const [year, month] = value.split('-').map(Number);
  return year * 12 + (month - 1);
};
const toValue = (year: number, monthIndex: number) => `${year}-${String(monthIndex + 1).padStart(2, '0')}`;

export const monthLabel = (value: string) => {
  const [year, month] = value.split('-').map(Number);
  return `${MONTHS[month - 1]} ${year}`;
};

/**
 * Selector de mes con calendario: un campo que abre una grilla de meses con navegación por año.
 * `value` es 'YYYY-MM' o '' (todos los meses). `min` y `max` limitan los meses que se pueden elegir.
 */
const MonthPicker = ({
  label,
  value,
  onChange,
  min,
  max,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  min: string;
  max: string;
}) => {
  const [open, setOpen] = useState(false);
  const maxYear = Number(max.slice(0, 4));
  const minYear = Number(min.slice(0, 4));
  const [year, setYear] = useState(value ? Number(value.slice(0, 4)) : maxYear);

  const show = () => {
    setYear(value ? Number(value.slice(0, 4)) : maxYear);
    setOpen(true);
  };
  const pick = (next: string) => {
    onChange(next);
    setOpen(false);
  };

  return (
    <View>
      <Text style={styles.label}>{label}</Text>
      <View style={pickerStyles.fieldRow}>
        <Pressable
          onPress={show}
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${value ? monthLabel(value) : 'todos los meses'}`}
          style={state => [styles.field, pickerStyles.field, (state as { hovered?: boolean }).hovered && pickerStyles.fieldHover]}
        >
          <Icon name="calendar-outline" size={19} color={value ? colors.primaryDark : colors.muted} />
          <Text style={[pickerStyles.fieldText, !value && { color: colors.placeholder }]} numberOfLines={1}>
            {value ? monthLabel(value) : 'Todos los meses'}
          </Text>
          {!value && <Icon name="chevron-down" size={18} color={colors.muted} />}
        </Pressable>
        {!!value && (
          <Pressable onPress={() => onChange('')} accessibilityRole="button" accessibilityLabel="Quitar filtro de mes" hitSlop={6} style={pickerStyles.clear}>
            <Icon name="close-circle" size={20} color={colors.muted} />
          </Pressable>
        )}
      </View>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={pickerStyles.overlay} onPress={() => setOpen(false)}>
          <Pressable style={pickerStyles.card} onPress={event => event.stopPropagation()}>
            <View style={pickerStyles.header}>
              <Text style={pickerStyles.title}>Elegí un mes</Text>
              <CloseButton onPress={() => setOpen(false)} />
            </View>

            <View style={pickerStyles.yearRow}>
              <Pressable
                onPress={() => setYear(current => current - 1)}
                disabled={year <= minYear}
                accessibilityRole="button"
                accessibilityLabel="Año anterior"
                style={[pickerStyles.yearButton, year <= minYear && pickerStyles.disabled]}
              >
                <Icon name="chevron-back" size={20} color={colors.text} />
              </Pressable>
              <Text style={pickerStyles.year}>{year}</Text>
              <Pressable
                onPress={() => setYear(current => current + 1)}
                disabled={year >= maxYear}
                accessibilityRole="button"
                accessibilityLabel="Año siguiente"
                style={[pickerStyles.yearButton, year >= maxYear && pickerStyles.disabled]}
              >
                <Icon name="chevron-forward" size={20} color={colors.text} />
              </Pressable>
            </View>

            <View style={pickerStyles.grid}>
              {SHORT.map((short, index) => {
                const monthValue = toValue(year, index);
                const outOfRange = toIndex(monthValue) < toIndex(min) || toIndex(monthValue) > toIndex(max);
                const selected = monthValue === value;
                const current = monthValue === max;
                return (
                  <Pressable
                    key={short}
                    onPress={() => pick(monthValue)}
                    disabled={outOfRange}
                    accessibilityRole="button"
                    accessibilityState={{ selected, disabled: outOfRange }}
                    accessibilityLabel={`${MONTHS[index]} ${year}`}
                    style={state => [
                      pickerStyles.month,
                      current && !selected && pickerStyles.currentMonth,
                      selected && pickerStyles.selectedMonth,
                      !selected && !outOfRange && (state as { hovered?: boolean }).hovered && pickerStyles.monthHover,
                      outOfRange && pickerStyles.disabled,
                    ]}
                  >
                    <Text style={[pickerStyles.monthText, selected && pickerStyles.selectedMonthText]}>{short}</Text>
                  </Pressable>
                );
              })}
            </View>

            <Pressable onPress={() => pick('')} accessibilityRole="button" style={[pickerStyles.allButton, !value && pickerStyles.allSelected]}>
              <Icon name={value ? 'albums-outline' : 'checkmark'} size={17} color={colors.primaryDark} />
              <Text style={pickerStyles.allText}>Todos los meses</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
};

const pickerStyles = StyleSheet.create({
  fieldRow: { justifyContent: 'center' },
  field: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingRight: 14 },
  fieldHover: { borderColor: colors.primaryDark },
  fieldText: { flex: 1, color: colors.text, fontSize: 16 },
  clear: { position: 'absolute', right: 10, width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20, backgroundColor: 'rgba(15, 23, 42, 0.45)' },
  card: { width: '100%', maxWidth: 340, padding: 18, gap: 14, borderRadius: 18, backgroundColor: colors.surface, elevation: 8, shadowColor: '#0f172a', shadowOpacity: 0.18, shadowRadius: 20, shadowOffset: { width: 0, height: 8 } },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: colors.text, fontSize: 17, fontWeight: '700' },
  yearRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  yearButton: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f1f5f9' },
  year: { color: colors.text, fontSize: 18, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 },
  month: { width: '31%', height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#e2e8f0' },
  monthHover: { backgroundColor: '#fffbe6', borderColor: '#ffe766' },
  currentMonth: { borderColor: colors.primary },
  selectedMonth: { backgroundColor: colors.primary, borderColor: colors.primary },
  monthText: { color: colors.text, fontSize: 15, fontWeight: '500' },
  selectedMonthText: { color: colors.onPrimary, fontWeight: '700' },
  disabled: { opacity: 0.3 },
  allButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 12, backgroundColor: '#fff7ed' },
  allSelected: { borderWidth: 1, borderColor: '#fcd34d' },
  allText: { color: colors.primaryDark, fontSize: 15, fontWeight: '600' },
});

export default MonthPicker;
