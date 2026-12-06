import AsyncStorage from '@react-native-async-storage/async-storage';

// Android guarda AsyncStorage en SQLite y no puede leer una fila de más de ~2 MB
// ("Row too big to fit into CursorWindow"). Como la caché de encomiendas incluye
// las firmas en base64, los valores grandes se guardan partidos en varias filas.
const CHUNK_SIZE = 500_000;
const countKey = (key: string) => `${key}::chunks`;
const chunkKey = (key: string, index: number) => `${key}::chunk::${index}`;

const readChunkCount = async (key: string): Promise<number> => {
  const stored = await AsyncStorage.getItem(countKey(key));
  const count = stored ? Number(stored) : 0;
  return Number.isInteger(count) && count > 0 ? count : 0;
};

const chunkKeys = (key: string, from: number, to: number) =>
  Array.from({ length: Math.max(0, to - from) }, (_, offset) => chunkKey(key, from + offset));

const isRowTooBig = (error: unknown) =>
  error instanceof Error && error.message.includes('CursorWindow');

const offlineStorage = {
  async getItem(key: string): Promise<string | null> {
    const count = await readChunkCount(key);
    if (count > 0) {
      const entries = await AsyncStorage.multiGet(chunkKeys(key, 0, count));
      if (entries.some(([, value]) => value === null)) return null;
      return entries.map(([, value]) => value).join('');
    }

    try {
      return await AsyncStorage.getItem(key);
    } catch (error) {
      if (!isRowTooBig(error)) throw error;
      // Fila antigua imposible de leer: se descarta para que la caché se vuelva a armar.
      console.warn(`Se descartó la caché offline "${key}" porque era demasiado grande para leerla.`);
      await AsyncStorage.removeItem(key);
      return null;
    }
  },

  async setItem(key: string, value: string): Promise<void> {
    const previousCount = await readChunkCount(key);
    const count = Math.max(1, Math.ceil(value.length / CHUNK_SIZE));
    const pairs: [string, string][] = chunkKeys(key, 0, count)
      .map((itemKey, index) => [itemKey, value.slice(index * CHUNK_SIZE, (index + 1) * CHUNK_SIZE)]);
    pairs.push([countKey(key), String(count)]);
    await AsyncStorage.multiSet(pairs);
    await AsyncStorage.multiRemove([key, ...chunkKeys(key, count, previousCount)]);
  },

  async removeItem(key: string): Promise<void> {
    const count = await readChunkCount(key);
    await AsyncStorage.multiRemove([key, countKey(key), ...chunkKeys(key, 0, count)]);
  },
};

export default offlineStorage;
