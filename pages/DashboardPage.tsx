import React, { useCallback, useDeferredValue, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Animated, Easing, LayoutChangeEvent, PanResponder, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Text, TextInput } from '../components/Typography';
import { Encomienda, EstadoEnvio, AbonoEn, PagoEn } from '../types';
import EncomiendaList from '../components/EncomiendaList';
import EncomiendaForm from '../components/EncomiendaForm';
import { deliveredMonthOf, deliveryDate, fetchEncomiendasByEstado, getEncomiendaByNumero, getEntregadosByMonth, getOfflineQueue, searchEncomiendasByNombre, subscribeEncomiendasByEstado } from '../services/encomiendaService';
import { Button, ChipGroup, Icon, IconName, colors, showAlert, styles } from '../components/native';
import MonthPicker from '../components/MonthPicker';
import { encomiendaSearchTexts, matchesWords, searchWords } from '../utils/textSearch';
import BrandIcon from '../public/logo-icon-pwa.svg';

const ITEMS_PER_PAGE = 25;
// En camino tiene miles de encomiendas: se traen de a 50 (las más nuevas) y se suman más al llegar a la última página.
const EN_CAMINO_BATCH = 50;

type TabPageProps = {
  items: Encomienda[];
  page: number;
  pending: boolean;
  hidden: boolean;
  header?: React.ReactNode;
  onEdit: (item: Encomienda) => void;
  onChanged: () => void;
  onStatusChanged: (estado: EstadoEnvio) => void;
  onPage: (page: number) => void;
  onHeight: (height: number) => void;
  width?: number;
  ignorePress: () => boolean;
  monthSeparators?: boolean;
  filterIcons?: { icon: IconName; label: string }[];
};

const PageArrow = ({ icon, label, disabled, onPress }: { icon: IconName; label: string; disabled: boolean; onPress: () => void }) => (
  <Pressable
    onPress={onPress}
    disabled={disabled}
    accessibilityRole="button"
    accessibilityLabel={label}
    accessibilityState={{ disabled }}
    hitSlop={6}
    style={({ pressed }) => [dashboardStyles.pagerButton, disabled && dashboardStyles.pagerButtonDisabled, pressed && { transform: [{ scale: 0.92 }] }]}
  >
    <Icon name={icon} size={20} color={disabled ? '#cbd5e1' : colors.primaryDark} />
  </Pressable>
);

// Una pestaña del carrusel. Está memorizada: al deslizar o cambiar de pestaña no se vuelve a armar.
const TabPage = React.memo(({ items, page, pending, hidden, header, onEdit, onChanged, onStatusChanged, onPage, onHeight, width, ignorePress, monthSeparators, filterIcons }: TabPageProps) => {
  const pageCount = Math.ceil(items.length / ITEMS_PER_PAGE);
  const current = Math.min(page, Math.max(pageCount, 1));
  const visible = useMemo(() => items.slice((current - 1) * ITEMS_PER_PAGE, current * ITEMS_PER_PAGE), [items, current]);
  return (
    <View style={[dashboardStyles.page, width !== undefined && { width }]} onLayout={(event: LayoutChangeEvent) => onHeight(event.nativeEvent.layout.height)}>
      {header}
      {pending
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
        : hidden ? null : <EncomiendaList encomiendas={visible} onEdit={onEdit} onDeleteSuccess={onChanged} onUpdateSuccess={onChanged} onStatusChanged={onStatusChanged} ignorePress={ignorePress} monthSeparators={monthSeparators} filterIcons={filterIcons} />}
      {!pending && pageCount > 1 && (
        // Una sola cápsula: ‹  Página 2 de 83  ›. Entra en una fila aun en el celular más angosto.
        <View style={dashboardStyles.pagination}>
          <View style={dashboardStyles.pager}>
            <PageArrow icon="chevron-back" label="Página anterior" disabled={current <= 1} onPress={() => onPage(Math.max(1, current - 1))} />
            <Text style={dashboardStyles.pagerText}>
              Página <Text style={dashboardStyles.pagerCurrent}>{current}</Text> de {pageCount}
            </Text>
            <PageArrow icon="chevron-forward" label="Página siguiente" disabled={current >= pageCount} onPress={() => onPage(Math.min(pageCount, current + 1))} />
          </View>
        </View>
      )}
    </View>
  );
});

