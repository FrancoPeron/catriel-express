import type { Encomienda } from '../types';

// Búsqueda flexible de texto, la misma en el buscador principal y en el exportador:
// sin acentos ni mayúsculas, sin puntos ("S.A." = "sa"), los demás signos como espacio, espacios simples,
// y las palabras escritas en cualquier orden.

export const simplifyText = (value: unknown) => String(value ?? '')
  .normalize('NFD')
  .replace(/[̀-ͯ]/g, '')
  .toLocaleLowerCase('es-AR')
  .replace(/[.'´`]/g, '')
  .replace(/[^a-z0-9]+/g, ' ')
  .trim();

export const searchWords = (term: string) => simplifyText(term).split(' ').filter(Boolean);

/** Coincide si en alguno de los textos están todas las palabras (en cualquier orden). */
export const matchesWords = (texts: string[], words: string[]) =>
  !words.length || texts.some(text => words.every(word => text.includes(word)));

/** Textos en los que se busca una encomienda: cada parte con su domicilio (muchas se cargan como
 *  "HOSPITAL" con domicilio "CATRIEL"), las observaciones y el número. */
export const encomiendaSearchTexts = (item: Encomienda, withDetails = true) => [
  simplifyText(`${item.remitente ?? ''} ${item.remitenteDomicilio ?? ''}`),
  simplifyText(`${item.destinatario ?? ''} ${item.domicilio ?? ''}`),
  ...(withDetails ? [simplifyText(item.observaciones), String(item.numeroComprobante || '')] : []),
];
