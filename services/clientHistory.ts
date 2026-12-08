import AsyncStorage from '@react-native-async-storage/async-storage';
import { getClientesGuardados, getPreciosGuardados } from './encomiendaService';

// Historial de clientes (remitentes y destinatarios) guardado solo en el teléfono, por usuario.
// Se arma solo al guardar encomiendas y sirve para sugerir nombre, domicilio y teléfono sin pedir nada a Firebase.
// Además se suman los clientes de las encomiendas que el teléfono ya tiene guardadas (la copia local de los listados).

export interface ClienteGuardado {
  nombre: string;
  domicilio: string;
  telefono: string;
  usos: number;
  ultimoUso: number;
  /** Sacado de las encomiendas guardadas (no del historial propio). */
  deEncomiendas?: boolean;
}

const MAX_CLIENTES = 300;
const storageKey = (uid: string) => `clientHistory:v1:${uid}`;

// Sin tildes, mayúsculas ni espacios de más: "José  Pérez" y "jose perez" son el mismo cliente.
export const normalizar = (text: string) =>
  text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es-AR').replace(/\s+/g, ' ').trim();

let cache: { uid: string; clientes: ClienteGuardado[] } | null = null;

export const getClientes = async (uid: string): Promise<ClienteGuardado[]> => {
  if (cache?.uid === uid) return cache.clientes;
  let clientes: ClienteGuardado[] = [];
  try {
    const stored = await AsyncStorage.getItem(storageKey(uid));
    if (stored) clientes = JSON.parse(stored) as ClienteGuardado[];
  } catch (error) {
    console.warn('No se pudo leer el historial de clientes:', error);
  }
  cache = { uid, clientes };
  return clientes;
};

const persist = async (uid: string, clientes: ClienteGuardado[]) => {
  cache = { uid, clientes };
  try {
    await AsyncStorage.setItem(storageKey(uid), JSON.stringify(clientes));
  } catch (error) {
    console.warn('No se pudo guardar el historial de clientes:', error);
  }
};

/** Anota (o actualiza) los clientes de una encomienda recién guardada. */
export const recordarClientes = async (uid: string, nuevos: { nombre: string; domicilio?: string; telefono?: string }[]) => {
  const clientes = [...await getClientes(uid)];
  const now = Date.now();
  for (const nuevo of nuevos) {
    const nombre = nuevo.nombre.replace(/\s+/g, ' ').trim();
    if (!nombre) continue;
    const key = normalizar(nombre);
    const index = clientes.findIndex(cliente => normalizar(cliente.nombre) === key);
    const previo = index >= 0 ? clientes[index] : undefined;
    const actualizado: ClienteGuardado = {
      nombre,
      // Si esta vez quedó vacío, se conserva lo que ya se sabía.
      domicilio: nuevo.domicilio?.trim() || previo?.domicilio || '',
      telefono: nuevo.telefono?.trim() || previo?.telefono || '',
      usos: (previo?.usos || 0) + 1,
      ultimoUso: now,
    };
    if (index >= 0) clientes.splice(index, 1);
    clientes.unshift(actualizado);
  }
  await persist(uid, clientes.slice(0, MAX_CLIENTES));
  // Si alguno se había quitado de las sugerencias, al volver a usarlo vuelve a aparecer.
  const keys = new Set(nuevos.map(nuevo => normalizar(nuevo.nombre)));
  const ocultos = await getOcultos(uid);
  if (ocultos.some(key => keys.has(key))) await AsyncStorage.setItem(hiddenKey(uid), JSON.stringify(ocultos.filter(key => !keys.has(key)))).catch(() => undefined);
};

// Los que el usuario pidió quitar tampoco se sugieren desde las encomiendas guardadas.
const hiddenKey = (uid: string) => `clientHistory:ocultos:v1:${uid}`;
const getOcultos = async (uid: string): Promise<string[]> => {
  try {
    return JSON.parse((await AsyncStorage.getItem(hiddenKey(uid))) || '[]') as string[];
  } catch {
    return [];
  }
};

export const olvidarCliente = async (uid: string, nombre: string) => {
  const key = normalizar(nombre);
  await persist(uid, (await getClientes(uid)).filter(cliente => normalizar(cliente.nombre) !== key));
  const ocultos = await getOcultos(uid);
  if (!ocultos.includes(key)) await AsyncStorage.setItem(hiddenKey(uid), JSON.stringify([...ocultos, key])).catch(() => undefined);
};

