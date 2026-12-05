import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { Timestamp } from 'firebase/firestore';
import { Encomienda, EstadoEnvio, AbonoEn, PagoEn } from '../types';
import EncomiendaList from '../components/EncomiendaList';
import EncomiendaForm from '../components/EncomiendaForm';
import { getEncomiendasPage, getOfflineQueue } from '../services/encomiendaService';
import { Button, SelectField, colors, showAlert, styles } from '../components/native';

const ITEMS_PER_PAGE = 25;
const PAGE_SIZE = 25;
const FIRST_MONTH = '2025-10';
const monthNames = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

const makeMonthOptions = () => {
  const current = new Date();
  const first = new Date(Number(FIRST_MONTH.slice(0, 4)), Number(FIRST_MONTH.slice(5)) - 1, 1);
  const options: { label: string; value: string }[] = [];
  for (const date = new Date(current.getFullYear(), current.getMonth(), 1); date >= first; date.setMonth(date.getMonth() - 1)) {
    const value = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    options.push({ value, label: `${monthNames[date.getMonth()]} ${date.getFullYear()}` });
  }
  return options;
};

const statusOrder: Record<EstadoEnvio, number> = {
  [EstadoEnvio.Sincronizando]: 0,
  [EstadoEnvio.EnCamino]: 1,
  [EstadoEnvio.EnEntrega]: 2,
  [EstadoEnvio.Entregado]: 3,
};

