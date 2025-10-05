
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { db } from '../firebase';
import { Encomienda, EstadoEnvio, AbonoEn } from '../types';
import EncomiendaList from '../components/EncomiendaList';
import EncomiendaForm from '../components/EncomiendaForm';
import Spinner from '../components/Spinner';
import { getEncomiendas } from '../services/encomiendaService';

const DashboardPage: React.FC = () => {
  const [encomiendas, setEncomiendas] = useState<Encomienda[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedEncomienda, setSelectedEncomienda] = useState<Encomienda | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterEstado, setFilterEstado] = useState<string>('');
  const [filterAbono, setFilterAbono] = useState<string>('');
  
  const fetchEncomiendas = useCallback(() => {
    setLoading(true);
    getEncomiendas()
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
      .filter(e => filterAbono === '' || e.abonoEn === filterAbono);
  }, [encomiendas, searchTerm, filterEstado, filterAbono]);

  if (loading) {
    return <div className="flex justify-center items-center h-screen"><Spinner /></div>;
  }
  
  return (
    <div className="container mx-auto p-4 md:p-8">
      <div className="bg-white p-6 rounded-2xl shadow-lg">
        <div className="flex flex-col md:flex-row justify-between items-center mb-6 gap-4">
          <h1 className="text-3xl font-bold text-gray-800">Panel de Encomiendas</h1>
          <button
            onClick={() => handleOpenModal()}
            className="bg-primary-500 text-white font-bold py-2 px-6 rounded-lg hover:bg-primary-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 transition-all duration-300"
          >
            Nueva Encomienda
          </button>
        </div>

        {/* Filters and Search */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <input
            type="text"
            placeholder="Buscar por N°, nombre, dirección..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 transition-colors"
          />
          <select 
            value={filterEstado}
            onChange={e => setFilterEstado(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 transition-colors"
          >
            <option value="">Todos los Estados</option>
            {Object.values(EstadoEnvio).map(estado => <option key={estado} value={estado}>{estado}</option>)}
          </select>
          <select 
            value={filterAbono}
            onChange={e => setFilterAbono(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 transition-colors"
          >
            <option value="">Todos los Abonos</option>
            {Object.values(AbonoEn).map(pago => <option key={pago} value={pago}>{pago}</option>)}
          </select>
        </div>

        <EncomiendaList
          encomiendas={filteredEncomiendas}
          onEdit={handleOpenModal}
          onDeleteSuccess={fetchEncomiendas}
          onUpdateSuccess={fetchEncomiendas}
        />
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