import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { Text } from '../components/Typography';
import DateInput from '../components/DateInput';
import { Encomienda, AbonoEn } from '../types';
import { getEncomiendasByDateRange } from '../services/encomiendaService';
import { exportToExcel } from '../services/excelService';
import { Button, Icon, IconName, LoadingView, colors, showAlert, styles } from '../components/native';

const dateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const money = (value: number) => `$${value.toLocaleString('es-AR')}`;

type Summary = {
  total: number;
  count: number;
  cash: number;
  cashCount: number;
  transfer: number;
  transferCount: number;
  account: number;
  accountCount: number;
};

const summarize = (items: Encomienda[]): Summary => {
  const cash = items.filter(item => item.abonoEn === AbonoEn.Efectivo);
  const transfer = items.filter(item => item.abonoEn === AbonoEn.Transferencia);
  const account = items.filter(item => item.abonoEn === AbonoEn.CuentaCorriente);
  return {
    total: items.reduce((total, item) => total + (Number(item.precio) || 0), 0),
    count: items.length,
    cash: cash.reduce((total, item) => total + (Number(item.precio) || 0), 0),
    cashCount: cash.length,
    transfer: transfer.reduce((total, item) => total + (Number(item.precio) || 0), 0),
    transferCount: transfer.length,
    account: account.reduce((total, item) => total + (Number(item.precio) || 0), 0),
    accountCount: account.length,
  };
};

const StatCard = ({ title, value, detail, icon }: { title: string; value: string | number; detail: string; icon: IconName }) => (
  <View style={[styles.card, { flex: 1, minWidth: '44%', borderLeftWidth: 4, borderLeftColor: colors.primary }]}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 40 }}>
      <View style={{ width: 30, height: 30, borderRadius: 9, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={17} color={colors.primaryDark} />
      </View>
      <Text style={{ flex: 1, color: colors.muted, fontSize: 14, fontWeight: '600' }} numberOfLines={2}>{title}</Text>
    </View>
    <Text style={{ color: colors.text, fontSize: 27, fontWeight: '800', marginTop: 5 }}>{value}</Text>
    <Text style={{ color: colors.muted, fontSize: 12, marginTop: 4 }}>{detail}</Text>
  </View>
);

const EstadisticasPage = () => {
  const [monthEncomiendas, setMonthEncomiendas] = useState<Encomienda[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);

  const loadEncomiendas = useCallback(async (showLoader = true) => {
    if (showLoader) setLoading(true);
    setLoadError(false);
    try {
      const now = new Date();
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      setMonthEncomiendas(await getEncomiendasByDateRange(startOfMonth, now));
    } catch (error) {
      console.error('Error al cargar estadísticas:', error);
      setLoadError(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { void loadEncomiendas(); }, [loadEncomiendas]);

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const todaySummary = useMemo(() => summarize(monthEncomiendas.filter(item => item.fechaCreacion.toDate() >= startOfToday)), [monthEncomiendas]);
  const monthSummary = useMemo(() => summarize(monthEncomiendas.filter(item => item.fechaCreacion.toDate() >= startOfMonth)), [monthEncomiendas]);

  const exportSummary = async () => {
    if (startDate && endDate && startDate > endDate) {
      showAlert('Rango de fechas inválido', 'La fecha inicial debe ser anterior o igual a la fecha final.');
      return;
    }
    let start: Date;
    let end: Date;
    let fileName: string;
    if (!startDate || !endDate) {
      const previousMonth = new Date(now.getFullYear(), now.getMonth(), 0);
      start = new Date(previousMonth.getFullYear(), previousMonth.getMonth(), 1);
      end = new Date(previousMonth.getFullYear(), previousMonth.getMonth() + 1, 0, 23, 59, 59, 999);
      const monthName = start.toLocaleString('es-AR', { month: 'long' });
      fileName = `Resumen_${monthName}_${start.getFullYear()}.xlsx`;
    } else {
      start = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
      end = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate(), 23, 59, 59, 999);
      fileName = `Resumen_${dateKey(start)}_a_${dateKey(end)}.xlsx`;
    }

    let rows;
    try {
      const items = await getEncomiendasByDateRange(start, end);
      rows = items.map(item => ({
        'N°': item.numeroComprobante,
        'Fecha': item.fechaCreacion.toDate().toLocaleDateString('es-AR'),
        'Remitente': item.remitente,
        'Destinatario': item.destinatario,
        'Observaciones': item.observaciones,
        'Estado': item.estado,
        'Precio': item.precio,
        'Abono En': item.abonoEn,
        'Pago En': item.pagoEn,
        'Recibió': item.recibioUsuario,
        'Entregó': item.entregoUsuario || '',
      }));
    } catch (error) {
      console.error('Error al consultar encomiendas para exportar:', error);
      showAlert('Error', 'No se pudieron consultar las encomiendas del período seleccionado.');
      return;
    }
    if (!rows.length) {
      showAlert('Sin resultados', 'No se encontraron encomiendas en el rango de fechas seleccionado.');
      return;
    }
    try {
      await exportToExcel(rows, fileName);
    } catch (error) {
      console.error('Error al exportar Excel:', error);
      showAlert('Error', 'No se pudo generar o compartir el archivo Excel.');
    }
  };

  if (loading) return <LoadingView message="Cargando estadísticas..." />;

  const SummaryGrid = ({ title, summary }: { title: string; summary: Summary }) => (
    <View style={{ gap: 10 }}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        <StatCard icon="trending-up-outline" title="Ganancias" value={money(summary.total)} detail={`${summary.count} encomiendas`} />
        <StatCard icon="cash-outline" title="Efectivo" value={money(summary.cash)} detail={`${summary.cashCount} encomiendas`} />
        <StatCard icon="swap-horizontal-outline" title="Transferencia" value={money(summary.transfer)} detail={`${summary.transferCount} encomiendas`} />
        <StatCard icon="card-outline" title="Cuenta corriente" value={money(summary.account)} detail={`${summary.accountCount} encomiendas`} />
      </View>
    </View>
  );

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[styles.content, { width: '100%', maxWidth: 1000, alignSelf: 'center' }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void loadEncomiendas(false); }} tintColor={colors.primary} />}
      >
        <Text style={styles.title}>Estadísticas</Text>
        {loadError && (
          <View style={[styles.card, { gap: 10 }]}>
            <Text style={{ color: colors.red, fontSize: 14 }}>No se pudieron cargar las encomiendas para las estadísticas. Verificá tu conexión e intentá nuevamente.</Text>
            <Button title="Reintentar" icon="refresh" compact variant="outline" onPress={() => void loadEncomiendas()} />
          </View>
        )}
        <SummaryGrid title="Rendimiento de hoy" summary={todaySummary} />
        <SummaryGrid title="Rendimiento del mes" summary={monthSummary} />

        <View style={[styles.card, { gap: 12 }]}>
          <Text style={styles.sectionTitle}>Exportar resumen por fecha</Text>
          <DateInput label="Desde" value={startDate} onChange={setStartDate} maximumDate={new Date()} />
          <DateInput label="Hasta" value={endDate} onChange={setEndDate} maximumDate={new Date()} />
          <Button title="Generar y compartir Excel" icon="download-outline" onPress={() => void exportSummary()} />
          <Text style={styles.muted}>Si no se seleccionan ambas fechas, se exportará el último mes completo.</Text>
        </View>

      </ScrollView>
    </View>
  );
};

export default EstadisticasPage;
