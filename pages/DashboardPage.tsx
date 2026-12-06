import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Text, TextInput } from '../components/Typography';
import { Encomienda, EstadoEnvio, AbonoEn, PagoEn } from '../types';
import EncomiendaList from '../components/EncomiendaList';
import EncomiendaForm from '../components/EncomiendaForm';
import { deliveredMonthOf, deliveryDate, getEncomiendaByNumero, getEntregadosByMonth, getOfflineQueue, subscribeEncomiendasByEstado } from '../services/encomiendaService';
import { Button, ChipGroup, Icon, IconName, SelectField, colors, showAlert, styles } from '../components/native';
import MonthPicker from '../components/MonthPicker';

const ITEMS_PER_PAGE = 25;

// Sin acentos y en minúsculas: "clinica" encuentra "Clínica".
const normalize = (value: unknown) => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es-AR');
const FIRST_MONTH = '2025-10';

const monthKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

const DashboardPage = ({ isSyncing }: { isSyncing: boolean }) => {
  const currentMonth = useMemo(() => monthKey(new Date()), []);
  const [refreshing, setRefreshing] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [selectedEncomienda, setSelectedEncomienda] = useState<Encomienda | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  // Pestañas de estado: la lista siempre muestra uno solo (las que se están sincronizando van con "En camino").
  const [filterEstado, setFilterEstado] = useState<EstadoEnvio>(EstadoEnvio.EnCamino);
  const [filterAbono, setFilterAbono] = useState('');
  const [filterPagoEn, setFilterPagoEn] = useState('');
  const [filterUser, setFilterUser] = useState('');
  // Mes de entrega que se ve en "Entregados".
  const [deliveredMonth, setDeliveredMonth] = useState(currentMonth);
  const [filtersVisible, setFiltersVisible] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  // Búsqueda por número en el servidor: se recuerda cada respuesta para no volver a leerla.
  const numeroCache = useRef(new Map<number, Encomienda | null>());
  const [remote, setRemote] = useState<{ numero: number; item: Encomienda | null; loading: boolean } | null>(null);
  const [remoteVersion, setRemoteVersion] = useState(0);
  const listRef = useRef<ScrollView>(null);
  const searchInputRef = useRef<React.ElementRef<typeof TextInput>>(null);
  const { width } = useWindowDimensions();
  const isPhone = width < 600;
  const [searchFocused, setSearchFocused] = useState(false);

  // 1. En camino y En entrega: todas, en vivo. Si alguien carga o entrega desde otro teléfono, se ve solo.
  //    null = todavía no llegaron.
  const [enCamino, setEnCamino] = useState<Encomienda[] | null>(null);
  const [enEntrega, setEnEntrega] = useState<Encomienda[] | null>(null);
  useEffect(() => {
    const onError = (error: unknown) => {
      console.error('Error al escuchar encomiendas:', error);
      showAlert('Error', 'No se pudieron cargar las encomiendas. Verificá tu conexión e intentá nuevamente.');
    };
    const stopCamino = subscribeEncomiendasByEstado(EstadoEnvio.EnCamino, setEnCamino, error => { setEnCamino(current => current ?? []); onError(error); });
    const stopEntrega = subscribeEncomiendasByEstado(EstadoEnvio.EnEntrega, setEnEntrega, error => { setEnEntrega(current => current ?? []); onError(error); });
    return () => { stopCamino(); stopEntrega(); };
  }, []);

  // 2. Entregados: por mes de entrega, a pedido. Cada mes se lee una vez y queda guardado mientras la app está abierta.
  const [delivered, setDelivered] = useState<Record<string, Encomienda[]>>({});
  const deliveredRequested = useRef(new Set<string>());
  const loadDelivered = useCallback(async (month: string, force = false) => {
    if (!force && deliveredRequested.current.has(month)) return;
    deliveredRequested.current.add(month);
    try {
      const items = await getEntregadosByMonth(month);
      setDelivered(current => ({ ...current, [month]: items }));
    } catch (error) {
      deliveredRequested.current.delete(month);
      console.error('Error al cargar entregadas:', error);
      setDelivered(current => ({ ...current, [month]: current[month] ?? [] }));
      showAlert('Error', 'No se pudieron cargar las encomiendas entregadas. Verificá tu conexión e intentá nuevamente.');
    }
  }, []);
  useEffect(() => {
    if (filterEstado === EstadoEnvio.Entregado) void loadDelivered(deliveredMonth);
  }, [filterEstado, deliveredMonth, loadDelivered]);

  // 3. Cambios hechos sin conexión que todavía no se subieron: se aplican encima de lo que vino del servidor.
  const [queue, setQueue] = useState<Awaited<ReturnType<typeof getOfflineQueue>>>([]);
  const refreshQueue = useCallback(async () => {
    try {
      setQueue(await getOfflineQueue());
    } catch (error) {
      console.warn('No se pudo leer la cola offline:', error);
    }
  }, []);
  useEffect(() => {
    if (!isSyncing) void refreshQueue();
  }, [isSyncing, refreshQueue]);

  // Después de guardar o cambiar algo: las activas se actualizan solas; se vuelve a pedir solo el mes de entregadas visible.
  const reloadData = useCallback(async () => {
    await refreshQueue();
    const months = Array.from(deliveredRequested.current);
    deliveredRequested.current.clear();
    setDelivered({});
    if (months.length || filterEstado === EstadoEnvio.Entregado) await loadDelivered(deliveredMonth, true);
  }, [refreshQueue, loadDelivered, deliveredMonth, filterEstado]);

  const refresh = () => {
    setRefreshing(true);
    void reloadData().finally(() => setRefreshing(false));
  };

  useEffect(() => {
    if (filterEstado === EstadoEnvio.Entregado && !delivered[deliveredMonth]) void loadDelivered(deliveredMonth);
  }, [delivered, deliveredMonth, filterEstado, loadDelivered]);

  // Todo lo que llegó del servidor, con los cambios offline aplicados encima.
  const encomiendas = useMemo(() => {
    const byId = new Map<string, Encomienda>();
    for (const item of [...(enCamino ?? []), ...(enEntrega ?? []), ...(delivered[deliveredMonth] ?? [])]) {
      if (item.id) byId.set(item.id, item);
    }
    const created: Encomienda[] = [];
    for (const action of queue) {
      if (action.type === 'CREATE') {
        created.push({ ...action.payload, id: action.tempId, isOffline: true, estado: EstadoEnvio.Sincronizando, numeroComprobante: 0 });
      } else if (action.type === 'UPDATE') {
        const existing = byId.get(action.payload.id);
        if (existing) byId.set(action.payload.id, { ...existing, ...action.payload.changes, isOffline: true });
      } else {
        byId.delete(action.payload.id);
      }
    }
    return [...created, ...byId.values()];
  }, [enCamino, enEntrega, delivered, deliveredMonth, queue]);

  const users = useMemo(() => {
    const unique = new Set<string>();
    encomiendas.forEach(item => {
      if (item.recibioUsuario) unique.add(item.recibioUsuario);
      if (item.entregoUsuario) unique.add(item.entregoUsuario);
    });
    return Array.from(unique).sort();
  }, [encomiendas]);

  const matchesTab = (item: Encomienda, tab: EstadoEnvio) => {
    if (tab === EstadoEnvio.EnCamino) return item.estado === tab || item.estado === EstadoEnvio.Sincronizando;
    if (tab === EstadoEnvio.Entregado) return item.estado === tab && deliveredMonthOf(item) === deliveredMonth;
    return item.estado === tab;
  };

  const searched = useMemo(() => {
    const search = normalize(searchTerm.trim());
    return encomiendas
      .filter(item => !search || [
        item.remitente,
        item.destinatario,
        item.domicilio,
        item.remitenteDomicilio,
        item.observaciones,
        String(item.numeroComprobante || ''),
      ].some(value => normalize(value).includes(search)))
      .filter(item => !filterAbono || item.abonoEn === filterAbono)
      .filter(item => !filterPagoEn || item.pagoEn === filterPagoEn)
      .filter(item => !filterUser || item.recibioUsuario === filterUser || item.entregoUsuario === filterUser);
  }, [encomiendas, searchTerm, filterAbono, filterPagoEn, filterUser]);

  const filtered = useMemo(() => {
    return searched
      .filter(item => matchesTab(item, filterEstado))
      .sort((a, b) => {
        if (a.isOffline !== b.isOffline) return a.isOffline ? -1 : 1;
        // Entregados: la última entregada primero. Activas: el número más alto (la más nueva) primero.
        if (filterEstado === EstadoEnvio.Entregado) return deliveryDate(b).getTime() - deliveryDate(a).getTime();
        return (b.numeroComprobante || 0) - (a.numeroComprobante || 0);
      });
  }, [searched, filterEstado, deliveredMonth]);

  // Si se escribe solo un número y no está en la pestaña actual, se pregunta al servidor por ese número
  // (una lectura, después de dejar de escribir). Así se encuentra cualquier encomienda, aunque sea vieja o de otro estado.
  const searchedNumber = /^\d+$/.test(searchTerm.trim()) ? Number(searchTerm.trim()) : null;
  const numberInTab = searchedNumber !== null && filtered.some(item => item.numeroComprobante === searchedNumber);
  useEffect(() => {
    if (searchedNumber === null || numberInTab) {
      setRemote(null);
      return;
    }
    const cached = numeroCache.current;
    if (cached.has(searchedNumber)) {
      setRemote({ numero: searchedNumber, item: cached.get(searchedNumber) ?? null, loading: false });
      return;
    }
    setRemote({ numero: searchedNumber, item: null, loading: true });
    let cancelled = false;
    const timer = setTimeout(() => {
      getEncomiendaByNumero(searchedNumber)
        .then(item => {
          cached.set(searchedNumber, item);
          if (!cancelled) setRemote({ numero: searchedNumber, item, loading: false });
        })
        .catch(error => {
          console.error('Error al buscar por número:', error);
          if (!cancelled) setRemote(null);
        });
    }, 600);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [searchedNumber, numberInTab, remoteVersion]);
  const refreshRemote = () => {
    numeroCache.current.clear();
    setRemoteVersion(value => value + 1);
  };

  const listPending = filterEstado === EstadoEnvio.EnCamino ? enCamino === null
    : filterEstado === EstadoEnvio.EnEntrega ? enEntrega === null
      : !delivered[deliveredMonth];

  const tabs: { value: EstadoEnvio; label: string; icon: IconName }[] = [
    { value: EstadoEnvio.EnCamino, label: 'En camino', icon: 'bus-outline' },
    { value: EstadoEnvio.EnEntrega, label: 'En entrega', icon: 'storefront-outline' },
    { value: EstadoEnvio.Entregado, label: 'Entregados', icon: 'checkmark-circle-outline' },
  ];

  const activeFilters = [filterAbono, filterPagoEn, filterUser].filter(Boolean).length;
  const clearFilters = () => {
    setFilterAbono('');
    setFilterPagoEn('');
    setFilterUser('');
  };

  const pageCount = Math.ceil(filtered.length / ITEMS_PER_PAGE);
  const visibleItems = filtered.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);
  useEffect(() => setCurrentPage(1), [searchTerm, filterEstado, filterAbono, filterPagoEn, filterUser, deliveredMonth]);
  useEffect(() => setCurrentPage(page => Math.min(page, Math.max(pageCount, 1))), [pageCount]);

  const openNewForm = () => {
    setSelectedEncomienda(null);
    setIsFormOpen(true);
  };
  const openEditForm = (item: Encomienda) => {
    setSelectedEncomienda(item);
    setIsFormOpen(true);
  };
  const closeForm = () => {
    setIsFormOpen(false);
    setSelectedEncomienda(null);
  };
  const handleSave = () => {
    closeForm();
    void reloadData();
  };


  return (
    <View style={styles.screen}>
      <ScrollView
        ref={listRef}
        contentContainerStyle={[styles.content, dashboardStyles.content]}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
      >
        <View style={[dashboardStyles.panel, isPhone && dashboardStyles.phonePanel]}>
          <View style={dashboardStyles.searchRow}>
            <View style={dashboardStyles.searchWrap}>
            <View style={dashboardStyles.searchIcon} pointerEvents="none">
              <Icon name="search-outline" size={19} color={colors.muted} />
            </View>
            <TextInput
              ref={searchInputRef}
              placeholder="Buscar por N°, nombre, dirección..."
              placeholderTextColor={colors.placeholder}
              value={searchTerm}
              onChangeText={setSearchTerm}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setSearchFocused(false)}
              style={[styles.field, dashboardStyles.searchField, searchFocused && dashboardStyles.focusedField]}
              returnKeyType="search"
              accessibilityLabel="Buscar encomiendas por número, nombre o dirección"
            />
            {!!searchTerm && (
              <Pressable onPress={() => setSearchTerm('')} accessibilityRole="button" accessibilityLabel="Borrar búsqueda" style={dashboardStyles.clearSearch} hitSlop={6}>
                <Icon name="close-circle" size={19} color={colors.muted} />
              </Pressable>
            )}
            </View>
            <View>
              <Button
                title={filtersVisible ? 'Ocultar filtros' : 'Filtros'}
                icon={filtersVisible ? 'close-circle-outline' : 'options-outline'}
                iconOnly={isPhone}
                iconColor="#000000"
                compact
                variant={filtersVisible || activeFilters > 0 ? 'secondary' : 'outline'}
                onPress={() => setFiltersVisible(value => !value)}
              />
              {activeFilters > 0 && (
                <View style={dashboardStyles.filterBadge} pointerEvents="none">
                  <Text style={dashboardStyles.filterBadgeText}>{activeFilters}</Text>
                </View>
              )}
            </View>
          </View>
          {filtersVisible && (
            <View style={dashboardStyles.filters}>
              <View style={[dashboardStyles.filterPair, isPhone && { flexDirection: 'column' }]}>
                <View style={{ flex: 1 }}>
                  <ChipGroup label="Abono" value={filterAbono} onChange={setFilterAbono} options={[
                    { label: 'Todos', value: '' },
                    { label: AbonoEn.Efectivo, value: AbonoEn.Efectivo, icon: 'cash-outline' },
                    { label: AbonoEn.Transferencia, value: AbonoEn.Transferencia, icon: 'swap-horizontal-outline' },
                    { label: AbonoEn.CuentaCorriente, value: AbonoEn.CuentaCorriente, icon: 'card-outline' },
                  ]} />
                </View>
                <View style={{ flex: isPhone ? undefined : 0.6 }}>
                  <ChipGroup label="Pago en" value={filterPagoEn} onChange={setFilterPagoEn} options={[
                    { label: 'Todos', value: '' },
                    { label: PagoEn.Origen, value: PagoEn.Origen, icon: 'arrow-up-circle-outline' },
                    { label: PagoEn.Destino, value: PagoEn.Destino, icon: 'arrow-down-circle-outline' },
                  ]} />
                </View>
              </View>
              <SelectField label="Usuario" value={filterUser} onChange={setFilterUser} options={[{ label: 'Todos los usuarios', value: '' }, ...users.map(value => ({ label: value, value }))]} />
              {activeFilters > 0 && (
                <View style={dashboardStyles.filterFooter}>
                  <Text style={styles.muted}>{activeFilters === 1 ? '1 filtro activo' : `${activeFilters} filtros activos`} · {filtered.length} resultados</Text>
                  <Button title="Limpiar filtros" icon="refresh" compact variant="ghost" onPress={clearFilters} />
                </View>
              )}
            </View>
          )}

          <View style={dashboardStyles.tabs} accessibilityRole="tablist">
            {tabs.map(tab => {
              const active = tab.value === filterEstado;
              return (
                <Pressable
                  key={tab.value}
                  onPress={() => setFilterEstado(tab.value)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  style={[dashboardStyles.tab, active && dashboardStyles.tabActive]}
                >
                  <Icon name={tab.icon} size={17} color={active ? colors.text : colors.muted} />
                  <Text style={[dashboardStyles.tabText, active && dashboardStyles.tabTextActive]} numberOfLines={1}>{tab.label}</Text>
                </Pressable>
              );
            })}
          </View>

          {filterEstado === EstadoEnvio.Entregado && (
            <MonthPicker label="Entregadas en" value={deliveredMonth} onChange={value => setDeliveredMonth(value || currentMonth)} min={FIRST_MONTH} max={currentMonth} />
          )}

          {remote && (
            <View style={dashboardStyles.remote}>
              <View style={dashboardStyles.remoteHeader}>
                <Icon name={remote.loading ? 'cloud-outline' : remote.item ? 'search' : 'alert-circle-outline'} size={16} color={colors.muted} />
                <Text style={dashboardStyles.remoteText}>
                  {remote.loading
                    ? `Buscando el N° ${remote.numero} en todas las encomiendas...`
                    : remote.item
                      ? `El N° ${remote.numero} está en «${remote.item.estado}»`
                      : `No existe ninguna encomienda con el N° ${remote.numero}`}
                </Text>
              </View>
              {remote.item && (
                <EncomiendaList
                  encomiendas={[remote.item]}
                  onEdit={openEditForm}
                  onDeleteSuccess={() => { refreshRemote(); void reloadData(); }}
                  onUpdateSuccess={() => { refreshRemote(); void reloadData(); }}
                />
              )}
            </View>
          )}

          {listPending
            ? (
              <View style={dashboardStyles.skeletonList} accessibilityLabel="Cargando encomiendas">
                {[0, 1, 2].map(index => (
                  <View key={index} style={dashboardStyles.skeletonCard}>
                    <View style={[dashboardStyles.skeletonLine, { width: '40%' }]} />
                    <View style={[dashboardStyles.skeletonBlock]} />
                    <View style={[dashboardStyles.skeletonLine, { width: '65%' }]} />
                  </View>
                ))}
              </View>
            )
            : (remote && !visibleItems.length) ? null : <EncomiendaList
                encomiendas={visibleItems}
                onEdit={openEditForm}
                onDeleteSuccess={() => void reloadData()}
                onUpdateSuccess={() => void reloadData()}
              />}

          {!listPending && pageCount > 1 && (
            <View style={dashboardStyles.pagination}>
              <Button title="Anterior" icon="chevron-back" compact variant="secondary" disabled={currentPage <= 1} onPress={() => setCurrentPage(page => Math.max(1, page - 1))} />
              <Text style={styles.muted}>Página {currentPage} de {pageCount}</Text>
              <Button title="Siguiente" icon="chevron-forward" iconRight compact variant="secondary" disabled={currentPage >= pageCount} onPress={() => setCurrentPage(page => Math.min(pageCount, page + 1))} />
            </View>
          )}
        </View>
      </ScrollView>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Crear nueva encomienda"
        onPress={openNewForm}
        style={({ pressed }) => [dashboardStyles.fab, isPhone && dashboardStyles.fabAboveSearch, pressed && { opacity: 0.82, transform: [{ scale: 0.96 }] }]}
      >
        <Icon name="add" size={32} color={colors.onPrimary} />
      </Pressable>
      {isPhone && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Buscar encomiendas"
          onPress={() => {
            listRef.current?.scrollTo({ y: 0, animated: true });
            searchInputRef.current?.focus();
          }}
          style={({ pressed }) => [dashboardStyles.fab, dashboardStyles.searchFab, pressed && { opacity: 0.82, transform: [{ scale: 0.96 }] }]}
        >
          <Icon name="search" size={22} color="#000000" />
        </Pressable>
      )}

      <EncomiendaForm isOpen={isFormOpen} onClose={closeForm} onSave={handleSave} encomienda={selectedEncomienda} />
    </View>
  );
};