const DashboardPage = ({ isSyncing }: { isSyncing: boolean }) => {
  const [encomiendas, setEncomiendas] = useState<Encomienda[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [selectedEncomienda, setSelectedEncomienda] = useState<Encomienda | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterEstado, setFilterEstado] = useState('');
  const [filterAbono, setFilterAbono] = useState('');
  const [filterPagoEn, setFilterPagoEn] = useState('');
  const [filterUser, setFilterUser] = useState('');
  const [filterMonth, setFilterMonth] = useState('');
  const [filtersVisible, setFiltersVisible] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [hasMoreFromServer, setHasMoreFromServer] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const cursorRef = useRef<Parameters<typeof getEncomiendasPage>[1]>(null);
  const encomiendasRef = useRef<Encomienda[]>([]);
  const listRef = useRef<ScrollView>(null);
  const searchInputRef = useRef<TextInput>(null);
  const { width } = useWindowDimensions();
  const isPhone = width < 600;
  const [searchFocused, setSearchFocused] = useState(false);

  const loadData = useCallback(async (showLoader = true, append = false) => {
    if (showLoader) setLoading(true);
    if (append) setLoadingMore(true);
    try {
      const page = await getEncomiendasPage(PAGE_SIZE, append ? cursorRef.current : null, filterMonth || undefined);
      const serverData = page.items;
      const queue = await getOfflineQueue();
      const offlineMap = new Map<string, Encomienda>();
      const idsToDelete = new Set<string>();
      const existingData = append ? encomiendasRef.current : [];
      const baseData = [...existingData, ...serverData];
      const selectedMonth = (value: Timestamp) => {
        const date = value.toDate();
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}` === filterMonth;
      };

      for (const action of queue) {
        if (action.type === 'CREATE') {
          if (filterMonth && !selectedMonth(action.payload.fechaCreacion)) continue;
          offlineMap.set(action.tempId, {
            ...action.payload,
            id: action.tempId,
            isOffline: true,
            estado: EstadoEnvio.Sincronizando,
            numeroComprobante: 0,
          });
        } else if (action.type === 'UPDATE') {
          const existing = offlineMap.get(action.payload.id) || baseData.find(item => item.id === action.payload.id);
          if (existing) offlineMap.set(action.payload.id, { ...existing, ...action.payload.changes, isOffline: true });
        } else {
          idsToDelete.add(action.payload.id);
          offlineMap.delete(action.payload.id);
        }
      }

      const online = baseData
        .filter(item => item.id && !idsToDelete.has(item.id))
        .map(item => {
          const pending = offlineMap.get(item.id!);
          if (!pending) return item;
          offlineMap.delete(item.id!);
          return { ...item, ...pending };
        });
      const nextEncomiendas = [...offlineMap.values(), ...online];
      encomiendasRef.current = nextEncomiendas;
      setEncomiendas(nextEncomiendas);
      cursorRef.current = page.cursor;
      setHasMoreFromServer(page.hasMore);
    } catch (error) {
      console.error('Error al cargar encomiendas:', error);
      showAlert('Error', 'No se pudieron cargar las encomiendas. Verificá tu conexión e intentá nuevamente.');
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
    }
  }, [filterMonth]);

  useEffect(() => {
    if (!isSyncing) void loadData();
  }, [isSyncing, loadData]);

  const refresh = () => {
    setRefreshing(true);
    void loadData(false);
  };

  const users = useMemo(() => {
    const unique = new Set<string>();
    encomiendas.forEach(item => {
      if (item.recibioUsuario) unique.add(item.recibioUsuario);
      if (item.entregoUsuario) unique.add(item.entregoUsuario);
    });
    return Array.from(unique).sort();
  }, [encomiendas]);

  const filtered = useMemo(() => {
    const search = searchTerm.trim().toLocaleLowerCase('es-AR');
    return encomiendas
      .filter(item => !search || [
        item.remitente,
        item.destinatario,
        item.domicilio,
        item.remitenteDomicilio,
        item.observaciones,
        String(item.numeroComprobante || ''),
      ].some(value => String(value || '').toLocaleLowerCase('es-AR').includes(search)))
      .filter(item => !filterEstado || item.estado === filterEstado)
      .filter(item => !filterAbono || item.abonoEn === filterAbono)
      .filter(item => !filterPagoEn || item.pagoEn === filterPagoEn)
      .filter(item => !filterUser || item.recibioUsuario === filterUser || item.entregoUsuario === filterUser)
      .sort((a, b) => {
        const stateDifference = (statusOrder[a.estado] ?? 99) - (statusOrder[b.estado] ?? 99);
        if (stateDifference) return stateDifference;
        if (a.isOffline !== b.isOffline) return a.isOffline ? -1 : 1;
        return (b.numeroComprobante || 0) - (a.numeroComprobante || 0);
      });
  }, [encomiendas, searchTerm, filterEstado, filterAbono, filterPagoEn, filterUser]);

  const pageCount = Math.ceil(filtered.length / ITEMS_PER_PAGE);
  const visibleItems = filtered.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);
  useEffect(() => setCurrentPage(1), [searchTerm, filterEstado, filterAbono, filterPagoEn, filterUser, filterMonth]);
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
    void loadData();
  };

  const nextPage = async () => {
    if (currentPage < pageCount) {
      setCurrentPage(page => page + 1);
      return;
    }
    if (!hasMoreFromServer || loading || loadingMore) return;
    await loadData(false, true);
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
            {isPhone ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={filtersVisible ? 'Ocultar filtros' : 'Mostrar filtros'}
                accessibilityState={{ expanded: filtersVisible }}
                onPress={() => setFiltersVisible(value => !value)}
                style={({ pressed }) => [dashboardStyles.filterButton, pressed && dashboardStyles.pressedButton]}
              >
                <View style={dashboardStyles.filterIcon}>
                  <View style={[dashboardStyles.filterLine, { width: 18 }]} />
                  <View style={[dashboardStyles.filterLine, { width: 12 }]} />
                  <View style={[dashboardStyles.filterLine, { width: 6 }]} />
                </View>
              </Pressable>
            ) : (
              <Button title={filtersVisible ? 'Ocultar filtros' : '▽  Filtros'} compact variant="outline" onPress={() => setFiltersVisible(value => !value)} />
            )}
          </View>
          {filtersVisible && (
            <View style={dashboardStyles.filters}>
              <SelectField label="Estado" value={filterEstado} options={[{ label: 'Todos los estados', value: '' }, ...Object.values(EstadoEnvio).map(value => ({ label: value, value }))]} onChange={setFilterEstado} />
              <SelectField label="Abono" value={filterAbono} options={[{ label: 'Todos los abonos', value: '' }, ...Object.values(AbonoEn).map(value => ({ label: value, value }))]} onChange={setFilterAbono} />
              <SelectField label="Pago en" value={filterPagoEn} options={[{ label: 'Todos los pagos', value: '' }, ...Object.values(PagoEn).map(value => ({ label: value, value }))]} onChange={setFilterPagoEn} />
              <SelectField label="Usuario" value={filterUser} options={[{ label: 'Todos los usuarios', value: '' }, ...users.map(value => ({ label: value, value }))]} onChange={setFilterUser} />
              <SelectField label="Mes" value={filterMonth} options={[{ label: 'Todos los meses', value: '' }, ...makeMonthOptions()]} onChange={setFilterMonth} />
            </View>
          )}

          {loading && !encomiendas.length
            ? <Text style={styles.muted}>Cargando encomiendas...</Text>
            : <EncomiendaList
                encomiendas={visibleItems}
                onEdit={openEditForm}
                onDeleteSuccess={() => void loadData()}
                onUpdateSuccess={() => void loadData()}
              />}

          {(pageCount > 1 || hasMoreFromServer) && (
            <View style={dashboardStyles.pagination}>
              <Button title="Anterior" compact variant="secondary" disabled={currentPage <= 1} onPress={() => setCurrentPage(page => Math.max(1, page - 1))} />
              <Text style={styles.muted}>Página {currentPage} de {Math.max(pageCount, 1)}</Text>
              <Button title={loadingMore ? 'Cargando...' : currentPage === pageCount && hasMoreFromServer ? 'Cargar más' : 'Siguiente'} compact variant="secondary" disabled={loading || loadingMore || (currentPage === pageCount && !hasMoreFromServer)} onPress={() => void nextPage()} />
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
        <Text style={dashboardStyles.fabText}>+</Text>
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
          <View style={dashboardStyles.searchIcon}>
            <View style={dashboardStyles.searchIconLens} />
            <View style={dashboardStyles.searchIconHandle} />
          </View>
        </Pressable>
      )}

      <EncomiendaForm isOpen={isFormOpen} onClose={closeForm} onSave={handleSave} encomienda={selectedEncomienda} />
    </View>
  );
};

const dashboardStyles = StyleSheet.create({
  content: { width: '100%', maxWidth: 1000, alignSelf: 'center', paddingHorizontal: 14, paddingTop: 16, paddingBottom: 170 },
  panel: { padding: 24, borderRadius: 20, backgroundColor: colors.surface, gap: 18 },
  phonePanel: { padding: 0, borderRadius: 0, backgroundColor: 'transparent', gap: 30 },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  searchField: { flex: 1, minHeight: 48, borderRadius: 8, paddingHorizontal: 16, paddingVertical: 10, fontSize: 15 },
  focusedField: { borderColor: colors.primaryDark },
  filterButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border, borderRadius: 8, backgroundColor: colors.surface },
  filterIcon: { height: 20, justifyContent: 'space-between', alignItems: 'center', paddingVertical: 2 },
  filterLine: { height: 2, borderRadius: 1, backgroundColor: '#111827' },
  pressedButton: { backgroundColor: '#f8fafc' },
  filters: { gap: 14 },
  pagination: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, flexWrap: 'wrap', paddingTop: 8 },
  fab: { position: 'absolute', right: 22, bottom: 22, width: 60, height: 60, alignItems: 'center', justifyContent: 'center', borderRadius: 30, backgroundColor: colors.primary, elevation: 6, shadowColor: '#0f172a', shadowOpacity: 0.2, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } },
  fabAboveSearch: { bottom: 96 },
  searchFab: { bottom: 22 },
  fabText: { color: colors.onPrimary, fontSize: 36, lineHeight: 42, fontWeight: '400', marginTop: -3 },
  searchIcon: { width: 24, height: 24, position: 'relative' },
  searchIconLens: { position: 'absolute', top: 1, left: 1, width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: colors.onPrimary },
  searchIconHandle: { position: 'absolute', width: 9, height: 2, right: 0, bottom: 3, borderRadius: 1, backgroundColor: colors.onPrimary, transform: [{ rotate: '45deg' }] },
});

export default DashboardPage;
