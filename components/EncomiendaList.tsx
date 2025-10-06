import React, { useState, useRef, useEffect, ReactNode } from 'react';
import { Encomienda, EstadoEnvio, Firma } from '../types';
import { deleteEncomienda, updateEncomiendaStatus } from '../services/encomiendaService';
import { useAuth } from '../hooks/useAuth';
import SignaturePad from './SignaturePad';
import Modal from './Modal';
import { generatePdfFromHtml } from '../services/pdfService';
import { updateEncomiendaFirma } from '../services/encomiendaService';
import ComprobanteHTML from './ComprobanteHTML';

// FIX: Moved helper components out of EncomiendaList to prevent re-rendering and fix typing issues.
const InfoField = ({ label, value }: { label: string, value: ReactNode }) => (
  <div>
      <p className="text-sm text-gray-500 uppercase font-semibold tracking-wide">{label}</p>
      <p className="text-lg font-medium text-gray-800 break-words">{value || 'N/A'}</p>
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

// FIX: Updated onClick type to allow async functions (which return a Promise).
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
  const [encomiendaForPdf, setEncomiendaForPdf] = useState<Encomienda | null>(null);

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
        // Step 1: Save the signature
        await updateEncomiendaFirma(currentEncomienda.id, newFirma, 'recibo');
        // Step 2: Update the status to Entregado
        await updateEncomiendaStatus(currentEncomienda.id, EstadoEnvio.Entregado, user?.displayName || user?.email || 'Desconocido');
        
        alert('Entrega confirmada y firma guardada con éxito');
        setIsFirmaModalOpen(false);
        onUpdateSuccess();
    } catch(error) {
        console.error("Error confirming delivery: ", error);
        alert('Error al confirmar la entrega y guardar la firma.');
    }
  };
  
  const handleGeneratePDF = (encomienda: Encomienda) => {
      setEncomiendaForPdf(encomienda);
  };

  useEffect(() => {
    if (encomiendaForPdf) {
        // Use a timeout to ensure the component has rendered with the correct data and styles are applied
        const timer = setTimeout(async () => {
            await generatePdfFromHtml('comprobante-a-imprimir', `encomienda_${encomiendaForPdf.numeroComprobante}.pdf`);
            setEncomiendaForPdf(null); // Reset after generation
        }, 500); 
        return () => clearTimeout(timer);
    }
  }, [encomiendaForPdf]);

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
      {/* The hidden component for printing */}
      {encomiendaForPdf && (
        <div style={{ position: 'absolute', left: '-9999px', top: 0, zIndex: -1 }}>
            <ComprobanteHTML encomienda={encomiendaForPdf} />
        </div>
      )}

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
                    <h2 className="text-2xl font-bold text-gray-800 flex items-baseline gap-2 flex-wrap">
                      <span className="text-gray-800">N° {encomienda.numeroComprobante}</span>
                      <span className="text-gray-300 font-light">/</span>
                      <span>{encomienda.destinatario},</span>
                      <span className="text-base text-gray-600 font-normal">{encomienda.domicilio}</span>
                    </h2>
                    {encomienda.observaciones && <p className="text-base text-gray-500 italic mt-1">{encomienda.observaciones}</p>}
                    <p className="text-sm text-gray-400 mt-1">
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
                <div className={`transition-all duration-500 ease-in-out overflow-hidden ${isExpanded ? 'max-h-[1500px]' : 'max-h-0'}`}>
                    <div className="px-5 pb-5 border-t border-gray-200 pt-5 space-y-6">
                        {/* Remitente y Destino */}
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
                        
                        {/* Contenido */}
                        <div className="border-t border-gray-200 pt-5">
                            <h4 className="text-xl font-semibold text-gray-800 mb-3">Contenido</h4>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                               <InfoField label="Dice Contener" value={encomienda.diceContener} />
                               <InfoField label="Cantidad" value={encomienda.cantidad} />
                               <InfoField label="Valor Declarado" value={`$${encomienda.valorDeclarado.toLocaleString('es-AR')}`} />
                            </div>
                            {encomienda.observaciones && <div className="mt-4"><InfoField label="Observaciones" value={encomienda.observaciones} /></div>}
                        </div>
                        
                        {/* Pago */}
                        <div className="border-t border-gray-200 pt-5">
                            <div className="bg-primary-50 p-4 rounded-lg">
                                <h4 className="text-xl font-semibold text-gray-800 mb-3">Detalles de Pago</h4>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                                    <InfoField label="Abono en" value={encomienda.abonoEn} />
                                    <InfoField label="Pago en" value={encomienda.pagoEn} />
                                    <InfoField label="Contrareembolso" value={`$${encomienda.contrareembolso.toLocaleString('es-AR')}`} />
                                    <InfoField label="Precio" value={<span className="text-2xl font-bold text-green-600">${encomienda.precio.toLocaleString('es-AR')}</span>} />
                                </div>
                            </div>
                        </div>
                        
                        {/* Usuarios */}
                        <div className="border-t border-gray-200 pt-5">
                             <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                                <UserField label="Recibió" name={encomienda.recibioUsuario} />
                                {encomienda.entregoUsuario && <UserField label="Entregó" name={encomienda.entregoUsuario} />}
                             </div>
                        </div>

                        {/* Actions */}
                        <div className="border-t border-gray-200 pt-5">
                            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                                <h4 className="text-xl font-semibold text-gray-800">Acciones</h4>
                                <div className="flex items-center gap-3 flex-wrap">
                                    {/* FIX: Added children to all ActionButton components to fix missing prop error. The children are the SVG icons for each button. */}
                                    {encomienda.estado === EstadoEnvio.EnCamino && (
                                        <ActionButton onClick={() => handleStatusChange(encomienda.id!, EstadoEnvio.EnEntrega)} className="bg-blue-500 text-white" title="Marcar en Entrega">
                                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path d="M10.707 2.293a1 1 0 00-1.414 0l-7 7a1 1 0 001.414 1.414L4 10.414V17a1 1 0 001 1h2a1 1 0 001-1v-2a1 1 0 011-1h2a1 1 0 011 1v2a1 1 0 001 1h2a1 1 0 001-1v-6.586l.293.293a1 1 0 001.414-1.414l-7-7z" /></svg>
                                        </ActionButton>
                                    )}
                                    {encomienda.estado === EstadoEnvio.EnEntrega && (
                                        <ActionButton onClick={() => handleStatusChange(encomienda.id!, EstadoEnvio.EnCamino)} className="bg-yellow-500 text-white" title="Marcar en Camino">
                                            <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17a2 2 0 11-4 0 2 2 0 014 0zM19 17a2 2 0 11-4 0 2 2 0 014 0z" />
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10h2m11-1V6a1 1 0 00-1-1h-1m-6 0h7.586a1 1 0 01.707.293l1.414 1.414a1 1 0 01.293.707V16m-7-1h7" />
                                            </svg>
                                        </ActionButton>
                                    )}
                                    {(encomienda.estado === EstadoEnvio.EnCamino || encomienda.estado === EstadoEnvio.EnEntrega) && (
                                        <ActionButton onClick={() => openFirmaReciboModal(encomienda)} className="bg-green-500 text-white" title="Confirmar Entrega">
                                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" /></svg>
                                        </ActionButton>
                                    )}
                                    <ActionButton onClick={() => handleGeneratePDF(encomienda)} className="bg-gray-200 text-gray-800" title="Descargar PDF">
                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>
                                    </ActionButton>
                                    <ActionButton onClick={() => onEdit(encomienda)} className="bg-gray-200 text-gray-800" disabled={encomienda.estado === EstadoEnvio.Entregado} title="Editar Encomienda">
                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg>
                                    </ActionButton>
                                    <ActionButton onClick={() => handleDelete(encomienda.id!)} className="bg-red-100 text-red-800" disabled={encomienda.estado === EstadoEnvio.Entregado && !isAdmin} title="Borrar Encomienda">
                                       <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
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