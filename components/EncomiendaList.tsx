import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { money } from '../utils/format';
import { Text } from './Typography';
import { Encomienda, EstadoEnvio, AbonoEn, Firma, PagoEn } from '../types';
import { deleteEncomienda, updateEncomienda, updateEncomiendaFirma, updateEncomiendaStatus } from '../services/encomiendaService';
import { ComprobantePdf, buildComprobantePdf, generatePdfFromTemplate, saveComprobantePdf } from '../services/pdfService';
import PdfViewer from './PdfViewer';
import { fechaModificacion } from '../utils/modificaciones';
import { useAuth } from '../hooks/useAuth';
import { AppModal, Button, CloseButton, Field, Icon, IconName, SelectField, colors, confirmAction, showAlert, styles } from './native';
import SignaturePad, { SignaturePadRef } from './SignaturePad';

type Props = {
  encomiendas: Encomienda[];
  onEdit: (encomienda: Encomienda) => void;
  onDeleteSuccess: () => void;
  onUpdateSuccess: () => void;
  /** Después de cambiar el estado (o entregar): la pantalla pasa a la pestaña de ese estado. */
  onStatusChanged?: (estado: EstadoEnvio) => void;
  // true justo después de deslizar entre pestañas: ese toque no abre la tarjeta.
  ignorePress?: () => boolean;
  // Separa las tarjetas con una línea y el nombre del mes cuando cambia el mes de la fecha.
  monthSeparators?: boolean;
  // Íconos de los filtros activos: se muestran al lado del estado en cada tarjeta.
  filterIcons?: { icon: IconName; label: string }[];
};

const dateText = (encomienda: Encomienda) => encomienda.fechaCreacion.toDate().toLocaleDateString('es-AR');
const monthOf = (encomienda: Encomienda) => {
  const date = encomienda.fechaCreacion?.toDate?.();
  return date ? `${date.getFullYear()}-${date.getMonth()}` : '';
};
const monthLabel = (encomienda: Encomienda) => {
  const text = encomienda.fechaCreacion.toDate().toLocaleDateString('es-AR', { month: 'long', year: 'numeric' }).replace(' de ', ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
};

const MonthSeparator = ({ label }: { label: string }) => (
  <View style={listStyles.monthSeparator} accessibilityRole="header">
    <View style={listStyles.monthLine} />
    <Text style={listStyles.monthText}>{label}</Text>
    <View style={listStyles.monthLine} />
  </View>
);


const DetailField = ({ label, value, icon }: { label: string; value?: string | number; icon: IconName }) => (
  <View style={detailStyles.field}>
    <View style={detailStyles.iconWrap}><Icon name={icon} size={18} color={colors.primaryDark} /></View>
    <View style={detailStyles.fieldCopy}>
      <Text style={detailStyles.label}>{label}</Text>
      <Text style={detailStyles.value}>{value || 'N/A'}</Text>
    </View>
  </View>
);

const DetailSection = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <View style={detailStyles.section}>
    <Text style={detailStyles.sectionTitle}>{title}</Text>
    <View style={detailStyles.sectionCard}>{children}</View>
  </View>
);

// En web ancho reparte los campos en columnas; en pantallas angostas quedan apilados.
const DetailGrid = ({ columns, children }: { columns: number; children: React.ReactNode }) => {
  if (columns <= 1) return <>{children}</>;
  return (
    <View style={detailStyles.grid}>
      {React.Children.toArray(children).map((child, index) => (
        <View key={index} style={[detailStyles.gridCell, { width: `${100 / columns}%` }]}>{child}</View>
      ))}
    </View>
  );
};

