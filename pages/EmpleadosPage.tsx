import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { Text } from '../components/Typography';
import { Encomienda, UserProfile } from '../types';
import { getEncomiendasByDateRange } from '../services/encomiendaService';
import { getAllUsers, softDeleteUser, toggleUserBlockStatus, updateUserRole } from '../services/userService';
import { useAuth } from '../hooks/useAuth';
import { AppModal, Avatar, Button, ChipGroup, Divider, Icon, IconName, LoadingView, colors, confirmAction, showAlert, styles } from '../components/native';
import { exportEmpleadoMes } from '../components/ExportPanel';

const money = (value: number) => `$${value.toLocaleString('es-AR')}`;

type Period = 'today' | 'month';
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

const SummaryCard = ({ title, value, icon, accent }: { title: string; value: string | number; icon: IconName; accent: string }) => (
  // Número arriba con el ícono al costado y el título debajo a todo el ancho: entra sin cortarse en pantallas angostas.
  <View style={[styles.card, { flex: 1, minWidth: '30%', borderLeftWidth: 4, borderLeftColor: accent, paddingVertical: 10, paddingHorizontal: 12 }]}>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
      <Text style={{ color: colors.text, fontSize: 22, fontWeight: '800' }} numberOfLines={1}>{value}</Text>
      <Icon name={icon} size={18} color={accent} />
    </View>
    <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '600', marginTop: 2 }} numberOfLines={2}>{title}</Text>
  </View>
);

const WorkerBar = ({ value, max, color }: { value: number; max: number; color: string }) => (
  <View style={{ height: 6, borderRadius: 3, backgroundColor: '#eef2f6', overflow: 'hidden' }}>
    <View style={{ width: `${max ? (value / max) * 100 : 0}%`, height: '100%', borderRadius: 3, backgroundColor: color }} />
  </View>
);

const PeriodSwitch = ({ period, onChange }: { period: Period; onChange: (period: Period) => void }) => {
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
const lastMonths = () => {
  const now = new Date();
  return Array.from({ length: 12 }, (_, index) => {
    const month = new Date(now.getFullYear(), now.getMonth() - index, 1);
    const label = month.toLocaleString('es-AR', { month: 'long', year: 'numeric' });
    return { label: label.charAt(0).toUpperCase() + label.slice(1), value: `${month.getFullYear()}-${month.getMonth()}` };
  });
};

const EmpleadoExcelModal = ({ empleado, onClose }: { empleado: string | null; onClose: () => void }) => {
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

const WorkerStats = ({ workers }: { workers: WorkerStat[] }) => {
  const [excelFor, setExcelFor] = useState<string | null>(null);
  const maxReceived = Math.max(0, ...workers.map(worker => worker.received));
  const maxDelivered = Math.max(0, ...workers.map(worker => worker.delivered));

  return (
    <View style={[styles.card, { gap: 12 }]}>
      <Text style={styles.sectionTitle}>Rendimiento por empleado</Text>
      {!workers.length && <Text style={styles.muted}>No hay movimientos de empleados en este período.</Text>}
      {workers.map((worker, index) => (
        <View key={worker.name} style={{ flexDirection: 'row', gap: 12, alignItems: 'center', paddingTop: 12, borderTopWidth: 1, borderTopColor: '#f1f5f9' }}>
          <View>
            <Avatar name={worker.name} size={40} />
            {index === 0 && (
              <View style={{ position: 'absolute', right: -4, bottom: -4, width: 20, height: 20, borderRadius: 10, backgroundColor: '#f59e0b', borderWidth: 2, borderColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="star" size={10} color="#fff" />
              </View>
            )}
          </View>
          <View style={{ flex: 1, gap: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <View style={{ flex: 1, gap: 1 }}>
                <Text style={{ color: colors.text, fontSize: 15, fontWeight: '700' }} numberOfLines={2}>{worker.name}</Text>
                <Text style={{ color: colors.text, fontSize: 14, fontWeight: '800' }}>{money(worker.receivedAmount)}</Text>
              </View>
              <Button title={`Excel de ${worker.name}`} icon="download-outline" iconOnly compact variant="ghost" onPress={() => setExcelFor(worker.name)} />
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
      <Text style={styles.muted}>El monto es lo cobrado en las encomiendas que recibió cada uno. Se cuentan las encomiendas creadas en el período. Con el botón de descarga bajás el Excel del mes de cada empleado.</Text>
      <EmpleadoExcelModal empleado={excelFor} onClose={() => setExcelFor(null)} />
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

const EmpleadosPage = () => {
  const [monthEncomiendas, setMonthEncomiendas] = useState<Encomienda[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [period, setPeriod] = useState<Period>('month');

  const loadEncomiendas = useCallback(async (showLoader = true) => {
    if (showLoader) setLoading(true);
    setLoadError(false);
    try {
      const now = new Date();
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      setMonthEncomiendas(await getEncomiendasByDateRange(startOfMonth, now));
    } catch (error) {
      console.error('Error al cargar estadísticas de empleados:', error);
      setLoadError(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { void loadEncomiendas(); }, [loadEncomiendas]);

  const workers = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return summarizeWorkers(period === 'today' ? monthEncomiendas.filter(item => item.fechaCreacion.toDate() >= startOfToday) : monthEncomiendas);
  }, [monthEncomiendas, period]);

  const totalReceived = workers.reduce((total, worker) => total + worker.received, 0);
  const totalDelivered = workers.reduce((total, worker) => total + worker.delivered, 0);

  if (loading) return <LoadingView message="Cargando empleados..." />;

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[styles.content, { width: '100%', maxWidth: 1000, alignSelf: 'center' }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void loadEncomiendas(false); }} tintColor={colors.primary} />}
      >
        <Text style={styles.title}>Empleados</Text>
        {loadError && (
          <View style={[styles.card, { gap: 10 }]}>
            <Text style={{ color: colors.red, fontSize: 14 }}>No se pudieron cargar los movimientos de los empleados. Verificá tu conexión e intentá nuevamente.</Text>
            <Button title="Reintentar" icon="refresh" compact variant="outline" onPress={() => void loadEncomiendas()} />
          </View>
        )}
        <PeriodSwitch period={period} onChange={setPeriod} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          <SummaryCard icon="people-outline" title="Empleados" value={workers.length} accent={colors.primaryDark} />
          <SummaryCard icon="archive-outline" title="Recibidas" value={totalReceived} accent={colors.primary} />
          <SummaryCard icon="checkmark-done-outline" title="Entregadas" value={totalDelivered} accent="#22a55a" />
        </View>
        <WorkerStats workers={workers} />
        <UserManagement />
      </ScrollView>
    </View>
  );
};

export default EmpleadosPage;