// Sin acentos y en minúsculas: "clinica" encuentra "Clínica".
const normalize = (value: unknown) => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es-AR');
const FIRST_MONTH = '2025-10';

const monthKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

// Acciones que la barra inferior del celular dispara sobre esta pantalla.
export type DashboardHandle = { openNew: () => void; focusSearch: () => void; scrollToTop: () => void };

const DashboardPage = ({ isSyncing, hasBottomNav = false, ref }: { isSyncing: boolean; hasBottomNav?: boolean; ref?: React.Ref<DashboardHandle> }) => {
  const currentMonth = useMemo(() => monthKey(new Date()), []);
  const [refreshing, setRefreshing] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [selectedEncomienda, setSelectedEncomienda] = useState<Encomienda | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  // Pestañas de estado: la lista siempre muestra uno solo (las que se están sincronizando van con "En camino").
  const [filterEstado, setFilterEstado] = useState<EstadoEnvio>(EstadoEnvio.EnCamino);
  const [filterAbono, setFilterAbono] = useState('');
  const [filterPagoEn, setFilterPagoEn] = useState('');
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
    let stopEntrega: (() => void) | null = null;
    const startEntrega = () => {
      stopEntrega ??= subscribeEncomiendasByEstado(EstadoEnvio.EnEntrega, setEnEntrega, error => { setEnEntrega(current => current ?? []); onError(error); });
    };
    startEntregaRef.current = startEntrega;
    const fallback = setTimeout(startEntrega, 3000);
    return () => { clearTimeout(fallback); stopEntrega?.(); };
  }, []);
  const [enCaminoLimit, setEnCaminoLimit] = useState(EN_CAMINO_BATCH);
  useEffect(() => {
    const stopCamino = subscribeEncomiendasByEstado(EstadoEnvio.EnCamino, items => {
      setEnCamino(items);
      setTimeout(() => startEntregaRef.current(), 300);
    }, error => {
      setEnCamino(current => current ?? []);
      console.error('Error al escuchar encomiendas:', error);
      showAlert('Error', 'No se pudieron cargar las encomiendas. Verificá tu conexión e intentá nuevamente.');
      startEntregaRef.current();
    }, enCaminoLimit);
    return stopCamino;
  }, [enCaminoLimit]);
  const enCaminoHasMore = (enCamino?.length ?? 0) >= enCaminoLimit;
  const startEntregaRef = useRef<() => void>(() => undefined);
  useEffect(() => { if (filterEstado === EstadoEnvio.EnEntrega) startEntregaRef.current(); }, [filterEstado]);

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
    const active = filterEstado === EstadoEnvio.EnCamino ? setEnCamino : filterEstado === EstadoEnvio.EnEntrega ? setEnEntrega : null;
    void Promise.all([
      reloadData(),
      active ? fetchEncomiendasByEstado(filterEstado, filterEstado === EstadoEnvio.EnCamino ? enCaminoLimit : undefined).then(active).catch(error => console.error('No se pudo refrescar:', error)) : null,
    ]).finally(() => setRefreshing(false));
  };

  useEffect(() => {
    if (filterEstado === EstadoEnvio.Entregado && !delivered[deliveredMonth]) void loadDelivered(deliveredMonth);
  }, [delivered, deliveredMonth, filterEstado, loadDelivered]);

  // Búsqueda por nombre en el servidor (las de En camino que no están cargadas), después de dejar de escribir.
  const [remoteMatches, setRemoteMatches] = useState<Encomienda[]>([]);
  useEffect(() => {
    const term = searchTerm.trim();
    if (term.length < 3 || /^\d+$/.test(term)) {
      setRemoteMatches(current => (current.length ? [] : current));
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      searchEncomiendasByNombre(term)
        .then(items => { if (!cancelled) setRemoteMatches(items); })
        .catch(error => console.warn('No se pudo buscar en el servidor:', error));
    }, 500);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [searchTerm]);

  // Todo lo que llegó del servidor, con los cambios offline aplicados encima.
  const encomiendas = useMemo(() => {
    const byId = new Map<string, Encomienda>();
    for (const item of [...remoteMatches, ...(enCamino ?? []), ...(enEntrega ?? []), ...Object.values(delivered).flat()]) {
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
  }, [remoteMatches, enCamino, enEntrega, delivered, queue]);

  const matchesTab = (item: Encomienda, tab: EstadoEnvio) => {
    if (tab === EstadoEnvio.EnCamino) return item.estado === tab || item.estado === EstadoEnvio.Sincronizando;
    if (tab === EstadoEnvio.Entregado) return item.estado === tab && deliveredMonthOf(item) === deliveredMonth;
    return item.estado === tab;
  };

  // Los textos de búsqueda de cada encomienda se preparan una sola vez, no en cada tecla (utils/textSearch:
  // sin acentos, mayúsculas, puntos ni espacios dobles, palabras en cualquier orden, cada parte con su domicilio).
  // Y la lista se filtra con un valor "diferido": el teclado nunca espera a la lista.
  const searchIndex = useMemo(() => new Map(encomiendas.map(item => [item, encomiendaSearchTexts(item)])), [encomiendas]);
  const deferredSearch = useDeferredValue(searchTerm);
  const searched = useMemo(() => {
    const words = searchWords(deferredSearch);
    return encomiendas
      .filter(item => !words.length || matchesWords(searchIndex.get(item) ?? [], words))
      .filter(item => !filterAbono || item.abonoEn === filterAbono)
      .filter(item => !filterPagoEn || item.pagoEn === filterPagoEn);
  }, [encomiendas, searchIndex, deferredSearch, filterAbono, filterPagoEn]);

  // Las tres pestañas a la vez, cada una ordenada a su manera. No dependen de la pestaña elegida,
  // así cambiar de pestaña no recalcula ni vuelve a armar ninguna lista.
  const byTab = useMemo(() => {
    const result = {} as Record<EstadoEnvio, Encomienda[]>;
    for (const tab of [EstadoEnvio.EnCamino, EstadoEnvio.EnEntrega, EstadoEnvio.Entregado]) {
      result[tab] = searched
        .filter(item => matchesTab(item, tab))
        .sort((a, b) => {
          if (a.isOffline !== b.isOffline) return a.isOffline ? -1 : 1;
          // Entregados: la última entregada primero. Activas: el número más alto (la más nueva) primero.
          if (tab === EstadoEnvio.Entregado) return deliveryDate(b).getTime() - deliveryDate(a).getTime();
          return (b.numeroComprobante || 0) - (a.numeroComprobante || 0);
        });
    }
    return result;
  }, [searched, deliveredMonth]);
  const filtered = byTab[filterEstado] ?? [];

  // En camino: al llegar a la última página cargada se piden 50 más.
  const enCaminoPages = Math.ceil((byTab[EstadoEnvio.EnCamino]?.length ?? 0) / ITEMS_PER_PAGE);
  useEffect(() => {
    if (filterEstado !== EstadoEnvio.EnCamino || searchTerm.trim() || !enCaminoHasMore) return;
    if (currentPage >= enCaminoPages) setEnCaminoLimit(limit => limit + EN_CAMINO_BATCH);
  }, [filterEstado, searchTerm, enCaminoHasMore, currentPage, enCaminoPages]);

  // Búsqueda general: mientras hay texto, las pestañas se desactivan y se ve una sola lista
  // con todos los estados mezclados, la más reciente primero.
  const isSearching = deferredSearch.trim().length > 0;
  const searchResults = useMemo(() => {
    if (!isSearching) return [];
    const time = (item: Encomienda) => item.fechaCreacion?.toDate?.().getTime() ?? Date.now();
    return [...searched].sort((a, b) => {
      if (a.isOffline !== b.isOffline) return a.isOffline ? -1 : 1;
      return time(b) - time(a) || (b.numeroComprobante || 0) - (a.numeroComprobante || 0);
    });
  }, [searched, isSearching]);
  // Al empezar a buscar se aseguran los datos de todos los estados (En entrega y las entregadas del mes actual).
  useEffect(() => {
    if (!isSearching) return;
    startEntregaRef.current();
    void loadDelivered(currentMonth);
  }, [isSearching, currentMonth, loadDelivered]);
  const searchPending = enCamino === null || enEntrega === null || !delivered[currentMonth];

  // Si se escribe solo un número y no está en la pestaña actual, se pregunta al servidor por ese número
  // (una lectura, después de dejar de escribir). Así se encuentra cualquier encomienda, aunque sea vieja o de otro estado.
  const searchedNumber = /^\d+$/.test(searchTerm.trim()) ? Number(searchTerm.trim()) : null;
  const numberInTab = searchedNumber !== null && (isSearching ? searchResults : filtered).some(item => item.numeroComprobante === searchedNumber);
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

  const pendingByTab: Record<string, boolean> = {
    [EstadoEnvio.EnCamino]: enCamino === null,
    [EstadoEnvio.EnEntrega]: enEntrega === null,
    [EstadoEnvio.Entregado]: !delivered[deliveredMonth],
  };

  const tabs: { value: EstadoEnvio; label: string; icon: IconName }[] = [
    { value: EstadoEnvio.EnCamino, label: 'En camino', icon: 'bus-outline' },
    { value: EstadoEnvio.EnEntrega, label: 'En entrega', icon: 'storefront-outline' },
    { value: EstadoEnvio.Entregado, label: 'Entregados', icon: 'checkmark-circle-outline' },
  ];

  const activeFilters = [filterAbono, filterPagoEn].filter(Boolean).length;
  // El ícono de cada filtro activo se repite en las tarjetas, al lado del estado.
  const filterIcons = useMemo(() => {
    const icons: { icon: IconName; label: string }[] = [];
    const abonoIcons: Record<string, IconName> = { [AbonoEn.Efectivo]: 'cash-outline', [AbonoEn.Transferencia]: 'swap-horizontal-outline', [AbonoEn.CuentaCorriente]: 'card-outline' };
    const pagoIcons: Record<string, IconName> = { [PagoEn.Origen]: 'arrow-up-circle-outline', [PagoEn.Destino]: 'arrow-down-circle-outline' };
    if (filterAbono && abonoIcons[filterAbono]) icons.push({ icon: abonoIcons[filterAbono], label: `Abono: ${filterAbono}` });
    if (filterPagoEn && pagoIcons[filterPagoEn]) icons.push({ icon: pagoIcons[filterPagoEn], label: `Pago en: ${filterPagoEn}` });
    return icons.length ? icons : undefined;
  }, [filterAbono, filterPagoEn]);

  // Carrusel: las tres listas están armadas una al lado de la otra (no se rearman al cambiar de pestaña)
  // y se corren con una animación nativa. La posición sale siempre de la pestaña elegida: no puede quedar desfasada.
  const nativeDriver = Platform.OS !== 'web';
  const [pagerWidth, setPagerWidth] = useState(0);
  const [pageHeights, setPageHeights] = useState<Record<string, number>>({});
  const tabIndex = tabs.findIndex(tab => tab.value === filterEstado);
  const pagerX = useRef(new Animated.Value(0)).current;
  const pagerState = useRef({ index: 0, width: 0 });
  pagerState.current = { index: tabIndex, width: pagerWidth };
  const lastSwipe = useRef(0);
  const ignorePress = useCallback(() => Date.now() - lastSwipe.current < 400, []);
  const slideTo = useCallback((index: number) => {
    Animated.timing(pagerX, { toValue: -index * pagerState.current.width, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: nativeDriver }).start();
  }, [pagerX, nativeDriver]);
  // Al cambiar de pestaña (tocándola o deslizando) o de ancho de pantalla, el carrusel va a su lugar.
  useEffect(() => { if (pagerWidth) slideTo(tabIndex); }, [tabIndex, pagerWidth, slideTo]);
  const pagerPan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => { lastSwipe.current = Date.now(); pagerX.stopAnimation(); },
    onPanResponderMove: (_, g) => {
      lastSwipe.current = Date.now();
      const { index, width: w } = pagerState.current;
      const atEdge = (g.dx > 0 && index === 0) || (g.dx < 0 && index === tabs.length - 1);
      pagerX.setValue(-index * w + (atEdge ? g.dx * 0.25 : g.dx));
    },
    onPanResponderRelease: (_, g) => {
      lastSwipe.current = Date.now();
      const { index, width: w } = pagerState.current;
      let next = index;
      if (g.dx < -w * 0.2 || g.vx < -0.35) next = Math.min(tabs.length - 1, index + 1);
      else if (g.dx > w * 0.2 || g.vx > 0.35) next = Math.max(0, index - 1);
      if (next !== index) setFilterEstado(tabs[next].value);
      else slideTo(index);
    },
    onPanResponderTerminate: () => slideTo(pagerState.current.index),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [pagerX, slideTo]);
  const heightSetters = useMemo(() => Object.fromEntries(tabs.map(tab => [tab.value, (height: number) =>
    setPageHeights(current => (Math.abs((current[tab.value] ?? 0) - height) < 1 ? current : { ...current, [tab.value]: height }))])), []);

  const monthHeader = useMemo(() => (
    <MonthPicker label="Entregadas en" value={deliveredMonth} onChange={value => setDeliveredMonth(value || currentMonth)} min={FIRST_MONTH} max={currentMonth} />
  ), [deliveredMonth, currentMonth]);

  const noopHeight = useCallback(() => undefined, []);
  const neverIgnore = useCallback(() => false, []);

  const reloadRef = useRef(reloadData);
  reloadRef.current = reloadData;
  const onChanged = useCallback(() => { void reloadRef.current(); }, []);
  // Al cambiar el estado de una encomienda se pasa a la pestaña de ese estado (las entregadas, al mes actual,
  // que es donde quedan las que se entregan hoy).
  const onStatusChanged = useCallback((estado: EstadoEnvio) => {
    if (estado === EstadoEnvio.Entregado) setDeliveredMonth(currentMonth);
    setFilterEstado(estado);
  }, [currentMonth]);

  // Al cambiar de pestaña o de página, la lista vuelve arriba (si no, se queda a mitad de la anterior).
  const firstScroll = useRef(true);
  useEffect(() => {
    if (firstScroll.current) { firstScroll.current = false; return; }
    // Sin animación: la lista cambia de alto al mismo tiempo y cortaría un desplazamiento suave a mitad de camino.
    listRef.current?.scrollTo({ y: 0, animated: false });
  }, [filterEstado, currentPage]);

  useEffect(() => setCurrentPage(1), [deferredSearch, filterEstado, filterAbono, filterPagoEn, deliveredMonth]);

  const openNewForm = () => {
    setSelectedEncomienda(null);
    setIsFormOpen(true);
  };
  const openEditForm = useCallback((item: Encomienda) => {
    setSelectedEncomienda(item);
    setIsFormOpen(true);
  }, []);
  const closeForm = () => {
    setIsFormOpen(false);
    setSelectedEncomienda(null);
  };
  const focusSearch = () => {
    listRef.current?.scrollTo({ y: 0, animated: true });
    searchInputRef.current?.focus();
  };
  useImperativeHandle(ref, () => ({
    openNew: openNewForm,
    focusSearch,
    scrollToTop: () => listRef.current?.scrollTo({ y: 0, animated: true }),
  }));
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
          {/* Barra de búsqueda: logo, buscador y filtros agrupados en una tarjeta blanca. */}
          <View style={[dashboardStyles.toolbar, isPhone && dashboardStyles.toolbarCard]}>
            <View style={dashboardStyles.searchRow}>
              {hasBottomNav && (
                <View style={dashboardStyles.brandIcon} accessibilityRole="image" accessibilityLabel="Catriel Express">
                  <BrandIcon width={34} height={32} />
                </View>
              )}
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
                style={[styles.field, dashboardStyles.searchField, isPhone && dashboardStyles.searchFieldInCard, searchFocused && dashboardStyles.focusedField]}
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
                {isPhone ? (
                  // En el celular: botón cuadrado del mismo tono que el buscador; se tiñe cuando hay filtros o el panel está abierto.
                  <Pressable
                    onPress={() => setFiltersVisible(value => !value)}
                    accessibilityRole="button"
                    accessibilityLabel={filtersVisible ? 'Ocultar filtros' : 'Mostrar filtros'}
                    accessibilityState={{ expanded: filtersVisible }}
                    style={({ pressed }) => [
                      dashboardStyles.filterButton,
                      (filtersVisible || activeFilters > 0) && dashboardStyles.filterButtonActive,
                      pressed && { transform: [{ scale: 0.94 }] },
                    ]}
                  >
                    <Icon name={filtersVisible ? 'close' : 'options-outline'} size={21} color={filtersVisible || activeFilters > 0 ? colors.primaryDark : colors.text} />
                  </Pressable>
                ) : (
                  <Button
                    title={filtersVisible ? 'Ocultar filtros' : 'Filtros'}
                    icon={filtersVisible ? 'close-circle-outline' : 'options-outline'}
                    iconColor="#000000"
                    compact
                    variant={filtersVisible || activeFilters > 0 ? 'secondary' : 'outline'}
                    onPress={() => setFiltersVisible(value => !value)}
                  />
                )}
                {activeFilters > 0 && (
                  <View style={dashboardStyles.filterBadge} pointerEvents="none">
                    <Text style={dashboardStyles.filterBadgeText}>{activeFilters}</Text>
                  </View>
                )}
              </View>
            </View>
            {filtersVisible && (
              <View style={[dashboardStyles.filters, isPhone && dashboardStyles.filtersInCard]}>
                <View style={[dashboardStyles.filterPair, isPhone && { flexDirection: 'column' }]}>
                  <View style={{ flex: 1 }}>
                    <ChipGroup label="Abono" deselectable value={filterAbono} onChange={setFilterAbono} options={[
                      { label: AbonoEn.Efectivo, value: AbonoEn.Efectivo, icon: 'cash-outline' },
                      { label: AbonoEn.Transferencia, value: AbonoEn.Transferencia, icon: 'swap-horizontal-outline' },
                      { label: AbonoEn.CuentaCorriente, value: AbonoEn.CuentaCorriente, icon: 'card-outline' },
                    ]} />
                  </View>
                  <View style={{ flex: isPhone ? undefined : 0.6 }}>
                    <ChipGroup label="Pago en" deselectable value={filterPagoEn} onChange={setFilterPagoEn} options={[
                      { label: PagoEn.Origen, value: PagoEn.Origen, icon: 'arrow-up-circle-outline' },
                      { label: PagoEn.Destino, value: PagoEn.Destino, icon: 'arrow-down-circle-outline' },
                    ]} />
                  </View>
                </View>
              </View>
            )}
          </View>

          <View style={[dashboardStyles.tabs, isSearching && dashboardStyles.tabsDisabled]} accessibilityRole="tablist" pointerEvents={isSearching ? 'none' : 'auto'}>
            {tabs.map(tab => {
              const active = tab.value === filterEstado && !isSearching;
              return (
                <Pressable
                  key={tab.value}
                  onPress={() => setFilterEstado(tab.value)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active, disabled: isSearching }}
                  style={[dashboardStyles.tab, active && dashboardStyles.tabActive]}
                >
                  <Icon name={tab.icon} size={17} color={active ? colors.text : colors.muted} />
                  <Text style={[dashboardStyles.tabText, active && dashboardStyles.tabTextActive]} numberOfLines={1}>{tab.label}</Text>
                </Pressable>
              );
            })}
          </View>

          {isSearching && (
            <View style={dashboardStyles.searchSummary}>
              <Icon name="layers-outline" size={16} color={colors.muted} />
              <Text style={dashboardStyles.remoteText}>
                {searchPending && !searchResults.length
                  ? 'Buscando en todos los estados...'
                  : `${searchResults.length === 1 ? '1 resultado' : `${searchResults.length} resultados`} en todos los estados`}
              </Text>
              <Pressable onPress={() => setSearchTerm('')} accessibilityRole="button" hitSlop={8}>
                <Text style={dashboardStyles.searchSummaryAction}>Limpiar</Text>
              </Pressable>
            </View>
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
                  onStatusChanged={onStatusChanged}
                />
              )}
            </View>
          )}

          {isSearching && (
            <TabPage
              items={searchResults}
              page={currentPage}
              pending={searchPending && !searchResults.length}
              hidden={!!remote && !searchResults.length}
              onEdit={openEditForm}
              onChanged={onChanged}
              onStatusChanged={onStatusChanged}
              onPage={setCurrentPage}
              onHeight={noopHeight}
              ignorePress={neverIgnore}
              monthSeparators
              filterIcons={filterIcons}
            />
          )}

          <View
            onLayout={event => { const w = event.nativeEvent.layout.width; if (w > 0) setPagerWidth(w); }}
            style={[dashboardStyles.pagerFrame, pageHeights[filterEstado] ? { height: pageHeights[filterEstado] } : undefined, isSearching && { display: 'none' }]}
            {...pagerPan.panHandlers}
          >
            {pagerWidth > 0 && (
              <Animated.View style={[dashboardStyles.pagerRow, { width: pagerWidth * tabs.length, transform: [{ translateX: pagerX }] }]}>
                {tabs.map(tab => (
                  <TabPage
                    key={tab.value}
                    width={pagerWidth}
                    items={byTab[tab.value]}
                    page={tab.value === filterEstado ? currentPage : 1}
                    pending={pendingByTab[tab.value]}
                    hidden={tab.value === filterEstado && !!remote && !byTab[tab.value].length}
                    header={tab.value === EstadoEnvio.Entregado ? monthHeader : undefined}
                    onEdit={openEditForm}
                    onChanged={onChanged}
                    onStatusChanged={onStatusChanged}
                    onPage={setCurrentPage}
                    onHeight={heightSetters[tab.value]}
                    ignorePress={ignorePress}
                    monthSeparators={tab.value !== EstadoEnvio.Entregado}
                    filterIcons={filterIcons}
                  />
                ))}
              </Animated.View>
            )}
          </View>
        </View>
      </ScrollView>

      {!hasBottomNav && <Pressable
        accessibilityRole="button"
        accessibilityLabel="Crear nueva encomienda"
        onPress={openNewForm}
        style={({ pressed }) => [dashboardStyles.fab, isPhone && dashboardStyles.fabAboveSearch, pressed && { opacity: 0.82, transform: [{ scale: 0.96 }] }]}
      >
        <Icon name="add" size={32} color={colors.onPrimary} />
      </Pressable>}
      {isPhone && !hasBottomNav && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Buscar encomiendas"
          onPress={focusSearch}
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
  pagerFrame: { overflow: 'hidden' },
  pagerRow: { flexDirection: 'row', alignItems: 'flex-start' },
  page: { gap: 14 },
  skeletonList: { gap: 12 },
  skeletonCard: { padding: 16, gap: 12, borderRadius: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: '#eef2f6' },
  skeletonLine: { height: 14, borderRadius: 7, backgroundColor: '#eef2f6' },
  skeletonBlock: { height: 52, borderRadius: 10, backgroundColor: '#f4f7fa' },
  remote: { gap: 10 },
  remoteHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  remoteText: { flex: 1, color: colors.muted, fontSize: 14, fontWeight: '600' },
  tabsDisabled: { opacity: 0.4 },
  searchSummary: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  searchSummaryAction: { color: colors.primaryDark, fontSize: 14, fontWeight: '700' },
  tabs: { flexDirection: 'row', padding: 4, gap: 4, borderRadius: 12, backgroundColor: '#e8edf3' },
  tab: { flex: 1, minHeight: 42, paddingHorizontal: 6, borderRadius: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  tabActive: { backgroundColor: colors.surface, shadowColor: '#0f172a', shadowOpacity: 0.1, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 2 },
  tabText: { flexShrink: 1, color: colors.muted, fontSize: 14, fontWeight: '600' },
  tabTextActive: { color: colors.text, fontWeight: '700' },
  content: { width: '100%', maxWidth: 1000, alignSelf: 'center', paddingHorizontal: 14, paddingTop: 16, paddingBottom: 170 },
  panel: { padding: 24, borderRadius: 20, backgroundColor: colors.surface, gap: 14 },
  phonePanel: { padding: 0, borderRadius: 0, backgroundColor: 'transparent', gap: 14 },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  toolbar: { gap: 14 },
  toolbarCard: { padding: 10, gap: 12, borderRadius: 18, backgroundColor: colors.surface, borderWidth: 1, borderColor: '#eef2f6', elevation: 2, shadowColor: '#0f172a', shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: 2 } },
  filtersInCard: { padding: 6, paddingTop: 12, borderRadius: 0, backgroundColor: 'transparent', borderWidth: 0, borderTopWidth: 1, borderColor: '#eef2f6' },
  searchFieldInCard: { backgroundColor: '#f4f6f9', borderColor: 'transparent' },
  brandIcon: { width: 40, height: 48, alignItems: 'center', justifyContent: 'center' },
  searchWrap: { flex: 1, justifyContent: 'center' },
  searchIcon: { position: 'absolute', left: 14, zIndex: 1 },
  clearSearch: { position: 'absolute', right: 12, width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  searchField: { minHeight: 48, borderRadius: 10, paddingLeft: 42, paddingRight: 40, paddingVertical: 10, fontSize: 15 },
  focusedField: { borderColor: colors.primaryDark },
  filters: { gap: 18, padding: 16, borderRadius: 14, backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#e2e8f0' },
  filterPair: { flexDirection: 'row', gap: 18 },
  filterButton: { width: 48, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f4f6f9' },
  filterButtonActive: { backgroundColor: colors.primaryLight },
  filterBadge: { position: 'absolute', top: -6, right: -6, minWidth: 20, height: 20, paddingHorizontal: 5, borderRadius: 10, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.surface },
  filterBadgeText: { color: colors.onPrimary, fontSize: 11, fontWeight: '700' },
  pagination: { paddingTop: 6 },
  // Ocupa todo el ancho, como las tarjetas: flechas en los extremos y la página al centro.
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, padding: 6, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: '#dbe1e8', elevation: 2, shadowColor: '#0f172a', shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: 2 } },
  pagerButton: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primaryLight },
  pagerButtonDisabled: { backgroundColor: '#f4f6f9' },
  pagerText: { flex: 1, textAlign: 'center', color: colors.muted, fontSize: 14, fontWeight: '600' },
  pagerCurrent: { color: colors.text, fontWeight: '800' },
  fab: { position: 'absolute', right: 22, bottom: 22, width: 60, height: 60, alignItems: 'center', justifyContent: 'center', borderRadius: 30, backgroundColor: colors.primary, elevation: 6, shadowColor: '#0f172a', shadowOpacity: 0.2, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } },
  fabAboveSearch: { bottom: 96 },
  searchFab: { bottom: 22, width: 52, height: 52, borderRadius: 26, right: 26, backgroundColor: colors.surface, borderWidth: 1, borderColor: '#cbd5e1' },
});

// Memorizada: abrir el perfil u otros cambios de la pantalla principal no vuelven a armar las listas.
export default React.memo(DashboardPage);
