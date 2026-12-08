// Tipos de datos que se guardan en Firestore (colecciones encomiendas y users).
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

/** Las formas de pago en el orden en que se muestran. */
export const ABONOS = [AbonoEn.Efectivo, AbonoEn.Transferencia, AbonoEn.CuentaCorriente];

export interface Firma {
  // Imagen de la firma. En las firmas nuevas va vacía: la imagen está aparte, en
  // encomiendas/{id}/firmas/{entrega|recibo}, para que las listas no bajen imágenes.
  dataUrl: string;
  aclaracion: string;
  fecha: string; // Fecha y hora en formato ISO
  separada?: boolean; // true = la imagen está guardada aparte
  // Solo en el dispositivo: la imagen está en el servidor, dentro de la encomienda, pero no se descargó
  // (listas rápidas y copia guardada). Una firma así nunca se vuelve a escribir.
  sinImagen?: boolean;
}

/** Un cambio hecho con "Editar": quién lo hizo, cuándo y qué datos cambió (valor anterior y nuevo). */
export interface Modificacion {
  usuario: string;
  fecha: string; // Fecha y hora en formato ISO
  cambios: { campo: string; antes: string; despues: string }[];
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

  // Seguimiento
  estado: EstadoEnvio;
  recibioUsuario: string; // Quién la cargó (nombre de la cuenta o, si no tiene, el mail)
  entregoUsuario?: string; // Quién la entregó
  fechaEntrega?: Timestamp; // Cuándo se entregó: ordena y agrupa la pestaña "Entregados"

  // Firmas
  firmaEntrega?: Firma;
  firmaRecibo?: Firma;

  // Cambios hechos con "Editar" (quién, cuándo y qué datos), del más viejo al más nuevo
  modificaciones?: Modificacion[];

  // Cargada sin conexión: todavía no está en el servidor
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