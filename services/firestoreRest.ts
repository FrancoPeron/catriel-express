import { Timestamp } from 'firebase/firestore';
import { app, auth } from '../firebase';
import { emulatorHost, EMULATOR_PORTS } from '../firebaseConfig';

// Consultas de una sola vez por la API HTTP de Firestore.
// En el teléfono el SDK usa "long polling" y la primera respuesta puede tardar muchos segundos;
// un pedido HTTP común responde enseguida. Cuesta las mismas lecturas y respeta las mismas reglas de seguridad.

type RestValue = {
  nullValue?: null;
  booleanValue?: boolean;
  integerValue?: string;
  doubleValue?: number;
  timestampValue?: string;
  stringValue?: string;
  bytesValue?: string;
  referenceValue?: string;
  geoPointValue?: { latitude: number; longitude: number };
  arrayValue?: { values?: RestValue[] };
  mapValue?: { fields?: Record<string, RestValue> };
};

export type RestFilter =
  | { field: string; op: 'EQUAL' | 'LESS_THAN' | 'LESS_THAN_OR_EQUAL' | 'GREATER_THAN' | 'GREATER_THAN_OR_EQUAL'; value: string | number | Timestamp };

export type RestQuery = {
  collection: string;
  where?: RestFilter[];
  orderBy?: { field: string; direction: 'ASCENDING' | 'DESCENDING' };
  limit?: number;
  // Solo estos campos (rutas con punto para subcampos). Sin esto vienen todos.
  select?: string[];
};

const fromRest = (value: RestValue): unknown => {
  if ('stringValue' in value) return value.stringValue;
  if ('integerValue' in value) return Number(value.integerValue);
  if ('doubleValue' in value) return value.doubleValue;
  if ('booleanValue' in value) return value.booleanValue;
  if ('timestampValue' in value && value.timestampValue) {
    const date = new Date(value.timestampValue);
    const nanos = Number((value.timestampValue.match(/\.(\d+)/)?.[1] ?? '0').padEnd(9, '0').slice(0, 9));
    return new Timestamp(Math.floor(date.getTime() / 1000), nanos);
  }
  if ('mapValue' in value) return fieldsToObject(value.mapValue?.fields);
  if ('arrayValue' in value) return (value.arrayValue?.values ?? []).map(fromRest);
  if ('referenceValue' in value) return value.referenceValue;
  if ('geoPointValue' in value) return value.geoPointValue;
  if ('bytesValue' in value) return value.bytesValue;
  return null;
};

const fieldsToObject = (fields: Record<string, RestValue> = {}) =>
  Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, fromRest(value)]));

const toRest = (value: string | number | Timestamp): RestValue => {
  if (value instanceof Timestamp) return { timestampValue: value.toDate().toISOString() };
  if (typeof value === 'number') return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  return { stringValue: value };
};

export const runRestQuery = async <T extends { id?: string }>(spec: RestQuery): Promise<T[]> => {
  const user = auth.currentUser;
  if (!user) throw new Error('rest-no-user');
  const token = await user.getIdToken();
  const filters = (spec.where ?? []).map(filter => ({
    fieldFilter: { field: { fieldPath: filter.field }, op: filter.op, value: toRest(filter.value) },
  }));
  const structuredQuery = {
    from: [{ collectionId: spec.collection }],
    ...(filters.length === 1 ? { where: filters[0] } : {}),
    ...(filters.length > 1 ? { where: { compositeFilter: { op: 'AND', filters } } } : {}),
    ...(spec.orderBy ? { orderBy: [{ field: { fieldPath: spec.orderBy.field }, direction: spec.orderBy.direction }] } : {}),
    ...(spec.limit ? { limit: spec.limit } : {}),
    ...(spec.select ? { select: { fields: spec.select.map(fieldPath => ({ fieldPath })) } } : {}),
  };
  const projectId = app.options.projectId;
  const response = await fetch(
    `${emulatorHost ? `http://${emulatorHost}:${EMULATOR_PORTS.firestore}` : 'https://firestore.googleapis.com'}/v1/projects/${projectId}/databases/(default)/documents:runQuery`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ structuredQuery }),
    },
  );
  if (!response.ok) throw new Error(`rest-${response.status}`);
  const rows = await response.json() as { document?: { name: string; fields?: Record<string, RestValue> } }[];
  return rows
    .filter(row => row.document)
    .map(row => ({ id: row.document!.name.split('/').pop(), ...fieldsToObject(row.document!.fields) }) as T);
};
