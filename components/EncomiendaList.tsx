
import React, { useState } from 'react';
import { Encomienda, EstadoEnvio, Firma } from '../types';
import { deleteEncomienda, updateEncomiendaStatus } from '../services/encomiendaService';
import { useAuth } from '../hooks/useAuth';
import SignaturePad from './SignaturePad';
import Modal from './Modal';
import { generateEncomiendaPDF } from '../services/pdfService';
import { updateEncomiendaFirma } from '../services/encomiendaService';


const EncomiendaList: React.FC<{
  encomiendas: Encomienda[];
  onEdit: (encomienda: Encomienda) => void;
  onDeleteSuccess: () => void;
  onUpdateSuccess: () => void;
}> = ({ encomiendas, onEdit, onDeleteSuccess, onUpdateSuccess }) => {
    
  const { user } = useAuth();
  const [isFirmaModalOpen, setIsFirmaModalOpen] = useState(false);
  const [currentEncomienda, setCurrentEncomienda] = useState<Encomienda | null>(null);
  const [firmaType, setFirmaType] = useState<'entrega' | 'recibo'>('entrega');
  const [aclaracion, setAclaracion] = useState('');

  const handleDelete = async (id: string) => {
    if (window.confirm('¿Estás seguro de que quieres eliminar esta encomienda?')) {
      try {
        await deleteEncomienda(id);
        alert('Encomienda eliminada con éxito');
        onDeleteSuccess();
      } catch (error) {
        console.error("Error deleting encomienda: ", error);
        alert('Error al eliminar la encomienda');
      }
    }
  };

  const handleStatusChange = async (id: string, newStatus: EstadoEnvio) => {
    try {
      await updateEncomiendaStatus(id, newStatus, user?.displayName || user?.email || 'Desconocido');
      onUpdateSuccess();
    } catch (error) {
      console.error("Error updating status: ", error);
      alert('Error al actualizar el estado');
    }
  };
  
  const openFirmaModal = (encomienda: Encomienda, type: 'entrega' | 'recibo') => {
    setCurrentEncomienda(encomienda);
    setFirmaType(type);
    setAclaracion('');
    setIsFirmaModalOpen(true);
  };

  const handleSaveFirma = async (dataUrl: string) => {
    if (!currentEncomienda || !currentEncomienda.id) return;
    if (!aclaracion.trim()) {
        alert('Por favor, ingrese una aclaración para la firma.');
        return;
    }

    const newFirma: Firma = {
        dataUrl,
        aclaracion,
        fecha: new Date().toISOString()
    };
    
    try {
        await updateEncomiendaFirma(currentEncomienda.id, newFirma, firmaType);
        alert('Firma guardada con éxito');
        setIsFirmaModalOpen(false);
        onUpdateSuccess();
    } catch(error) {
        console.error("Error saving firma: ", error);
        alert('Error al guardar la firma.');
    }
  };
  
  const handleGeneratePDF = (encomienda: Encomienda) => {
      generateEncomiendaPDF(encomienda);
  };

  if (encomiendas.length === 0) {
    return <p className="text-center text-gray-500 py-8">No se encontraron encomiendas.</p>;
  }

  return (
    <>
      <div className="overflow-x-auto">
        <table className="min-w-full bg-white">
          <thead className="bg-gray-50">
            <tr>
              <th className="th-style">N°</th>
              <th className="th-style">Destinatario</th>
              <th className="th-style">Remitente</th>
              <th className="th-style">Estado</th>
              <th className="th-style">Abono</th>
              <th className="th-style text-right">Precio</th>
              <th className="th-style text-center">Firmas</th>
              <th className="th-style text-center">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {encomiendas.map((encomienda) => (
              <tr key={encomienda.id} className="hover:bg-gray-50">
                <td className="td-style font-bold">{encomienda.numeroComprobante}</td>
                <td className="td-style">{encomienda.destinatario}</td>
                <td className="td-style">{encomienda.remitente}</td>
                <td className="td-style">
                  <select
                    value={encomienda.estado}
                    onChange={(e) => handleStatusChange(encomienda.id!, e.target.value as EstadoEnvio)}
                    className="p-1 border rounded-md bg-transparent focus:outline-none focus:ring-1 focus:ring-primary-500"
                  >
                    {Object.values(EstadoEnvio).map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </td>
                <td className="td-style">{encomienda.abonoEn}</td>
                <td className="td-style text-right font-medium">${encomienda.precio.toLocaleString('es-AR')}</td>
                <td className="td-style text-center">
                    <div className="flex justify-center gap-2">
                         <button onClick={() => openFirmaModal(encomienda, 'entrega')} className={`btn-firma ${encomienda.firmaEntrega ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}`}>Entrega</button>
                         <button onClick={() => openFirmaModal(encomienda, 'recibo')} className={`btn-firma ${encomienda.firmaRecibo ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}`}>Recibo</button>
                    </div>
                </td>
                <td className="td-style text-center">
                  <div className="flex justify-center gap-2">
                    <button onClick={() => handleGeneratePDF(encomienda)} className="btn-action bg-blue-100 text-blue-800">PDF</button>
                    <button onClick={() => onEdit(encomienda)} className="btn-action bg-yellow-100 text-yellow-800">Editar</button>
                    <button onClick={() => handleDelete(encomienda.id!)} className="btn-action bg-red-100 text-red-800">Borrar</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal isOpen={isFirmaModalOpen} onClose={() => setIsFirmaModalOpen(false)} title={`Firma de ${firmaType === 'entrega' ? 'Entrega' : 'Recibo'}`}>
          <div className="p-4">
              <input 
                type="text"
                placeholder="Aclaración (Nombre de quien firma)"
                value={aclaracion}
                onChange={(e) => setAclaracion(e.target.value)}
                className="w-full p-2 border border-gray-300 rounded-md mb-4"
              />
              <SignaturePad onSave={handleSaveFirma} />
          </div>
      </Modal>
    </>
  );
};

export default EncomiendaList;
