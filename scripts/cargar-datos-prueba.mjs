// Carga encomiendas de prueba en el emulador de Firestore (nunca en la base real).
// Uso: con "npm run emuladores" abierto, correr "npm run emuladores:cargar".
// Los datos quedan guardados en ./emulator-data al cerrar los emuladores.
const PROJECT = 'norte-d2b48';
const HOST = process.env.EMULATOR_HOST || '127.0.0.1';
const BASE = `http://${HOST}:8080/v1/projects/${PROJECT}/databases/(default)/documents`;
// "owner" es el permiso de administrador que acepta solo el emulador.
const headers = { 'Content-Type': 'application/json', Authorization: 'Bearer owner' };

const toValue = value => {
  if (value === null || value === undefined) return { nullValue: null };
  if (value instanceof Date) return { timestampValue: value.toISOString() };
  if (typeof value === 'number') return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'object') return { mapValue: { fields: toFields(value) } };
  return { stringValue: String(value) };
};
const toFields = obj => Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined).map(([k, v]) => [k, toValue(v)]));

const put = async (path, data) => {
  const response = await fetch(`${BASE}/${path}`, { method: 'PATCH', headers, body: JSON.stringify({ fields: toFields(data) }) });
  if (!response.ok) throw new Error(`${path}: ${response.status} ${await response.text()}`);
};

try {
  await fetch(`http://${HOST}:8080/`);
} catch {
  console.error('No encuentro el emulador de Firestore. Abrí otra terminal con "npm run emuladores" y volvé a probar.');
  process.exit(1);
}

const nombres = ['Laura Gómez', 'Martín Díaz', 'Hospital Catriel', 'Ferretería El Tornillo', 'Sofía Pereyra', 'Juan Ruiz', 'Farmacia Centro', 'Lucía Fernández', 'Carlos Medina', 'Escuela N° 12'];
const calles = ['San Martín 123', 'Belgrano 456', 'Av. Roca 789', 'Mitre 22', 'Rivadavia 1500', 'Moreno 87'];
const contenidos = ['Documentación', 'Repuestos', 'Medicamentos', 'Ropa', 'Electrónica', 'Caja chica'];
const usuarios = ['Empleado Uno', 'Empleado Dos'];
const pick = (list, i) => list[i % list.length];
// Firma de prueba: un PNG de 1x1, para no inflar los datos.
const firma = (aclaracion, fecha) => ({
  dataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  aclaracion,
  fecha: fecha.toISOString(),
});

const ahora = new Date();
const TOTAL = 90;
for (let i = 0; i < TOTAL; i++) {
  const numero = i + 1;
  // Las más nuevas quedan en camino o en entrega; el resto, entregadas a lo largo de los últimos 3 meses.
  const creada = new Date(ahora.getTime() - (TOTAL - i) * 24 * 60 * 60 * 1000);
  const estado = i >= TOTAL - 8 ? 'En Camino' : i >= TOTAL - 14 ? 'En Entrega' : 'Entregado';
  const entregada = estado === 'Entregado' ? new Date(creada.getTime() + 26 * 60 * 60 * 1000) : undefined;
  await put(`encomiendas/prueba-${numero}`, {
    fechaCreacion: creada,
    numeroComprobante: numero,
    destinatario: pick(nombres, i),
    domicilio: pick(calles, i),
    destinatarioTelefono: `299 15${String(400000 + i * 137).slice(0, 6)}`,
    cantidad: (i % 3) + 1,
    contrareembolso: i % 5 === 0 ? 15000 : 0,
    remitente: pick(nombres, i + 4),
    remitenteDomicilio: pick(calles, i + 2),
    remitenteTelefono: '299 4567890',
    diceContener: pick(contenidos, i),
    valorDeclarado: 10000 + (i % 7) * 2500,
    observaciones: i % 4 === 0 ? 'Frágil' : '',
    pagoEn: i % 2 ? 'Destino' : 'Origen',
    abonoEn: pick(['Efectivo', 'Transferencia', 'Cuenta Corriente'], i),
    precio: 4000 + (i % 6) * 1500,
    estado,
    recibioUsuario: pick(usuarios, i),
    entregoUsuario: entregada ? pick(usuarios, i + 1) : undefined,
    fechaEntrega: entregada,
    firmaRecibo: firma(pick(nombres, i + 4), creada),
    firmaEntrega: entregada ? firma(pick(nombres, i), entregada) : undefined,
  });
}
console.log(`Listo: ${TOTAL} encomiendas de prueba (8 en camino, 6 en entrega, el resto entregadas).`);
console.log('Entrá con "Continuar con Google": el emulador muestra cuentas de prueba, no pide tu clave real.');