const dashboardStyles = StyleSheet.create({
  skeletonList: { gap: 12 },
  skeletonCard: { padding: 16, gap: 12, borderRadius: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: '#eef2f6' },
  skeletonLine: { height: 14, borderRadius: 7, backgroundColor: '#eef2f6' },
  skeletonBlock: { height: 52, borderRadius: 10, backgroundColor: '#f4f7fa' },
  remote: { gap: 10 },
  remoteHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  remoteText: { flex: 1, color: colors.muted, fontSize: 14, fontWeight: '600' },
  tabs: { flexDirection: 'row', padding: 4, gap: 4, borderRadius: 12, backgroundColor: '#e8edf3' },
  tab: { flex: 1, minHeight: 42, paddingHorizontal: 6, borderRadius: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  tabActive: { backgroundColor: colors.surface, shadowColor: '#0f172a', shadowOpacity: 0.1, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 2 },
  tabText: { flexShrink: 1, color: colors.muted, fontSize: 14, fontWeight: '600' },
  tabTextActive: { color: colors.text, fontWeight: '700' },
  content: { width: '100%', maxWidth: 1000, alignSelf: 'center', paddingHorizontal: 14, paddingTop: 16, paddingBottom: 170 },
  panel: { padding: 24, borderRadius: 20, backgroundColor: colors.surface, gap: 14 },
  phonePanel: { padding: 0, borderRadius: 0, backgroundColor: 'transparent', gap: 14 },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  searchWrap: { flex: 1, justifyContent: 'center' },
  searchIcon: { position: 'absolute', left: 14, zIndex: 1 },
  clearSearch: { position: 'absolute', right: 12, width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  searchField: { minHeight: 48, borderRadius: 10, paddingLeft: 42, paddingRight: 40, paddingVertical: 10, fontSize: 15 },
  focusedField: { borderColor: colors.primaryDark },
  filters: { gap: 18, padding: 16, borderRadius: 14, backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#e2e8f0' },
  filterPair: { flexDirection: 'row', gap: 18 },
  filterFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, paddingTop: 4, borderTopWidth: 1, borderTopColor: '#e2e8f0' },
  filterBadge: { position: 'absolute', top: -6, right: -6, minWidth: 20, height: 20, paddingHorizontal: 5, borderRadius: 10, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.surface },
  filterBadgeText: { color: colors.onPrimary, fontSize: 11, fontWeight: '700' },
  pagination: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, flexWrap: 'wrap', paddingTop: 8 },
  fab: { position: 'absolute', right: 22, bottom: 22, width: 60, height: 60, alignItems: 'center', justifyContent: 'center', borderRadius: 30, backgroundColor: colors.primary, elevation: 6, shadowColor: '#0f172a', shadowOpacity: 0.2, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } },
  fabAboveSearch: { bottom: 96 },
  searchFab: { bottom: 22, width: 52, height: 52, borderRadius: 26, right: 26, backgroundColor: colors.surface, borderWidth: 1, borderColor: '#cbd5e1' },
});

export default DashboardPage;
