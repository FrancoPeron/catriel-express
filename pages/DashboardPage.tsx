import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Encomienda, EstadoEnvio, AbonoEn, PagoEn } from '../types';
import EncomiendaList from '../components/EncomiendaList';
import EncomiendaForm from '../components/EncomiendaForm';
import Spinner from '../components/Spinner';
import { getEncomiendas, getOfflineQueue } from '../services/encomiendaService';
import firebase from 'firebase/compat/app';

const ITEMS_PER_PAGE = 15;

interface DashboardPageProps {
  isSyncing: boolean;
}

const DashboardPage: React.FC<DashboardPageProps> = ({ isSyncing }) => {
  const [encomiendas, setEncomiendas] = useState<Encomienda[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedEncomienda, setSelectedEncomienda] = useState<Encomienda | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterEstado, setFilterEstado] = useState<string>('');
  const [filterAbono, setFilterAbono] = useState<string>('');
  const [filterPagoEn, setFilterPagoEn] = useState<string>('');
  const [filterUser, setFilterUser] = useState<string>('');
  const [areFiltersVisible, setAreFiltersVisible] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const fetchEncomiendas = useCallback(async () => {
    setLoading(true);
    try {
      const serverData = await getEncomiendas(100);
      const offlineQueue = getOfflineQueue();

      const offlineDataMap = new Map<string, Encomienda>();
      const idsToDelete = new Set<string>();

      offlineQueue.forEach(action => {
        if (action.type === 'CREATE') {
            const offlineEncomienda: Encomienda = {
                ...action.payload,
                id: action.tempId,
                isOffline: true,
                estado: EstadoEnvio.Sincronizando,
                numeroComprobante: 0, // Placeholder
                fechaCreacion: action.payload.fechaCreacion,
            };
            offlineDataMap.set(action.tempId, offlineEncomienda);
        } else if (action.type === 'UPDATE' && action.payload.id) {
            const existing = offlineDataMap.get(action.payload.id) || serverData.find(e => e.id === action.payload.id);
            if (existing) {
                offlineDataMap.set(action.payload.id, { ...existing, ...action.payload.changes, isOffline: true });
            }
        } else if (action.type === 'DELETE') {
            idsToDelete.add(action.payload.id);
            offlineDataMap.delete(action.payload.id);
        }
      });
      
      const combinedData = serverData.filter(e => e.id && !idsToDelete.has(e.id)).map(e => {
          if (offlineDataMap.has(e.id!)) {
              const offlineChanges = offlineDataMap.get(e.id!);
              offlineDataMap.delete(e.id!); // Remove so it's not duplicated
              return { ...e, ...offlineChanges };
          }
          return e;
      });

      const finalData = [...Array.from(offlineDataMap.values()), ...combinedData];

      // FIX: Robustly reconstruct Timestamp objects from plain JS objects from localStorage.
      // This prevents the "x.fechaCreacion.toDate is not a function" crash.
      const hydratedData = finalData.map(e => {
        // Check if fechaCreacion is a plain object from JSON.parse and needs reconstruction
        if (e.fechaCreacion && typeof e.fechaCreacion.seconds === 'number' && typeof e.fechaCreacion.nanoseconds === 'number' && typeof e.fechaCreacion.toDate !== 'function') {
            return {
                ...e,
                fechaCreacion: new firebase.firestore.Timestamp(e.fechaCreacion.seconds, e.fechaCreacion.nanoseconds)
            };
        }
        return e;
      });

      setEncomiendas(hydratedData);
      setLoading(false);
    } catch (error) {
      console.error("Error fetching encomiendas:", error);
      setLoading(false);
    }
  }, []);
  
  // Refetch when sync is complete
  useEffect(() => {
    if(!isSyncing) {
      fetchEncomiendas();
    }
  }, [isSyncing, fetchEncomiendas]);

  
  // Reset to first page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, filterEstado, filterAbono, filterUser, filterPagoEn]);

  const userList = useMemo(() => {
    const users = new Set<string>();
    encomiendas.forEach(e => {
        if (e.recibioUsuario) users.add(e.recibioUsuario);
        if (e.entregoUsuario) users.add(e.entregoUsuario);
    });
    return Array.from(users).sort();
  }, [encomiendas]);


  const handleOpenModal = (encomienda: Encomienda | null = null) => {
    setSelectedEncomienda(encomienda);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setSelectedEncomienda(null);
  };

  const handleSave = () => {
    handleCloseModal();
    // Optimistically update UI by refetching
    fetchEncomiendas();
  };
  
  const handleSearchFocus = () => {
    searchInputRef.current?.focus();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const statusOrder = {
      [EstadoEnvio.Sincronizando]: 0,
      [EstadoEnvio.EnCamino]: 1,
      [EstadoEnvio.EnEntrega]: 2,
      [EstadoEnvio.Entregado]: 3,
  };

  const filteredEncomiendas = useMemo(() => {
    return encomiendas
      .filter(e => {
        const search = searchTerm.toLowerCase();
        // Asegurarse de que las propiedades existen antes de llamar a toLowerCase()
        const remitente = e.remitente || '';
        const destinatario = e.destinatario || '';
        const domicilio = e.domicilio || '';
        const remitenteDomicilio = e.remitenteDomicilio || '';
        const observaciones = e.observaciones || '';
        const numeroComprobante = String(e.numeroComprobante || '');
        
        return (
          remitente.toLowerCase().includes(search) ||
          destinatario.toLowerCase().includes(search) ||
          domicilio.toLowerCase().includes(search) ||
          remitenteDomicilio.toLowerCase().includes(search) ||
          observaciones.toLowerCase().includes(search) ||
          numeroComprobante.includes(search)
        );
      })
      .filter(e => filterEstado === '' || e.estado === filterEstado)
      .filter(e => filterAbono === '' || e.abonoEn === filterAbono)
      .filter(e => filterPagoEn === '' || e.pagoEn === filterPagoEn)
      .filter(e => filterUser === '' || e.recibioUsuario === filterUser || e.entregoUsuario === filterUser)
      .sort((a, b) => {
          const orderA = statusOrder[a.estado] ?? 99;
          const orderB = statusOrder[b.estado] ?? 99;
          if (orderA !== orderB) {
            return orderA - orderB;
          }
          // For offline items without a real date yet, keep them at the top.
          if (a.isOffline && !b.isOffline) return -1;
          if (!a.isOffline && b.isOffline) return 1;

          return (b.numeroComprobante || 0) - (a.numeroComprobante || 0);
      });
  }, [encomiendas, searchTerm, filterEstado, filterAbono, filterUser, filterPagoEn]);

  const pageCount = Math.ceil(filteredEncomiendas.length / ITEMS_PER_PAGE);
  const paginatedEncomiendas = useMemo(() => {
    return filteredEncomiendas.slice(
      (currentPage - 1) * ITEMS_PER_PAGE,
      currentPage * ITEMS_PER_PAGE
    );
  }, [filteredEncomiendas, currentPage]);
  
  if (loading) {
    return <div className="flex justify-center items-center h-screen"><Spinner /></div>;
  }
  
  return (
    <div className="container mx-auto p-0 md:p-8">
      <div className="bg-slate-100 sm:bg-white p-4 sm:p-6 sm:rounded-2xl sm:shadow-lg">
        {/* Filters and Search */}
        <div className="mb-8 space-y-4">
            <div className="flex flex-col sm:flex-row gap-4">
                <input
                    ref={searchInputRef}
                    type="text"
                    placeholder="Buscar por N°, nombre, dirección..."
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    className="flex-grow w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 transition-colors"
                />
                <button
                    onClick={() => setAreFiltersVisible(prev => !prev)}
                    className={`flex-shrink-0 flex items-center justify-center gap-2 px-4 py-2 border rounded-lg transition-colors ${areFiltersVisible ? 'bg-primary-100 border-primary-400 text-primary-700' : 'bg-white border-gray-300 hover:bg-gray-50'}`}
                    aria-label="Mostrar filtros"
                    aria-expanded={areFiltersVisible}
                >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2a1 1 0 01-.293.707L16 11.414V16a1 1 0 01-.293.707l-2 2A1 1 0 0113 18v-1.586l-1.707-1.707A1 1 0 0111 14V11.414L3.293 6.707A1 1 0 013 6V4z" />
                    </svg>
                    <span className="hidden md:inline font-semibold">Filtros</span>
                </button>
            </div>
            {areFiltersVisible && (
                <div className="p-4 bg-gray-50 rounded-lg border border-gray-200 animate-fade-in-down">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <select 
                            value={filterEstado}
                            onChange={e => setFilterEstado(e.target.value)}
                            className="custom-select w-full pl-4 pr-10 py-2 border bg-white border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 transition-colors"
                        >
                            <option value="">Todos los Estados</option>
                            {Object.values(EstadoEnvio).map(estado => <option key={estado} value={estado}>{estado}</option>)}
                        </select>
                        <select 
                            value={filterAbono}
                            onChange={e => setFilterAbono(e.target.value)}
                            className="custom-select w-full pl-4 pr-10 py-2 border bg-white border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 transition-colors"
                        >
                            <option value="">Todos los Abonos</option>
                            {Object.values(AbonoEn).map(pago => <option key={pago} value={pago}>{pago}</option>)}
                        </select>
                        <select 
                            value={filterPagoEn}
                            onChange={e => setFilterPagoEn(e.target.value)}
                            className="custom-select w-full pl-4 pr-10 py-2 border bg-white border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 transition-colors"
                        >
                            <option value="">Todos los Pagos</option>
                            {Object.values(PagoEn).map(pago => <option key={pago} value={pago}>{pago}</option>)}
                        </select>
                        <select 
                            value={filterUser}
                            onChange={e => setFilterUser(e.target.value)}
                            className="custom-select w-full pl-4 pr-10 py-2 border bg-white border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 transition-colors"
                        >
                            <option value="">Todos los Usuarios</option>
                            {userList.map(user => <option key={user} value={user}>{user}</option>)}
                        </select>
                    </div>
                </div>
            )}
        </div>

        <EncomiendaList
          encomiendas={paginatedEncomiendas}
          onEdit={handleOpenModal}
          onDeleteSuccess={fetchEncomiendas}
          onUpdateSuccess={fetchEncomiendas}
        />

        {/* Pagination Controls */}
        {pageCount > 1 && (
            <div className="flex justify-center items-center gap-4 mt-8">
                <button
                    onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                    disabled={currentPage === 1}
                    className="px-4 py-2 bg-gray-200 text-gray-800 font-semibold rounded-lg hover:bg-gray-300 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                    Anterior
                </button>
                <span className="text-gray-600 font-medium">
                    Página {currentPage} de {pageCount}
                </span>
                <button
                    onClick={() => setCurrentPage(prev => Math.min(prev + 1, pageCount))}
                    disabled={currentPage === pageCount}
                    className="px-4 py-2 bg-gray-200 text-gray-800 font-semibold rounded-lg hover:bg-gray-300 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                    Siguiente
                </button>
            </div>
        )}

      </div>

      <div className="fixed bottom-8 right-8 flex flex-col-reverse sm:flex-row items-center gap-3">
        <button
          onClick={handleSearchFocus}
          className="bg-primary-500 text-white rounded-full w-14 h-14 flex items-center justify-center shadow-lg hover:bg-primary-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 transition-all duration-300"
          aria-label="Buscar Encomienda"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </button>
        <button
          onClick={() => handleOpenModal()}
          className="bg-primary-500 text-white rounded-full w-14 h-14 flex items-center justify-center shadow-lg hover:bg-primary-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 transition-all duration-300"
          aria-label="Nueva Encomienda"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
        </button>
      </div>

      {isModalOpen && (
        <EncomiendaForm
          isOpen={isModalOpen}
          onClose={handleCloseModal}
          onSave={handleSave}
          encomienda={selectedEncomienda}
        />
      )}
    </div>
  );
};

export default DashboardPage;
