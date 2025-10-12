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
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    
    const resumenHoy = useMemo(() => {
        const encomiendasHoy = encomiendas.filter(e => {
            const fecha = e.fechaCreacion.toDate();
            fecha.setHours(0, 0, 0, 0);
            return fecha.getTime() === today.getTime();
        });

        const hoyEfectivo = encomiendasHoy.filter(e => e.abonoEn === AbonoEn.Efectivo);
        const hoyTransferencia = encomiendasHoy.filter(e => e.abonoEn === AbonoEn.Transferencia);
        const hoyCC = encomiendasHoy.filter(e => e.abonoEn === AbonoEn.CuentaCorriente);

        return {
            total: encomiendasHoy.reduce((acc, curr) => acc + curr.precio, 0),
            cantidad: encomiendasHoy.length,
            efectivo: hoyEfectivo.reduce((acc, curr) => acc + curr.precio, 0),
            cantidadEfectivo: hoyEfectivo.length,
            transferencia: hoyTransferencia.reduce((acc, curr) => acc + curr.precio, 0),
            cantidadTransferencia: hoyTransferencia.length,
            cuentaCorriente: hoyCC.reduce((acc, curr) => acc + curr.precio, 0),
            cantidadCC: hoyCC.length,
        };
    }, [encomiendas, today]);

    const resumenMes = useMemo(() => {
        const encomiendasMes = encomiendas.filter(e => e.fechaCreacion.toDate() >= startOfMonth);
        
        const mesEfectivo = encomiendasMes.filter(e => e.abonoEn === AbonoEn.Efectivo);
        const mesTransferencia = encomiendasMes.filter(e => e.abonoEn === AbonoEn.Transferencia);
        
        return {
            total: encomiendasMes.reduce((acc, curr) => acc + curr.precio, 0),
            cantidad: encomiendasMes.length,
            efectivo: mesEfectivo.reduce((acc, curr) => acc + curr.precio, 0),
            cantidadEfectivo: mesEfectivo.length,
            transferencia: mesTransferencia.reduce((acc, curr) => acc + curr.precio, 0),
            cantidadTransferencia: mesTransferencia.length,
        };
    }, [encomiendas, startOfMonth]);

    const cuentasCorrientesMes = useMemo(() => {
        const encomiendasCC = encomiendas.filter(e => e.fechaCreacion.toDate() >= startOfMonth && e.abonoEn === AbonoEn.CuentaCorriente);
        
        return {
            total: encomiendasCC.reduce((acc, curr) => acc + curr.precio, 0),
            cantidad: encomiendasCC.length,
            encomiendas: encomiendasCC,
        };
    }, [encomiendas, startOfMonth]);
    
    const handleGenerarExcel = () => {
        if (!startDate || !endDate) {
            alert("Por favor, seleccione ambas fechas.");
            return;
        }
        const start = new Date(startDate);
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999); // Include the whole end day

        const dataToExport = encomiendas
            .filter(e => {
                const fecha = e.fechaCreacion.toDate();
                return fecha >= start && fecha <= end;
            })
            .map(e => ({
                'N°': e.numeroComprobante,
                'Fecha': e.fechaCreacion.toDate().toLocaleDateString('es-AR'),
                'Remitente': e.remitente,
                'Destinatario': e.destinatario,
                'Observaciones': e.observaciones,
                'Estado': e.estado,
                'Precio': e.precio,
                'Abono En': e.abonoEn,
                'Pago En': e.pagoEn,
                'Recibió': e.recibioUsuario,
                'Entregó': e.entregoUsuario || '',
            }));
        
        exportToExcel(dataToExport, `Resumen_${startDate}_a_${endDate}.xlsx`);
    };

    const handleGenerarExcelCC = () => {
        const dataToExport = cuentasCorrientesMes.encomiendas.map(e => ({
            'N°': e.numeroComprobante,
            'Fecha': e.fechaCreacion.toDate().toLocaleDateString('es-AR'),
            'Remitente': e.remitente,
            'Destinatario': e.destinatario,
            'Precio': e.precio,
        }));
        
        exportToExcel(dataToExport, `Cuentas_Corrientes_Mes.xlsx`);
    };


    if (loading) return <div className="flex justify-center items-center h-screen"><Spinner /></div>;

    const StatCard = ({ title, value, detail }: { title: string, value: string | number, detail?: string }) => (
        <div className="bg-white p-6 rounded-xl shadow-md border-l-4 border-primary-400">
            <h3 className="text-lg font-semibold text-gray-500">{title}</h3>
            <p className="text-4xl font-bold text-gray-800 mt-2">{value}</p>
            {detail && <p className="text-md text-gray-500 mt-2">{detail}</p>}
        </div>
    );

    return (
        <div className="container mx-auto p-4 md:p-8 space-y-10">
            <h1 className="text-4xl font-bold text-gray-800">Estadísticas</h1>
            
            <section>
                <h2 className="text-2xl font-semibold text-gray-700 mb-4 border-b pb-2">Rendimiento de Hoy</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    <StatCard title="Ganancias" value={`$${resumenHoy.total.toLocaleString('es-AR')}`} detail={`${resumenHoy.cantidad} encomiendas`} />
                    <StatCard title="Efectivo" value={`$${resumenHoy.efectivo.toLocaleString('es-AR')}`} detail={`${resumenHoy.cantidadEfectivo} encomiendas`} />
                    <StatCard title="Transferencia" value={`$${resumenHoy.transferencia.toLocaleString('es-AR')}`} detail={`${resumenHoy.cantidadTransferencia} encomiendas`} />
                    <StatCard title="Cuenta Corriente" value={`$${resumenHoy.cuentaCorriente.toLocaleString('es-AR')}`} detail={`${resumenHoy.cantidadCC} encomiendas`} />
                </div>
            </section>

            <section>
                <h2 className="text-2xl font-semibold text-gray-700 mb-4 border-b pb-2">Rendimiento del Mes</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    <StatCard title="Ganancias" value={`$${resumenMes.total.toLocaleString('es-AR')}`} detail={`${resumenMes.cantidad} encomiendas`} />
                    <StatCard title="Efectivo" value={`$${resumenMes.efectivo.toLocaleString('es-AR')}`} detail={`${resumenMes.cantidadEfectivo} encomiendas`} />
                    <StatCard title="Transferencia" value={`$${resumenMes.transferencia.toLocaleString('es-AR')}`} detail={`${resumenMes.cantidadTransferencia} encomiendas`} />
                    <StatCard title="Cuenta Corriente" value={`$${cuentasCorrientesMes.total.toLocaleString('es-AR')}`} detail={`${cuentasCorrientesMes.cantidad} encomiendas`} />
                </div>
            </section>

            <section className="bg-white p-6 rounded-xl shadow-lg">
                <h2 className="text-2xl font-semibold text-gray-700 mb-4">Exportar Resumen por Fecha</h2>
                <div className="flex flex-col md:flex-row items-center gap-4">
                    <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 transition-colors"/>
                    <span className="text-gray-500">hasta</span>
                    <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 transition-colors"/>
                    <button onClick={handleGenerarExcel} className="bg-primary-500 text-white font-bold py-2 px-6 rounded-lg hover:bg-primary-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 transition-all duration-300">Generar Excel</button>
                </div>
            </section>

            <section className="bg-white p-6 rounded-xl shadow-lg">
                <h2 className="text-2xl font-semibold text-gray-700 mb-4">Cuentas Corrientes del Mes</h2>
                 <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                    <StatCard title="Total Adeudado" value={`$${cuentasCorrientesMes.total.toLocaleString('es-AR')}`} />
                    <StatCard title="Encomiendas CC" value={cuentasCorrientesMes.cantidad} />
                 </div>
                 <button onClick={handleGenerarExcelCC} className="bg-primary-500 text-white font-bold py-2 px-6 rounded-lg hover:bg-primary-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 transition-all duration-300">
                    Generar Lista de Cuentas Corrientes
                 </button>
            </section>
        </div>
    );
};

export default EstadisticasPage;