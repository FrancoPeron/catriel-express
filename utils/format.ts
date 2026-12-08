// Formatos y fechas que usan varias pantallas (siempre en hora y formato de Argentina).

/** "$12.500" (sin decimales). */
export const money = (value: number | undefined) => `$${Math.round(value || 0).toLocaleString('es-AR')}`;

/** "2026-12-08": para nombres de archivo y para comparar días. */
export const dayKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

/** "2026-12": el mes, como se usa en Entregados y en los nombres de archivo. */
export const monthKey = (date: Date) => dayKey(date).slice(0, 7);

/** "8/12/2026". */
export const shortDate = (date: Date) => date.toLocaleDateString('es-AR');

export const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
export const endOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);
export const startOfMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth(), 1);
