import React, { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { Text } from './Typography';
import DateInput from './DateInput';
import { Button, ChipGroup, Field, Icon, colors, showAlert, styles } from './native';
import { AbonoEn, Encomienda, EstadoEnvio, PagoEn } from '../types';
import { getEncomiendasByDateRange } from '../services/encomiendaService';
import { exportToExcel } from '../services/excelService';
import type { Cell, SheetSpec } from '../services/excelBuilder';
import { encomiendaSearchTexts, matchesWords, searchWords } from '../utils/textSearch';

// Exportar a Excel: se elige el período, se filtra y se ve al momento cuántas encomiendas salen y por cuánto.
// Las del período se piden una vez (1 lectura por encomienda, sin imágenes); los filtros se aplican en el teléfono.

type PeriodKey = 'hoy' | 'semana' | 'mes' | 'mesPasado' | 'personalizado';
type Range = { start: Date; end: Date; label: string; tag: string };

const money = (value: number) => `$${Math.round(value).toLocaleString('es-AR')}`;
const dayKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const shortDate = (date: Date) => date.toLocaleDateString('es-AR');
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
  /** Solo para el Excel de un empleado (desde Empleados): lo que recibió o entregó. */
  empleado?: string;
  /** Clientes agregados a la lista; además cuenta lo que esté escrito en el campo. */
  clientes: string[];
  cliente: string;
  soloContrareembolso: boolean;
};
const NO_FILTERS: Filters = { estado: '', abono: '', pagoEn: '', clientes: [], cliente: '', soloContrareembolso: false };

const clientList = (filters: Filters) => [...filters.clientes, filters.cliente].map(name => name.trim()).filter(Boolean);

const applyFilters = (items: Encomienda[], filters: Filters) => {
  // Varios clientes: alcanza con que coincida uno.
  const clientes = clientList(filters).map(searchWords).filter(words => words.length);
  return items.filter(item =>
    (!filters.estado || item.estado === filters.estado)
    && (!filters.abono || item.abonoEn === filters.abono)
    && (!filters.pagoEn || item.pagoEn === filters.pagoEn)
    && (!filters.empleado || item.recibioUsuario === filters.empleado || item.entregoUsuario === filters.empleado)
    && (!filters.soloContrareembolso || (Number(item.contrareembolso) || 0) > 0)
    && (!clientes.length || clientes.some(words => matchesWords(encomiendaSearchTexts(item, false), words))));
};

const describeFilters = (filters: Filters) => [
  filters.estado && `Estado: ${filters.estado}`,
  filters.abono && `Abono: ${filters.abono}`,
  filters.pagoEn && `Pago en: ${filters.pagoEn}`,
  filters.empleado && `Empleado: ${filters.empleado} (recibió o entregó)`,
  !!clientList(filters).length && `Clientes: ${clientList(filters).join(', ')}`,
  filters.soloContrareembolso && 'Solo con contrareembolso',
].filter(Boolean) as string[];

const price = (item: Encomienda) => Number(item.precio) || 0;

