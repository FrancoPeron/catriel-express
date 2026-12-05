import React, { useEffect, useRef, useState } from 'react';
import { Image, Text, View } from 'react-native';
import { Timestamp } from 'firebase/firestore';
import { useAuth } from '../hooks/useAuth';
import { AbonoEn, Encomienda, EstadoEnvio, Firma, PagoEn } from '../types';
import { addEncomienda, updateEncomienda } from '../services/encomiendaService';
import { AppModal, Button, Field, SelectField, colors, showAlert, styles } from './native';
import SignaturePad, { SignaturePadRef } from './SignaturePad';

type FormValues = Omit<Encomienda, 'id' | 'numeroComprobante' | 'fechaCreacion' | 'recibioUsuario' | 'entregoUsuario' | 'firmaEntrega' | 'firmaRecibo' | 'isOffline'>;
const STEPS = ['Remitente', 'Destinatario', 'Contenido', 'Pago', 'Firma'];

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
  const signatureRef = useRef<SignaturePadRef>(null);
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<FormValues>(emptyForm);
  const [firmaEntrega, setFirmaEntrega] = useState<Firma | undefined>();
  const [aclaracion, setAclaracion] = useState('');
  const [saving, setSaving] = useState(false);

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
      const signatureImage = await signatureRef.current?.toDataURL();
      const savedSignature = signatureImage
        ? { dataUrl: signatureImage, aclaracion: aclaracion.trim() || form.remitente, fecha: new Date().toISOString() }
        : firmaEntrega;
      if (encomienda?.id) {
        await updateEncomienda(encomienda.id, { ...form, firmaEntrega: savedSignature });
      } else {
        await addEncomienda({
          ...form,
          fechaCreacion: Timestamp.now(),
          recibioUsuario: user?.displayName || user?.email || 'Desconocido',
          ...(savedSignature ? { firmaEntrega: savedSignature } : {}),
        });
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
      <View style={{ gap: 12 }}>
        <Text style={styles.sectionTitle}>Remitente</Text>
        <Field label="Nombre y apellido" value={form.remitente} onChangeText={value => update('remitente', value)} />
        <Field label="Domicilio" value={form.remitenteDomicilio} onChangeText={value => update('remitenteDomicilio', value)} />
        <Field label="Teléfono" keyboardType="phone-pad" value={form.remitenteTelefono} onChangeText={value => update('remitenteTelefono', value)} />
      </View>
    );
    if (step === 1) return (
      <View style={{ gap: 12 }}>
        <Text style={styles.sectionTitle}>Destinatario</Text>
        <Field label="Nombre y apellido" value={form.destinatario} onChangeText={value => update('destinatario', value)} />
        <Field label="Domicilio" value={form.domicilio} onChangeText={value => update('domicilio', value)} />
        <Field label="Teléfono" keyboardType="phone-pad" value={form.destinatarioTelefono} onChangeText={value => update('destinatarioTelefono', value)} />
      </View>
    );
    if (step === 2) return (
      <View style={{ gap: 12 }}>
        <Text style={styles.sectionTitle}>Contenido y observaciones</Text>
        <Field label="Dice contener" value={form.diceContener} onChangeText={value => update('diceContener', value)} />
        <Field label="Cantidad" keyboardType="number-pad" value={String(form.cantidad)} onChangeText={value => update('cantidad', Math.max(1, Number.parseInt(value, 10) || 1))} />
        <Field label="Valor declarado ($)" keyboardType="number-pad" value={numberText(form.valorDeclarado)} onChangeText={value => update('valorDeclarado', parseNumber(value))} />
        <Field label="Observaciones" multiline value={form.observaciones} onChangeText={value => update('observaciones', value)} placeholder="Detalles adicionales..." />
      </View>
    );
    if (step === 3) return (
      <View style={{ gap: 12 }}>
        <Text style={styles.sectionTitle}>Detalles de pago</Text>
        <SelectField label="Pago en" value={form.pagoEn} options={Object.values(PagoEn).map(value => ({ label: value, value }))} onChange={value => setForm(current => ({ ...current, pagoEn: value as PagoEn, abonoEn: value === PagoEn.Destino ? AbonoEn.Efectivo : current.abonoEn }))} />
        <SelectField label="Abono en" value={form.abonoEn} enabled={form.pagoEn !== PagoEn.Destino} options={Object.values(AbonoEn).map(value => ({ label: value, value }))} onChange={value => update('abonoEn', value as AbonoEn)} />
        <Field label="Precio ($)" keyboardType="number-pad" value={numberText(form.precio)} onChangeText={value => update('precio', parseNumber(value))} />
        <Field label="Contrareembolso ($)" keyboardType="number-pad" value={numberText(form.contrareembolso)} onChangeText={value => update('contrareembolso', parseNumber(value))} />
      </View>
    );
    return (
      <View style={{ gap: 12 }}>
        <Text style={styles.sectionTitle}>Firma de entrega (remitente)</Text>
        {firmaEntrega && (
          <View style={{ gap: 8 }}>
            <Image source={{ uri: firmaEntrega.dataUrl }} style={{ width: '100%', height: 130, resizeMode: 'contain', backgroundColor: '#fff', borderRadius: 8 }} />
            <Text style={styles.muted}>Firmado por: {firmaEntrega.aclaracion}</Text>
            <Button title="Firmar de nuevo" variant="secondary" onPress={() => { setFirmaEntrega(undefined); signatureRef.current?.clear(); }} />
          </View>
        )}
        {!firmaEntrega && <SignaturePad ref={signatureRef} />}
        <Field label="Aclaración de firma (opcional)" value={aclaracion} onChangeText={setAclaracion} placeholder="Si queda vacío, se usa el remitente" />
      </View>
    );
  };

  const footer = (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <Button title="Anterior" variant="secondary" disabled={step === 0 || saving} onPress={() => setStep(current => Math.max(0, current - 1))} style={{ flex: 1 }} />
      {step < STEPS.length - 1
        ? <Button title="Siguiente" onPress={() => setStep(current => Math.min(STEPS.length - 1, current + 1))} style={{ flex: 1 }} />
        : <Button title="Guardar encomienda" loading={saving} onPress={save} style={{ flex: 1 }} />}
    </View>
  );

  return (
    <AppModal visible={isOpen} onClose={onClose} title={encomienda ? 'Editar encomienda' : 'Nueva encomienda'} footer={footer}>
      <View style={{ gap: 8 }}>
        <Text style={[styles.muted, { textAlign: 'center', color: '#92400e', fontWeight: '700' }]}>Paso {step + 1} de {STEPS.length}: {STEPS[step]}</Text>
        <View style={{ height: 6, borderRadius: 6, backgroundColor: '#e5e7eb', overflow: 'hidden' }}>
          <View style={{ width: `${((step + 1) / STEPS.length) * 100}%`, height: 6, backgroundColor: colors.primary }} />
        </View>
      </View>
      {renderStep()}
    </AppModal>
  );
};

export default EncomiendaForm;
