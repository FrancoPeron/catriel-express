import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, useWindowDimensions, View } from 'react-native';
import { Text } from '../components/Typography';
import { ABONOS, Encomienda } from '../types';
import { getEncomiendasByDateRange } from '../services/encomiendaService';
import { useAuth } from '../hooks/useAuth';
import { money, startOfMonth } from '../utils/format';
import { Avatar, Button, Icon, IconName, LoadingView, colors, styles } from '../components/native';
import { EmpleadoExcelModal, Period, PeriodSwitch, SummaryCard } from '../components/StatsWidgets';

// Mi perfil: cada usuario ve lo que recibió y entregó él mismo (hoy o en el mes) y baja su Excel del mes.
// Las encomiendas del mes se leen una vez y se comparten con Estadísticas y Empleados (getEncomiendasByDateRange guarda 5 minutos).


export type ProfileLink = { key: string; label: string; icon: IconName };

type Props = {
  /** Accesos a otras secciones (Estadísticas y Empleados, solo para administradores). */
  links: ProfileLink[];
  onOpenLink: (key: string) => void;
  onLogout: () => void;
};

const PerfilPage = ({ links, onOpenLink, onLogout }: Props) => {
  const { user, userProfile } = useAuth();
  const phone = useWindowDimensions().width < 600;
  // El mismo nombre que se guarda al recibir o entregar una encomienda.
  const myName = user?.displayName || user?.email || '';
  const [monthItems, setMonthItems] = useState<Encomienda[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [period, setPeriod] = useState<Period>('month');
  const [excelOpen, setExcelOpen] = useState(false);

  const load = useCallback(async (showLoader = true) => {
    if (showLoader) setLoading(true);
    setLoadError(false);
    try {
      const now = new Date();
      setMonthItems(await getEncomiendasByDateRange(startOfMonth(now), now));
    } catch (error) {
      console.error('Error al cargar mis estadísticas:', error);
      setLoadError(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const stats = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const items = period === 'today' ? monthItems.filter(item => item.fechaCreacion.toDate() >= startOfToday) : monthItems;
    const received = items.filter(item => item.recibioUsuario === myName);
    const delivered = items.filter(item => item.entregoUsuario === myName);
    const amount = (list: Encomienda[]) => list.reduce((sum, item) => sum + (Number(item.precio) || 0), 0);
    return {
      received: received.length,
      delivered: delivered.length,
      cobrado: amount(received),
      abonos: ABONOS.map(abono => {
        const list = received.filter(item => item.abonoEn === abono);
        return { abono, count: list.length, total: amount(list) };
      }),
    };
  }, [monthItems, period, myName]);

  if (!userProfile) return null;

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[styles.content, { width: '100%', maxWidth: 720, alignSelf: 'center' }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(false); }} tintColor={colors.primary} />}
      >
        <View style={[styles.card, { flexDirection: 'row', alignItems: 'center', gap: 14 }]}>
          <Avatar name={userProfile.displayName} photoURL={userProfile.photoURL} size={60} />
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800' }} numberOfLines={2}>{userProfile.displayName}</Text>
            <Text style={{ color: colors.muted, fontSize: 13 }} numberOfLines={1}>{userProfile.email || user?.email}</Text>
            <Text style={{ alignSelf: 'flex-start', color: colors.primaryDark, backgroundColor: colors.primaryLight, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 3, overflow: 'hidden', fontSize: 12, fontWeight: '700', marginTop: 2 }}>{userProfile.role}</Text>
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <Text style={styles.sectionTitle}>Mis estadísticas</Text>
          <PeriodSwitch period={period} onChange={setPeriod} />
        </View>
        {loading ? (
          <LoadingView message="Cargando tus estadísticas..." />
        ) : loadError ? (
          <View style={[styles.card, { gap: 10 }]}>
            <Text style={{ color: colors.red, fontSize: 14 }}>No se pudieron cargar tus estadísticas. Verificá tu conexión e intentá nuevamente.</Text>
            <Button title="Reintentar" icon="refresh" compact variant="outline" onPress={() => void load()} />
          </View>
        ) : (
          <>
            {/* En teléfono las tarjetas van una abajo de la otra; en pantallas anchas, en fila. */}
            <View style={phone ? { gap: 10 } : { flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              <SummaryCard icon="archive-outline" title="Recibidas" value={stats.received} accent={colors.primary} style={phone && stackedCard} />
              <SummaryCard icon="checkmark-done-outline" title="Entregadas" value={stats.delivered} accent="#22a55a" style={phone && stackedCard} />
              <SummaryCard icon="cash-outline" title="Cobrado" value={money(stats.cobrado)} accent={colors.primaryDark} style={phone && stackedCard} />
            </View>
            <View style={[styles.card, { gap: 4 }]}>
              <Text style={[styles.sectionTitle, { marginBottom: 4 }]}>Cobrado por forma de pago</Text>
              {stats.abonos.map(entry => (
                <View key={entry.abono} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, borderTopWidth: 1, borderTopColor: '#f1f5f9' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.text, fontSize: 14, fontWeight: '600' }}>{entry.abono}</Text>
                    <Text style={{ color: colors.muted, fontSize: 12 }}>{entry.count} {entry.count === 1 ? 'encomienda' : 'encomiendas'}</Text>
                  </View>
                  <Text style={{ textAlign: 'right', color: colors.text, fontSize: 14, fontWeight: '800' }}>{money(entry.total)}</Text>
                </View>
              ))}
              <Text style={[styles.muted, { marginTop: 4 }]}>Lo cobrado son las encomiendas que recibiste vos. Se cuentan las creadas en el período.</Text>
            </View>
          </>
        )}
        <Button title="Descargar mi Excel del mes" icon="download-outline" variant="outline" onPress={() => setExcelOpen(true)} />

        <View style={[styles.card, { paddingVertical: 4 }]}>
          {links.map((link, index) => (
            <Pressable key={link.key} onPress={() => onOpenLink(link.key)} accessibilityRole="button" style={[profileRow, index === 0 && { borderTopWidth: 0 }]}>
              <Icon name={link.icon} size={20} color={colors.text} />
              <Text style={{ flex: 1, color: colors.text, fontSize: 15, fontWeight: '700' }}>{link.label}</Text>
              <Icon name="chevron-forward" size={18} color={colors.muted} />
            </Pressable>
          ))}
          <Pressable onPress={onLogout} accessibilityRole="button" style={[profileRow, !links.length && { borderTopWidth: 0 }]}>
            <Icon name="log-out-outline" size={20} color={colors.red} />
            <Text style={{ flex: 1, color: colors.red, fontSize: 15, fontWeight: '700' }}>Cerrar sesión</Text>
          </Pressable>
        </View>
      </ScrollView>
      <EmpleadoExcelModal empleado={excelOpen ? myName : null} onClose={() => setExcelOpen(false)} />
    </View>
  );
};

const stackedCard = { flexGrow: 0, flexShrink: 0, flexBasis: 'auto' as const, minWidth: 0 };
const profileRow = { minHeight: 52, flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, paddingHorizontal: 4, borderTopWidth: 1, borderTopColor: '#e5e7eb' };

export default PerfilPage;
