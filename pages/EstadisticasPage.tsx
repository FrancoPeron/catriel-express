import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { getEncomiendas, getEncomiendasForUser } from '../services/encomiendaService';
import { Encomienda, AbonoEn, UserProfile } from '../types';
import Spinner from '../components/Spinner';
import { exportToExcel } from '../services/excelService';
import { getAllUsers, updateUserRole, toggleUserBlockStatus, softDeleteUser } from '../services/userService';

const UserManagementSection: React.FC = () => {
    const [users, setUsers] = useState<UserProfile[]>([]);
    const [loading, setLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState(false);
    const [openUserMenu, setOpenUserMenu] = useState<string | null>(null);
    const dropdownRef = useRef<HTMLDivElement>(null);

    const fetchUsers = useCallback(() => {
        setLoading(true);
        getAllUsers().then(data => {
            setUsers(data);
            setLoading(false);
        }).catch(err => {
            console.error("Error fetching users:", err);
            setLoading(false);
        });
    }, []);

    useEffect(() => {
        fetchUsers();
    }, [fetchUsers]);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            const target = event.target as HTMLElement;
            // Prevent closing if a menu button was clicked; let the button's own onClick handle it.
            if (target.closest('button[data-role="user-menu-button"]')) {
                return;
            }

            if (openUserMenu && dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setOpenUserMenu(null);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [openUserMenu]); // Add dependency to avoid stale closures

    const handleAction = async (action: () => Promise<void>) => {
        try {
            setActionLoading(true);
            await action();
            fetchUsers(); // Refresh user list
        } catch (error) {
            console.error("Error performing user action:", error);
            alert("Ocurrió un error al realizar la acción.");
        } finally {
            setActionLoading(false);
            setOpenUserMenu(null);
        }
    };
    
    const handleGenerateUserExcel = async (user: UserProfile) => {
        setActionLoading(true);
        try {
            const encomiendas = await getEncomiendasForUser(user.displayName);
            if (encomiendas.length === 0) {
                alert(`No se encontraron encomiendas para ${user.displayName} en el último año.`);
                return;
            }

            const dataToExport = encomiendas.map(e => ({
                'N°': e.numeroComprobante,
                'Fecha': e.fechaCreacion.toDate(),
                'Remitente': e.remitente,
                'Tel. Remitente': e.remitenteTelefono || '',
                'Destinatario': e.destinatario,
                'Tel. Destinatario': e.destinatarioTelefono || '',
                'Observaciones': e.observaciones,
                'Estado': e.estado,
                'Precio': e.precio,
                'Abono En': e.abonoEn,
                'Pago En': e.pagoEn,
                'Recibió': e.recibioUsuario,
                'Entregó': e.entregoUsuario || '',
            }));
            
            exportToExcel(dataToExport, `Resumen_${user.displayName}_ultimo_año.xlsx`);

        } catch (error) {
            console.error("Error generating user excel:", error);
            alert("Error al generar el excel del usuario.");
        } finally {
            setActionLoading(false);
            setOpenUserMenu(null);
        }
    };

    const UserCard: React.FC<{ user: UserProfile }> = ({ user }) => (
         <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg w-full">
            <div className="flex items-center gap-3 text-left">
                <img className="h-10 w-10 rounded-full object-cover" src={user.photoURL || `https://ui-avatars.com/api/?name=${user.displayName}&background=f59e0b&color=fff`} alt="User avatar" />
                <div>
                    <p className={`text-sm font-bold ${user.isBlocked ? 'text-red-500' : 'text-gray-800'}`}>{user.displayName}</p>
                    <p className="text-xs text-gray-500">{user.role}{user.isBlocked ? ' (Bloqueado)' : ''}</p>
                </div>
            </div>
            <div className="relative">
                <button
                    data-role="user-menu-button"
                    onClick={() => setOpenUserMenu(openUserMenu === user.uid ? null : user.uid)}
                    className="p-2 rounded-full hover:bg-gray-200 transition-none"
                    disabled={actionLoading}
                >
                    <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z"></path></svg>
                </button>
                {openUserMenu === user.uid && (
                    <div ref={dropdownRef} className="absolute right-0 mt-2 w-56 bg-white rounded-md shadow-lg py-1 ring-1 ring-black ring-opacity-5 z-50">
                        <button onClick={() => handleAction(() => updateUserRole(user.uid, user.role === 'Admin' ? 'Empleado' : 'Admin'))} className="w-full text-left block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100">
                            {user.role === 'Admin' ? 'Quitar Admin' : 'Hacer Admin'}
                        </button>
                        <button onClick={() => handleGenerateUserExcel(user)} className="w-full text-left block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100">
                            Descargar Excel (último año)
                        </button>
                        <div className="border-t border-gray-100 my-1"></div>
                        <button onClick={() => { if(window.confirm(`¿Seguro que quieres eliminar a ${user.displayName}? Esta acción no se puede deshacer.`)) { handleAction(() => softDeleteUser(user.uid)) }}} className="w-full text-left block px-4 py-2 text-sm text-red-600 hover:bg-red-50">
                            Eliminar
                        </button>
                    </div>
                )}
            </div>
        </div>
    );

    if (loading) return <Spinner />;

    const admins = users.filter(u => u.role === 'Admin');
    const employees = users.filter(u => u.role === 'Empleado');

    return (
        <section className="bg-white p-6 rounded-xl shadow-lg">
            <h2 className="text-2xl font-semibold text-gray-700 mb-4">Gestión de Usuarios</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div>
                    <h3 className="text-lg font-semibold text-gray-600 mb-3">Administradores ({admins.length})</h3>
                    <div className="space-y-2">
                        {admins.map(user => <UserCard key={user.uid} user={user} />)}
                    </div>
                </div>
                <div>
                    <h3 className="text-lg font-semibold text-gray-600 mb-3">Empleados ({employees.length})</h3>
                     <div className="space-y-2">
                        {employees.map(user => <UserCard key={user.uid} user={user} />)}
                    </div>
                </div>
            </div>
        </section>
    );
}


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
                'Tel. Remitente': e.remitenteTelefono || '',
                'Destinatario': e.destinatario,
                'Tel. Destinatario': e.destinatarioTelefono || '',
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
        <div className="bg-white p-6 rounded-xl shadow-md transition-[transform,box-shadow] duration-300 ease-in-out will-change-[transform,box-shadow] hover:shadow-xl hover:-translate-y-1 border-l-4 border-primary-400 transform-gpu">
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

            <UserManagementSection />
        </div>
    );
};

export default EstadisticasPage;