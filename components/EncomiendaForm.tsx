
import React, { useState, useEffect } from 'react';
import { Encomienda, EstadoEnvio, AbonoEn, PagoEn } from '../types';
import Modal from './Modal';
import { addEncomienda, updateEncomienda } from '../services/encomiendaService';
import firebase from 'firebase/compat/app';
import { useAuth } from '../hooks/useAuth';

const FormSection: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
    <div className="bg-gray-50 p-5 rounded-lg border border-gray-200">
        <h3 className="text-lg font-semibold text-gray-800 mb-4">{title}</h3>
        <div className="space-y-4">
            {children}
        </div>
    </div>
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
    const [formData, setFormData] = useState({
        destinatario: '',
        domicilio: '',
        cantidad: 1,
        contrareembolso: 0,
        remitente: '',
        remitenteDomicilio: '',
        diceContener: '',
        valorDeclarado: 0,
        observaciones: '',
        pagoEn: PagoEn.Destino,
        abonoEn: AbonoEn.Efectivo,
        precio: 0,
        estado: EstadoEnvio.EnCamino,
    });
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (encomienda) {
            setFormData({
                destinatario: encomienda.destinatario,
                domicilio: encomienda.domicilio,
                cantidad: encomienda.cantidad,
                contrareembolso: encomienda.contrareembolso,
                remitente: encomienda.remitente,
                remitenteDomicilio: encomienda.remitenteDomicilio,
                diceContener: encomienda.diceContener,
                valorDeclarado: encomienda.valorDeclarado,
                observaciones: encomienda.observaciones,
                pagoEn: encomienda.pagoEn,
                abonoEn: encomienda.abonoEn,
                precio: encomienda.precio,
                estado: encomienda.estado,
            });
        } else {
        // Reset form for new entry
        setFormData({
            destinatario: '',
            domicilio: '',
            cantidad: 1,
            contrareembolso: 0,
            remitente: '',
            remitenteDomicilio: '',
            diceContener: '',
            valorDeclarado: 0,
            observaciones: '',
            pagoEn: PagoEn.Destino,
            abonoEn: AbonoEn.Efectivo,
            precio: 0,
            estado: EstadoEnvio.EnCamino,
        });
        }
    }, [encomienda, isOpen]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        const { name, value, type } = e.target;
        const isNumber = type === 'number';
        setFormData(prev => ({
            ...prev,
            [name]: isNumber ? parseFloat(value) || 0 : value,
        }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);

        try {
        if (encomienda && encomienda.id) {
            // Update existing
            await updateEncomienda(encomienda.id, formData);
            alert('Encomienda actualizada con éxito!');
        } else {
            // Create new
            const newEncomienda = {
                ...formData,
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
    
    const inputStyle = "w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 transition-colors";

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={encomienda ? 'Editar Encomienda' : 'Nueva Encomienda'}>
      <form onSubmit={handleSubmit} className="space-y-6">
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-6">
                <FormSection title="Destinatario">
                    <FormField label="Nombre y Apellido">
                        <input name="destinatario" value={formData.destinatario} onChange={handleChange} required className={inputStyle} />
                    </FormField>
                    <FormField label="Domicilio">
                        <input name="domicilio" value={formData.domicilio} onChange={handleChange} required className={inputStyle} />
                    </FormField>
                </FormSection>
                <FormSection title="Remitente">
                    <FormField label="Nombre y Apellido">
                        <input name="remitente" value={formData.remitente} onChange={handleChange} required className={inputStyle} />
                    </FormField>
                    <FormField label="Domicilio">
                        <input name="remitenteDomicilio" value={formData.remitenteDomicilio} onChange={handleChange} required className={inputStyle} />
                    </FormField>
                </FormSection>
            </div>

            <div className="space-y-6">
                <FormSection title="Contenido">
                    <FormField label="Dice Contener">
                        <input name="diceContener" value={formData.diceContener} onChange={handleChange} required className={inputStyle} />
                    </FormField>
                    <div className="grid grid-cols-2 gap-4">
                        <FormField label="Cantidad">
                            <input name="cantidad" type="number" value={formData.cantidad} onChange={handleChange} required className={inputStyle} />
                        </FormField>
                        <FormField label="Valor Declarado ($)">
                            <input name="valorDeclarado" type="number" value={formData.valorDeclarado} onChange={handleChange} className={inputStyle} />
                        </FormField>
                    </div>
                </FormSection>
                 <FormSection title="Pago">
                    <div className="grid grid-cols-2 gap-4">
                        <FormField label="Pago en">
                            <select name="pagoEn" value={formData.pagoEn} onChange={handleChange} className={inputStyle}>
                                {Object.values(PagoEn).map(p => <option key={p} value={p}>{p}</option>)}
                            </select>
                        </FormField>
                        <FormField label="Abono en">
                            <select name="abonoEn" value={formData.abonoEn} onChange={handleChange} className={inputStyle}>
                                {Object.values(AbonoEn).map(p => <option key={p} value={p}>{p}</option>)}
                            </select>
                        </FormField>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <FormField label="Precio ($)">
                            <input name="precio" type="number" value={formData.precio} onChange={handleChange} required className={inputStyle} />
                        </FormField>
                        <FormField label="Contrareembolso ($)">
                            <input name="contrareembolso" type="number" value={formData.contrareembolso} onChange={handleChange} className={inputStyle} />
                        </FormField>
                    </div>
                 </FormSection>
            </div>
        </div>
        
        <FormSection title="Observaciones">
           <textarea
             name="observaciones"
             placeholder="Detalles adicionales..."
             value={formData.observaciones}
             onChange={handleChange}
             className={`${inputStyle} min-h-[80px]`}
           />
        </FormSection>

        <div className="flex justify-end gap-4 pt-4">
          <button type="button" onClick={onClose} className="bg-gray-200 text-gray-800 font-bold py-2 px-5 rounded-lg hover:bg-gray-300 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-400 transition-all duration-300">Cancelar</button>
          <button type="submit" className="bg-primary-500 text-white font-bold py-2 px-5 rounded-lg hover:bg-primary-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 transition-all duration-300 disabled:opacity-50" disabled={loading}>
            {loading ? 'Guardando...' : 'Guardar Encomienda'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default EncomiendaForm;