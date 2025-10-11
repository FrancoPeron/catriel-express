import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { db } from '../firebase';
import { Encomienda, EstadoEnvio, AbonoEn } from '../types';
import EncomiendaList from '../components/EncomiendaList';
import EncomiendaForm from '../components/EncomiendaForm';
import Spinner from '../components/Spinner';
import { getEncomiendas } from '../services/encomiendaService';

const ITEMS_PER_PAGE = 15;

const DashboardPage: React.FC = () => {
  const [encomiendas, setEncomiendas] = useState<Encomienda[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedEncomienda, setSelectedEncomienda] = useState<Encomienda | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterEstado, setFilterEstado] = useState<string>('');
  const [filterAbono, setFilterAbono] = useState<string>('');
  const [currentPage, setCurrentPage] = useState(1);

  const fetchEncomiendas = useCallback(() => {
    setLoading(true);
    // Limit load to 50 for better performance
    getEncomiendas(100)
      .then(data => {
        setEncomiendas(data);
        setLoading(false);
      })
      .catch(error => {
        console.error("Error fetching encomiendas:", error);
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    fetchEncomiendas();
  }, [fetchEncomiendas]);
  
  // Reset to first page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, filterEstado, filterAbono]);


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
    fetchEncomiendas();
  };
  
  const statusOrder = {
      [EstadoEnvio.EnCamino]: 1,
      [EstadoEnvio.EnEntrega]: 2,
      [EstadoEnvio.Entregado]: 3,
  };

  const filteredEncomiendas = useMemo(() => {
    return encomiendas
      .filter(e => {
        const search = searchTerm.toLowerCase();
        return (
          e.remitente.toLowerCase().includes(search) ||
          e.destinatario.toLowerCase().includes(search) ||
          e.domicilio.toLowerCase().includes(search) ||
          e.remitenteDomicilio.toLowerCase().includes(search) ||
          e.observaciones.toLowerCase().includes(search) ||
          String(e.numeroComprobante).includes(search)
        );
      })
      .filter(e => filterEstado === '' || e.estado === filterEstado)
      .filter(e => filterAbono === '' || e.abonoEn === filterAbono)
      .sort((a, b) => {
          const orderA = statusOrder[a.estado] ?? 99;
          const orderB = statusOrder[b.estado] ?? 99;
          if (orderA !== orderB) {
            return orderA - orderB;
          }
          return b.numeroComprobante - a.numeroComprobante;
      });
  }, [encomiendas, searchTerm, filterEstado, filterAbono]);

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
      <div className="bg-gray-100 p-4 sm:p-6 rounded-none sm:rounded-2xl sm:shadow-lg">
        {/* Filters and Search */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <input
            type="text"
            placeholder="Buscar por N°, nombre, dirección..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 transition-colors md:col-span-2"
          />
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

      <button
        onClick={() => handleOpenModal()}
        className="fixed bottom-8 right-8 bg-primary-500 text-white rounded-full w-14 h-14 flex items-center justify-center shadow-lg hover:bg-primary-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 transition-all duration-300"
        aria-label="Nueva Encomienda"
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
        </svg>
      </button>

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