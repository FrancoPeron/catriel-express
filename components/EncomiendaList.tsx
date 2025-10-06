import React, { useState, useRef, useEffect, ReactNode } from 'react';
import { Encomienda, EstadoEnvio, Firma } from '../types';
import { deleteEncomienda, updateEncomiendaStatus } from '../services/encomiendaService';
import { useAuth } from '../hooks/useAuth';
import SignaturePad from './SignaturePad';
import Modal from './Modal';
import { generatePdfFromTemplate } from '../services/pdfService';
import { updateEncomiendaFirma } from '../services/encomiendaService';

const InfoField = ({ label, value }: { label: string, value: ReactNode }) => (
  <div>
      <p className="text-sm text-gray-500 uppercase font-semibold tracking-wide">{label}</p>
      <p className="text-lg font-semibold text-gray-800 break-words">{value || 'N/A'}</p>
  </div>
);

const UserField = ({ label, name }: { label: string, name?: string }) => {
  if (!name) return null;
  
  const avatarUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=random&color=fff&size=64`;

  return (
      <div className="flex items-center gap-3">
          <img src={avatarUrl} alt={name} className="w-10 h-10 rounded-full object-cover" />
          <div>
              <p className="text-base text-gray-500">{label}</p>
              <p className="text-lg font-semibold text-gray-800">{name}</p>
          </div>
      </div>
  );
};

const ActionButton = ({ onClick, children, className, disabled, title }: { onClick: () => void | Promise<void>; children: ReactNode; className?: string; disabled?: boolean; title: string }) => (
  <button onClick={onClick} disabled={disabled} title={title} className={`flex items-center justify-center w-10 h-10 rounded-lg transition-all duration-300 transform hover:scale-110 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none ${className}`}>
      {children}
  </button>
);

const EncomiendaList: React.FC<{
  encomiendas: Encomienda[];
  onEdit: (encomienda: Encomienda) => void;
  onDeleteSuccess: () => void;
  onUpdateSuccess: () => void;
}> = ({ encomiendas, onEdit, onDeleteSuccess, onUpdateSuccess }) => {
    
  const { user, isAdmin } = useAuth();
  const [isFirmaModalOpen, setIsFirmaModalOpen] = useState(false);
  const [currentEncomienda, setCurrentEncomienda] = useState<Encomienda | null>(null);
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
  
  const openFirmaReciboModal = (encomienda: Encomienda) => {
    setCurrentEncomienda(encomienda);
    setAclaracion('');
    setIsFirmaModalOpen(true);
  };

  const handleSaveFirmaRecibo = async (dataUrl: string) => {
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
        await updateEncomiendaFirma(currentEncomienda.id, newFirma, 'recibo');
        await updateEncomiendaStatus(currentEncomienda.id, EstadoEnvio.Entregado, user?.displayName || user?.email || 'Desconocido');
        
        alert('Entrega confirmada y firma guardada con éxito');
        setIsFirmaModalOpen(false);
        onUpdateSuccess();
    } catch(error) {
        console.error("Error confirming delivery: ", error);
        alert('Error al confirmar la entrega y guardar la firma.');
    }
  };
  
  const handleGeneratePDF = async (encomienda: Encomienda) => {
      await generatePdfFromTemplate(encomienda);
  };

  if (encomiendas.length === 0) {
    return <p className="text-center text-gray-500 py-8">No se encontraron encomiendas.</p>;
  }
  
  const getStatusBadge = (status: EstadoEnvio) => {
    const baseClasses = 'px-3 py-1.5 text-base font-semibold rounded-full inline-block';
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

  return (
    <>
      <div className="space-y-4">
        {encomiendas.map((encomienda) => {
            const isExpanded = expandedId === encomienda.id;
            return (
              <div key={encomienda.id} className="bg-white rounded-xl shadow-sm hover:shadow-lg transition-shadow duration-300 border border-gray-200">
                <div 
                    className="flex flex-col sm:flex-row justify-between items-start sm:items-center cursor-pointer p-5"
                    onClick={() => setExpandedId(isExpanded ? null : encomienda.id!)}
                >
                  <div className="flex-1 mb-3 sm:mb-0">
                    <h2 className="text-xl font-bold text-gray-800">
                        <span className="font-semibold text-gray-500">N° {encomienda.numeroComprobante}</span>
                        <span className="font-normal text-gray-400 mx-2">/</span>
                        {encomienda.destinatario}
                        <span className="font-normal text-gray-400 mx-2">-</span>
                        <span className="text-base font-medium text-gray-600 align-baseline">{encomienda.domicilio}</span>
                    </h2>
                     <p className="text-base text-gray-700 font-semibold mt-1">{encomienda.observaciones || 'Sin observaciones'}</p>
                    <p className="text-sm text-gray-600 font-medium mt-1">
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

                <div className={`transition-all duration-500 ease-in-out overflow-hidden ${isExpanded ? 'max-h-[1500px]' : 'max-h-0'}`}>
                    <div className="px-5 pb-5 border-t border-gray-200 pt-5 space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
                            <div>
                                <h4 className="text-xl font-semibold text-gray-800 mb-3">Remitente</h4>
                                <div className="space-y-4">
                                    <InfoField label="Nombre y Apellido" value={encomienda.remitente} />
                                    <InfoField label="Domicilio" value={encomienda.remitenteDomicilio} />
                                </div>
                            </div>
                            <div>
                                <h4 className="text-xl font-semibold text-gray-800 mb-3">Destinatario</h4>
                                <div className="space-y-4">
                                    <InfoField label="Nombre y Apellido" value={encomienda.destinatario} />
                                    <InfoField label="Domicilio" value={encomienda.domicilio} />
                                </div>
                            </div>
                        </div>
                        
                        <div className="border-t border-gray-200 pt-5">
                            <h4 className="text-xl font-semibold text-gray-800 mb-3">Contenido</h4>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                               <InfoField label="Dice Contener" value={encomienda.diceContener} />
                               <InfoField label="Cantidad" value={encomienda.cantidad} />
                               <InfoField label="Valor Declarado" value={`$${encomienda.valorDeclarado.toLocaleString('es-AR')}`} />
                            </div>
                        </div>
                        
                        <div className="border-t border-gray-200 pt-5">
                            <div className="bg-amber-50 p-4 rounded-lg border-l-4 border-amber-400">
                                <h4 className="text-xl font-semibold text-gray-800 mb-3">Detalles de Pago</h4>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                                    <InfoField label="Abono en" value={encomienda.abonoEn} />
                                    <InfoField label="Pago en" value={encomienda.pagoEn} />
                                    <InfoField label="Contrareembolso" value={`$${encomienda.contrareembolso.toLocaleString('es-AR')}`} />
                                    <InfoField label="Precio" value={<span className="font-bold text-green-600">${encomienda.precio.toLocaleString('es-AR')}</span>} />
                                </div>
                            </div>
                        </div>
                        
                        <div className="border-t border-gray-200 pt-5">
                             <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                                <UserField label="Recibió" name={encomienda.recibioUsuario} />
                                {encomienda.entregoUsuario && <UserField label="Entregó" name={encomienda.entregoUsuario} />}
                             </div>
                        </div>

                        <div className="border-t border-gray-200 pt-5">
                            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                                <h4 className="text-xl font-semibold text-gray-800">Acciones</h4>
                                <div className="flex items-center gap-3 flex-wrap">
                                    {encomienda.estado === EstadoEnvio.EnCamino && (
                                        // FIX: Corrected SVG attribute 'strokeLinecap' to 'strokeLineCap' and 'strokeLinejoin' to 'strokeLineJoin'.
                                        <ActionButton onClick={() => handleStatusChange(encomienda.id!, EstadoEnvio.EnEntrega)} className="bg-blue-100 text-blue-800" title="Marcar en Entrega">
                                            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                              <path strokeLineCap="round" strokeLineJoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                              <path strokeLineCap="round" strokeLineJoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                                            </svg>
                                        </ActionButton>
                                    )}
                                    {encomienda.estado === EstadoEnvio.EnEntrega && (
                                        // FIX: Corrected SVG attributes to camelCase, used numeric value for strokeWidth, and self-closed SVG elements.
                                        <ActionButton onClick={() => handleStatusChange(encomienda.id!, EstadoEnvio.EnCamino)} className="bg-yellow-100 text-yellow-800" title="Marcar en Camino">
                                            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLineCap="round" strokeLineJoin="round">
                                                <rect x="1" y="3" width="15" height="13" />
                                                <polygon points="16 8 20 8 23 11 23 16 16 16 16 8" />
                                                <circle cx="5.5" cy="18.5" r="2.5" />
                                                <circle cx="18.5" cy="18.5" r="2.5" />
                                            </svg>
                                        </ActionButton>
                                    )}
                                    {(encomienda.estado === EstadoEnvio.EnCamino || encomienda.estado === EstadoEnvio.EnEntrega) && (
                                        // FIX: Ensured SVG syntax is correct.
                                        <ActionButton onClick={() => openFirmaReciboModal(encomienda)} className="bg-green-100 text-green-800" title="Confirmar Entrega">
                                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" /></svg>
                                        </ActionButton>
                                    )}
                                    {/* FIX: Corrected SVG attributes to camelCase, used numeric value for strokeWidth, and self-closed path element. */}
                                    <ActionButton onClick={() => handleGeneratePDF(encomienda)} className="bg-gray-100 text-gray-800" title="Descargar PDF">
                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLineCap="round" strokeLineJoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                                    </ActionButton>
                                    {/* FIX: Corrected SVG attributes to camelCase, used numeric value for strokeWidth, and self-closed path element. */}
                                    <ActionButton onClick={() => onEdit(encomienda)} className="bg-gray-100 text-gray-800" disabled={encomienda.estado === EstadoEnvio.Entregado} title="Editar Encomienda">
                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLineCap="round" strokeLineJoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                                    </ActionButton>
                                    {/* FIX: Corrected SVG attributes to camelCase, used numeric value for strokeWidth, and self-closed path element. */}
                                    <ActionButton onClick={() => handleDelete(encomienda.id!)} className="bg-red-100 text-red-800" disabled={encomienda.estado === EstadoEnvio.Entregado && !isAdmin} title="Borrar Encomienda">
                                       <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLineCap="round" strokeLineJoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                                    </ActionButton>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
              </div>
            );
        })}
      </div>

      <Modal isOpen={isFirmaModalOpen} onClose={() => setIsFirmaModalOpen(false)} title="Firma de Recibo">
          <div className="p-4">
              <input 
                type="text"
                placeholder="Aclaración (Nombre de quien firma)"
                value={aclaracion}
                onChange={(e) => setAclaracion(e.target.value)}
                className="w-full p-2 border border-gray-300 rounded-md mb-4 focus:outline-none focus:ring-2 focus:ring-primary-500 transition-colors"
                required
              />
              <SignaturePad onSave={handleSaveFirmaRecibo} />
          </div>
      </Modal>
    </>
  );
};

export default EncomiendaList;
