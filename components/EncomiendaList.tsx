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
  
  const getStatusBadge = (status: EstadoEnvio) => {
    const baseClasses = 'px-2.5 py-1 text-xs font-medium rounded-full inline-block';
    switch (status) {
        case EstadoEnvio.Entregado:
            return `${baseClasses} bg-green-100 text-green-800`;
        case EstadoEnvio.EnEntrega:
            return `${baseClasses} bg-blue-100 text-blue-800`;
        case EstadoEnvio.EnCamino:
            return `${baseClasses} bg-yellow-100 text-yellow-800`;
        default:
            return `${baseClasses} bg-gray-100 text-gray-800`;
    }
  };

  const InfoField = ({ label, value }: { label: string, value: React.ReactNode }) => (
    <div>
        <p className="text-sm text-gray-500">{label}</p>
        <p className="font-semibold text-gray-800 break-words">{value || 'N/A'}</p>
    </div>
  );

  const UserField = ({ label, name }: { label: string, name?: string }) => {
    if (!name) return <InfoField label={label} value="N/A" />;
    
    const avatarUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=random&color=fff&size=64`;

    return (
        <div>
            <p className="text-sm font-medium text-gray-500 mb-1">{label}</p>
            <div className="flex items-center gap-2">
                <img src={avatarUrl} alt={name} className="w-9 h-9 rounded-full object-cover" />
                <span className="font-semibold text-gray-800">{name}</span>
            </div>
        </div>
    );
  };


  return (
    <>
      <div className="space-y-4">
        {encomiendas.map((encomienda) => {
            const isExpanded = expandedId === encomienda.id;
            return (
              <div key={encomienda.id} className="bg-white rounded-xl shadow-sm hover:shadow-lg transition-shadow duration-300 border border-gray-200">
                {/* Header - Clickable */}
                <div 
                    className="flex flex-col sm:flex-row justify-between items-start sm:items-center cursor-pointer p-5"
                    onClick={() => setExpandedId(isExpanded ? null : encomienda.id!)}
                >
                  <div className="flex-1 mb-3 sm:mb-0">
                    <h2 className="text-lg font-bold text-gray-800 flex items-center gap-3">
                      <span className="text-primary-600">N° {encomienda.numeroComprobante}</span>
                      <span className="text-gray-500 font-medium">-</span>
                      <span>{encomienda.destinatario}</span>
                    </h2>
                    <p className="text-sm text-gray-500 mt-1">
                        {encomienda.fechaCreacion.toDate().toLocaleDateString('es-AR')}
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                     <span className={getStatusBadge(encomienda.estado)}>{encomienda.estado}</span>
                    <svg xmlns="http://www.w3.org/2000/svg" className={`h-6 w-6 text-gray-500 transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </div>

                {/* Body - Collapsible */}
                <div className={`transition-all duration-500 ease-in-out overflow-hidden ${isExpanded ? 'max-h-[1000px]' : 'max-h-0'}`}>
                    <div className="px-5 pb-5 border-t border-gray-200 pt-5">
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-8 gap-y-6">
                            {/* Col 1: Remitente/Destinatario */}
                            <div className="space-y-6">
                                <InfoField label="Destinatario" value={encomienda.destinatario} />
                                <InfoField label="Domicilio" value={encomienda.domicilio} />
                                <div className="border-t pt-4">
                                    <InfoField label="Remitente" value={encomienda.remitente} />
                                    <InfoField label="Domicilio Remitente" value={encomienda.remitenteDomicilio} />
                                </div>
                            </div>
                            {/* Col 2: Pago/Observaciones */}
                            <div className="space-y-4">
                               <div className="bg-gray-50 p-4 rounded-lg border">
                                   <div className="grid grid-cols-2 gap-4">
                                        <InfoField label="Abono en" value={encomienda.abonoEn} />
                                        <InfoField label="Pago en" value={encomienda.pagoEn} />
                                   </div>
                                   <div className="mt-4 pt-4 border-t">
                                        <InfoField label="Precio" value={<span className="text-lg font-bold text-green-600">${encomienda.precio.toLocaleString('es-AR')}</span>} />
                                   </div>
                               </div>
                               <InfoField label="Observaciones" value={encomienda.observaciones} />
                            </div>
                        </div>
                        
                        {/* Users */}
                        <div className="border-t my-5"></div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                             <UserField label="Recibió" name={encomienda.recibioUsuario} />
                             <UserField label="Entregó" name={encomienda.entregoUsuario} />
                        </div>

                        {/* Actions */}
                        <div className="border-t my-5"></div>
                        <div className="space-y-4">
                            <h4 className="text-md font-semibold text-gray-700">Acciones</h4>
                            <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
                                <div className="flex items-center gap-2 flex-wrap">
                                   <span className="text-sm font-medium text-gray-600 mr-2">Cambiar Estado:</span>
                                   <select
                                        value={encomienda.estado}
                                        onChange={(e) => handleStatusChange(encomienda.id!, e.target.value as EstadoEnvio)}
                                        disabled={encomienda.estado === EstadoEnvio.Entregado}
                                        className="w-full sm:w-auto p-2 border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-500 transition-colors disabled:bg-gray-100 disabled:cursor-not-allowed"
                                    >
                                    {Object.values(EstadoEnvio).map(s => <option key={s} value={s}>{s}</option>)}
                                    </select>
                                </div>
                                <div className="flex items-center gap-2 flex-wrap justify-start">
                                    <button onClick={() => openFirmaModal(encomienda, 'entrega')} className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${encomienda.firmaEntrega ? 'bg-green-100 text-green-800 hover:bg-green-200' : 'bg-white text-gray-800 hover:bg-gray-100 border'}`}>Firma Entrega</button>
                                    <button onClick={() => openFirmaModal(encomienda, 'recibo')} className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${encomienda.firmaRecibo ? 'bg-green-100 text-green-800 hover:bg-green-200' : 'bg-white text-gray-800 hover:bg-gray-100 border'}`}>Firma Recibo</button>
                                    <button onClick={() => handleGeneratePDF(encomienda)} className="px-3 py-1.5 text-xs font-semibold rounded-md transition-colors bg-blue-100 text-blue-800 hover:bg-blue-200">PDF</button>
                                    <button onClick={() => onEdit(encomienda)} className="px-3 py-1.5 text-xs font-semibold rounded-md transition-colors bg-yellow-100 text-yellow-800 hover:bg-yellow-200">Editar</button>
                                    <button onClick={() => handleDelete(encomienda.id!)} className="px-3 py-1.5 text-xs font-semibold rounded-md transition-colors bg-red-100 text-red-800 hover:bg-red-200">Borrar</button>
                                </div>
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