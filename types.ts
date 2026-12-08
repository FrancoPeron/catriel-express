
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
    // Imagen de la firma. En las firmas nuevas va vacía: la imagen está aparte, en
    // encomiendas/{id}/firmas/{entrega|recibo}, para que las listas no bajen imágenes.
    dataUrl: string;
    aclaracion: string;
    fecha: string; // ISO string
    separada?: boolean; // true = la imagen está guardada aparte
    // Solo en el dispositivo: la imagen está en el servidor, dentro de la encomienda, pero no se descargó
    // (listas rápidas y copia guardada). Una firma así nunca se vuelve a escribir.
    sinImagen?: boolean;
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
  fechaEntrega?: Timestamp; // Cuándo se entregó: ordena y agrupa la pestaña "Entregados"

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