const EncomiendaList = ({ encomiendas, onEdit, onDeleteSuccess, onUpdateSuccess, onStatusChanged, ignorePress, monthSeparators = false, filterIcons }: Props) => {
  const { user, isAdmin } = useAuth();
  const { width } = useWindowDimensions();
  const isPhone = width < 600;
  const desktopDetail = Platform.OS === 'web' && width >= 720;
  // En pantallas angostas el precio va debajo del seguimiento para no truncar los nombres.
  const narrowSummary = width < 520;
  const signatureRef = useRef<SignaturePadRef>(null);
  const [selected, setSelected] = useState<Encomienda | null>(null);
  const [delivery, setDelivery] = useState<Encomienda | null>(null);
  const [paymentAtDestination, setPaymentAtDestination] = useState(AbonoEn.Efectivo);
  const [signatureName, setSignatureName] = useState('');
  const [saving, setSaving] = useState(false);
  const [statusMenu, setStatusMenu] = useState(false);
  const [pdfMenu, setPdfMenu] = useState(false);
  // Visor del comprobante dentro de la app: null = cerrado; pdf null = todavía se está generando.
  const [viewer, setViewer] = useState<{ title: string; pdf: ComprobantePdf | null } | null>(null);

  // Cada vez que se abre otra encomienda, el selector de estado arranca cerrado.
  useEffect(() => { setStatusMenu(false); setPdfMenu(false); setViewer(null); }, [selected?.id]);

  const handleStatus = async (item: Encomienda, status: EstadoEnvio) => {
    try {
      await updateEncomiendaStatus(item.id!, status, user?.displayName || user?.email || 'Desconocido');
      setSelected(null);
      onUpdateSuccess();
      onStatusChanged?.(status);
    } catch (error) {
      console.error('Error al actualizar el estado:', error);
      showAlert('Error', 'No se pudo actualizar el estado.');
    }
  };

  const handleDelete = async (item: Encomienda) => {
    if (!await confirmAction('Eliminar encomienda', '¿Estás seguro de que querés eliminar esta encomienda?')) return;
    try {
      await deleteEncomienda(item.id!);
      setSelected(null);
      onDeleteSuccess();
    } catch (error) {
      console.error('Error al eliminar la encomienda:', error);
      showAlert('Error', 'No se pudo eliminar la encomienda.');
    }
  };

  const handleView = async (item: Encomienda) => {
    setPdfMenu(false);
    const title = `Comprobante #${item.numeroComprobante || 'Pendiente'}`;
    setViewer({ title, pdf: null });
    try {
      const pdf = await buildComprobantePdf(item);
      setViewer(current => (current?.title === title ? { title, pdf } : current));
    } catch (error) {
      setViewer(null);
      console.error('Error al generar el comprobante:', error);
      showAlert('Error al generar el comprobante', error instanceof Error ? error.message : 'No se pudo generar el comprobante.');
    }
  };

  const saveViewed = async (pdf: ComprobantePdf) => {
    try {
      await saveComprobantePdf(pdf);
    } catch (error) {
      console.error('Error al guardar el comprobante:', error);
      showAlert('Error', error instanceof Error ? error.message : 'No se pudo descargar el comprobante.');
    }
  };

  const handleShare = async (item: Encomienda) => {
    setPdfMenu(false);
    try {
      await generatePdfFromTemplate(item);
    } catch (error) {
      console.error('Error al compartir el comprobante:', error);
      showAlert(
        'Error al generar el comprobante',
        error instanceof Error ? error.message : 'No se pudo generar o compartir el comprobante.',
      );
    }
  };

  const openDelivery = (item: Encomienda) => {
    setSelected(null);
    setDelivery(item);
    setPaymentAtDestination(AbonoEn.Efectivo);
    setSignatureName(item.destinatario || '');
    signatureRef.current?.clear();
  };

  const confirmDelivery = async () => {
    if (!delivery?.id) return;
    if (signatureRef.current?.isEmpty()) {
      showAlert('Firma obligatoria', 'La firma es obligatoria para confirmar la entrega.');
      return;
    }
    setSaving(true);
    try {
      const dataUrl = await signatureRef.current?.toDataURL();
      if (!dataUrl) throw new Error('No se pudo obtener la firma.');
      const firma: Firma = {
        dataUrl,
        aclaracion: signatureName.trim() || delivery.destinatario,
        fecha: new Date().toISOString(),
      };
      if (delivery.pagoEn === PagoEn.Destino) {
        await updateEncomienda(delivery.id, { abonoEn: paymentAtDestination });
      }
      await updateEncomiendaFirma(delivery.id, firma, 'recibo');
      const entregoUsuario = user?.displayName || user?.email || 'Desconocido';
      await updateEncomiendaStatus(delivery.id, EstadoEnvio.Entregado, entregoUsuario);
      const completed = {
        ...delivery,
        abonoEn: delivery.pagoEn === PagoEn.Destino ? paymentAtDestination : delivery.abonoEn,
        firmaRecibo: firma,
        estado: EstadoEnvio.Entregado,
        entregoUsuario,
      };
      setDelivery(null);
      onUpdateSuccess();
      onStatusChanged?.(EstadoEnvio.Entregado);
      if (await confirmAction('Entrega confirmada', '¿Querés compartir o descargar el comprobante ahora?')) {
        await handleShare(completed);
      }
    } catch (error) {
      console.error('Error al confirmar la entrega:', error);
      showAlert('Error', 'No se pudo confirmar la entrega y guardar la firma.');
    } finally {
      setSaving(false);
    }
  };

  const statusStyle = (status: EstadoEnvio): { backgroundColor: string; color: string; icon: IconName } => {
    switch (status) {
      case EstadoEnvio.Entregado: return { backgroundColor: '#dcfce7', color: '#166534', icon: 'checkmark-circle' };
      case EstadoEnvio.EnEntrega: return { backgroundColor: '#dbeafe', color: '#1e40af', icon: 'storefront' };
      case EstadoEnvio.Sincronizando: return { backgroundColor: '#f3e8ff', color: '#6b21a8', icon: 'sync' };
      default: return { backgroundColor: '#fff7cc', color: '#854d0e', icon: 'bus' };
    }
  };

  const canChangeStatus = !!selected && (selected.estado === EstadoEnvio.EnCamino || selected.estado === EstadoEnvio.EnEntrega);
  const statusButton = canChangeStatus && selected && (
    <Button title="Cambiar estado" icon="swap-horizontal-outline" compact variant="primary" disabled={statusMenu} onPress={() => { setPdfMenu(false); setStatusMenu(true); }} style={{ flex: 1 }} />
  );

  const detailFooter = selected && (
    <View style={detailStyles.actions}>
      {/* 1. Al tocar "Cambiar estado" (junto a Comprobante) se pregunta a qué estado pasa. */}
      {canChangeStatus && statusMenu && (
          <View style={detailStyles.statusMenu}>
            <View style={detailStyles.statusMenuHeader}>
              <Text style={detailStyles.statusMenuTitle}>¿A qué estado pasa?</Text>
              <Button title="Cancelar" icon="close" iconOnly compact variant="ghost" onPress={() => setStatusMenu(false)} />
            </View>
            <View style={detailStyles.actionRow}>
              {selected.estado === EstadoEnvio.EnCamino
                ? <Button title="En entrega" icon="storefront-outline" variant="info" onPress={() => void handleStatus(selected, EstadoEnvio.EnEntrega)} style={{ flex: 1 }} />
                : <Button title="En camino" icon="bus-outline" variant="outline" onPress={() => void handleStatus(selected, EstadoEnvio.EnCamino)} style={{ flex: 1 }} />}
              <Button title="Entregado" icon="checkmark-circle-outline" variant="success" onPress={() => openDelivery(selected)} style={{ flex: 1 }} />
            </View>
          </View>
      )}
      {/* Al tocar "Comprobante" se elige si verlo o descargarlo. */}
      {pdfMenu && (
          <View style={detailStyles.statusMenu}>
            <View style={detailStyles.statusMenuHeader}>
              <Text style={detailStyles.statusMenuTitle}>¿Qué querés hacer con el comprobante?</Text>
              <Button title="Cancelar" icon="close" iconOnly compact variant="ghost" onPress={() => setPdfMenu(false)} />
            </View>
            <View style={detailStyles.actionRow}>
              <Button title="Ver" icon="eye-outline" variant="outline" onPress={() => void handleView(selected)} style={{ flex: 1 }} />
              <Button title={Platform.OS === 'web' ? 'Descargar' : 'Compartir'} icon={Platform.OS === 'web' ? 'download-outline' : 'share-outline'} variant="outline" onPress={() => void handleShare(selected)} style={{ flex: 1 }} />
            </View>
          </View>
      )}
      {/* 2. Herramientas: eliminar a la izquierda (solo ícono); comprobante y cambiar estado a la derecha. */}
      <View style={detailStyles.actionRow}>
        <Button title="Eliminar encomienda" icon="trash-outline" iconOnly compact variant="danger" disabled={selected.estado === EstadoEnvio.Entregado && !isAdmin} onPress={() => void handleDelete(selected)} />
        <Button title="Editar" icon="create-outline" compact variant="secondary" disabled={selected.isOffline || (selected.estado === EstadoEnvio.Entregado && !isAdmin)} onPress={() => { setSelected(null); onEdit(selected); }} style={{ flex: 1 }} />
        <Button title="Comprobante" icon="document-text-outline" compact variant="secondary" disabled={selected.isOffline || pdfMenu} onPress={() => { setStatusMenu(false); setPdfMenu(true); }} style={{ flex: 1 }} />
        {!narrowSummary && statusButton}
      </View>
      {/* En el celular no entran cuatro botones: cambiar estado baja a su propia fila. */}
      {narrowSummary && statusButton && <View style={detailStyles.actionRow}>{statusButton}</View>}
      {/* Va dentro del detalle para que en iOS se abra encima de él (dos modales hermanos no se pueden apilar). */}
      <Modal visible={!!viewer} animationType="slide" onRequestClose={() => setViewer(null)}>
        <SafeAreaProvider>
          <SafeAreaView style={viewerStyles.screen} edges={['top', 'bottom', 'left', 'right']}>
            <View style={viewerStyles.header}>
              <Text style={viewerStyles.title} numberOfLines={1}>{viewer?.title}</Text>
              {viewer?.pdf && (
                <Button
                  title={Platform.OS === 'web' ? 'Descargar' : 'Compartir'}
                  icon={Platform.OS === 'web' ? 'download-outline' : 'share-outline'}
                  iconOnly={narrowSummary}
                  compact
                  variant="secondary"
                  onPress={() => viewer.pdf && void saveViewed(viewer.pdf)}
                />
              )}
              <CloseButton onPress={() => setViewer(null)} label="Cerrar comprobante" />
            </View>
            <View style={viewerStyles.body}>
              {viewer?.pdf
                ? <PdfViewer base64={viewer.pdf.base64} />
                : (
                  <View style={viewerStyles.loading}>
                    <ActivityIndicator size="large" color={colors.primary} />
                    <Text style={styles.muted}>Generando comprobante...</Text>
                  </View>
                )}
            </View>
          </SafeAreaView>
        </SafeAreaProvider>
      </Modal>
    </View>
  );

  const detailContent = selected && (
    <View style={detailStyles.body}>
      <DetailSection title="SEGUIMIENTO">
        <View style={detailStyles.summaryInfo}>
          <View style={detailStyles.summaryTop}>
            {/* Una sola etiqueta de estado: mientras viaja dice el estado; ya entregada, dice quién la entregó. */}
            {selected.estado === EstadoEnvio.Entregado && selected.entregoUsuario ? (
              <View style={[listStyles.statusBadge, detailStyles.tag, { backgroundColor: statusStyle(selected.estado).backgroundColor }]}>
                <Icon name="checkmark-done-circle-outline" size={15} color={statusStyle(selected.estado).color} />
                <Text style={[detailStyles.tagText, { color: statusStyle(selected.estado).color }]} numberOfLines={narrowSummary ? 2 : 1}>
                  Entregó <Text style={detailStyles.tagStrong}>{selected.entregoUsuario}</Text>
                </Text>
              </View>
            ) : (
              <View style={[listStyles.statusBadge, { backgroundColor: statusStyle(selected.estado).backgroundColor }]}>
                <Icon name={statusStyle(selected.estado).icon} size={15} color={statusStyle(selected.estado).color} />
                <Text style={{ color: statusStyle(selected.estado).color, fontSize: 13, fontWeight: '700' }}>{selected.estado}</Text>
              </View>
            )}
            <View style={detailStyles.summaryMeta}>
              <Icon name="calendar-outline" size={18} color={colors.muted} />
              <Text style={detailStyles.summaryMetaText}>{dateText(selected)}</Text>
            </View>
          </View>
          {/* Quién recibió, con el mismo formato de etiqueta que el estado. */}
          <View style={detailStyles.tagRow}>
            <View style={[listStyles.statusBadge, detailStyles.tag, { backgroundColor: '#eef2f6' }]}>
              <Icon name="arrow-down-circle-outline" size={15} color="#334155" />
              <Text style={[detailStyles.tagText, { color: '#334155' }]} numberOfLines={narrowSummary ? 2 : 1}>
                Recibió <Text style={detailStyles.tagStrong}>{selected.recibioUsuario || 'N/A'}</Text>
              </Text>
            </View>
          </View>
        </View>
      </DetailSection>
      <View style={desktopDetail ? detailStyles.partiesGrid : detailStyles.partyStack}>
        <View style={desktopDetail ? detailStyles.partyColumn : undefined}>
          <DetailSection title="DESTINATARIO">
            <DetailField label="Nombre" value={selected.destinatario} icon="person-outline" />
            <DetailField label="Domicilio" value={selected.domicilio} icon="location-outline" />
            {!!selected.destinatarioTelefono && <DetailField label="Teléfono" value={selected.destinatarioTelefono} icon="call-outline" />}
          </DetailSection>
        </View>
        <View style={desktopDetail ? detailStyles.partyColumn : undefined}>
          <DetailSection title="REMITENTE">
            <DetailField label="Nombre" value={selected.remitente} icon="person-outline" />
            <DetailField label="Domicilio" value={selected.remitenteDomicilio} icon="location-outline" />
            {!!selected.remitenteTelefono && <DetailField label="Teléfono" value={selected.remitenteTelefono} icon="call-outline" />}
          </DetailSection>
        </View>
      </View>
      <DetailSection title="CONTENIDO">
        <DetailGrid columns={desktopDetail ? 3 : 1}>
          <DetailField label="Dice contener" value={selected.diceContener} icon="cube-outline" />
          <DetailField label="Cantidad" value={`${selected.cantidad} bulto(s)`} icon="layers-outline" />
          {!!selected.observaciones && <DetailField label="Observaciones" value={selected.observaciones} icon="document-text-outline" />}
        </DetailGrid>
      </DetailSection>
      <DetailSection title="PAGO">
        <View style={detailStyles.field} accessibilityLabel={`Precio ${money(selected.precio)}`}>
          <View style={detailStyles.iconWrap}><Icon name="pricetag-outline" size={18} color={colors.primaryDark} /></View>
          <View style={detailStyles.fieldCopy}>
            <Text style={detailStyles.label}>Precio</Text>
            <Text style={detailStyles.price} adjustsFontSizeToFit numberOfLines={1}>{money(selected.precio)}</Text>
          </View>
        </View>
        <View style={detailStyles.priceDivider} />
        <DetailGrid columns={desktopDetail ? 4 : 1}>
          <DetailField label="Pago en" value={selected.pagoEn} icon="swap-horizontal-outline" />
          <DetailField label="Abono en" value={selected.abonoEn} icon="wallet-outline" />
          <DetailField label="Contrareembolso" value={money(selected.contrareembolso)} icon="cash-outline" />
          <DetailField label="Valor declarado" value={money(selected.valorDeclarado)} icon="shield-checkmark-outline" />
        </DetailGrid>
      </DetailSection>
      {!!selected.modificaciones?.length && (
        <DetailSection title="MODIFICACIONES">
          {/* La más reciente primero: quién, cuándo y cada dato con su valor anterior y el nuevo. */}
          {[...selected.modificaciones].reverse().map((modificacion, index) => (
            <View key={`${modificacion.fecha}-${index}`} style={[detailStyles.change, index > 0 && detailStyles.changeDivider]}>
              <View style={detailStyles.changeHeader}>
                <Icon name="create-outline" size={16} color={colors.primaryDark} />
                <Text style={detailStyles.changeWho} numberOfLines={2}>{modificacion.usuario}</Text>
                <Text style={detailStyles.changeWhen}>{fechaModificacion(modificacion)}</Text>
              </View>
              {modificacion.cambios.map(cambio => (
                <Text key={cambio.campo} style={detailStyles.changeLine}>
                  <Text style={detailStyles.tagStrong}>{cambio.campo}:</Text> {cambio.antes} → {cambio.despues}
                </Text>
              ))}
            </View>
          ))}
        </DetailSection>
      )}
      {!!selected.isOffline && <Text style={listStyles.offlineNotice}>Esta encomienda todavía no se sincronizó; algunas acciones estarán disponibles al recuperar la conexión.</Text>}
    </View>
  );

  return (
    <View style={[listStyles.list, isPhone && listStyles.phoneList]}>
      {!encomiendas.length && (
        <View style={listStyles.empty}>
          <Text style={listStyles.emptyTitle}>No hay encomiendas para mostrar</Text>
          <Text style={styles.muted}>Probá cambiar la búsqueda o los filtros.</Text>
        </View>
      )}
      {encomiendas.map((item, index) => {
        const badge = statusStyle(item.estado);
        // El primer mes solo se rotula si la lista tiene más de un mes; después, cada vez que cambia.
        const month = monthOf(item);
        const showMonth = monthSeparators && !!month && (index === 0
          ? encomiendas.some(other => monthOf(other) && monthOf(other) !== month)
          : monthOf(encomiendas[index - 1]) !== month);
        return (
          <React.Fragment key={item.id}>
          {showMonth && <MonthSeparator label={monthLabel(item)} />}
          <Pressable onPress={() => { if (!ignorePress?.()) setSelected(item); }} style={state => [listStyles.card, (state as { hovered?: boolean }).hovered && listStyles.hovered, state.pressed && listStyles.pressed]}>
            {/* 1. Identificación: número y fecha a la izquierda, estado en la esquina derecha. */}
            <View style={listStyles.cardTop}>
              <View style={listStyles.cardTopLeft}>
                <Text style={listStyles.cardNumber} numberOfLines={1}>N° {item.numeroComprobante > 0 ? item.numeroComprobante : 'Pendiente'}</Text>
                <View style={listStyles.cardDivider} />
                <View style={listStyles.cardMeta}>
                  <Icon name="calendar-outline" size={15} color={colors.muted} />
                  <Text style={listStyles.cardDate} numberOfLines={1}>{dateText(item)}</Text>
                </View>
              </View>
              <View style={listStyles.cardTopRight}>
                {filterIcons?.map(filter => (
                  <View key={filter.label} style={listStyles.filterIcon} accessibilityLabel={filter.label}>
                    <Icon name={filter.icon} size={13} color={colors.primaryDark} />
                  </View>
                ))}
                <View style={[listStyles.statusBadge, listStyles.cardBadge, { backgroundColor: badge.backgroundColor }]}>
                  <Icon name={badge.icon} size={14} color={badge.color} />
                  <Text style={{ color: badge.color, fontSize: 13, fontWeight: '600' }}>{item.estado}</Text>
                </View>
              </View>
            </View>
            {/* 2. Recorrido: quién envía y a quién va, cada uno con su localidad. */}
            <View style={listStyles.route}>
              <View style={listStyles.routeParty}>
                <Text style={listStyles.routeLabel}>De</Text>
                <Text style={listStyles.routeName} numberOfLines={3}>{item.remitente || 'Sin remitente'}</Text>
                {!!item.remitenteDomicilio && <Text style={listStyles.routePlace} numberOfLines={3}>{item.remitenteDomicilio}</Text>}
              </View>
              <View style={listStyles.routeArrow}><Icon name="arrow-forward" size={18} color="#94a3b8" /></View>
              <View style={listStyles.routeParty}>
                <Text style={listStyles.routeLabel}>Para</Text>
                <Text style={listStyles.routeName} numberOfLines={3}>{item.destinatario || 'Sin destinatario'}</Text>
                {!!item.domicilio && <Text style={listStyles.routePlace} numberOfLines={3}>{item.domicilio}</Text>}
              </View>
            </View>
            {/* 3. Observaciones, solo si hay: resaltadas en gris oscuro porque suelen ser indicaciones para la entrega. */}
            {!!item.observaciones && (
              <View style={listStyles.cardNoteBox}>
                <View style={listStyles.cardNoteHeader}>
                  <Icon name="alert-circle-outline" size={14} color="#475569" />
                  <Text style={[listStyles.routeLabel, { color: '#475569' }]}>Observaciones</Text>
                </View>
                <Text style={listStyles.cardNote} numberOfLines={isPhone ? 2 : 1}>{item.observaciones}</Text>
              </View>
            )}
            {!!item.isOffline && (
              <View style={listStyles.offlineRow}>
                <Icon name="cloud-offline-outline" size={15} color="#6b21a8" />
                <Text style={[listStyles.offlineNotice, { marginTop: 0 }]}>Pendiente de sincronización</Text>
              </View>
            )}
          </Pressable>
          </React.Fragment>
        );
      })}

      {desktopDetail ? (
        <Modal visible={!!selected} transparent animationType="none" onRequestClose={() => setSelected(null)}>
          <Pressable style={detailStyles.desktopOverlay} onPress={() => setSelected(null)}>
            <Pressable style={detailStyles.desktopDialog} onPress={event => event.stopPropagation()}>
              <View style={detailStyles.desktopHeader}>
                <Text style={detailStyles.desktopTitle}>Encomienda #{selected?.numeroComprobante || 'Pendiente'}</Text>
                <CloseButton onPress={() => setSelected(null)} label="Cerrar detalle" />
              </View>
              <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={detailStyles.desktopBody}>
                {detailContent}
              </ScrollView>
              {detailFooter && <View style={detailStyles.desktopFooter}>{detailFooter}</View>}
            </Pressable>
          </Pressable>
        </Modal>
      ) : (
        <AppModal swipeToClose visible={!!selected} onClose={() => setSelected(null)} title={`Encomienda #${selected?.numeroComprobante || 'Pendiente'}`} footer={detailFooter}>
          {detailContent}
        </AppModal>
      )}

      <AppModal visible={!!delivery} onClose={() => setDelivery(null)} title="Firma de recibo" footer={
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button title="Cancelar" variant="secondary" onPress={() => setDelivery(null)} style={{ flex: 1 }} />
          <Button title="Confirmar entrega" icon="checkmark-circle-outline" loading={saving} onPress={() => void confirmDelivery()} style={{ flex: 1 }} />
        </View>
      }>
        {delivery && (
          <View style={{ gap: 14 }}>
            {delivery.pagoEn === PagoEn.Destino && (
              <SelectField label="Método de pago recibido" value={paymentAtDestination} options={Object.values(AbonoEn).map(value => ({ label: value, value }))} onChange={value => setPaymentAtDestination(value as AbonoEn)} />
            )}
            <SignaturePad ref={signatureRef} />
            <Field label="Aclaración de quien recibe" value={signatureName} onChangeText={setSignatureName} />
          </View>
        )}
      </AppModal>
    </View>
  );
};

