import React, { useState, useRef, useEffect } from 'react';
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
  const [statusMenuOpenId, setStatusMenuOpenId] = useState<string | null>(null);
  const statusMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      // Check if the click is outside the menu referenced by statusMenuRef
      if (statusMenuRef.current && !statusMenuRef.current.contains(target)) {
        // Additionally, check if the click was on a status button trigger to avoid immediate closing
        const isTrigger = (target as HTMLElement).closest('[data-status-trigger]');
        if (!isTrigger || (isTrigger && isTrigger.getAttribute('data-status-trigger') !== statusMenuOpenId)) {
            setStatusMenuOpenId(null);
        }
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [statusMenuOpenId]);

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
    if (newStatus === EstadoEnvio.Entregado) {
        if (!window.confirm('¿Estás seguro de que quieres marcar esta encomienda como "Entregado"? Esta acción no se puede deshacer.')) {
            setStatusMenuOpenId(null);
            return;
        }
    }
    try {
      await updateEncomiendaStatus(id, newStatus, user?.displayName || user?.email || 'Desconocido');
      onUpdateSuccess();
    } catch (error) {
      console.error("Error updating status: ", error);
      alert('Error al actualizar el estado');
    } finally {
        setStatusMenuOpenId(null);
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
  
  const StatusButton = ({ status, onClick, icon }: { status: EstadoEnvio, onClick: () => void, icon: React.ReactNode }) => (
    <button onClick={onClick} className="w-full flex items-center gap-3 px-4 py-2 text-sm text-left text-gray-700 hover:bg-gray-100 transition-colors rounded-md">
        {icon}
        <span>{status}</span>
    </button>
  );

  const InfoField = ({ label, value }: { label: string, value: React.ReactNode }) => (
    <div>
        <p className="text-sm text-gray-500">{label}</p>
        <p className="font-semibold text-gray-800 break-words">{value || 'N/A'}</p>
    </div>
  );
  
  const UserField = ({ label, name }: { label: string, name?: string }) => {
    if (!name) return null;
    
    const avatarUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=random&color=fff&size=64`;

    return (
        <div className="flex items-center gap-3">
            <img src={avatarUrl} alt={name} className="w-10 h-10 rounded-full object-cover" />
            <div>
                <p className="text-sm text-gray-500">{label}</p>
                <p className="font-semibold text-gray-800">{name}</p>
            </div>
        </div>
    );
  };
  
  const ActionButton = ({ onClick, children, className }: { onClick: () => void, children: React.ReactNode, className?: string}) => (
    <button onClick={onClick} className={`flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg transition-all duration-300 transform hover:scale-105 ${className}`}>
        {children}
    </button>
  );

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
                <div className={`transition-all duration-500 ease-in-out overflow-hidden ${isExpanded ? 'max-h-[1500px]' : 'max-h-0'}`}>
                    <div className="px-5 pb-5 border-t border-gray-200 pt-5 space-y-6">
                        {/* Remitente y Destino */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <h4 className="text-md font-semibold text-gray-700 mb-3">Remitente</h4>
                                <div className="space-y-3">
                                    <InfoField label="Nombre y Apellido" value={encomienda.remitente} />
                                    <InfoField label="Domicilio" value={encomienda.remitenteDomicilio} />
                                </div>
                            </div>
                            <div>
                                <h4 className="text-md font-semibold text-gray-700 mb-3">Destinatario</h4>
                                <div className="space-y-3">
                                    <InfoField label="Nombre y Apellido" value={encomienda.destinatario} />
                                    <InfoField label="Domicilio" value={encomienda.domicilio} />
                                </div>
                            </div>
                        </div>
                        
                        {/* Contenido */}
                        <div className="border-t border-gray-200 pt-5">
                            <h4 className="text-md font-semibold text-gray-700 mb-3">Contenido del Paquete</h4>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                               <InfoField label="Dice Contener" value={encomienda.diceContener} />
                               <InfoField label="Cantidad" value={encomienda.cantidad} />
                               <InfoField label="Valor Declarado" value={`$${encomienda.valorDeclarado.toLocaleString('es-AR')}`} />
                               <InfoField label="Contrareembolso" value={`$${encomienda.contrareembolso.toLocaleString('es-AR')}`} />
                            </div>
                            {encomienda.observaciones && <div className="mt-4"><InfoField label="Observaciones" value={encomienda.observaciones} /></div>}
                        </div>
                        
                        {/* Pago */}
                        <div className="border-t border-gray-200 pt-5">
                            <h4 className="text-md font-semibold text-gray-700 mb-3">Información de Pago</h4>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                <InfoField label="Abono en" value={encomienda.abonoEn} />
                                <InfoField label="Pago en" value={encomienda.pagoEn} />
                                <InfoField label="Precio" value={<span className="text-lg font-bold text-green-600">${encomienda.precio.toLocaleString('es-AR')}</span>} />
                            </div>
                        </div>
                        
                        {/* Usuarios */}
                        <div className="border-t border-gray-200 pt-5">
                            <h4 className="text-md font-semibold text-gray-700 mb-3">Personal</h4>
                             <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                                <UserField label="Recibió" name={encomienda.recibioUsuario} />
                                {encomienda.entregoUsuario && <UserField label="Entregó" name={encomienda.entregoUsuario} />}
                             </div>
                        </div>

                        {/* Actions */}
                        <div className="border-t border-gray-200 pt-5">
                            <h4 className="text-md font-semibold text-gray-700 mb-4">Acciones</h4>
                            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                                {/* Operational Actions */}
                                <div className="flex items-center gap-2 flex-wrap">
                                    <div className="relative" ref={statusMenuRef}>
                                        <button 
                                            onClick={() => setStatusMenuOpenId(statusMenuOpenId === encomienda.id! ? null : encomienda.id!)}
                                            data-status-trigger={encomienda.id!}
                                            disabled={encomienda.estado === EstadoEnvio.Entregado}
                                            className="flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg border bg-white hover:bg-gray-50 disabled:bg-gray-100 disabled:cursor-not-allowed transition-colors"
                                        >
                                            <span className={getStatusBadge(encomienda.estado)}>{encomienda.estado}</span>
                                            {encomienda.estado !== EstadoEnvio.Entregado && <svg className="w-4 h-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>}
                                        </button>
                                        {statusMenuOpenId === encomienda.id && (
                                            <div className="absolute left-0 bottom-full mb-2 w-48 bg-white rounded-md shadow-lg p-2 ring-1 ring-black ring-opacity-5 z-20 space-y-1">
                                                <StatusButton status={EstadoEnvio.EnCamino} onClick={() => handleStatusChange(encomienda.id!, EstadoEnvio.EnCamino)} icon={<svg className="w-5 h-5 text-yellow-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"></path><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>} />
                                                <StatusButton status={EstadoEnvio.EnEntrega} onClick={() => handleStatusChange(encomienda.id!, EstadoEnvio.EnEntrega)} icon={<svg className="w-5 h-5 text-blue-500" viewBox="0 0 20 20" fill="currentColor"><path d="M10.707 2.293a1 1 0 00-1.414 0l-7 7a1 1 0 001.414 1.414L4 10.414V17a1 1 0 001 1h2a1 1 0 001-1v-2a1 1 0 011-1h2a1 1 0 011 1v2a1 1 0 001 1h2a1 1 0 001-1v-6.586l.293.293a1 1 0 001.414-1.414l-7-7z"></path></svg>} />
                                                <StatusButton status={EstadoEnvio.Entregado} onClick={() => handleStatusChange(encomienda.id!, EstadoEnvio.Entregado)} icon={<svg className="w-5 h-5 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>} />
                                            </div>
                                        )}
                                    </div>
                                    <ActionButton onClick={() => openFirmaModal(encomienda, 'entrega')} className={encomienda.firmaEntrega ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}>
                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.5L16.732 3.732z"></path></svg>
                                        <span>Firma Entrega</span>
                                    </ActionButton>
                                    <ActionButton onClick={() => openFirmaModal(encomienda, 'recibo')} className={encomienda.firmaRecibo ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}>
                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.5L16.732 3.732z"></path></svg>
                                        <span>Firma Recibo</span>
                                    </ActionButton>
                                    <ActionButton onClick={() => handleGeneratePDF(encomienda)} className="bg-blue-100 text-blue-800">
                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>
                                        <span>PDF</span>
                                    </ActionButton>
                                </div>
                                
                                {/* Management Actions */}
                                <div className="flex items-center gap-2 flex-wrap">
                                    <ActionButton onClick={() => onEdit(encomienda)} className="bg-yellow-100 text-yellow-800">
                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg>
                                        <span>Editar</span>
                                    </ActionButton>
                                    <ActionButton onClick={() => handleDelete(encomienda.id!)} className="bg-red-100 text-red-800">
                                       <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                                       <span>Borrar</span>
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
