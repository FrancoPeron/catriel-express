import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Encomienda, EstadoEnvio, AbonoEn, PagoEn, Firma } from '../types';
import Modal from './Modal';
import { addEncomienda, updateEncomienda } from '../services/encomiendaService';
import firebase from 'firebase/compat/app';
import { useAuth } from '../hooks/useAuth';
import SignaturePad, { SignaturePadRef } from './SignaturePad';

const SectionTitle: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <h3 className="text-2xl font-semibold text-gray-800 mb-4">{children}</h3>
);

const FormField: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
    <div>
        <label className="block text-base font-medium text-gray-700 mb-1">{label}</label>
        {children}
    </div>
);

const formatNumber = (num: number) => new Intl.NumberFormat('es-AR').format(num);
const parseFormattedNumber = (str: string) => parseInt(str.replace(/\./g, ''), 10) || 0;

const EncomiendaForm: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  onSave: () => void;
  encomienda: Encomienda | null;
}> = ({ isOpen, onClose, onSave, encomienda }) => {
    const { user } = useAuth();
    const [currentStep, setCurrentStep] = useState(0);
    const [formData, setFormData] = useState({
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
    });
    const [cantidadInput, setCantidadInput] = useState('1');
    const [firmaEntrega, setFirmaEntrega] = useState<Firma | null>(null);
    const [aclaracionFirma, setAclaracionFirma] = useState('');
    const [loading, setLoading] = useState(false);
    const signaturePadRef = useRef<SignaturePadRef>(null);

    const steps = ['Remitente', 'Destinatario', 'Contenido', 'Pago', 'Firma'];

    useEffect(() => {
        if (isOpen) {
            setCurrentStep(0); // Reset to first step when modal opens
            if (encomienda) {
                setFormData({
                    destinatario: encomienda.destinatario,
                    domicilio: encomienda.domicilio,
                    destinatarioTelefono: encomienda.destinatarioTelefono || '',
                    cantidad: encomienda.cantidad,
                    contrareembolso: encomienda.contrareembolso,
                    remitente: encomienda.remitente,
                    remitenteDomicilio: encomienda.remitenteDomicilio,
                    remitenteTelefono: encomienda.remitenteTelefono || '',
                    diceContener: encomienda.diceContener,
                    valorDeclarado: encomienda.valorDeclarado,
                    observaciones: encomienda.observaciones,
                    pagoEn: encomienda.pagoEn,
                    abonoEn: encomienda.abonoEn,
                    precio: encomienda.precio,
                    estado: encomienda.estado,
                });
                setCantidadInput(String(encomienda.cantidad || 1));
                setFirmaEntrega(encomienda.firmaEntrega || null);
                setAclaracionFirma(encomienda.firmaEntrega?.aclaracion || '');
            } else {
                setFormData({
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
                });
                setCantidadInput('1');
                setFirmaEntrega(null);
                setAclaracionFirma('');
            }
        }
    }, [encomienda, isOpen]);
    
    useEffect(() => {
        if (formData.pagoEn === PagoEn.Destino) {
            setFormData(prev => ({ ...prev, abonoEn: AbonoEn.Efectivo }));
        }
    }, [formData.pagoEn]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleNumberChange = (name: string, value: string) => {
        const parsedValue = parseFormattedNumber(value);
        setFormData(prev => ({ ...prev, [name]: parsedValue }));
    };

    const handleCantidadChange = (value: string) => {
        setCantidadInput(value);
        if (value === '') return;
        const parsed = parseInt(value, 10);
        if (!Number.isNaN(parsed)) {
            setFormData(prev => ({ ...prev, cantidad: parsed }));
        }
    };

    const handleCantidadBlur = () => {
        if (cantidadInput.trim() === '') {
            setCantidadInput('1');
            setFormData(prev => ({ ...prev, cantidad: 1 }));
            return;
        }

        const parsed = parseInt(cantidadInput, 10);
        const normalized = Number.isNaN(parsed) || parsed < 1 ? 1 : parsed;
        setCantidadInput(String(normalized));
        setFormData(prev => ({ ...prev, cantidad: normalized }));
    };

    const handleSubmit = async () => {
        const requiredFields: Record<string, string> = {
            remitente: 'Nombre del Remitente',
            remitenteDomicilio: 'Domicilio del Remitente',
            destinatario: 'Nombre del Destinatario',
            domicilio: 'Domicilio del Destinatario',
        };

        for (const [field, label] of Object.entries(requiredFields)) {
            if (!formData[field as keyof typeof formData]) {
                alert(`El campo "${label}" es obligatorio.`);
                return;
            }
        }
        if (formData.precio <= 0) {
            alert('El campo "Precio" es obligatorio y debe ser mayor que cero.');
            return;
        }
        if (!formData.pagoEn) {
            alert('Debe seleccionar una opción en "Pago en".');
            return;
        }

        setLoading(true);
        
        const signatureDataUrl = signaturePadRef.current?.toDataURL();
        let finalFirmaEntrega: Firma | null = firmaEntrega;

        if (signatureDataUrl) {
            const aclaracion = aclaracionFirma.trim() || formData.remitente;
            finalFirmaEntrega = {
                dataUrl: signatureDataUrl,
                aclaracion: aclaracion,
                fecha: new Date().toISOString()
            };
        }
        
        const dataToSave = { ...formData, firmaEntrega: finalFirmaEntrega || undefined };

        try {
            if (encomienda && encomienda.id) {
                await updateEncomienda(encomienda.id, dataToSave);
                alert('Encomienda actualizada con éxito!');
            } else {
                const newEncomienda = {
                    ...dataToSave,
                    fechaCreacion: firebase.firestore.Timestamp.now(),
                    recibioUsuario: user?.displayName || user?.email || 'Desconocido'
                };
                await addEncomienda(newEncomienda);
                alert('Encomienda creada con éxito!');
            }
            onSave();
        } catch (error) {
            console.error("Error saving encomienda: ", error);
            alert('Error al guardar la encomienda.');
        } finally {
            setLoading(false);
        }
    };
    
    const nextStep = () => setCurrentStep(prev => Math.min(prev + 1, steps.length - 1));
    const prevStep = () => setCurrentStep(prev => Math.max(prev - 1, 0));

    const inputStyle = "text-base w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 transition-colors";

    const renderStepContent = () => {
        switch (currentStep) {
            case 0: // Remitente
                return (
                    <div className="space-y-4">
                        <SectionTitle>Remitente</SectionTitle>
                        <FormField label="Nombre y Apellido">
                            <input name="remitente" value={formData.remitente} onChange={handleChange} required className={inputStyle} />
                        </FormField>
                        <FormField label="Domicilio">
                            <input name="remitenteDomicilio" value={formData.remitenteDomicilio} onChange={handleChange} required className={inputStyle} />
                        </FormField>
                         <FormField label="Teléfono">
                            <input type="tel" name="remitenteTelefono" value={formData.remitenteTelefono} onChange={handleChange} className={inputStyle} />
                        </FormField>
                    </div>
                );
            case 1: // Destinatario
                return (
                    <div className="space-y-4">
                        <SectionTitle>Destinatario</SectionTitle>
                        <FormField label="Nombre y Apellido">
                            <input name="destinatario" value={formData.destinatario} onChange={handleChange} required className={inputStyle} />
                        </FormField>
                        <FormField label="Domicilio">
                            <input name="domicilio" value={formData.domicilio} onChange={handleChange} required className={inputStyle} />
                        </FormField>
                         <FormField label="Teléfono">
                            <input type="tel" name="destinatarioTelefono" value={formData.destinatarioTelefono} onChange={handleChange} className={inputStyle} />
                        </FormField>
                    </div>
                );
            case 2: // Contenido
                return (
                    <div className="space-y-4">
                        <SectionTitle>Contenido y Observaciones</SectionTitle>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <FormField label="Dice Contener">
                                <input name="diceContener" value={formData.diceContener} onChange={handleChange} className={inputStyle} />
                            </FormField>
                            <FormField label="Cantidad">
                                <input
                                    name="cantidad"
                                    type="number"
                                    min={1}
                                    value={cantidadInput}
                                    onFocus={() => {
                                        if (cantidadInput === '1') {
                                            setCantidadInput('');
                                        }
                                    }}
                                    onChange={(e) => handleCantidadChange(e.target.value)}
                                    onBlur={handleCantidadBlur}
                                    className={inputStyle}
                                />
                            </FormField>
                            <FormField label="Valor Declarado ($)">
                                <input name="valorDeclarado" type="text" inputMode="numeric" value={formData.valorDeclarado > 0 ? formatNumber(formData.valorDeclarado) : ''} onChange={(e) => handleNumberChange('valorDeclarado', e.target.value)} placeholder="0" className={inputStyle} />
                            </FormField>
                        </div>
                         <FormField label="Observaciones">
                            <textarea
                                name="observaciones"
                                placeholder="Detalles adicionales..."
                                value={formData.observaciones}
                                onChange={handleChange}
                                className={`${inputStyle} min-h-[120px]`}
                            />
                        </FormField>
                    </div>
                );
            case 3: // Pago
                 return (
                    <div className="space-y-4">
                        <SectionTitle>Detalles de Pago</SectionTitle>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <FormField label="Pago en">
                                <select name="pagoEn" value={formData.pagoEn} onChange={handleChange} className={`${inputStyle} custom-select`}>
                                    {Object.values(PagoEn).map(p => <option key={p} value={p}>{p}</option>)}
                                </select>
                            </FormField>
                            <FormField label="Abono en">
                                <select 
                                    name="abonoEn" 
                                    value={formData.abonoEn} 
                                    onChange={handleChange} 
                                    disabled={formData.pagoEn === PagoEn.Destino}
                                    className={`${inputStyle} custom-select ${formData.pagoEn === PagoEn.Destino ? 'bg-gray-100 opacity-70 cursor-not-allowed' : ''}`}
                                >
                                    {Object.values(AbonoEn).map(p => <option key={p} value={p}>{p}</option>)}
                                </select>
                            </FormField>
                            <FormField label="Precio ($)">
                                <input name="precio" type="text" inputMode="numeric" value={formData.precio > 0 ? formatNumber(formData.precio) : ''} onChange={(e) => handleNumberChange('precio', e.target.value)} required placeholder="0" className={inputStyle} />
                            </FormField>
                            <FormField label="Contrareembolso ($)">
                                <input name="contrareembolso" type="text" inputMode="numeric" value={formData.contrareembolso > 0 ? formatNumber(formData.contrareembolso) : ''} onChange={(e) => handleNumberChange('contrareembolso', e.target.value)} placeholder="0" className={inputStyle} />
                            </FormField>
                        </div>
                    </div>
                );
            case 4: // Firma
                 return (
                     <div className="space-y-4">
                         <SectionTitle>Firma de Entrega (Remitente)</SectionTitle>
                         {firmaEntrega ? (
                            <div className="text-center space-y-4">
                                <img src={firmaEntrega.dataUrl} alt="Firma guardada" className="mx-auto border rounded-md h-64 w-full object-contain bg-gray-50" />
                                <p className="text-lg text-gray-700 mt-2">Firmado por: <span className="font-bold">{firmaEntrega.aclaracion}</span></p>
                                <button type="button" onClick={() => {
                                    setFirmaEntrega(null);
                                    signaturePadRef.current?.clear();
                                }} className="w-full md:w-auto inline-flex items-center justify-center gap-2 px-4 py-3 text-base font-semibold rounded-lg transition-all duration-300 bg-primary-100 text-primary-700 hover:bg-primary-200">
                                    Firmar de nuevo
                                </button>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                <SignaturePad ref={signaturePadRef} />
                                <FormField label="Aclaración de Firma (Opcional)">
                                    <input 
                                        type="text"
                                        placeholder="Nombre de quien firma (sino se usará el remitente)"
                                        value={aclaracionFirma}
                                        onChange={(e) => setAclaracionFirma(e.target.value)}
                                        className={inputStyle}
                                    />
                                </FormField>
                            </div>
                        )}
                    </div>
                );
            default:
                return null;
        }
    };

    const renderFooter = () => (
        <div className="flex justify-between gap-4">
          <button type="button" onClick={prevStep} className="bg-gray-200 text-gray-800 font-bold py-2 px-5 rounded-lg hover:bg-gray-300 disabled:opacity-50 disabled:cursor-not-allowed" disabled={currentStep === 0}>
            Anterior
          </button>
          
          {currentStep < steps.length - 1 ? (
              <button type="button" onClick={nextStep} className="bg-primary-500 text-white font-bold py-2 px-5 rounded-lg hover:bg-primary-600">
                Siguiente
              </button>
          ) : (
              <button type="button" onClick={handleSubmit} className="bg-green-500 text-white font-bold py-2 px-5 rounded-lg hover:bg-green-600 disabled:opacity-50" disabled={loading}>
                {loading ? 'Guardando...' : 'Guardar Encomienda'}
              </button>
          )}
        </div>
    );

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={encomienda ? 'Editar Encomienda' : 'Nueva Encomienda'} footer={renderFooter()}>
            <div>
                {/* Progress Bar */}
                <div className="mb-6">
                    <div className="flex justify-between mb-1">
                        {steps.map((step, index) => (
                            <span key={step} className={`text-xs font-semibold ${index <= currentStep ? 'text-primary-600' : 'text-gray-400'}`}>
                                {step}
                            </span>
                        ))}
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2.5">
                        <div className="bg-primary-500 h-2.5 rounded-full transition-all duration-500" style={{ width: `${(currentStep / (steps.length - 1)) * 100}%` }}></div>
                    </div>
                </div>
                
                <div className="min-h-[450px] pb-8">
                    {renderStepContent()}
                </div>
            </div>
        </Modal>
  );
};

export default EncomiendaForm;
