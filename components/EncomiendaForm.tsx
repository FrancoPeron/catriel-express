import React, { useState, useEffect } from 'react';
import { Encomienda, EstadoEnvio, AbonoEn, PagoEn, Firma } from '../types';
import Modal from './Modal';
import { addEncomienda, updateEncomienda } from '../services/encomiendaService';
import firebase from 'firebase/compat/app';
import { useAuth } from '../hooks/useAuth';
import SignaturePad from './SignaturePad';

const SectionTitle: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <h3 className="text-xl font-semibold text-gray-800 mb-4">{children}</h3>
);

const FormField: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
    <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
        {children}
    </div>
);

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
    const [firmaEntrega, setFirmaEntrega] = useState<Firma | null>(null);
    const [isFirmaModalOpen, setIsFirmaModalOpen] = useState(false);
    const [loading, setLoading] = useState(false);

    const steps = ['Remitente', 'Destinatario', 'Contenido', 'Pago', 'Firma', 'Observaciones'];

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
                setFirmaEntrega(encomienda.firmaEntrega || null);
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
                setFirmaEntrega(null);
            }
        }
    }, [encomienda, isOpen]);
    
    useEffect(() => {
        if (formData.pagoEn === PagoEn.Destino) {
            // When payment is at destination, the payment method is decided upon delivery.
            // We disable the input, but reset the value to a sensible default.
            setFormData(prev => ({ ...prev, abonoEn: AbonoEn.Efectivo }));
        }
    }, [formData.pagoEn]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        const { name, value, type } = e.target;
        const isNumber = type === 'number';
        setFormData(prev => ({
            ...prev,
            [name]: isNumber ? parseFloat(value) || 0 : value,
        }));
    };

    const handleSaveFirma = (dataUrl: string) => {
        if (!formData.remitente.trim()) {
            alert('Por favor, ingrese el nombre del remitente antes de firmar.');
            setIsFirmaModalOpen(false);
            return;
        }
        setFirmaEntrega({
            dataUrl,
            aclaracion: formData.remitente,
            fecha: new Date().toISOString()
        });
        setIsFirmaModalOpen(false);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);

        const dataToSave = {
            ...formData,
            firmaEntrega: firmaEntrega || undefined,
        };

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

    const inputStyle = "w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 transition-colors";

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
                    <div>
                        <SectionTitle>Contenido</SectionTitle>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <FormField label="Dice Contener">
                                <input name="diceContener" value={formData.diceContener} onChange={handleChange} required className={inputStyle} />
                            </FormField>
                            <FormField label="Cantidad">
                                <input name="cantidad" type="number" value={formData.cantidad} onChange={handleChange} required className={inputStyle} />
                            </FormField>
                            <FormField label="Valor Declarado ($)">
                                <input name="valorDeclarado" type="number" value={formData.valorDeclarado} onChange={handleChange} className={inputStyle} />
                            </FormField>
                        </div>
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
                                <input name="precio" type="number" value={formData.precio} onChange={handleChange} required className={inputStyle} />
                            </FormField>
                            <FormField label="Contrareembolso ($)">
                                <input name="contrareembolso" type="number" value={formData.contrareembolso} onChange={handleChange} className={inputStyle} />
                            </FormField>
                        </div>
                    </div>
                );
            case 4: // Firma
                 return (
                     <div className="space-y-4">
                         <SectionTitle>Firma de Entrega (Remitente)</SectionTitle>
                         {firmaEntrega ? (
                            <div className="text-center">
                                <img src={firmaEntrega.dataUrl} alt="Firma guardada" className="mx-auto border rounded-md max-h-40" />
                                <p className="text-sm text-gray-600 mt-2">Firmado por: {firmaEntrega.aclaracion}</p>
                            </div>
                        ) : (
                            <p className="text-center text-gray-500 py-8">No hay firma de entrega.</p>
                        )}
                         <button type="button" onClick={() => setIsFirmaModalOpen(true)} className="w-full mt-4 bg-gray-100 text-gray-800 font-bold py-2 px-4 rounded-lg hover:bg-gray-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-400 transition-all duration-300 flex items-center justify-center gap-2">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.5L16.732 3.732z"></path></svg>
                            {firmaEntrega ? 'Editar Firma' : 'Añadir Firma'}
                        </button>
                    </div>
                );
            case 5: // Observaciones
                 return (
                     <div>
                        <SectionTitle>Observaciones</SectionTitle>
                       <textarea
                         name="observaciones"
                         placeholder="Detalles adicionales..."
                         value={formData.observaciones}
                         onChange={handleChange}
                         className={`${inputStyle} min-h-[120px]`}
                       />
                    </div>
                );
            default:
                return null;
        }
    };

    return (
    <>
    <Modal isOpen={isOpen} onClose={onClose} title={encomienda ? 'Editar Encomienda' : 'Nueva Encomienda'}>
      <form onSubmit={handleSubmit} className="flex flex-col h-full">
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
        
        <div className="flex-grow min-h-[450px]">
            {renderStepContent()}
        </div>

        {/* Navigation */}
        <div className="flex justify-between gap-4 pt-6 mt-6 border-t">
          <button type="button" onClick={prevStep} className="bg-gray-200 text-gray-800 font-bold py-2 px-5 rounded-lg hover:bg-gray-300 disabled:opacity-50 disabled:cursor-not-allowed" disabled={currentStep === 0}>
            Anterior
          </button>
          
          {currentStep < steps.length - 1 ? (
              <button type="button" onClick={nextStep} className="bg-primary-500 text-white font-bold py-2 px-5 rounded-lg hover:bg-primary-600">
                Siguiente
              </button>
          ) : (
              <button type="submit" className="bg-green-500 text-white font-bold py-2 px-5 rounded-lg hover:bg-green-600 disabled:opacity-50" disabled={loading}>
                {loading ? 'Guardando...' : 'Guardar Encomienda'}
              </button>
          )}
        </div>
      </form>
    </Modal>

    <Modal isOpen={isFirmaModalOpen} onClose={() => setIsFirmaModalOpen(false)} title="Firma de Entrega (Remitente)">
        <div className="p-4">
            <p className="text-center text-gray-600 mb-4">
                Firmando como: <span className="font-bold text-gray-800">{formData.remitente || "..."}</span>
            </p>
            <SignaturePad onSave={handleSaveFirma} />
        </div>
    </Modal>
    </>
  );
};

export default EncomiendaForm;