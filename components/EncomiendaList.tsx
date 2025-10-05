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
  const [expandedId, setExpandedId] = useState<string | null>(null);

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
  
  const InfoField = ({ label, value }: { label: string, value: React.ReactNode }) => (
    <div>
        <p className="text-sm text-gray-500">{label}</p>
        <p className="font-semibold text-gray-800 break-words">{value || 'N/A'}</p>
    </div>
  );

  return (
    <>
      <div className="space-y-4">
        {encomiendas.map((encomienda) => {
            const isExpanded = expandedId === encomienda.id;
            return (
              <div key={encomienda.id} className="bg-white rounded-xl shadow p-5 border border-gray-200 hover:shadow-lg transition-shadow duration-300">
                {/* Header - Clickable */}
                <div 
                    className="flex flex-col sm:flex-row justify-between items-start sm:items-center cursor-pointer"
                    onClick={() => setExpandedId(isExpanded ? null : encomienda.id!)}
                >
                  <div className="flex-1">
                    <h2 className="text-xl font-bold text-gray-800">
                      <span className="text-primary-600">N° {encomienda.numeroComprobante}</span> - {encomienda.destinatario}
                    </h2>
                    <p className="text-sm text-gray-500 mt-1">
                        {encomienda.fechaCreacion.toDate().toLocaleDateString('es-AR')} - <span className="font-medium">{encomienda.estado}</span>
                    </p>
                  </div>
                  <div className="mt-3 sm:mt-0 flex items-center gap-4">
                    <svg xmlns="http://www.w3.org/2000/svg" className={`h-6 w-6 text-gray-500 transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </div>

                {/* Body - Collapsible */}
                <div className={`transition-all duration-500 ease-in-out overflow-hidden ${isExpanded ? 'max-h-[1000px] pt-4 mt-4 border-t' : 'max-h-0'}`}>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-y-6 gap-x-6 mb-6">
                        <div className="space-y-4">
                            <InfoField label="Destinatario" value={encomienda.destinatario} />
                            <InfoField label="Domicilio" value={encomienda.domicilio} />
                        </div>
                        <div className="space-y-4">
                            <InfoField label="Remitente" value={encomienda.remitente} />
                            <InfoField label="Domicilio Remitente" value={encomienda.remitenteDomicilio} />
                        </div>
                        <div className="space-y-4 bg-gray-50 p-4 rounded-lg">
                            <InfoField label="Abono en" value={encomienda.abonoEn} />
                            <InfoField label="Pago en" value={encomienda.pagoEn} />
                            <InfoField label="Precio" value={<span className="text-lg font-bold text-green-600">${encomienda.precio.toLocaleString('es-AR')}</span>} />
                        </div>
                        <div className="md:col-span-3 space-y-4">
                             <InfoField label="Observaciones" value={encomienda.observaciones} />
                        </div>
                         <div className="space-y-4">
                           <InfoField label="Recibió" value={encomienda.recibioUsuario} />
                         </div>
                         <div className="space-y-4">
                            <InfoField label="Entregó" value={encomienda.entregoUsuario} />
                         </div>
                    </div>
                    
                    {/* Actions */}
                    <div className="bg-gray-50 p-4 rounded-lg border-t mt-4">
                        <h4 className="text-md font-semibold text-gray-700 mb-4">Acciones</h4>
                        <div className="flex flex-col md:flex-row justify-between items-center gap-4">
                            <div className="flex items-center gap-2 flex-wrap">
                               <span className="text-sm font-medium text-gray-600 mr-2">Estado:</span>
                               <select
                                value={encomienda.estado}
                                onChange={(e) => handleStatusChange(encomienda.id!, e.target.value as EstadoEnvio)}
                                className="w-full sm:w-auto p-2 border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-500 transition-colors"
                                >
                                {Object.values(EstadoEnvio).map(s => <option key={s} value={s}>{s}</option>)}
                                </select>
                            </div>
                            <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-sm font-medium text-gray-600 mr-2">Firmas:</span>
                                <button onClick={() => openFirmaModal(encomienda, 'entrega')} className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${encomienda.firmaEntrega ? 'bg-green-100 text-green-800 hover:bg-green-200' : 'bg-white text-gray-800 hover:bg-gray-100 border'}`}>Entrega</button>
                                <button onClick={() => openFirmaModal(encomienda, 'recibo')} className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${encomienda.firmaRecibo ? 'bg-green-100 text-green-800 hover:bg-green-200' : 'bg-white text-gray-800 hover:bg-gray-100 border'}`}>Recibo</button>
                            </div>
                            <div className="flex items-center gap-2 flex-wrap">
                                <button onClick={() => handleGeneratePDF(encomienda)} className="px-3 py-1.5 text-xs font-semibold rounded-md transition-colors bg-blue-100 text-blue-800 hover:bg-blue-200">PDF</button>
                                <button onClick={() => onEdit(encomienda)} className="px-3 py-1.5 text-xs font-semibold rounded-md transition-colors bg-yellow-100 text-yellow-800 hover:bg-yellow-200">Editar</button>
                                <button onClick={() => handleDelete(encomienda.id!)} className="px-3 py-1.5 text-xs font-semibold rounded-md transition-colors bg-red-100 text-red-800 hover:bg-red-200">Borrar</button>
                            </div>
                        </div>
                    </div>

                </div>
              </div>
            );
        })}
      </div>

      <Modal isOpen={isFirmaModalOpen} onClose={() => setIsFirmaModalOpen(false)} title={`Firma de ${firmaType === 'entrega' ? 'Entrega' : 'Recibo'}`}>
          <div className="p-4">
              <input 
                type="text"
                placeholder="Aclaración (Nombre de quien firma)"
                value={aclaracion}
                onChange={(e) => setAclaracion(e.target.value)}
                className="w-full p-2 border border-gray-300 rounded-md mb-4 focus:outline-none focus:ring-2 focus:ring-primary-500 transition-colors"
              />
              <SignaturePad onSave={handleSaveFirma} />
          </div>
      </Modal>
    </>
  );
};

export default EncomiendaList;