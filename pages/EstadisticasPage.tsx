import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { Text } from '../components/Typography';
import DateInput from '../components/DateInput';
import { Encomienda, AbonoEn, UserProfile } from '../types';
import { getEncomiendasByDateRange } from '../services/encomiendaService';
import { exportToExcel } from '../services/excelService';
import { getAllUsers, softDeleteUser, toggleUserBlockStatus, updateUserRole } from '../services/userService';
import { useAuth } from '../hooks/useAuth';
import { AppModal, Avatar, Button, Divider, Icon, IconName, LoadingView, colors, confirmAction, showAlert, styles } from '../components/native';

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
      <View style={{ width: 30, height: 30, borderRadius: 9, backgroundColor: '#fff7ed', alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={17} color={colors.primaryDark} />
      </View>
      <Text style={{ flex: 1, color: colors.muted, fontSize: 14, fontWeight: '600' }} numberOfLines={2}>{title}</Text>
    </View>
    <Text style={{ color: colors.text, fontSize: 27, fontWeight: '800', marginTop: 5 }}>{value}</Text>
    <Text style={{ color: colors.muted, fontSize: 12, marginTop: 4 }}>{detail}</Text>
  </View>
);

type WorkerStat = { name: string; received: number; receivedAmount: number; delivered: number };

// Agrupa por nombre de trabajador: quién recibió (cargó) cada encomienda y quién la entregó.
const summarizeWorkers = (items: Encomienda[]): WorkerStat[] => {
  const map = new Map<string, WorkerStat>();
  const get = (name: string) => {
    if (!map.has(name)) map.set(name, { name, received: 0, receivedAmount: 0, delivered: 0 });
    return map.get(name)!;
  };
  for (const item of items) {
    if (item.recibioUsuario) {
      const worker = get(item.recibioUsuario);
      worker.received += 1;
      worker.receivedAmount += Number(item.precio) || 0;
    }
    if (item.entregoUsuario) get(item.entregoUsuario).delivered += 1;
  }
  return [...map.values()].sort((a, b) => (b.received + b.delivered) - (a.received + a.delivered) || a.name.localeCompare(b.name));
};

const WorkerBar = ({ value, max, color }: { value: number; max: number; color: string }) => (
  <View style={{ height: 6, borderRadius: 3, backgroundColor: '#eef2f6', overflow: 'hidden' }}>
    <View style={{ width: `${max ? (value / max) * 100 : 0}%`, height: '100%', borderRadius: 3, backgroundColor: color }} />
  </View>
);

const WorkerStats = ({ items }: { items: Encomienda[] }) => {
  const [period, setPeriod] = useState<'today' | 'month'>('month');
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const workers = useMemo(
    () => summarizeWorkers(period === 'today' ? items.filter(item => item.fechaCreacion.toDate() >= startOfToday) : items),
    [items, period],
  );
  const maxReceived = Math.max(0, ...workers.map(worker => worker.received));
  const maxDelivered = Math.max(0, ...workers.map(worker => worker.delivered));
  const periods: { key: 'today' | 'month'; label: string }[] = [{ key: 'today', label: 'Hoy' }, { key: 'month', label: 'Este mes' }];

  return (
    <View style={[styles.card, { gap: 12 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
        <Text style={styles.sectionTitle}>Rendimiento por trabajador</Text>
        <View style={{ flexDirection: 'row', padding: 3, borderRadius: 10, backgroundColor: '#eef2f6' }}>
          {periods.map(option => {
            const active = option.key === period;
            return (
              <Pressable
                key={option.key}
                onPress={() => setPeriod(option.key)}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: active ? colors.surface : 'transparent' }}
              >
                <Text style={{ fontSize: 13, fontWeight: '700', color: active ? colors.text : colors.muted }}>{option.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
      {!workers.length && <Text style={styles.muted}>No hay movimientos de trabajadores en este período.</Text>}
      {workers.map(worker => (
        <View key={worker.name} style={{ flexDirection: 'row', gap: 12, alignItems: 'center', paddingTop: 12, borderTopWidth: 1, borderTopColor: '#f1f5f9' }}>
          <Avatar name={worker.name} size={40} />
          <View style={{ flex: 1, gap: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
              <Text style={{ flex: 1, color: colors.text, fontSize: 15, fontWeight: '700' }} numberOfLines={1}>{worker.name}</Text>
              <Text style={{ color: colors.text, fontSize: 15, fontWeight: '800' }}>{money(worker.receivedAmount)}</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 14 }}>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={{ color: colors.muted, fontSize: 12 }}>Recibió <Text style={{ color: colors.text, fontWeight: '700' }}>{worker.received}</Text></Text>
                <WorkerBar value={worker.received} max={maxReceived} color={colors.primary} />
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={{ color: colors.muted, fontSize: 12 }}>Entregó <Text style={{ color: colors.text, fontWeight: '700' }}>{worker.delivered}</Text></Text>
                <WorkerBar value={worker.delivered} max={maxDelivered} color="#22a55a" />
              </View>
            </View>
          </View>
        </View>
      ))}
      <Text style={styles.muted}>El monto es lo cobrado en las encomiendas que recibió cada uno. Se cuentan las encomiendas creadas en el período.</Text>
    </View>
  );
};

const UserManagement = () => {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);

  const loadUsers = useCallback(async () => {
    setLoadError(false);
    try {
      const result = await getAllUsers();
      setUsers(result);
    } catch (error) {
      console.error('Error al cargar usuarios:', error);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadUsers(); }, [loadUsers]);

  const runUserAction = async (action: () => Promise<void>, message: string) => {
    try {
      await action();
      setSelectedUser(null);
      await loadUsers();
    } catch (error) {
      console.error(message, error);
      showAlert('Error', message);
    }
  };

  const changeRole = async (item: UserProfile) => {
    const nextRole = item.role === 'Admin' ? 'Empleado' : 'Admin';
    if (!await confirmAction('Cambiar rol', `¿Querés cambiar este usuario a ${nextRole}?`)) return;
    await runUserAction(() => updateUserRole(item.uid, nextRole), 'No se pudo cambiar el rol.');
  };

  const toggleBlock = async (item: UserProfile) => {
    const action = item.isBlocked ? 'desbloquear' : 'bloquear';
    if (!await confirmAction('Estado de usuario', `¿Querés ${action} a este usuario?`)) return;
    await runUserAction(() => toggleUserBlockStatus(item.uid, !item.isBlocked), `No se pudo ${action} al usuario.`);
  };

  const deleteUser = async (item: UserProfile) => {
    if (!await confirmAction('Eliminar usuario', '¿Seguro que querés eliminar a este usuario? Esta acción no se puede deshacer.')) return;
    await runUserAction(() => softDeleteUser(item.uid), 'No se pudo eliminar al usuario.');
  };

  if (loading) return <View style={[styles.card, { alignItems: 'center' }]}><Text style={styles.muted}>Cargando usuarios...</Text></View>;

  return (
    <View style={[styles.card, { gap: 12 }]}>
      <Text style={styles.sectionTitle}>Gestión de usuarios</Text>
      {loadError && (
        <View style={{ gap: 10 }}>
          <Text style={{ color: colors.red, fontSize: 14 }}>No se pudo cargar la lista. Verificá los permisos de administrador y tu conexión.</Text>
          <Button title="Reintentar" icon="refresh" compact variant="outline" onPress={() => void loadUsers()} />
        </View>
      )}
      {!users.length && <Text style={styles.muted}>No hay usuarios para mostrar.</Text>}
      {users.map(item => {
        const ownProfile = item.uid === currentUser?.uid;
        return (
          <View key={item.uid} style={{ flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 9, borderTopWidth: 1, borderTopColor: '#f1f5f9' }}>
            <Avatar name={item.displayName} photoURL={item.photoURL} size={44} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ color: colors.text, fontSize: 14, fontWeight: '700' }}>{item.displayName}{ownProfile ? ' (Vos)' : ''}</Text>
              <Text style={{ color: colors.muted, fontSize: 12 }}>{item.email}</Text>
              <Text style={{ color: item.isBlocked ? colors.red : colors.primaryDark, fontSize: 12, fontWeight: '700' }}>{item.role}{item.isBlocked ? ' · Bloqueado' : ''}</Text>
            </View>
            {!ownProfile && <Button title={`Administrar a ${item.displayName}`} icon="ellipsis-horizontal" iconOnly compact variant="ghost" onPress={() => setSelectedUser(item)} />}
          </View>
        );
      })}
      <AppModal visible={!!selectedUser} title="Administrar usuario" onClose={() => setSelectedUser(null)}>
        {selectedUser && (
          <View style={{ gap: 12 }}>
            <Text style={styles.sectionTitle}>{selectedUser.displayName}</Text>
            <Text style={styles.muted}>{selectedUser.email}</Text>
            <Divider />
            <Button title={selectedUser.role === 'Admin' ? 'Hacer empleado' : 'Hacer administrador'} icon={selectedUser.role === 'Admin' ? 'person-outline' : 'shield-checkmark-outline'} variant="outline" onPress={() => void changeRole(selectedUser)} />
            <Button title={selectedUser.isBlocked ? 'Desbloquear usuario' : 'Bloquear usuario'} icon={selectedUser.isBlocked ? 'lock-open-outline' : 'lock-closed-outline'} variant="secondary" onPress={() => void toggleBlock(selectedUser)} />
            <Button title="Eliminar usuario" icon="trash-outline" variant="danger" onPress={() => void deleteUser(selectedUser)} />
          </View>
        )}
      </AppModal>
    </View>
  );
};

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
        <WorkerStats items={monthEncomiendas} />

        <View style={[styles.card, { gap: 12 }]}>
          <Text style={styles.sectionTitle}>Exportar resumen por fecha</Text>
          <DateInput label="Desde" value={startDate} onChange={setStartDate} maximumDate={new Date()} />
          <DateInput label="Hasta" value={endDate} onChange={setEndDate} maximumDate={new Date()} />
          <Button title="Generar y compartir Excel" icon="download-outline" onPress={() => void exportSummary()} />
          <Text style={styles.muted}>Si no se seleccionan ambas fechas, se exportará el último mes completo.</Text>
        </View>

        <UserManagement />
      </ScrollView>
    </View>
  );
};

export default EstadisticasPage;
