import React, { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { Text } from './Typography';
import DateInput from './DateInput';
import { Button, ChipGroup, Field, Icon, SelectField, colors, showAlert, styles } from './native';
import { AbonoEn, Encomienda, EstadoEnvio, PagoEn } from '../types';
import { getEncomiendasByDateRange } from '../services/encomiendaService';
import { exportToExcel } from '../services/excelService';
import type { Cell, SheetSpec } from '../services/excelBuilder';

// Exportar a Excel: se elige el período, se filtra y se ve al momento cuántas encomiendas salen y por cuánto.
// Las del período se piden una vez (1 lectura por encomienda, sin imágenes); los filtros se aplican en el teléfono.

type PeriodKey = 'hoy' | 'semana' | 'mes' | 'mesPasado' | 'personalizado';
type Detail = 'resumen' | 'completo';
type Range = { start: Date; end: Date; label: string; tag: string };

const money = (value: number) => `$${Math.round(value).toLocaleString('es-AR')}`;
const dayKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const shortDate = (date: Date) => date.toLocaleDateString('es-AR');
const normalize = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('es-AR').trim();
const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
const endOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);

const PERIODS: { label: string; value: PeriodKey }[] = [
  { label: 'Hoy', value: 'hoy' },
  { label: 'Esta semana', value: 'semana' },
  { label: 'Este mes', value: 'mes' },
  { label: 'Mes pasado', value: 'mesPasado' },
  { label: 'Elegir fechas', value: 'personalizado' },
];

const periodRange = (period: PeriodKey, from: Date | null, to: Date | null): Range | null => {
  const now = new Date();
  const monthName = (date: Date) => date.toLocaleString('es-AR', { month: 'long', year: 'numeric' });
  if (period === 'hoy') return { start: startOfDay(now), end: now, label: `Hoy, ${shortDate(now)}`, tag: dayKey(now) };
  if (period === 'semana') {
    const monday = startOfDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7)));
    return { start: monday, end: now, label: `Semana del ${shortDate(monday)} al ${shortDate(now)}`, tag: `semana_${dayKey(monday)}` };
  }
  if (period === 'mes') {
    const first = new Date(now.getFullYear(), now.getMonth(), 1);
    return { start: first, end: now, label: `${monthName(now)} (hasta hoy)`, tag: dayKey(first).slice(0, 7) };
  }
  if (period === 'mesPasado') {
    const first = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const last = endOfDay(new Date(now.getFullYear(), now.getMonth(), 0));
    return { start: first, end: last, label: monthName(first), tag: dayKey(first).slice(0, 7) };
  }
  if (!from || !to || from > to) return null;
  return { start: startOfDay(from), end: endOfDay(to), label: `Del ${shortDate(from)} al ${shortDate(to)}`, tag: `${dayKey(from)}_a_${dayKey(to)}` };
};

const ESTADOS = [EstadoEnvio.EnCamino, EstadoEnvio.EnEntrega, EstadoEnvio.Entregado];
const ABONOS = [AbonoEn.Efectivo, AbonoEn.Transferencia, AbonoEn.CuentaCorriente];
const PAGOS = [PagoEn.Origen, PagoEn.Destino];

type Filters = {
  estado: string;
  abono: string;
  pagoEn: string;
  recibio: string;
  entrego: string;
  cliente: string;
  soloContrareembolso: boolean;
};
const NO_FILTERS: Filters = { estado: '', abono: '', pagoEn: '', recibio: '', entrego: '', cliente: '', soloContrareembolso: false };

