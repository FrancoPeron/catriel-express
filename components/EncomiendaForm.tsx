// Formulario para cargar o editar una encomienda, con la firma de quien la entrega en el local.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Text } from './Typography';
import { Timestamp } from '../lib/firestore';
import { useAuth } from '../hooks/useAuth';
import { AbonoEn, Encomienda, EstadoEnvio, Firma, PagoEn } from '../types';
import { addEncomienda, getFirmaImage, updateEncomienda } from '../services/encomiendaService';
import { AppModal, Button, Field, Icon, IconName, SelectField, colors, showAlert, styles } from './native';
import SignaturePad, { SignaturePadRef } from './SignaturePad';
import { withModificacion } from '../utils/modificaciones';
import ClientNameField from './ClientNameField';
import { ClienteGuardado, getPreciosFrecuentes, recordarClientes, recordarPrecio } from '../services/clientHistory';
import { money } from '../utils/format';

type FormValues = Omit<Encomienda, 'id' | 'numeroComprobante' | 'fechaCreacion' | 'recibioUsuario' | 'entregoUsuario' | 'firmaEntrega' | 'firmaRecibo' | 'isOffline' | 'modificaciones'>;
// Muestra una firma ya guardada: las viejas traen la imagen, las nuevas la piden aparte (una lectura).
const SavedSignature = ({ encomiendaId, firma }: { encomiendaId?: string; firma: Firma }) => {
  const [uri, setUri] = useState<string | null>(firma.dataUrl || null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    setFailed(false);
    setUri(firma.dataUrl || null);
    if (!firma.dataUrl) {
      getFirmaImage(encomiendaId, 'entrega', firma)
        .then(value => { if (active) setUri(value); })
        .catch(() => { if (active) setFailed(true); });
    }
    return () => { active = false; };
  }, [encomiendaId, firma]);
  const box = { width: '100%' as const, height: 130, backgroundColor: '#fff', borderRadius: 8 };
  if (uri) return <Image source={{ uri }} style={[box, { resizeMode: 'contain' }]} />;
  return (
    <View style={[box, { alignItems: 'center', justifyContent: 'center' }]}>
      <Text style={styles.muted}>{failed ? 'No se pudo cargar la firma (sin conexión).' : 'Cargando firma...'}</Text>
    </View>
  );
};

const STEPS = ['Remitente y destinatario', 'Contenido', 'Pago', 'Firma'];
const STEP_ICONS: IconName[] = ['people-outline', 'cube-outline', 'cash-outline', 'create-outline'];

// Indicador de pasos: círculos unidos por una línea; los pasos hechos muestran un tilde y se pueden tocar para volver.
const Stepper = ({ step, onSelect }: { step: number; onSelect: (index: number) => void }) => (
  <View style={stepperStyles.row} accessibilityRole="progressbar" accessibilityLabel={`Paso ${step + 1} de ${STEPS.length}: ${STEPS[step]}`}>
    {STEPS.map((label, index) => {
      const done = index < step;
      const current = index === step;
      return (
        <React.Fragment key={label}>
          {index > 0 && <View style={[stepperStyles.line, index <= step && stepperStyles.lineDone]} />}
          <Pressable
            disabled={!done}
            onPress={() => onSelect(index)}
            accessibilityRole="button"
            accessibilityLabel={`Ir al paso ${index + 1}: ${label}`}
            style={stepperStyles.item}
          >
            <View style={[stepperStyles.circle, done && stepperStyles.circleDone, current && stepperStyles.circleCurrent]}>
              {done
                ? <Icon name="checkmark" size={18} color={colors.onPrimary} />
                : <Icon name={STEP_ICONS[index]} size={17} color={current ? colors.onPrimary : '#94a3b8'} />}
            </View>
            <Text style={[stepperStyles.label, (done || current) && stepperStyles.labelActive]} numberOfLines={2}>{label}</Text>
          </Pressable>
        </React.Fragment>
      );
    })}
  </View>
);

const stepperStyles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', paddingBottom: 4 },
  item: { width: 76, alignItems: 'center', gap: 6 },
  line: { flex: 1, height: 3, marginTop: 17, marginHorizontal: -20, borderRadius: 2, backgroundColor: '#e2e8f0' },
  lineDone: { backgroundColor: colors.primary },
  circle: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, borderWidth: 2, borderColor: '#e2e8f0' },
  circleDone: { backgroundColor: colors.primary, borderColor: colors.primary },
  circleCurrent: { backgroundColor: colors.primary, borderColor: colors.primary, shadowColor: colors.primary, shadowOpacity: 0.45, shadowRadius: 8, shadowOffset: { width: 0, height: 0 } },
  label: { color: '#94a3b8', fontSize: 12, lineHeight: 15, fontWeight: '600', textAlign: 'center' },
  labelActive: { color: colors.text },
});

