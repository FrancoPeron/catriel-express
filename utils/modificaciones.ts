// Historial de cambios de una encomienda: cada vez que alguien la edita se guarda quién, cuándo y qué datos cambió
// (con el valor anterior y el nuevo). No cambia quién la cargó ni quién la entregó.
import { Encomienda, Modificacion } from '../types';
import { money } from './format';

/** Hasta cuántas modificaciones se guardan por encomienda (las más viejas se descartan). */
const MAX_MODIFICACIONES = 30;

type Campo = { key: keyof Encomienda; label: string; isMoney?: boolean };
const CAMPOS: Campo[] = [
  { key: 'remitente', label: 'Remitente' },
  { key: 'remitenteDomicilio', label: 'Domicilio del remitente' },
  { key: 'remitenteTelefono', label: 'Teléfono del remitente' },
  { key: 'destinatario', label: 'Destinatario' },
  { key: 'domicilio', label: 'Domicilio del destinatario' },
  { key: 'destinatarioTelefono', label: 'Teléfono del destinatario' },
  { key: 'diceContener', label: 'Dice contener' },
  { key: 'cantidad', label: 'Cantidad' },
  { key: 'observaciones', label: 'Observaciones' },
  { key: 'pagoEn', label: 'Pago en' },
  { key: 'abonoEn', label: 'Abono en' },
  { key: 'precio', label: 'Precio', isMoney: true },
  { key: 'contrareembolso', label: 'Contrareembolso', isMoney: true },
  { key: 'valorDeclarado', label: 'Valor declarado', isMoney: true },
  { key: 'estado', label: 'Estado' },
];

const show = (value: unknown, isMoney?: boolean) => {
  if (isMoney) return money(Number(value) || 0);
  const text = String(value ?? '').trim();
  return text || '(vacío)';
};

/**
 * Arma la lista de modificaciones con este cambio agregado al final.
 * Devuelve null si no cambió ningún dato (no se registra nada).
 */
export const withModificacion = (
  before: Encomienda,
  after: Partial<Encomienda>,
  usuario: string,
  firmaNueva = false,
): Modificacion[] | null => {
  const cambios = CAMPOS
    .filter(({ key }) => key in after)
    .map(({ key, label, isMoney }) => ({ campo: label, antes: show(before[key], isMoney), despues: show(after[key], isMoney) }))
    .filter(cambio => cambio.antes !== cambio.despues);
  if (firmaNueva) {
    cambios.push({ campo: 'Firma de quien entrega', antes: before.firmaEntrega ? 'Firmada' : 'Sin firma', despues: 'Firma nueva' });
  }
  if (!cambios.length) return null;
  return [...(before.modificaciones ?? []), { usuario, fecha: new Date().toISOString(), cambios }].slice(-MAX_MODIFICACIONES);
};

/** "8/12/2026 14:30". */
export const fechaModificacion = (modificacion: Modificacion) => {
  const date = new Date(modificacion.fecha);
  return Number.isNaN(date.getTime())
    ? ''
    : `${date.toLocaleDateString('es-AR')} ${date.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false })}`;
};