// Texto comparable: sin acentos ni mayúsculas, sin puntos ("S.A." = "sa"), otros signos como espacio y espacios simples.
const simplify = (text: string) => normalize(text).replace(/[.'´`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
// Cliente: todas las palabras escritas, en cualquier orden, dentro del remitente (nombre y domicilio)
// o dentro del destinatario (nombre y domicilio). Muchas se cargan como "HOSPITAL" con domicilio "CATRIEL".
const matchesCliente = (item: Encomienda, words: string[]) =>
  [`${item.remitente} ${item.remitenteDomicilio}`, `${item.destinatario} ${item.domicilio}`].some(party => {
    const text = simplify(party || '');
    return words.every(word => text.includes(word));
  });

const applyFilters = (items: Encomienda[], filters: Filters) => {
  const words = simplify(filters.cliente).split(' ').filter(Boolean);
  return items.filter(item =>
    (!filters.estado || item.estado === filters.estado)
    && (!filters.abono || item.abonoEn === filters.abono)
    && (!filters.pagoEn || item.pagoEn === filters.pagoEn)
    && (!filters.recibio || item.recibioUsuario === filters.recibio)
    && (!filters.entrego || item.entregoUsuario === filters.entrego)
    && (!filters.soloContrareembolso || (Number(item.contrareembolso) || 0) > 0)
    && (!words.length || matchesCliente(item, words)));
};

const describeFilters = (filters: Filters) => [
  filters.estado && `Estado: ${filters.estado}`,
  filters.abono && `Abono: ${filters.abono}`,
  filters.pagoEn && `Pago en: ${filters.pagoEn}`,
  filters.recibio && `Recibió: ${filters.recibio}`,
  filters.entrego && `Entregó: ${filters.entrego}`,
  filters.cliente.trim() && `Cliente: "${filters.cliente.trim()}"`,
  filters.soloContrareembolso && 'Solo con contrareembolso',
].filter(Boolean) as string[];

const price = (item: Encomienda) => Number(item.precio) || 0;

const buildSheets = (items: Encomienda[], detail: Detail, range: Range, filters: Filters, withSummary: boolean): SheetSpec[] => {
  const sorted = [...items].sort((a, b) => (a.numeroComprobante || 0) - (b.numeroComprobante || 0));
  const rows = sorted.map(item => {
    const base: Record<string, Cell> = {
      'N°': item.numeroComprobante,
      'Fecha': startOfDay(item.fechaCreacion.toDate()),
      'Estado': item.estado,
      'Remitente': item.remitente,
      'Destinatario': item.destinatario,
      'Abono en': item.abonoEn,
      'Pago en': item.pagoEn,
      'Precio': price(item),
      'Contrareembolso': Number(item.contrareembolso) || 0,
      'Recibió': item.recibioUsuario,
      'Entregó': item.entregoUsuario || '',
    };
    if (detail === 'completo') {
      Object.assign(base, {
        'Fecha de entrega': item.fechaEntrega ? startOfDay(item.fechaEntrega.toDate()) : '',
        'Domicilio remitente': item.remitenteDomicilio,
        'Teléfono remitente': item.remitenteTelefono || '',
        'Domicilio destinatario': item.domicilio,
        'Teléfono destinatario': item.destinatarioTelefono || '',
        'Dice contener': item.diceContener,
        'Cantidad': Number(item.cantidad) || 0,
        'Valor declarado': Number(item.valorDeclarado) || 0,
      });
    }
    base['Observaciones'] = item.observaciones || '';
    return base;
  });

  const group = (key: (item: Encomienda) => string) => {
    const map = new Map<string, { count: number; total: number }>();
    for (const item of items) {
      const name = key(item) || '(sin dato)';
      const entry = map.get(name) ?? { count: 0, total: 0 };
      entry.count += 1;
      entry.total += price(item);
      map.set(name, entry);
    }
    return [...map.entries()].sort((a, b) => b[1].total - a[1].total);
  };
  const workers = new Map<string, { received: number; amount: number; delivered: number }>();
  for (const item of items) {
    if (item.recibioUsuario) {
      const worker = workers.get(item.recibioUsuario) ?? { received: 0, amount: 0, delivered: 0 };
      worker.received += 1;
      worker.amount += price(item);
      workers.set(item.recibioUsuario, worker);
    }
    if (item.entregoUsuario) {
      const worker = workers.get(item.entregoUsuario) ?? { received: 0, amount: 0, delivered: 0 };
      worker.delivered += 1;
      workers.set(item.entregoUsuario, worker);
    }
  }
  const total = items.reduce((sum, item) => sum + price(item), 0);
  const filtersText = describeFilters(filters);
  const summary: Cell[][] = [
    ['Resumen de encomiendas'],
    ['Período', range.label],
    ['Filtros', filtersText.length ? filtersText.join(' · ') : 'Ninguno'],
    ['Generado', new Date().toLocaleString('es-AR')],
    [],
    ['Encomiendas', items.length],
    ['Total cobrado', '', total],
    [],
    ['Forma de abono', 'Encomiendas', 'Total'],
    ...group(item => item.abonoEn).map(([name, value]) => [name, value.count, value.total]),
    [],
    ['Estado', 'Encomiendas', 'Total'],
    ...group(item => item.estado).map(([name, value]) => [name, value.count, value.total]),
    [],
    ['Empleado', 'Recibió', 'Monto recibido', 'Entregó'],
    ...[...workers.entries()]
      .sort((a, b) => b[1].received + b[1].delivered - (a[1].received + a[1].delivered))
      .map(([name, value]) => [name, value.received, value.amount, value.delivered]),
  ];

  // La lista de encomiendas va primero (es lo que se abre); el resumen, solo si se pide.
  return [
    {
      kind: 'table',
      name: 'Encomiendas',
      rows,
      money: ['Precio', 'Contrareembolso', 'Valor declarado'],
      dates: ['Fecha', 'Fecha de entrega'],
      totals: ['Precio', 'Contrareembolso'],
    },
    ...(withSummary ? [{ kind: 'free', name: 'Resumen', rows: summary, moneyColumns: [2], widths: [22, 40, 16, 10] } as SheetSpec] : []),
  ];
};

// Una encomienda en la lista de la vista previa.
const PreviewRow = ({ item }: { item: Encomienda }) => (
  <View style={exportStyles.row}>
    <View style={{ flex: 1, gap: 2 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={exportStyles.rowNumber}>N° {item.numeroComprobante}</Text>
        <Text style={exportStyles.rowMeta}>{shortDate(item.fechaCreacion.toDate())}</Text>
        <Text style={exportStyles.rowMeta} numberOfLines={1}>· {item.estado}</Text>
      </View>
      <Text style={exportStyles.rowNames} numberOfLines={2}>
        {item.remitente}{!!item.remitenteDomicilio?.trim() && <Text style={exportStyles.rowMeta}> ({item.remitenteDomicilio.trim()})</Text>}
        {' → '}
        {item.destinatario}{!!item.domicilio?.trim() && <Text style={exportStyles.rowMeta}> ({item.domicilio.trim()})</Text>}
      </Text>
    </View>
    <View style={{ alignItems: 'flex-end', gap: 2 }}>
      <Text style={exportStyles.rowPrice}>{money(price(item))}</Text>
      <Text style={exportStyles.rowMeta}>{item.abonoEn}</Text>
    </View>
  </View>
);
const LIST_STEP = 20;

const ExportPanel = () => {
  const [period, setPeriod] = useState<PeriodKey>('mes');
  const [from, setFrom] = useState<Date | null>(null);
  const [to, setTo] = useState<Date | null>(null);
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [showFilters, setShowFilters] = useState(false);
  const [detail, setDetail] = useState<Detail>('resumen');
  const [withSummary, setWithSummary] = useState(false);
  const [visible, setVisible] = useState(LIST_STEP);
  const [items, setItems] = useState<Encomienda[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [reload, setReload] = useState(0);

  const range = useMemo(() => periodRange(period, from, to), [period, from, to]);
  const invalidCustom = period === 'personalizado' && !!from && !!to && from > to;

  // Las encomiendas del período: se piden de nuevo solo si cambia el período.
  useEffect(() => {
    if (!range) { setItems(null); return; }
    let cancelled = false;
    setItems(null);
    setLoadFailed(false);
    getEncomiendasByDateRange(range.start, range.end)
      .then(result => { if (!cancelled) setItems(result); })
      .catch(error => {
        console.error('No se pudieron consultar las encomiendas para exportar:', error);
        if (!cancelled) setLoadFailed(true);
      });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [range?.start.getTime(), range?.end.getTime(), reload]);

  const filtered = useMemo(
    () => (items ? applyFilters(items, filters) : []).sort((a, b) => (b.numeroComprobante || 0) - (a.numeroComprobante || 0)),
    [items, filters],
  );
  useEffect(() => setVisible(LIST_STEP), [filtered]);
  const totals = useMemo(() => {
    const byAbono = (abono: AbonoEn) => filtered.filter(item => item.abonoEn === abono).reduce((sum, item) => sum + price(item), 0);
    return {
      total: filtered.reduce((sum, item) => sum + price(item), 0),
      contrareembolso: filtered.reduce((sum, item) => sum + (Number(item.contrareembolso) || 0), 0),
      abonos: ABONOS.map(abono => ({ abono, total: byAbono(abono) })).filter(entry => entry.total > 0),
    };
  }, [filtered]);

  // Los empleados que aparecen en el período (para elegir quién recibió o entregó).
  const workerOptions = (key: 'recibioUsuario' | 'entregoUsuario') => {
    const names = [...new Set((items ?? []).map(item => item[key]).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, 'es'));
    return [{ label: 'Todos', value: '' }, ...names.map(name => ({ label: name, value: name }))];
  };
  const activeFilters = describeFilters(filters);
  const setFilter = <K extends keyof Filters>(key: K, value: Filters[K]) => setFilters(current => ({ ...current, [key]: value }));

  const download = async () => {
    if (!range || !filtered.length) return;
    setExporting(true);
    try {
      await exportToExcel(buildSheets(filtered, detail, range, filters, withSummary), `Encomiendas_${range.tag}.xlsx`);
    } catch (error) {
      console.error('Error al exportar Excel:', error);
      showAlert('Error', 'No se pudo generar el archivo Excel.');
    } finally {
      setExporting(false);
    }
  };

  const loading = !!range && items === null && !loadFailed;
  const actionLabel = Platform.OS === 'web' ? 'Descargar Excel' : 'Compartir Excel';

  return (
    <View style={[styles.card, { gap: 16 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={exportStyles.iconBox}><Icon name="document-text-outline" size={20} color={colors.primaryDark} /></View>
        <View style={{ flex: 1 }}>
          <Text style={styles.sectionTitle}>Exportar a Excel</Text>
          <Text style={styles.muted}>Elegí el período y los filtros; abajo ves qué va a salir.</Text>
        </View>
      </View>

      <ChipGroup label="Período" value={period} options={PERIODS} onChange={value => setPeriod(value as PeriodKey)} scroll />
      {period === 'personalizado' && (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}><DateInput label="Desde" value={from} onChange={setFrom} maximumDate={new Date()} /></View>
          <View style={{ flex: 1 }}><DateInput label="Hasta" value={to} onChange={setTo} maximumDate={new Date()} /></View>
        </View>
      )}
      {invalidCustom && <Text style={{ color: colors.red, fontSize: 14 }}>La fecha "Desde" tiene que ser anterior o igual a "Hasta".</Text>}

      <Pressable
        onPress={() => setShowFilters(open => !open)}
        accessibilityRole="button"
        accessibilityState={{ expanded: showFilters }}
        style={state => [exportStyles.filtersToggle, state.pressed && { opacity: 0.8 }]}
      >
        <Icon name="options-outline" size={18} color={colors.text} />
        <Text style={exportStyles.filtersToggleText}>Filtros</Text>
        {!!activeFilters.length && <View style={exportStyles.badge}><Text style={exportStyles.badgeText}>{activeFilters.length}</Text></View>}
        <View style={{ flex: 1 }} />
        <Icon name={showFilters ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
      </Pressable>

      {showFilters && (
        <View style={{ gap: 14 }}>
          <Field label="Cliente (nombre o domicilio)" value={filters.cliente} onChangeText={value => setFilter('cliente', value)} placeholder="Ej: hospital, farmaquen..." returnKeyType="search" />
          <ChipGroup label="Estado" value={filters.estado} options={ESTADOS.map(value => ({ label: value, value }))} onChange={value => setFilter('estado', value)} deselectable />
          <ChipGroup label="Abono en" value={filters.abono} options={ABONOS.map(value => ({ label: value, value }))} onChange={value => setFilter('abono', value)} deselectable />
          <ChipGroup label="Pago en" value={filters.pagoEn} options={PAGOS.map(value => ({ label: value, value }))} onChange={value => setFilter('pagoEn', value)} deselectable />
          <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
            <View style={{ flex: 1, minWidth: 150 }}>
              <SelectField label="Recibió" value={filters.recibio} options={workerOptions('recibioUsuario')} onChange={value => setFilter('recibio', value)} />
            </View>
            <View style={{ flex: 1, minWidth: 150 }}>
              <SelectField label="Entregó" value={filters.entrego} options={workerOptions('entregoUsuario')} onChange={value => setFilter('entrego', value)} />
            </View>
          </View>
          <ChipGroup
            label="Contrareembolso"
            value={filters.soloContrareembolso ? 'si' : ''}
            options={[{ label: 'Solo con contrareembolso', value: 'si', icon: 'cash-outline' }]}
            onChange={value => setFilter('soloContrareembolso', value === 'si')}
            deselectable
          />
          {!!activeFilters.length && (
            <Button title="Quitar filtros" icon="close-circle-outline" compact variant="outline" onPress={() => setFilters(NO_FILTERS)} />
          )}
        </View>
      )}

      <ChipGroup
        label="Columnas"
        value={detail}
        options={[
          { label: 'Resumidas', value: 'resumen', icon: 'list-outline' },
          { label: 'Completas (domicilios y teléfonos)', value: 'completo', icon: 'reader-outline' },
        ]}
        onChange={value => setDetail(value as Detail)}
      />
      <ChipGroup
        label="Hojas"
        value={withSummary ? 'si' : ''}
        options={[{ label: 'Agregar hoja de resumen (totales)', value: 'si', icon: 'stats-chart-outline' }]}
        onChange={value => setWithSummary(value === 'si')}
        deselectable
      />

      {/* Vista previa de lo que va a salir en el archivo. */}
      <View style={exportStyles.preview}>
        {!range ? (
          <Text style={styles.muted}>Elegí las dos fechas para ver qué se exporta.</Text>
        ) : loading ? (
          <Text style={styles.muted}>Buscando encomiendas de {range.label.toLocaleLowerCase('es-AR')}...</Text>
        ) : loadFailed ? (
          <View style={{ gap: 8 }}>
            <Text style={{ color: colors.red, fontSize: 14 }}>No se pudieron consultar las encomiendas. Verificá la conexión.</Text>
            <Button title="Reintentar" icon="refresh" compact variant="outline" onPress={() => setReload(value => value + 1)} />
          </View>
        ) : (
          <View style={{ gap: 6 }}>
            <Text style={exportStyles.previewPeriod}>{range.label.charAt(0).toLocaleUpperCase('es-AR') + range.label.slice(1)}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
              <Text style={exportStyles.previewCount}>{filtered.length}</Text>
              <Text style={exportStyles.previewUnit}>{filtered.length === 1 ? 'encomienda' : 'encomiendas'}</Text>
              <Text style={exportStyles.previewTotal}>· {money(totals.total)}</Text>
            </View>
            {!!totals.abonos.length && (
              <Text style={styles.muted}>{totals.abonos.map(entry => `${entry.abono} ${money(entry.total)}`).join(' · ')}</Text>
            )}
            {totals.contrareembolso > 0 && <Text style={styles.muted}>Contrareembolso: {money(totals.contrareembolso)}</Text>}
            {items && items.length !== filtered.length && (
              <Text style={styles.muted}>Filtradas de {items.length} del período.</Text>
            )}
          </View>
        )}
      </View>

      {!!filtered.length && !loading && (
        <View style={exportStyles.list}>
          {filtered.slice(0, visible).map(item => <PreviewRow key={item.id ?? item.numeroComprobante} item={item} />)}
          {filtered.length > visible && (
            <Pressable onPress={() => setVisible(count => count + LIST_STEP)} accessibilityRole="button" style={state => [exportStyles.more, state.pressed && { opacity: 0.7 }]}>
              <Text style={exportStyles.moreText}>Ver {Math.min(LIST_STEP, filtered.length - visible)} más ({filtered.length - visible} restantes)</Text>
            </Pressable>
          )}
        </View>
      )}

      <Button
        title={exporting ? 'Generando...' : actionLabel}
        icon="download-outline"
        disabled={!range || loading || exporting || !filtered.length}
        onPress={() => void download()}
      />
      {!!range && !loading && !loadFailed && !filtered.length && (
        <Text style={[styles.muted, { textAlign: 'center' }]}>No hay encomiendas con estos filtros.</Text>
      )}
    </View>
  );
};

const exportStyles = {
  iconBox: { width: 38, height: 38, borderRadius: 11, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  filtersToggle: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 46, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: '#e2e8f0', backgroundColor: '#f8fafc' },
  filtersToggleText: { color: colors.text, fontSize: 15, fontWeight: '600' },
  badge: { minWidth: 22, height: 22, paddingHorizontal: 6, borderRadius: 11, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: colors.onPrimary, fontSize: 12, fontWeight: '700' },
  preview: { padding: 14, borderRadius: 12, backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#e2e8f0' },
  previewPeriod: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  previewCount: { color: colors.text, fontSize: 30, fontWeight: '800' },
  previewUnit: { color: colors.text, fontSize: 16, fontWeight: '600' },
  previewTotal: { color: colors.primaryDark, fontSize: 18, fontWeight: '700' },
  list: { borderRadius: 12, borderWidth: 1, borderColor: '#e2e8f0', overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#eef2f6', backgroundColor: colors.surface },
  rowNumber: { color: colors.text, fontSize: 14, fontWeight: '700' },
  rowMeta: { color: colors.muted, fontSize: 12 },
  rowNames: { color: colors.text, fontSize: 14 },
  rowPrice: { color: colors.text, fontSize: 14, fontWeight: '700' },
  more: { paddingVertical: 12, alignItems: 'center', backgroundColor: '#f8fafc' },
  moreText: { color: colors.primaryDark, fontSize: 14, fontWeight: '600' },
} as const;

export default ExportPanel;
