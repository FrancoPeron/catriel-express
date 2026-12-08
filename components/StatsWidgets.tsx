import { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, StyleProp, View, ViewStyle } from 'react-native';
import { Text } from './Typography';
import { AppModal, Button, ChipGroup, Icon, IconName, colors, showAlert, styles } from './native';
import { exportEmpleadoMes } from './ExportPanel';

// Piezas de estadísticas que comparten Empleados y Mi perfil.

export type Period = 'today' | 'month';

export const SummaryCard = ({ title, value, icon, accent, style }: { title: string; value: string | number; icon: IconName; accent: string; style?: StyleProp<ViewStyle> }) => (
  // Número arriba con el ícono al costado y el título debajo a todo el ancho: entra sin cortarse en pantallas angostas.
  <View style={[styles.card, { flex: 1, minWidth: '30%', borderLeftWidth: 4, borderLeftColor: accent, paddingVertical: 10, paddingHorizontal: 12 }, style]}>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
      <Text style={{ color: colors.text, fontSize: 22, fontWeight: '800' }} numberOfLines={1}>{value}</Text>
      <Icon name={icon} size={18} color={accent} />
    </View>
    <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '600', marginTop: 2 }} numberOfLines={2}>{title}</Text>
  </View>
);

export const PeriodSwitch = ({ period, onChange }: { period: Period; onChange: (period: Period) => void }) => {
  const periods: { key: Period; label: string }[] = [{ key: 'today', label: 'Hoy' }, { key: 'month', label: 'Este mes' }];
  return (
    <View style={{ flexDirection: 'row', padding: 3, borderRadius: 10, backgroundColor: '#e2e8f0', alignSelf: 'flex-start' }}>
      {periods.map(option => {
        const active = option.key === period;
        return (
          <Pressable
            key={option.key}
            onPress={() => onChange(option.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={{ paddingHorizontal: 16, paddingVertical: 7, borderRadius: 8, backgroundColor: active ? colors.surface : 'transparent' }}
          >
            <Text style={{ fontSize: 13, fontWeight: '700', color: active ? colors.text : colors.muted }}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
};

// Últimos 12 meses para elegir de cuál bajar el Excel del empleado.
export const lastMonths = () => {
  const now = new Date();
  return Array.from({ length: 12 }, (_, index) => {
    const month = new Date(now.getFullYear(), now.getMonth() - index, 1);
    const label = month.toLocaleString('es-AR', { month: 'long', year: 'numeric' });
    return { label: label.charAt(0).toUpperCase() + label.slice(1), value: `${month.getFullYear()}-${month.getMonth()}` };
  });
};

export const EmpleadoExcelModal = ({ empleado, onClose }: { empleado: string | null; onClose: () => void }) => {
  const months = useMemo(lastMonths, []);
  const [month, setMonth] = useState(months[0].value);
  const [exporting, setExporting] = useState(false);
  useEffect(() => { if (empleado) setMonth(months[0].value); }, [empleado, months]);

  const download = async () => {
    if (!empleado) return;
    const [year, monthIndex] = month.split('-').map(Number);
    setExporting(true);
    try {
      const count = await exportEmpleadoMes(empleado, new Date(year, monthIndex, 1));
      if (!count) showAlert('Sin encomiendas', `${empleado} no recibió ni entregó encomiendas en ese mes.`);
      else onClose();
    } catch (error) {
      console.error('Error al exportar el Excel del empleado:', error);
      showAlert('Error', 'No se pudo generar el archivo Excel.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <AppModal visible={!!empleado} title={`Excel de ${empleado ?? ''}`} onClose={onClose}>
      <View style={{ gap: 14 }}>
        <Text style={styles.muted}>Las encomiendas que recibió o entregó en el mes, con todas las columnas y la hoja de resumen.</Text>
        <ChipGroup label="Mes" value={month} options={months} onChange={setMonth} />
        <Button title={exporting ? 'Generando...' : Platform.OS === 'web' ? 'Descargar Excel' : 'Compartir Excel'} icon="download-outline" disabled={exporting} onPress={() => void download()} />
      </View>
    </AppModal>
  );
};