/** Todo lo que se puede sugerir: el historial propio primero y después los clientes de las encomiendas guardadas. */
export const getSugerencias = async (uid: string): Promise<ClienteGuardado[]> => {
  const [propios, guardados, ocultos] = await Promise.all([getClientes(uid), getClientesGuardados(), getOcultos(uid)]);
  const byKey = new Map<string, ClienteGuardado>();
  for (const cliente of propios) byKey.set(normalizar(cliente.nombre), cliente);
  const hidden = new Set(ocultos);
  for (const cliente of guardados) {
    const key = normalizar(cliente.nombre);
    if (hidden.has(key)) continue;
    const previo = byKey.get(key);
    if (!previo) {
      byKey.set(key, { nombre: cliente.nombre.replace(/\s+/g, ' ').trim(), domicilio: cliente.domicilio, telefono: cliente.telefono, usos: 1, ultimoUso: cliente.fecha, deEncomiendas: true });
    } else if (previo.deEncomiendas) {
      // Mismo cliente en varias encomiendas: suma usos y se queda con los datos más recientes que tengan algo.
      const masNuevo = cliente.fecha > previo.ultimoUso;
      byKey.set(key, {
        ...previo,
        usos: previo.usos + 1,
        ultimoUso: Math.max(previo.ultimoUso, cliente.fecha),
        domicilio: (masNuevo && cliente.domicilio) || previo.domicilio || cliente.domicilio,
        telefono: (masNuevo && cliente.telefono) || previo.telefono || cliente.telefono,
      });
    }
  }
  return [...byKey.values()];
};

/** Sugerencias para lo escrito: primero los que empiezan igual, después los que lo contienen; los más usados primero. */
export const buscarClientes = (clientes: ClienteGuardado[], texto: string, limite = 5): ClienteGuardado[] => {
  const query = normalizar(texto);
  const digits = texto.replace(/\D/g, '');
  // Sin nada escrito: los últimos del historial propio.
  if (!query) return clientes.filter(cliente => !cliente.deEncomiendas).sort((a, b) => b.ultimoUso - a.ultimoUso).slice(0, limite);
  const score = (cliente: ClienteGuardado) => {
    const nombre = normalizar(cliente.nombre);
    if (nombre === query) return -1; // Ya está escrito completo: no hace falta sugerirlo.
    if (nombre.startsWith(query) || nombre.split(' ').some(word => word.startsWith(query))) return 3;
    if (nombre.includes(query)) return 2;
    if (digits.length >= 3 && cliente.telefono.replace(/\D/g, '').includes(digits)) return 1;
    return 0;
  };
  return clientes
    .map(cliente => ({ cliente, puntos: score(cliente) }))
    .filter(item => item.puntos > 0)
    .sort((a, b) => b.puntos - a.puntos
      || Number(!!a.cliente.deEncomiendas) - Number(!!b.cliente.deEncomiendas)
      || b.cliente.usos - a.cliente.usos || b.cliente.ultimoUso - a.cliente.ultimoUso)
    .slice(0, limite)
    .map(item => item.cliente);
};

// ---- Precios frecuentes ----
// Se cuentan los precios que carga el usuario (guardados en el teléfono) y los de las encomiendas guardadas.
// Los que carga el usuario pesan el doble: reflejan cómo trabaja él.

const priceKey = (uid: string) => `priceHistory:v1:${uid}`;

const getPreciosPropios = async (uid: string): Promise<Record<string, number>> => {
  try {
    return JSON.parse((await AsyncStorage.getItem(priceKey(uid))) || '{}') as Record<string, number>;
  } catch {
    return {};
  }
};

export const recordarPrecio = async (uid: string, precio: number) => {
  if (!(precio > 0)) return;
  const conteo = await getPreciosPropios(uid);
  conteo[String(precio)] = (conteo[String(precio)] || 0) + 1;
  // Se guardan los 50 más usados para que no crezca sin límite.
  const recortado = Object.fromEntries(Object.entries(conteo).sort((a, b) => b[1] - a[1]).slice(0, 50));
  await AsyncStorage.setItem(priceKey(uid), JSON.stringify(recortado)).catch(() => undefined);
};

export const getPreciosFrecuentes = async (uid: string, limite = 6): Promise<number[]> => {
  const [propios, guardados] = await Promise.all([getPreciosPropios(uid), getPreciosGuardados()]);
  const conteo = new Map<number, number>();
  for (const [precio, veces] of Object.entries(propios)) conteo.set(Number(precio), (conteo.get(Number(precio)) || 0) + veces * 2);
  for (const precio of guardados) conteo.set(precio, (conteo.get(precio) || 0) + 1);
  // Un precio que apareció una sola vez no es frecuente (suele ser un caso aislado o un error de carga).
  return [...conteo.entries()].filter(([, veces]) => veces >= 2).sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, limite).map(([precio]) => precio);
};
