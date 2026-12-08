// Estadísticas (solo administradores): lo cobrado hoy y en el mes por forma de pago, y el exportador a Excel.
import { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { Text } from '../components/Typography';
import ExportPanel from '../components/ExportPanel';
import { money, startOfMonth } from '../utils/format';
import { ResumenCobros, getResumenCobros, summarizeCobros } from '../services/encomiendaService';
import { Button, Icon, IconName, LoadingView, colors, styles } from '../components/native';


type Summary = ResumenCobros;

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
  const emptySummary = summarizeCobros([]);
  const [todaySummary, setTodaySummary] = useState<Summary>(emptySummary);
  const [monthSummary, setMonthSummary] = useState<Summary>(emptySummary);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(false);

  const loadEncomiendas = useCallback(async (showLoader = true) => {
    if (showLoader) setLoading(true);
    setLoadError(false);
    try {
      const now = new Date();
      // Los totales los suma el servidor: unas pocas lecturas en vez de una por encomienda del mes.
      const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const startOfTomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      const [today, month] = await Promise.all([
        getResumenCobros(startOfToday, startOfTomorrow),
        getResumenCobros(startOfMonth(now), startOfTomorrow),
      ]);
      setTodaySummary(today);
      setMonthSummary(month);
    } catch (error) {
      console.error('Error al cargar estadísticas:', error);
      setLoadError(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { void loadEncomiendas(); }, [loadEncomiendas]);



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

        <ExportPanel />

      </ScrollView>
    </View>
  );
};

export default EstadisticasPage;
