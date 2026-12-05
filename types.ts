
import type { Timestamp } from 'firebase/firestore';

export enum EstadoEnvio {
  EnCamino = 'En Camino',
  EnEntrega = 'En Entrega',
  Entregado = 'Entregado',
  Sincronizando = 'Sincronizando',
}

export enum PagoEn {
    Origen = 'Origen',
    Destino = 'Destino',
}

export enum AbonoEn {
    Efectivo = 'Efectivo',
    Transferencia = 'Transferencia',
    CuentaCorriente = 'Cuenta Corriente',
}


export interface Firma {
    dataUrl: string;
    aclaracion: string;
    fecha: string; // ISO string
}

export interface Encomienda {
  id?: string;
  fechaCreacion: Timestamp;
  numeroComprobante: number;

  // Destinatario
  destinatario: string;
  domicilio: string;
  destinatarioTelefono?: string;
  cantidad: number;
  contrareembolso: number;

  // Remitente
  remitente: string;
  remitenteDomicilio: string;
  remitenteTelefono?: string;
  diceContener: string;
  valorDeclarado: number;

  // Detalles
  observaciones: string;
  
  // Pago
  pagoEn: PagoEn;
  abonoEn: AbonoEn;
  precio: number;

  // Tracking
  estado: EstadoEnvio;
  recibioUsuario: string; // User who created it
  entregoUsuario?: string; // User who delivered it

  // Firmas
  firmaEntrega?: Firma;
  firmaRecibo?: Firma;

  // For offline functionality
  isOffline?: boolean;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  role: 'Admin' | 'Empleado';
  isBlocked?: boolean;
  isDeleted?: boolean;
}