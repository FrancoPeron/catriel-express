import React, { useRef, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Encomienda, EstadoEnvio, AbonoEn, Firma, PagoEn } from '../types';
import { deleteEncomienda, updateEncomienda, updateEncomiendaFirma, updateEncomiendaStatus } from '../services/encomiendaService';
import { generatePdfFromTemplate } from '../services/pdfService';
import { useAuth } from '../hooks/useAuth';
import { AppModal, Button, Field, SelectField, colors, confirmAction, showAlert, styles } from './native';
import SignaturePad, { SignaturePadRef } from './SignaturePad';

type Props = {
  encomiendas: Encomienda[];
  onEdit: (encomienda: Encomienda) => void;
  onDeleteSuccess: () => void;
  onUpdateSuccess: () => void;
};

const dateText = (encomienda: Encomienda) => encomienda.fechaCreacion.toDate().toLocaleDateString('es-AR');
const money = (value: number | undefined) => `$${(value || 0).toLocaleString('es-AR')}`;

const DetailField = ({ label, value, symbol }: { label: string; value?: string | number; symbol: string }) => (
  <View style={detailStyles.field}>
    <Text style={detailStyles.symbol} accessibilityElementsHidden>{symbol}</Text>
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

const EncomiendaList = ({ encomiendas, onEdit, onDeleteSuccess, onUpdateSuccess }: Props) => {
  const { user, isAdmin } = useAuth();
  const { width } = useWindowDimensions();
  const isPhone = width < 600;
  const desktopDetail = Platform.OS === 'web' && width >= 720;
  const signatureRef = useRef<SignaturePadRef>(null);
  const [selected, setSelected] = useState<Encomienda | null>(null);
  const [delivery, setDelivery] = useState<Encomienda | null>(null);
  const [paymentAtDestination, setPaymentAtDestination] = useState(AbonoEn.Efectivo);
  const [signatureName, setSignatureName] = useState('');
  const [saving, setSaving] = useState(false);

  const handleStatus = async (item: Encomienda, status: EstadoEnvio) => {
    try {
      await updateEncomiendaStatus(item.id!, status, user?.displayName || user?.email || 'Desconocido');
      setSelected(null);
      onUpdateSuccess();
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

  const handleShare = async (item: Encomienda) => {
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

  const statusStyle = (status: EstadoEnvio) => {
    switch (status) {
      case EstadoEnvio.Entregado: return { backgroundColor: '#dcfce7', color: '#166534' };
      case EstadoEnvio.EnEntrega: return { backgroundColor: '#dbeafe', color: '#1e40af' };
      case EstadoEnvio.Sincronizando: return { backgroundColor: '#f3e8ff', color: '#6b21a8' };
      default: return { backgroundColor: '#fef3c7', color: '#92400e' };
    }
  };

  const detailFooter = selected && (
    <View style={detailStyles.actions}>
      {selected.estado === EstadoEnvio.EnCamino && <Button title="↔  En entrega" compact variant="outline" onPress={() => void handleStatus(selected, EstadoEnvio.EnEntrega)} style={detailStyles.actionButton} />}
      {selected.estado === EstadoEnvio.EnEntrega && <Button title="↔  En camino" compact variant="outline" onPress={() => void handleStatus(selected, EstadoEnvio.EnCamino)} style={detailStyles.actionButton} />}
      {(selected.estado === EstadoEnvio.EnCamino || selected.estado === EstadoEnvio.EnEntrega) && <Button title="✓  Entregar" compact variant="success" onPress={() => openDelivery(selected)} style={detailStyles.actionButton} />}
      <Button title="▤  PDF" compact variant="outline" disabled={selected.isOffline} onPress={() => void handleShare(selected)} style={detailStyles.actionButton} />
      <Button title="✎  Editar" compact variant="outline" disabled={selected.isOffline || (selected.estado === EstadoEnvio.Entregado && !isAdmin)} onPress={() => { setSelected(null); onEdit(selected); }} style={detailStyles.actionButton} />
      <Button title="⌫  Eliminar" compact variant="danger" disabled={selected.estado === EstadoEnvio.Entregado && !isAdmin} onPress={() => void handleDelete(selected)} style={detailStyles.actionButton} />
    </View>
  );

  const detailContent = selected && (
    <View style={detailStyles.body}>
      <View style={detailStyles.detailHeading}>
        <View style={[listStyles.statusBadge, { backgroundColor: statusStyle(selected.estado).backgroundColor }]}>
          <Text style={{ color: statusStyle(selected.estado).color, fontSize: 13, fontWeight: '700' }}>{selected.estado}</Text>
        </View>
        <Text style={detailStyles.price}>{money(selected.precio)}</Text>
      </View>
      <View style={desktopDetail ? detailStyles.partiesGrid : detailStyles.partyStack}>
        <View style={desktopDetail ? detailStyles.partyColumn : undefined}>
          <DetailSection title="DESTINATARIO">
            <DetailField label="Nombre" value={selected.destinatario} symbol="♙" />
            <DetailField label="Domicilio" value={selected.domicilio} symbol="⌖" />
            {!!selected.destinatarioTelefono && <DetailField label="Teléfono" value={selected.destinatarioTelefono} symbol="☎" />}
          </DetailSection>
        </View>
        <View style={desktopDetail ? detailStyles.partyColumn : undefined}>
          <DetailSection title="REMITENTE">
            <DetailField label="Nombre" value={selected.remitente} symbol="♙" />
            <DetailField label="Domicilio" value={selected.remitenteDomicilio} symbol="⌖" />
            {!!selected.remitenteTelefono && <DetailField label="Teléfono" value={selected.remitenteTelefono} symbol="☎" />}
          </DetailSection>
        </View>
      </View>
      <DetailSection title="CONTENIDO">
        <DetailField label="Dice contener" value={selected.diceContener} symbol="◇" />
        <DetailField label="Cantidad" value={`${selected.cantidad} bulto(s)`} symbol="▤" />
        {!!selected.observaciones && <DetailField label="Observaciones" value={selected.observaciones} symbol="≡" />}
      </DetailSection>
      <DetailSection title="PAGO Y SEGUIMIENTO">
        <DetailField label="Precio" value={money(selected.precio)} symbol="$" />
        <DetailField label="Valor declarado" value={money(selected.valorDeclarado)} symbol="$" />
        <DetailField label="Contrareembolso" value={money(selected.contrareembolso)} symbol="$" />
        <DetailField label="Pago en" value={selected.pagoEn} symbol="↔" />
        <DetailField label="Abono en" value={selected.abonoEn} symbol="$" />
        <DetailField label="Recibió" value={selected.recibioUsuario} symbol="♙" />
        {!!selected.entregoUsuario && <DetailField label="Entregó" value={selected.entregoUsuario} symbol="♙" />}
        <DetailField label="Fecha" value={dateText(selected)} symbol="▦" />
      </DetailSection>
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
      {encomiendas.map(item => {
        const badge = statusStyle(item.estado);
        return (
          <Pressable key={item.id} onPress={() => setSelected(item)} style={({ pressed }) => [listStyles.card, pressed && listStyles.pressed]}>
            <View style={[listStyles.cardMain, isPhone && listStyles.phoneCardMain]}>
              <View style={listStyles.cardCopy}>
                <Text style={listStyles.cardHeading}>
                  <Text style={listStyles.cardNumber}>N° {item.numeroComprobante > 0 ? item.numeroComprobante : 'Pendiente'}  /  </Text>
                  <Text style={listStyles.cardSender}>{item.remitente || 'Sin remitente'}</Text>
                  {!!item.remitenteDomicilio && <Text style={listStyles.cardAddress}>  -  {item.remitenteDomicilio}</Text>}
                </Text>
                <Text style={listStyles.cardNote} numberOfLines={2}>{item.observaciones || 'Sin observaciones'}</Text>
                <Text style={listStyles.cardDate}>{dateText(item)}</Text>
              </View>
              <View style={[listStyles.statusBadge, isPhone && listStyles.phoneStatusBadge, { backgroundColor: badge.backgroundColor }]}>
                <Text style={{ color: badge.color, fontSize: 14, fontWeight: '600' }}>{item.estado}</Text>
              </View>
            </View>
            {!!item.isOffline && <Text style={listStyles.offlineNotice}>Pendiente de sincronización</Text>}
          </Pressable>
        );
      })}

      {desktopDetail ? (
        <Modal visible={!!selected} transparent animationType="none" onRequestClose={() => setSelected(null)}>
          <Pressable style={detailStyles.desktopOverlay} onPress={() => setSelected(null)}>
            <Pressable style={detailStyles.desktopDialog} onPress={event => event.stopPropagation()}>
              <View style={detailStyles.desktopHeader}>
                <Text style={detailStyles.desktopTitle}>Encomienda #{selected?.numeroComprobante || 'Pendiente'}</Text>
                <Pressable onPress={() => setSelected(null)} accessibilityRole="button" accessibilityLabel="Cerrar detalle" style={detailStyles.desktopClose}>
                  <Text style={detailStyles.desktopCloseText}>Cerrar</Text>
                </Pressable>
              </View>
              <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={detailStyles.desktopBody}>
                {detailContent}
              </ScrollView>
              {detailFooter && <View style={detailStyles.desktopFooter}>{detailFooter}</View>}
            </Pressable>
          </Pressable>
        </Modal>
      ) : (
        <AppModal visible={!!selected} onClose={() => setSelected(null)} title={`Encomienda #${selected?.numeroComprobante || 'Pendiente'}`} footer={detailFooter}>
          {detailContent}
        </AppModal>
      )}

      <AppModal visible={!!delivery} onClose={() => setDelivery(null)} title="Firma de recibo" footer={
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button title="Cancelar" variant="secondary" onPress={() => setDelivery(null)} style={{ flex: 1 }} />
          <Button title="Confirmar entrega" loading={saving} onPress={() => void confirmDelivery()} style={{ flex: 1 }} />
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
  card: { padding: 20, minHeight: 130, justifyContent: 'center', borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: '#dbe1e8', shadowColor: '#0f172a', shadowOpacity: 0.035, shadowRadius: 3, shadowOffset: { width: 0, height: 1 } },
  pressed: { backgroundColor: '#f8fafc' },
  cardMain: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 18 },
  phoneCardMain: { flexDirection: 'column', alignItems: 'stretch', justifyContent: 'flex-start', gap: 12 },
  cardCopy: { flex: 1, gap: 6 },
  cardHeading: { color: colors.text, fontSize: 17, lineHeight: 25, flexWrap: 'wrap' },
  cardNumber: { color: '#64748b', fontWeight: '500' },
  cardSender: { color: '#172033', fontWeight: '800' },
  cardAddress: { color: '#475569', fontSize: 15, fontWeight: '400' },
  cardNote: { color: '#1f2937', fontSize: 15, fontWeight: '600' },
  cardDate: { color: colors.muted, fontSize: 14 },
  statusBadge: { minHeight: 40, alignSelf: 'flex-start', justifyContent: 'center', paddingHorizontal: 14, borderRadius: 22 },
  phoneStatusBadge: { minHeight: 40 },
  offlineNotice: { marginTop: 10, color: '#6b21a8', fontSize: 12, fontWeight: '700' },
  empty: { alignItems: 'center', gap: 6, paddingVertical: 42 },
  emptyTitle: { color: colors.text, fontSize: 17, fontWeight: '700' },
});

const detailStyles = StyleSheet.create({
  body: { gap: 16 },
  partyStack: { gap: 16 },
  partiesGrid: { flexDirection: 'row', alignItems: 'stretch', gap: 16 },
  partyColumn: { flex: 1, minWidth: 0 },
  detailHeading: { minHeight: 46, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 2 },
  price: { color: colors.green, fontSize: 21, fontWeight: '800' },
  section: { gap: 8 },
  sectionTitle: { color: '#667085', fontSize: 12, fontWeight: '700', letterSpacing: 0.4 },
  sectionCard: { gap: 14, padding: 16, borderWidth: 1, borderColor: '#dbe1e8', borderRadius: 12, backgroundColor: colors.surface },
  field: { minHeight: 32, flexDirection: 'row', alignItems: 'center', gap: 12 },
  symbol: { width: 18, color: '#53637c', textAlign: 'center', fontSize: 17 },
  fieldCopy: { flex: 1, gap: 1 },
  label: { color: colors.muted, fontSize: 12 },
  value: { color: '#172033', fontSize: 14, fontWeight: '600' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 },
  actionButton: { flexGrow: 1, flexBasis: '30%', paddingHorizontal: 8 },
  desktopOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32, backgroundColor: 'rgba(15, 23, 42, 0.48)' },
  desktopDialog: { width: '100%', maxWidth: 960, maxHeight: '88%', overflow: 'hidden', borderRadius: 16, backgroundColor: colors.background, boxShadow: '0px 16px 48px rgba(15, 23, 42, 0.22)' },
  desktopHeader: { minHeight: 68, paddingHorizontal: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  desktopTitle: { flex: 1, color: colors.text, fontSize: 20, fontWeight: '800' },
  desktopClose: { minWidth: 56, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  desktopCloseText: { color: colors.primaryDark, fontSize: 15, fontWeight: '700' },
  desktopBody: { padding: 24, gap: 16 },
  desktopFooter: { padding: 18, borderTopWidth: 1, borderTopColor: '#e2e8f0', backgroundColor: colors.surface },
});

export default EncomiendaList;