const SectionHeading = ({ icon, title }: { icon: IconName; title: string }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
    <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} size={18} color={colors.onPrimary} />
    </View>
    <Text style={styles.sectionTitle}>{title}</Text>
  </View>
);

const emptyForm: FormValues = {
  destinatario: '',
  domicilio: '',
  destinatarioTelefono: '',
  cantidad: 1,
  contrareembolso: 0,
  remitente: '',
  remitenteDomicilio: '',
  remitenteTelefono: '',
  diceContener: '',
  valorDeclarado: 0,
  observaciones: '',
  pagoEn: PagoEn.Origen,
  abonoEn: AbonoEn.Efectivo,
  precio: 0,
  estado: EstadoEnvio.EnCamino,
};

const numberText = (value: number) => value ? value.toLocaleString('es-AR') : '';
const parseNumber = (value: string) => Number(value.replace(/[^\d]/g, '')) || 0;

const EncomiendaForm = ({
  isOpen,
  onClose,
  onSave,
  encomienda,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSave: () => void;
  encomienda: Encomienda | null;
}) => {
  const { user } = useAuth();
  const { width } = useWindowDimensions();
  const twoColumns = width >= 720;
  const signatureRef = useRef<SignaturePadRef>(null);
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<FormValues>(emptyForm);
  const [firmaEntrega, setFirmaEntrega] = useState<Firma | undefined>();
  const [aclaracion, setAclaracion] = useState('');
  const [saving, setSaving] = useState(false);
  const [preciosFrecuentes, setPreciosFrecuentes] = useState<number[]>([]);

  // Se recalculan cada vez que se abre el formulario (todo local, sin consultas a Firebase).
  useEffect(() => {
    if (isOpen && user?.uid) void getPreciosFrecuentes(user.uid).then(setPreciosFrecuentes);
  }, [isOpen, user?.uid]);

  useEffect(() => {
    if (!isOpen) return;
    setStep(0);
    setForm(encomienda ? {
      destinatario: encomienda.destinatario || '',
      domicilio: encomienda.domicilio || '',
      destinatarioTelefono: encomienda.destinatarioTelefono || '',
      cantidad: encomienda.cantidad || 1,
      contrareembolso: encomienda.contrareembolso || 0,
      remitente: encomienda.remitente || '',
      remitenteDomicilio: encomienda.remitenteDomicilio || '',
      remitenteTelefono: encomienda.remitenteTelefono || '',
      diceContener: encomienda.diceContener || '',
      valorDeclarado: encomienda.valorDeclarado || 0,
      observaciones: encomienda.observaciones || '',
      pagoEn: encomienda.pagoEn,
      abonoEn: encomienda.abonoEn,
      precio: encomienda.precio || 0,
      estado: encomienda.estado,
    } : emptyForm);
    setFirmaEntrega(encomienda?.firmaEntrega);
    setAclaracion(encomienda?.firmaEntrega?.aclaracion || '');
  }, [encomienda, isOpen]);

  // Elegir un cliente sugerido completa sus datos; con soloVacios (nombre escrito completo) no pisa lo que ya se cargó.
  const fill = (actual: string | undefined, nuevo: string, soloVacios: boolean) => (soloVacios && actual?.trim() ? actual : nuevo || actual || '');
  const pickRemitente = useCallback((cliente: ClienteGuardado, soloVacios: boolean) => setForm(current => ({
    ...current,
    remitente: soloVacios ? current.remitente : cliente.nombre,
    remitenteDomicilio: fill(current.remitenteDomicilio, cliente.domicilio, soloVacios),
    remitenteTelefono: fill(current.remitenteTelefono, cliente.telefono, soloVacios),
  })), []);
  const pickDestinatario = useCallback((cliente: ClienteGuardado, soloVacios: boolean) => setForm(current => ({
    ...current,
    destinatario: soloVacios ? current.destinatario : cliente.nombre,
    domicilio: fill(current.domicilio, cliente.domicilio, soloVacios),
    destinatarioTelefono: fill(current.destinatarioTelefono, cliente.telefono, soloVacios),
  })), []);

  const update = <K extends keyof FormValues>(key: K, value: FormValues[K]) => {
    setForm(current => ({ ...current, [key]: value }));
  };

  const save = async () => {
    const required = [
      ['remitente', form.remitente],
      ['domicilio del remitente', form.remitenteDomicilio],
      ['destinatario', form.destinatario],
      ['domicilio del destinatario', form.domicilio],
    ];
    const missing = required.find(([, value]) => !String(value).trim());
    if (missing) {
      showAlert('Faltan datos', `El campo "${missing[0]}" es obligatorio.`);
      return;
    }
    if (form.precio <= 0) {
      showAlert('Precio inválido', 'El precio debe ser mayor que cero.');
      return;
    }

    setSaving(true);
    try {
      const pad = signatureRef.current;
      const signatureImage = pad && !pad.isEmpty() ? await pad.toDataURL() : null;
      const savedSignature = signatureImage
        ? { dataUrl: signatureImage, aclaracion: aclaracion.trim() || form.remitente, fecha: new Date().toISOString() }
        : firmaEntrega;
      if (encomienda?.id) {
        // Se anota quién editó, cuándo y qué cambió. Quién la cargó (Recibió) no cambia.
        const modificaciones = withModificacion(encomienda, form, user?.displayName || user?.email || 'Desconocido', !!signatureImage);
        await updateEncomienda(encomienda.id, { ...form, firmaEntrega: savedSignature, ...(modificaciones ? { modificaciones } : {}) });
      } else {
        await addEncomienda({
          ...form,
          fechaCreacion: Timestamp.now(),
          recibioUsuario: user?.displayName || user?.email || 'Desconocido',
          ...(savedSignature ? { firmaEntrega: savedSignature } : {}),
        });
      }
      // Historial local de clientes para sugerirlos la próxima vez (no hace consultas a Firebase).
      if (user?.uid) {
        void recordarClientes(user.uid, [
          { nombre: form.remitente, domicilio: form.remitenteDomicilio, telefono: form.remitenteTelefono },
          { nombre: form.destinatario, domicilio: form.domicilio, telefono: form.destinatarioTelefono },
        ]);
        // El precio solo cuenta al crear (al editar no se cobra de nuevo).
        if (!encomienda?.id) void recordarPrecio(user.uid, form.precio);
      }
      showAlert('Guardado', encomienda ? 'Encomienda actualizada con éxito.' : 'Encomienda creada con éxito.');
      onSave();
    } catch (error) {
      console.error('Error al guardar la encomienda:', error);
      showAlert('Error', 'No se pudo guardar la encomienda. Revisá tu conexión e intentá nuevamente.');
    } finally {
      setSaving(false);
    }
  };

  const renderStep = () => {
    if (step === 0) return (
      // Remitente y destinatario en un solo paso: lado a lado en pantallas anchas, uno debajo del otro en el celular.
      <View style={{ flexDirection: twoColumns ? 'row' : 'column', gap: twoColumns ? 20 : 24 }}>
        <View style={{ flex: twoColumns ? 1 : undefined, gap: 12 }}>
          <SectionHeading icon="arrow-up" title="Remitente" />
          <ClientNameField
            uid={user?.uid}
            value={form.remitente}
            onChangeText={value => update('remitente', value)}
            onPick={pickRemitente}
          />
          <Field label="Domicilio" value={form.remitenteDomicilio} onChangeText={value => update('remitenteDomicilio', value)} />
          <Field label="Teléfono" keyboardType="phone-pad" value={form.remitenteTelefono} onChangeText={value => update('remitenteTelefono', value)} />
        </View>
        {!twoColumns && <View style={{ height: 1, backgroundColor: '#e2e8f0' }} />}
        <View style={{ flex: twoColumns ? 1 : undefined, gap: 12 }}>
          <SectionHeading icon="arrow-down" title="Destinatario" />
          <ClientNameField
            uid={user?.uid}
            value={form.destinatario}
            onChangeText={value => update('destinatario', value)}
            onPick={pickDestinatario}
          />
          <Field label="Domicilio" value={form.domicilio} onChangeText={value => update('domicilio', value)} />
          <Field label="Teléfono" keyboardType="phone-pad" value={form.destinatarioTelefono} onChangeText={value => update('destinatarioTelefono', value)} />
        </View>
      </View>
    );
    if (step === 1) return (
      <View style={{ gap: 12 }}>
        <Text style={styles.sectionTitle}>Contenido y observaciones</Text>
        <Field label="Dice contener" value={form.diceContener} onChangeText={value => update('diceContener', value)} />
        <Field label="Cantidad" keyboardType="number-pad" value={String(form.cantidad)} onChangeText={value => update('cantidad', Math.max(1, Number.parseInt(value, 10) || 1))} />
        <Field label="Valor declarado ($)" keyboardType="number-pad" value={numberText(form.valorDeclarado)} onChangeText={value => update('valorDeclarado', parseNumber(value))} />
        <Field label="Observaciones" multiline value={form.observaciones} onChangeText={value => update('observaciones', value)} placeholder="Detalles adicionales..." />
      </View>
    );
    if (step === 2) return (
      <View style={{ gap: 12 }}>
        <Text style={styles.sectionTitle}>Detalles de pago</Text>
        <SelectField label="Pago en" value={form.pagoEn} options={Object.values(PagoEn).map(value => ({ label: value, value }))} onChange={value => setForm(current => ({ ...current, pagoEn: value as PagoEn, abonoEn: value === PagoEn.Destino ? AbonoEn.Efectivo : current.abonoEn }))} />
        <SelectField label="Abono en" value={form.abonoEn} enabled={form.pagoEn !== PagoEn.Destino} options={Object.values(AbonoEn).map(value => ({ label: value, value }))} onChange={value => update('abonoEn', value as AbonoEn)} />
        <Field label="Precio ($)" keyboardType="number-pad" value={numberText(form.precio)} onChangeText={value => update('precio', parseNumber(value))} />
        {preciosFrecuentes.length > 0 && (
          // Los precios más usados, para cargarlos con un toque.
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: -4 }}>
            {preciosFrecuentes.map(precio => {
              const active = form.precio === precio;
              return (
                <Pressable
                  key={precio}
                  onPress={() => update('precio', precio)}
                  style={({ pressed }) => ({
                    paddingVertical: 7,
                    paddingHorizontal: 12,
                    borderRadius: 999,
                    borderWidth: 1,
                    borderColor: active ? colors.primaryDark : '#e2e8f0',
                    backgroundColor: active ? colors.primary : pressed ? '#f1f5f9' : '#fff',
                  })}
                >
                  <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>{money(precio)}</Text>
                </Pressable>
              );
            })}
          </View>
        )}
        <Field label="Contrareembolso ($)" keyboardType="number-pad" value={numberText(form.contrareembolso)} onChangeText={value => update('contrareembolso', parseNumber(value))} />
      </View>
    );
    return (
      <View style={{ gap: 12 }}>
        <Text style={styles.sectionTitle}>Firma de entrega (remitente)</Text>
        {firmaEntrega && (
          <View style={{ gap: 8 }}>
            <SavedSignature encomiendaId={encomienda?.id} firma={firmaEntrega} />
            <Text style={styles.muted}>Firmado por: {firmaEntrega.aclaracion}</Text>
            <Button title="Firmar de nuevo" icon="create-outline" variant="secondary" onPress={() => { setFirmaEntrega(undefined); signatureRef.current?.clear(); }} />
          </View>
        )}
        {!firmaEntrega && <SignaturePad ref={signatureRef} />}
        <Field label="Aclaración de firma (opcional)" value={aclaracion} onChangeText={setAclaracion} placeholder="Si queda vacío, se usa el remitente" />
      </View>
    );
  };

  const footer = (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <Button title="Anterior" icon="chevron-back" variant="secondary" disabled={step === 0 || saving} onPress={() => setStep(current => Math.max(0, current - 1))} style={{ flex: 1 }} />
      {step < STEPS.length - 1
        ? <Button title="Siguiente" icon="chevron-forward" iconRight onPress={() => setStep(current => Math.min(STEPS.length - 1, current + 1))} style={{ flex: 1 }} />
        : <Button title="Guardar encomienda" icon="checkmark-circle-outline" loading={saving} onPress={save} style={{ flex: 1 }} />}
    </View>
  );

  return (
    <AppModal visible={isOpen} onClose={onClose} title={encomienda ? 'Editar encomienda' : 'Nueva encomienda'} footer={footer}>
      <Stepper step={step} onSelect={setStep} />
      {renderStep()}
    </AppModal>
  );
};

export default EncomiendaForm;