const buildSheets = (items: Encomienda[], range: Range, filters: Filters): SheetSpec[] => {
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
    {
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

  // La lista de encomiendas va primero (es lo que se abre) y después el resumen con los totales.
  return [
    {
      kind: 'table',
      name: 'Encomiendas',
      rows,
      money: ['Precio', 'Contrareembolso', 'Valor declarado'],
      dates: ['Fecha', 'Fecha de entrega'],
      totals: ['Precio', 'Contrareembolso'],
    },
    { kind: 'free', name: 'Resumen', rows: summary, moneyColumns: [2], widths: [22, 40, 16, 10] },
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

// "Catriel Express - Hospital Catriel, Farmaquen - 2026-11.xlsx"
const titleCase = (text: string) => text.toLocaleLowerCase('es-AR').replace(/(^|\s)\S/g, letter => letter.toLocaleUpperCase('es-AR'));
const fileNameFor = (range: Range, filters: Filters) => {
  const clientes = [filters.empleado ?? '', ...clientList(filters)].filter(Boolean).map(titleCase).join(', ');
  const parts = ['Catriel Express', clientes.length > 60 ? `${clientes.slice(0, 57)}...` : clientes, range.tag].filter(Boolean);
  return `${parts.join(' - ')}.xlsx`;
};

// Excel de un empleado para un mes (lo que recibió o entregó), con la misma lista completa y el resumen.
export const exportEmpleadoMes = async (empleado: string, month: Date) => {
  const now = new Date();
  const start = new Date(month.getFullYear(), month.getMonth(), 1);
  const lastDay = endOfDay(new Date(month.getFullYear(), month.getMonth() + 1, 0));
  const end = lastDay > now ? now : lastDay;
  const name = start.toLocaleString('es-AR', { month: 'long', year: 'numeric' });
  const range: Range = { start, end, label: end === now ? `${name} (hasta hoy)` : name, tag: dayKey(start).slice(0, 7) };
  const filters: Filters = { ...NO_FILTERS, empleado };
  const items = applyFilters(await getEncomiendasByDateRange(start, end), filters);
  if (items.length) await exportToExcel(buildSheets(items, range, filters), fileNameFor(range, filters));
  return items.length;
};

const ExportPanel = () => {
  const [period, setPeriod] = useState<PeriodKey>('mes');
  const [from, setFrom] = useState<Date | null>(null);
  const [to, setTo] = useState<Date | null>(null);
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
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

  const activeFilters = describeFilters(filters);
  const setFilter = <K extends keyof Filters>(key: K, value: Filters[K]) => setFilters(current => ({ ...current, [key]: value }));
  // Pasa lo escrito a la lista de clientes (y deja el campo libre para escribir otro).
  const addCliente = () => setFilters(current => {
    const name = current.cliente.trim();
    if (!name) return current;
    const exists = current.clientes.some(other => other.toLocaleLowerCase('es-AR') === name.toLocaleLowerCase('es-AR'));
    return { ...current, clientes: exists ? current.clientes : [...current.clientes, name], cliente: '' };
  });

  const download = async () => {
    if (!range || !filtered.length) return;
    setExporting(true);
    try {
      await exportToExcel(buildSheets(filtered, range, filters), fileNameFor(range, filters));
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

      <View style={{ gap: 14 }}>
          <View style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Field
                  label="Clientes (nombre o domicilio)"
                  value={filters.cliente}
                  onChangeText={value => setFilter('cliente', value)}
                  onSubmitEditing={addCliente}
                  placeholder="Ej: hospital, farmaquen..."
                  returnKeyType="done"
                />
              </View>
              <Button title="Agregar" icon="add" compact variant="outline" disabled={!filters.cliente.trim()} onPress={addCliente} />
            </View>
            {!!filters.clientes.length && (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {filters.clientes.map(name => (
                  <Pressable
                    key={name}
                    onPress={() => setFilter('clientes', filters.clientes.filter(other => other !== name))}
                    accessibilityRole="button"
                    accessibilityLabel={`Quitar cliente ${name}`}
                    style={state => [exportStyles.clientChip, state.pressed && { opacity: 0.7 }]}
                  >
                    <Text style={exportStyles.clientChipText}>{name}</Text>
                    <Icon name="close" size={15} color={colors.onPrimary} />
                  </Pressable>
                ))}
              </View>
            )}
          </View>
          <ChipGroup label="Estado" value={filters.estado} options={ESTADOS.map(value => ({ label: value, value }))} onChange={value => setFilter('estado', value)} deselectable />
          <ChipGroup label="Abono en" value={filters.abono} options={ABONOS.map(value => ({ label: value, value }))} onChange={value => setFilter('abono', value)} deselectable />
          <ChipGroup label="Pago en" value={filters.pagoEn} options={PAGOS.map(value => ({ label: value, value }))} onChange={value => setFilter('pagoEn', value)} deselectable />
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
  clientChip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 34, paddingLeft: 12, paddingRight: 10, borderRadius: 17, backgroundColor: colors.primary },
  clientChipText: { color: colors.onPrimary, fontSize: 14, fontWeight: '600' },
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
