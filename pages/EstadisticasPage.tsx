import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { getEncomiendas } from '../services/encomiendaService';
import { Encomienda, AbonoEn } from '../types';
import Spinner from '../components/Spinner';
import { exportToExcel } from '../services/excelService';

const EstadisticasPage: React.FC = () => {
    const [encomiendas, setEncomiendas] = useState<Encomienda[]>([]);
    const [loading, setLoading] = useState(true);
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [filterAbonoExport, setFilterAbonoExport] = useState('');

    const fetchEncomiendas = useCallback(() => {
        setLoading(true);
        // Fetch all encomiendas for stats
        getEncomiendas(0)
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
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    
    const resumenHoy = useMemo(() => {
        const encomiendasHoy = encomiendas.filter(e => {
            if (!e.fechaCreacion?.toDate) return false;
            const fecha = e.fechaCreacion.toDate();
            fecha.setHours(0, 0, 0, 0);
            return fecha.getTime() === today.getTime();
        });

        const encomiendasEfectivo = encomiendasHoy.filter(e => e.abonoEn === AbonoEn.Efectivo);
        const encomiendasTransferencia = encomiendasHoy.filter(e => e.abonoEn === AbonoEn.Transferencia);
        const encomiendasCC = encomiendasHoy.filter(e => e.abonoEn === AbonoEn.CuentaCorriente);

        return {
            total: encomiendasHoy.reduce((acc, curr) => acc + curr.precio, 0),
            cantidad: encomiendasHoy.length,
            efectivo: encomiendasEfectivo.reduce((acc, curr) => acc + curr.precio, 0),
            transferencia: encomiendasTransferencia.reduce((acc, curr) => acc + curr.precio, 0),
            cuentaCorriente: encomiendasCC.reduce((acc, curr) => acc + curr.precio, 0),
            cantidadEfectivo: encomiendasEfectivo.length,
            cantidadTransferencia: encomiendasTransferencia.length,
            cantidadCuentaCorriente: encomiendasCC.length,
        };
    }, [encomiendas, today]);

    const resumenMes = useMemo(() => {
        const encomiendasMes = encomiendas.filter(e => e.fechaCreacion?.toDate && e.fechaCreacion.toDate() >= startOfMonth);
        
        const encomiendasEfectivo = encomiendasMes.filter(e => e.abonoEn === AbonoEn.Efectivo);
        const encomiendasTransferencia = encomiendasMes.filter(e => e.abonoEn === AbonoEn.Transferencia);
        const encomiendasCC = encomiendasMes.filter(e => e.abonoEn === AbonoEn.CuentaCorriente);
        
        return {
            total: encomiendasMes.reduce((acc, curr) => acc + curr.precio, 0),
            cantidad: encomiendasMes.length,
            efectivo: encomiendasEfectivo.reduce((acc, curr) => acc + curr.precio, 0),
            transferencia: encomiendasTransferencia.reduce((acc, curr) => acc + curr.precio, 0),
            cuentaCorriente: encomiendasCC.reduce((acc, curr) => acc + curr.precio, 0),
            cantidadEfectivo: encomiendasEfectivo.length,
            cantidadTransferencia: encomiendasTransferencia.length,
            cantidadCuentaCorriente: encomiendasCC.length,
        };
    }, [encomiendas, startOfMonth]);
    
    const handleGenerarExcel = () => {
        // Default to today if dates are not selected
        const todayStr = new Date().toISOString().split('T')[0];
        const startStr = startDate || todayStr;
        const endStr = endDate || todayStr;

        const start = new Date(`${startStr}T00:00:00`);
        const end = new Date(`${endStr}T23:59:59`);

        const dataToExport = encomiendas
            .filter(e => {
                if (!e.fechaCreacion?.toDate) return false;
                const fecha = e.fechaCreacion.toDate();
                return fecha >= start && fecha <= end;
            })
            .filter(e => filterAbonoExport === '' || e.abonoEn === filterAbonoExport)
            .map(e => ({
                'N°': e.numeroComprobante,
                'Fecha': e.fechaCreacion.toDate(), // Pass date object for correct formatting
                'Remitente': e.remitente,
                'Destinatario': e.destinatario,
                'Observaciones': e.observaciones,
                'Estado': e.estado,
                'Precio': e.precio,
                'Contrareembolso': e.contrareembolso,
                'Valor Declarado': e.valorDeclarado,
                'Abono En': e.abonoEn,
                'Pago En': e.pagoEn,
                'Recibió': e.recibioUsuario,
                'Entregó': e.entregoUsuario || '',
            }));
        
        exportToExcel(dataToExport, `Resumen_${startStr}_a_${endStr}${filterAbonoExport ? `_${filterAbonoExport}`: ''}.xlsx`);
    };

    if (loading) return <div className="flex justify-center items-center h-screen"><Spinner /></div>;

    const StatCard = ({ title, value, detail }: { title: string, value: string | number, detail?: string }) => (
        <div className="bg-white p-6 rounded-xl shadow-md transform hover:scale-105 transition-transform duration-300 border-l-4 border-primary-400">
            <h3 className="text-lg font-semibold text-gray-500">{title}</h3>
            <p className="text-4xl font-bold text-gray-800 mt-2">{value}</p>
            {detail && <p className="text-md text-gray-500 mt-2">{detail}</p>}
        </div>
    );

    return (
        <div className="container mx-auto p-4 md:p-8 space-y-10">
            <h1 className="text-4xl font-bold text-gray-800">Estadísticas</h1>
            
            <section>
                <h2 className="text-2xl font-semibold text-gray-700 mb-4 border-b pb-2">Resumen de Hoy</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    <StatCard title="Ganancias" value={`$${resumenHoy.total.toLocaleString('es-AR')}`} detail={`${resumenHoy.cantidad} encomiendas`} />
                    <StatCard title="Efectivo" value={`$${resumenHoy.efectivo.toLocaleString('es-AR')}`} detail={`${resumenHoy.cantidadEfectivo} encomiendas`} />
                    <StatCard title="Transferencia" value={`$${resumenHoy.transferencia.toLocaleString('es-AR')}`} detail={`${resumenHoy.cantidadTransferencia} encomiendas`} />
                    <StatCard title="Cuenta Corriente" value={`$${resumenHoy.cuentaCorriente.toLocaleString('es-AR')}`} detail={`${resumenHoy.cantidadCuentaCorriente} encomiendas`} />
                </div>
            </section>

            <section>
                <h2 className="text-2xl font-semibold text-gray-700 mb-4 border-b pb-2">Resumen del Mes</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    <StatCard title="Ganancias" value={`$${resumenMes.total.toLocaleString('es-AR')}`} detail={`${resumenMes.cantidad} encomiendas`} />
                    <StatCard title="Efectivo" value={`$${resumenMes.efectivo.toLocaleString('es-AR')}`} detail={`${resumenMes.cantidadEfectivo} encomiendas`} />
                    <StatCard title="Transferencia" value={`$${resumenMes.transferencia.toLocaleString('es-AR')}`} detail={`${resumenMes.cantidadTransferencia} encomiendas`} />
                    <StatCard title="Cuenta Corriente" value={`$${resumenMes.cuentaCorriente.toLocaleString('es-AR')}`} detail={`${resumenMes.cantidadCuentaCorriente} encomiendas`} />
                </div>
            </section>

            <section className="bg-white p-6 rounded-xl shadow-lg">
                <h2 className="text-2xl font-semibold text-gray-700 mb-4">Exportar Resumen Personalizado</h2>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-center">
                    <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 transition-colors"/>
                    <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 transition-colors"/>
                    <select value={filterAbonoExport} onChange={e => setFilterAbonoExport(e.target.value)} className="custom-select w-full pl-4 pr-10 py-2 border bg-white border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 transition-colors">
                        <option value="">Todos los Abonos</option>
                        {Object.values(AbonoEn).map(abono => <option key={abono} value={abono}>{abono}</option>)}
                    </select>
                    <button onClick={handleGenerarExcel} className="bg-primary-500 text-white font-bold py-2 px-6 rounded-lg hover:bg-primary-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 transition-all duration-300">Generar Excel</button>
                </div>
            </section>
        </div>
    );
};

export default EstadisticasPage;