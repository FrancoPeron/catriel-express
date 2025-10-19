import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { getEncomiendas } from '../services/encomiendaService';
import { Encomienda, AbonoEn, UserProfile } from '../types';
import Spinner from '../components/Spinner';
import { exportToExcel } from '../services/excelService';
import { useAuth } from '../hooks/useAuth';
import { getAllUsers, updateUserRole, toggleUserBlockStatus, softDeleteUser } from '../services/userService';
import firebase from 'firebase/compat/app';

const UserManagementSection: React.FC = () => {
    const { user: currentUser } = useAuth();
    const [users, setUsers] = useState<UserProfile[]>([]);
    const [loading, setLoading] = useState(true);
    const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);
    const dropdownRefs = useRef<Record<string, HTMLDivElement | null>>({});

    const fetchUsers = useCallback(() => {
        setLoading(true);
        getAllUsers()
            .then(setUsers)
            .catch(err => {
                console.error("Error fetching users:", err);
                alert("No se pudo cargar la lista de usuarios.");
            })
            .finally(() => setLoading(false));
    }, []);

    useEffect(() => {
        fetchUsers();
    }, [fetchUsers]);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (openDropdownId && dropdownRefs.current[openDropdownId] && !dropdownRefs.current[openDropdownId]!.contains(event.target as Node)) {
                setOpenDropdownId(null);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, [openDropdownId]);

    const handleAction = async (action: () => Promise<void>, successMessage: string, errorMessage: string) => {
        try {
            await action();
            // alert(successMessage); // Optional: uncomment for feedback
            fetchUsers();
        } catch (error) {
            console.error(errorMessage, error);
            alert(errorMessage);
        } finally {
            setOpenDropdownId(null);
        }
    };

    const handleRoleChange = (uid: string, newRole: 'Admin' | 'Empleado') => {
        if (window.confirm(`¿Seguro que quieres cambiar el rol de este usuario a ${newRole}?`)) {
            handleAction(() => updateUserRole(uid, newRole), 'Rol actualizado', 'Error al cambiar el rol.');
        } else {
            setOpenDropdownId(null);
        }
    };

    const handleBlockToggle = (uid: string, isBlocked: boolean) => {
        const actionText = isBlocked ? 'desbloquear' : 'bloquear';
        if (window.confirm(`¿Seguro que quieres ${actionText} a este usuario?`)) {
            handleAction(() => toggleUserBlockStatus(uid, !isBlocked), `Usuario ${actionText}`, `Error al ${actionText} al usuario.`);
        } else {
            setOpenDropdownId(null);
        }
    };

    const handleDeleteUser = (uid: string) => {
        if (window.confirm("¿Seguro que quieres eliminar a este usuario? Esta acción no se puede deshacer.")) {
            handleAction(() => softDeleteUser(uid), 'Usuario eliminado', 'Error al eliminar al usuario.');
        } else {
            setOpenDropdownId(null);
        }
    };

    if (loading) {
        return (
            <section className="bg-white p-6 rounded-xl shadow-lg">
                <h2 className="text-2xl font-semibold text-gray-700 mb-6">Gestión de Usuarios</h2>
                <div className="flex justify-center items-center h-40">
                    <Spinner />
                </div>
            </section>
        );
    }

    return (
        <section className="bg-white p-6 rounded-xl shadow-lg">
            <h2 className="text-2xl font-semibold text-gray-700 mb-6">Gestión de Usuarios</h2>
            <div className="space-y-4">
                {users.map(user => {
                    const isCurrentUser = user.uid === currentUser?.uid;
                    return (
                        <div key={user.uid} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border hover:bg-gray-100 transition-colors">
                            <div className="flex items-center gap-4">
                                <img src={user.photoURL || `https://ui-avatars.com/api/?name=${user.displayName}&background=fde68a&color=b45309`} alt={user.displayName} className="w-12 h-12 rounded-full object-cover" />
                                <div>
                                    <p className="font-bold text-gray-800">{user.displayName} {isCurrentUser && <span className="text-xs font-normal text-primary-600">(Tú)</span>}</p>
                                    <p className="text-sm text-gray-500">{user.email}</p>
                                    <span className={`mt-1 inline-block px-2 py-0.5 text-xs font-semibold rounded-full ${user.role === 'Admin' ? 'bg-primary-100 text-primary-800' : 'bg-gray-200 text-gray-800'}`}>
                                        {user.role}
                                    </span>
                                    {user.isBlocked && (
                                        <span className="ml-2 mt-1 inline-block px-2 py-0.5 text-xs font-semibold rounded-full bg-red-100 text-red-800">
                                            Bloqueado
                                        </span>
                                    )}
                                </div>
                            </div>
                            
                            {!isCurrentUser && (
                                <div className="relative">
                                    <button onClick={() => setOpenDropdownId(openDropdownId === user.uid ? null : user.uid)} className="p-2 text-gray-500 hover:text-gray-800 hover:bg-gray-200 rounded-full focus:outline-none focus:ring-2 focus:ring-primary-400">
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" />
                                        </svg>
                                    </button>
                                    {openDropdownId === user.uid && (
                                        // FIX: Corrected the `ref` callback to ensure a void return type, resolving a TypeScript error.
                                        <div ref={el => { dropdownRefs.current[user.uid] = el; }} className="origin-top-right absolute right-0 mt-2 w-56 rounded-md shadow-lg bg-white ring-1 ring-black ring-opacity-5 z-10">
                                            <div className="py-1" role="menu" aria-orientation="vertical">
                                                {user.role === 'Empleado' ? (
                                                    <a href="#" onClick={(e) => { e.preventDefault(); handleRoleChange(user.uid, 'Admin'); }} className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100" role="menuitem">Hacer Administrador</a>
                                                ) : (
                                                    <a href="#" onClick={(e) => { e.preventDefault(); handleRoleChange(user.uid, 'Empleado'); }} className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100" role="menuitem">Hacer Empleado</a>
                                                )}
                                                
                                                <a href="#" onClick={(e) => { e.preventDefault(); handleBlockToggle(user.uid, !!user.isBlocked); }} className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100" role="menuitem">{user.isBlocked ? 'Desbloquear Usuario' : 'Bloquear Usuario'}</a>
                                                
                                                <div className="border-t my-1"></div>
                                                
                                                <a href="#" onClick={(e) => { e.preventDefault(); handleDeleteUser(user.uid); }} className="block px-4 py-2 text-sm text-red-600 font-semibold hover:bg-red-50" role="menuitem">Eliminar Usuario</a>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </section>
    );
};


const EstadisticasPage: React.FC = () => {
    const [encomiendas, setEncomiendas] = useState<Encomienda[]>([]);
    const [loading, setLoading] = useState(true);
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');

    const fetchEncomiendas = useCallback(() => {
        setLoading(true);
        // Set limit to 0 to fetch all encomiendas for accurate stats
        getEncomiendas(0)
            .then(data => {
                const hydratedData = data.map(e => {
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
        const mesCC = encomiendasMes.filter(e => e.abonoEn === AbonoEn.CuentaCorriente);
        
        return {
            total: encomiendasMes.reduce((acc, curr) => acc + curr.precio, 0),
            cantidad: encomiendasMes.length,
            efectivo: mesEfectivo.reduce((acc, curr) => acc + curr.precio, 0),
            cantidadEfectivo: mesEfectivo.length,
            transferencia: mesTransferencia.reduce((acc, curr) => acc + curr.precio, 0),
            cantidadTransferencia: mesTransferencia.length,
            cuentaCorriente: mesCC.reduce((acc, curr) => acc + curr.precio, 0),
            cantidadCC: mesCC.length,
        };
    }, [encomiendas, startOfMonth]);
    
    const handleGenerarExcel = () => {
        let start, end;
        let fileName = '';

        if (!startDate || !endDate) {
            // Default to last full month
            const now = new Date();
            const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0);
            end = new Date(endOfLastMonth);
            end.setHours(23, 59, 59, 999);

            start = new Date(endOfLastMonth.getFullYear(), endOfLastMonth.getMonth(), 1);
            start.setHours(0, 0, 0, 0);
            
            const monthName = start.toLocaleString('es-AR', { month: 'long' });
            const year = start.getFullYear();
            fileName = `Resumen_${monthName}_${year}.xlsx`;
        } else {
            const parseDateAsLocal = (dateString: string) => {
                const [year, month, day] = dateString.split('-').map(Number);
                return new Date(year, month - 1, day);
            };
            start = parseDateAsLocal(startDate);
            start.setHours(0, 0, 0, 0);

            end = parseDateAsLocal(endDate);
            end.setHours(23, 59, 59, 999);
            fileName = `Resumen_${startDate}_a_${endDate}.xlsx`;
        }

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
        
        if (dataToExport.length === 0) {
            alert("No se encontraron encomiendas en el rango de fechas seleccionado.");
            return;
        }
        
        exportToExcel(dataToExport, fileName);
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
                    <StatCard title="Cuenta Corriente" value={`$${resumenMes.cuentaCorriente.toLocaleString('es-AR')}`} detail={`${resumenMes.cantidadCC} encomiendas`} />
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
                 <p className="text-sm text-gray-500 mt-3">
                    Si no se seleccionan fechas, se exportará el resumen del último mes completo.
                </p>
            </section>
            
            <UserManagementSection />

        </div>
    );
};

export default EstadisticasPage;