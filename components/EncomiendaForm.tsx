
import React, { useState, useEffect } from 'react';
import { Encomienda, EstadoEnvio, AbonoEn, PagoEn } from '../types';
import Modal from './Modal';
import { addEncomienda, updateEncomienda } from '../services/encomiendaService';
import firebase from 'firebase/compat/app';
import { useAuth } from '../hooks/useAuth';


const InputField: React.FC<React.InputHTMLAttributes<HTMLInputElement | HTMLTextAreaElement>> = (props) => (
  <input {...props} className="input-style w-full" />
);

const SelectField: React.FC<React.SelectHTMLAttributes<HTMLSelectElement>> = (props) => (
    <select {...props} className="input-style w-full" />
);

const Label: React.FC<{htmlFor: string; children: React.ReactNode}> = ({htmlFor, children}) => (
    <label htmlFor={htmlFor} className="block text-sm font-medium text-gray-700 mb-1">{children}</label>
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

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={encomienda ? 'Editar Encomienda' : 'Nueva Encomienda'}>
      <form onSubmit={handleSubmit} className="space-y-6">
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Column 1: Destinatario y Remitente */}
            <div className="space-y-6">
                <div className="p-4 border rounded-lg space-y-4">
                    <h3 className="text-xl font-semibold text-gray-700">Destinatario</h3>
                    <InputField name="destinatario" placeholder="Nombre Destinatario" value={formData.destinatario} onChange={handleChange} required />
                    <InputField name="domicilio" placeholder="Domicilio" value={formData.domicilio} onChange={handleChange} required />
                </div>
                <div className="p-4 border rounded-lg space-y-4">
                    <h3 className="text-xl font-semibold text-gray-700">Remitente</h3>
                    <InputField name="remitente" placeholder="Nombre Remitente" value={formData.remitente} onChange={handleChange} required />
                    <InputField name="remitenteDomicilio" placeholder="Domicilio Remitente" value={formData.remitenteDomicilio} onChange={handleChange} required />
                </div>
            </div>

            {/* Column 2: Contenido y Pago */}
            <div className="space-y-6">
                <div className="p-4 border rounded-lg space-y-4">
                    <h3 className="text-xl font-semibold text-gray-700">Contenido</h3>
                    <InputField name="diceContener" placeholder="Dice Contener" value={formData.diceContener} onChange={handleChange} required />
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="cantidad">Cantidad</Label>
                        <InputField id="cantidad" name="cantidad" type="number" value={formData.cantidad} onChange={handleChange} required />
                      </div>
                      <div>
                        <Label htmlFor="valorDeclarado">Valor Declarado</Label>
                        <InputField id="valorDeclarado" name="valorDeclarado" type="number" placeholder="$" value={formData.valorDeclarado} onChange={handleChange} />
                      </div>
                    </div>
                </div>
                 <div className="p-4 border rounded-lg space-y-4">
                    <h3 className="text-xl font-semibold text-gray-700">Pago</h3>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                         <Label htmlFor="pagoEn">Pago en</Label>
                         <SelectField id="pagoEn" name="pagoEn" value={formData.pagoEn} onChange={handleChange}>
                            {Object.values(PagoEn).map(p => <option key={p} value={p}>{p}</option>)}
                         </SelectField>
                      </div>
                      <div>
                         <Label htmlFor="abonoEn">Abono en</Label>
                         <SelectField id="abonoEn" name="abonoEn" value={formData.abonoEn} onChange={handleChange}>
                            {Object.values(AbonoEn).map(p => <option key={p} value={p}>{p}</option>)}
                         </SelectField>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <Label htmlFor="precio">Precio</Label>
                            <InputField id="precio" name="precio" type="number" placeholder="$" value={formData.precio} onChange={handleChange} required />
                        </div>
                        <div>
                            <Label htmlFor="contrareembolso">Contrareembolso</Label>
                            <InputField id="contrareembolso" name="contrareembolso" type="number" placeholder="$" value={formData.contrareembolso} onChange={handleChange} />
                        </div>
                    </div>
                 </div>
            </div>
        </div>
        
        {/* Observaciones */}
        <div className="p-4 border rounded-lg">
           <h3 className="text-xl font-semibold text-gray-700 mb-2">Observaciones</h3>
           <textarea
             name="observaciones"
             placeholder="Detalles adicionales..."
             value={formData.observaciones}
             onChange={handleChange}
             className="input-style w-full min-h-[80px]"
           />
        </div>

        {/* Botones de Acción */}
        <div className="flex justify-end gap-4 pt-4">
          <button type="button" onClick={onClose} className="btn-secondary">Cancelar</button>
          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? 'Guardando...' : 'Guardar Encomienda'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default EncomiendaForm;