const listStyles = StyleSheet.create({
  list: { gap: 10 },
  phoneList: { gap: 16 },
  monthSeparator: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  monthLine: { flex: 1, height: 1, backgroundColor: '#d5dce5' },
  monthText: { color: colors.muted, fontSize: 12, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase' },
  card: { padding: 16, gap: 12, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: '#dbe1e8', shadowColor: '#0f172a', shadowOpacity: 0.035, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, ...Platform.select({ web: { transitionProperty: 'transform, box-shadow', transitionDuration: '150ms' } as object, default: {} }) },
  // En la web la tarjeta se eleva un poco al pasar el mouse, para mostrar que se puede abrir.
  hovered: Platform.select({
    web: { shadowOpacity: 0.14, shadowRadius: 16, shadowOffset: { width: 0, height: 4 }, transform: [{ translateY: -2 }], cursor: 'pointer' } as object,
    default: {},
  }),
  pressed: { backgroundColor: '#f8fafc', transform: [{ translateY: 0 }] },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  cardTopRight: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 0 },
  filterIcon: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primaryLight },
  cardTopLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 },
  // Amarillo de la marca, un tono más oscuro para que se lea bien sobre blanco.
  // El número nunca se parte en dos renglones; si falta lugar, cede la fecha.
  cardNumber: { color: colors.text, fontSize: 16, fontWeight: '700', flexShrink: 0 },
  cardBadge: { minHeight: 28, paddingHorizontal: 10 },
  cardMeta: { flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 1 },
  cardDate: { color: colors.muted, fontSize: 13 },
  // Nombre y domicilio bajan hasta 3 renglones; las dos columnas quedan alineadas arriba.
  route: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 10, backgroundColor: '#f8fafc' },
  routeArrow: { paddingTop: 15 },
  routeParty: { flex: 1, minWidth: 0, gap: 1 },
  routeLabel: { color: colors.muted, fontSize: 11, fontWeight: '600', letterSpacing: 0.4, textTransform: 'uppercase' },
  routeName: { color: '#172033', fontSize: 15, fontWeight: '700' },
  routePlace: { color: '#475569', fontSize: 13 },
  cardDivider: { width: 1, height: 20, backgroundColor: '#cbd5e1' },
  cardNoteBox: { gap: 3, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 10, backgroundColor: '#eef2f6', borderLeftWidth: 4, borderLeftColor: '#64748b' },
  cardNoteHeader: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  cardNote: { color: colors.text, fontSize: 15, lineHeight: 20, fontWeight: '600' },
  statusBadge: { minHeight: 34, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, borderRadius: 17 },
  offlineRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  offlineNotice: { marginTop: 10, color: '#6b21a8', fontSize: 12, fontWeight: '700' },
  empty: { alignItems: 'center', gap: 6, paddingVertical: 42 },
  emptyTitle: { color: colors.text, fontSize: 17, fontWeight: '700' },
});

