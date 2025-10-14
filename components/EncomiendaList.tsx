import React, { useState, useRef, useEffect, ReactNode, useCallback } from 'react';
import { Encomienda, EstadoEnvio, Firma, AbonoEn, PagoEn } from '../types';
import { deleteEncomienda, updateEncomienda, updateEncomiendaStatus } from '../services/encomiendaService';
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

const ActionButton = ({ onClick, children, text, className, disabled, title }: { onClick: () => void | Promise<void>; children?: ReactNode; text: string; className?: string; disabled?: boolean; title?: string }) => (
  <button onClick={onClick} disabled={disabled} title={title} className={`w-full md:w-auto flex items-center justify-center gap-2 px-4 py-3 text-base font-semibold rounded-lg hover:brightness-95 active:brightness-90 disabled:opacity-50 disabled:cursor-not-allowed transition-none ${className}`}>
      {children}
      <span>{text}</span>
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
  const [isPagoDestinoModalOpen, setIsPagoDestinoModalOpen] = useState(false);
  const [currentEncomienda, setCurrentEncomienda] = useState<Encomienda | null>(null);
  const [abonoDestino, setAbonoDestino] = useState<AbonoEn>(AbonoEn.Efectivo);
  const [aclaracion, setAclaracion] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const itemRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    if (expandedId && itemRefs.current[expandedId]) {
      // The timeout should match the transition duration in the CSS
      const timer = setTimeout(() => {
        const element = itemRefs.current[expandedId];
        if (element) {
            const elementRect = element.getBoundingClientRect();
            const absoluteElementTop = elementRect.top + window.pageYOffset;
            const top = absoluteElementTop - 80; // 80px for navbar height + margin
            
            window.scrollTo({
                top: top,
                behavior: 'smooth'
            });
        }
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [expandedId]);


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
  
  const handleConfirmDeliveryClick = (encomienda: Encomienda) => {
    setCurrentEncomienda(encomienda);
    setAclaracion(encomienda.destinatario || '');
    if (encomienda.pagoEn === PagoEn.Origen) {
        setIsFirmaModalOpen(true);
    } else {
        setAbonoDestino(AbonoEn.Efectivo); // Reset default
        setIsPagoDestinoModalOpen(true);
    }
  };
  
  const handleConfirmPagoDestino = async () => {
    if (!currentEncomienda || !currentEncomienda.id) return;
    try {
        await updateEncomienda(currentEncomienda.id, { abonoEn: abonoDestino });
        // Actualizar el estado local para que el siguiente paso (firma y PDF) tenga los datos correctos
        setCurrentEncomienda(prev => prev ? { ...prev, abonoEn: abonoDestino } : null);
        setIsPagoDestinoModalOpen(false);
        setIsFirmaModalOpen(true);
    } catch (error) {
        console.error("Error updating payment method:", error);
        alert('Error al actualizar el método de pago.');
    }
  };


  const handleSaveFirmaRecibo = useCallback(async (dataUrl: string) => {
    if (!currentEncomienda || !currentEncomienda.id) return;
    
    const finalAclaracion = aclaracion.trim() || currentEncomienda.destinatario;

    const newFirma: Firma = {
        dataUrl,
        aclaracion: finalAclaracion,
        fecha: new Date().toISOString()
    };
    
    try {
        const encomiendaId = currentEncomienda.id;
        await updateEncomiendaFirma(encomiendaId, newFirma, 'recibo');
        const entregoUser = user?.displayName || user?.email || 'Desconocido';
        await updateEncomiendaStatus(encomiendaId, EstadoEnvio.Entregado, entregoUser);
        
        setIsFirmaModalOpen(false);

        const updatedEncomiendaForPdf: Encomienda = {
            ...currentEncomienda,
            abonoEn: currentEncomienda.pagoEn === PagoEn.Destino ? abonoDestino : currentEncomienda.abonoEn,
            firmaRecibo: newFirma,
            estado: EstadoEnvio.Entregado,
            entregoUsuario: entregoUser,
        };
        
        alert('Entrega confirmada y firma guardada con éxito.');
        
        if (window.confirm('¿Desea compartir o descargar el comprobante ahora?')) {
            await handleShareOrDownloadPdf(updatedEncomiendaForPdf);
        }

        onUpdateSuccess();
    } catch(error) {
        console.error("Error confirming delivery: ", error);
        alert('Error al confirmar la entrega y guardar la firma.');
    }
  }, [currentEncomienda, aclaracion, abonoDestino, user, onUpdateSuccess]);
  
  const handleShareOrDownloadPdf = async (encomienda: Encomienda) => {
    try {
        const pdfFile = await generatePdfFromTemplate(encomienda);
        if (!pdfFile) return;

        const shareData = {
            files: [pdfFile],
            title: `ID#${encomienda.numeroComprobante}-${encomienda.destinatario} - CatrielExpress.pdf`,
            text: `Comprobante de la encomienda para ${encomienda.destinatario}.`,
        };

        // Check if Web Share API is supported and can share files
        if (navigator.share && navigator.canShare && navigator.canShare({ files: [pdfFile] })) {
            await navigator.share(shareData);
        } else {
            // Fallback for desktop or unsupported browsers
            const link = document.createElement("a");
            link.href = URL.createObjectURL(pdfFile);
            link.download = pdfFile.name;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(link.href);
            alert('Se ha iniciado la descarga del comprobante. Revise sus notificaciones o carpeta de descargas.');
        }
    } catch (error: any) {
        // The share action can be cancelled by the user, which throws an AbortError.
        // We don't want to show an error message for that.
        if (error.name !== 'AbortError') {
            console.error('Error al compartir o descargar el PDF:', error);
            alert('No se pudo compartir o descargar el comprobante.');
        }
    }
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
        case EstadoEnvio.Sincronizando:
             return `${baseClasses} bg-purple-100 text-purple-800`;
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
              <div
                key={encomienda.id}
                ref={el => { if(encomienda.id) itemRefs.current[encomienda.id] = el }}
                className="scroll-mt-20 bg-white rounded-xl shadow-sm hover:shadow-lg transition-[transform,box-shadow] duration-300 ease-in-out border border-gray-200 transform-gpu hover:-translate-y-1 will-change-[transform,box-shadow]"
              >
                <div 
                    className="flex flex-col sm:flex-row justify-between items-start sm:items-center cursor-pointer p-5"
                    onClick={() => setExpandedId(isExpanded ? null : encomienda.id!)}
                >
                  <div className="w-full sm:w-auto flex-1 mb-3 sm:mb-0">
                    <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                        {encomienda.isOffline && (
                            // FIX: Replaced invalid 'title' prop with a <title> element for SVG accessibility.
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-purple-600" viewBox="0 0 20 20" fill="currentColor">
                              <title>Pendiente de Sincronización</title>
                              <path d="M5.5 16a3.5 3.5 0 01-.369-6.98 4 4 0 117.753-1.977A4.5 4.5 0 1113.5 16h-8z" />
                              <path d="M9 13l-2-2 1-1 1 1 3-3 1 1-4 4z" />
                            </svg>
                        )}
                        <span className="font-semibold text-gray-500">N° {encomienda.numeroComprobante > 0 ? encomienda.numeroComprobante : 'Pendiente'}</span>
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
                  <div className="flex items-center gap-4 self-end sm:self-auto">
                     <span className={getStatusBadge(encomienda.estado)}>{encomienda.estado}</span>
                    <svg xmlns="http://www.w3.org/2000/svg" className={`h-6 w-6 text-gray-500 transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </div>

                <div className={`transition-all duration-500 ease-in-out overflow-hidden ${isExpanded ? 'max-h-[2000px]' : 'max-h-0'}`}>
                    <div className="px-5 pb-8 border-t border-gray-200 pt-5 space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
                            <div>
                                <h4 className="text-xl font-semibold text-gray-800 mb-3">Remitente</h4>
                                <div className="space-y-4">
                                    <InfoField label="Nombre y Apellido" value={encomienda.remitente} />
                                    <InfoField label="Domicilio" value={encomienda.remitenteDomicilio} />
                                    <InfoField label="Teléfono" value={encomienda.remitenteTelefono} />
                                </div>
                            </div>
                            <div className="md:border-l md:border-gray-200 md:pl-8">
                                <h4 className="text-xl font-semibold text-gray-800 mb-3">Destinatario</h4>
                                <div className="space-y-4">
                                    <InfoField label="Nombre y Apellido" value={encomienda.destinatario} />
                                    <InfoField label="Domicilio" value={encomienda.domicilio} />
                                    <InfoField label="Teléfono" value={encomienda.destinatarioTelefono} />
                                </div>
                            </div>
                        </div>
                        
                        <div className="border-t border-gray-200 pt-5">
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                               <InfoField label="Dice Contener" value={encomienda.diceContener} />
                               <InfoField label="Cantidad" value={encomienda.cantidad} />
                               <InfoField label="Valor Declarado" value={`$${encomienda.valorDeclarado.toLocaleString('es-AR')}`} />
                            </div>
                        </div>
                        
                        <div className="border-t border-gray-200 pt-5">
                            <div>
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
                                <InfoField label="Recibió" value={encomienda.recibioUsuario} />
                                {encomienda.entregoUsuario && <InfoField label="Entregó" value={encomienda.entregoUsuario} />}
                             </div>
                        </div>

                        <div className="border-t border-gray-200 pt-5">
                            <div className="flex flex-col md:flex-row justify-between items-center gap-4">
                                <div className="w-full flex flex-col md:flex-row items-center gap-4 flex-wrap justify-center md:justify-start">
                                    {encomienda.estado === EstadoEnvio.EnCamino && (
                                        <ActionButton onClick={() => handleStatusChange(encomienda.id!, EstadoEnvio.EnEntrega)} text="En Entrega" className="bg-blue-100 text-blue-800" title="Marcar en Entrega">
                                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                                            </svg>
                                        </ActionButton>
                                    )}
                                    {encomienda.estado === EstadoEnvio.EnEntrega && (
                                        <ActionButton onClick={() => handleStatusChange(encomienda.id!, EstadoEnvio.EnCamino)} text="En Camino" className="bg-yellow-100 text-yellow-800" title="Marcar en Camino">
                                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                                                <rect x="1" y="3" width="15" height="13" />
                                                <polygon points="16 8 20 8 23 11 23 16 16 16 16 8" />
                                                <circle cx="5.5" cy="18.5" r="2.5" />
                                                <circle cx="18.5" cy="18.5" r="2.5" />
                                            </svg>
                                        </ActionButton>
                                    )}
                                    {(encomienda.estado === EstadoEnvio.EnCamino || encomienda.estado === EstadoEnvio.EnEntrega) && (
                                        <ActionButton onClick={() => handleConfirmDeliveryClick(encomienda)} text="Entregar" className="bg-green-100 text-green-800" title="Confirmar Entrega">
                                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" /></svg>
                                        </ActionButton>
                                    )}
                                    <ActionButton onClick={() => handleShareOrDownloadPdf(encomienda)} text="Comprobante" className="bg-gray-100 text-gray-800" title="Compartir o Descargar Comprobante" disabled={encomienda.isOffline}>
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                                          <path d="M15 8a3 3 0 10-2.977-2.63l-4.94 2.47a3 3 0 100 4.319l4.94 2.47a3 3 0 10.895-1.789l-4.94-2.47a3.027 3.027 0 000-.74l4.94-2.47C13.456 7.68 14.19 8 15 8z" />
                                        </svg>
                                    </ActionButton>
                                </div>
                                <div className="w-full border-t border-gray-200 md:hidden my-3"></div>
                                <div className="w-full flex flex-col md:flex-row items-center gap-4 flex-wrap justify-center md:justify-end">
                                    <ActionButton onClick={() => onEdit(encomienda)} text="Editar" className="bg-gray-100 text-gray-800" disabled={(encomienda.estado === EstadoEnvio.Entregado) || encomienda.isOffline} title="Editar Encomienda">
                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                                    </ActionButton>
                                    <ActionButton onClick={() => handleDelete(encomienda.id!)} text="Borrar" className="bg-red-100 text-red-800" disabled={encomienda.estado === EstadoEnvio.Entregado && !isAdmin} title="Borrar Encomienda">
                                       <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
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

      <Modal isOpen={isPagoDestinoModalOpen} onClose={() => setIsPagoDestinoModalOpen(false)} title="Confirmar Pago en Destino">
        <div className="p-4 space-y-4">
            <p className="text-gray-700">Por favor, seleccione el método con el que se abonó la encomienda.</p>
            <select
                value={abonoDestino}
                onChange={(e) => setAbonoDestino(e.target.value as AbonoEn)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 transition-colors"
            >
                {Object.values(AbonoEn).map(abono => <option key={abono} value={abono}>{abono}</option>)}
            </select>
             <div className="flex justify-end gap-4 pt-4">
                <button type="button" onClick={() => setIsPagoDestinoModalOpen(false)} className="bg-gray-200 text-gray-800 font-bold py-2 px-5 rounded-lg hover:bg-gray-300">Cancelar</button>
                <button type="button" onClick={handleConfirmPagoDestino} className="bg-primary-500 text-white font-bold py-2 px-5 rounded-lg hover:bg-primary-600">Confirmar y Firmar</button>
            </div>
        </div>
      </Modal>

      <Modal isOpen={isFirmaModalOpen} onClose={() => setIsFirmaModalOpen(false)} title="Firma de Recibo">
          <div className="p-4 space-y-4">
              <SignaturePad onSave={handleSaveFirmaRecibo} />
              <input 
                type="text"
                placeholder="Aclaración de quien recibe"
                value={aclaracion}
                onChange={(e) => setAclaracion(e.target.value)}
                className="w-full p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 transition-colors"
              />
          </div>
      </Modal>
    </>
  );
};

export default EncomiendaList;