const viewerStyles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  header: { minHeight: 60, paddingHorizontal: 14, gap: 10, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  title: { flex: 1, color: colors.text, fontSize: 18, fontWeight: '800' },
  body: { flex: 1, backgroundColor: '#e2e8f0' },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
});

const detailStyles = StyleSheet.create({
  body: { gap: 16 },
  partyStack: { gap: 16 },
  partiesGrid: { flexDirection: 'row', alignItems: 'stretch', gap: 16 },
  partyColumn: { flex: 1, minWidth: 0 },
  summaryInfo: { gap: 10, alignItems: 'flex-start' },
  summaryTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, alignSelf: 'stretch' },
  summaryMeta: { flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: '100%' },
  summaryMetaText: { flexShrink: 1, color: colors.muted, fontSize: 15, lineHeight: 20 },
  summaryMetaStrong: { color: colors.text, fontWeight: '600' },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignSelf: 'stretch' },
  tag: { maxWidth: '100%', flexShrink: 1, paddingVertical: 6 },
  tagText: { flexShrink: 1, fontSize: 13, fontWeight: '500' },
  tagStrong: { fontWeight: '700' },
  change: { gap: 4, paddingVertical: 8 },
  changeDivider: { borderTopWidth: 1, borderTopColor: '#eef2f6' },
  changeHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  changeWho: { flex: 1, color: colors.text, fontSize: 14, fontWeight: '700' },
  changeWhen: { color: colors.muted, fontSize: 12 },
  changeLine: { color: '#334155', fontSize: 13, lineHeight: 19 },
  price: { color: colors.text, fontSize: 28, lineHeight: 34, fontWeight: '800', letterSpacing: -0.5 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 14, marginRight: -12 },
  gridCell: { paddingRight: 12 },
  priceDivider: { height: 1, backgroundColor: '#e2e8f0' },
  section: { gap: 8 },
  sectionTitle: { color: '#667085', fontSize: 12, fontWeight: '700', letterSpacing: 0.4 },
  sectionCard: { gap: 14, padding: 16, borderWidth: 1, borderColor: '#dbe1e8', borderRadius: 12, backgroundColor: colors.surface },
  field: { minHeight: 32, flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconWrap: { width: 34, height: 34, borderRadius: 10, backgroundColor: '#fff7ed', alignItems: 'center', justifyContent: 'center' },
  fieldCopy: { flex: 1, gap: 1 },
  label: { color: colors.muted, fontSize: 12 },
  value: { color: '#172033', fontSize: 14, fontWeight: '600' },
  actions: { gap: 10 },
  statusMenu: { gap: 8, padding: 10, borderRadius: 12, backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#e2e8f0' },
  statusMenuHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 4 },
  statusMenuTitle: { color: colors.text, fontSize: 14, fontWeight: '600' },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  desktopOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32, backgroundColor: 'rgba(15, 23, 42, 0.48)' },
  desktopDialog: { width: '100%', maxWidth: 960, maxHeight: '88%', overflow: 'hidden', borderRadius: 16, backgroundColor: colors.background, boxShadow: '0px 16px 48px rgba(15, 23, 42, 0.22)' },
  desktopHeader: { minHeight: 68, paddingHorizontal: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  desktopTitle: { flex: 1, color: colors.text, fontSize: 20, fontWeight: '800' },
  desktopBody: { padding: 24, gap: 16 },
  desktopFooter: { padding: 18, borderTopWidth: 1, borderTopColor: '#e2e8f0', backgroundColor: colors.surface },
});

export default EncomiendaList;
