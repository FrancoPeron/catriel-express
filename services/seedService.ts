import { db } from '../firebase';
import { Encomienda, EstadoEnvio, PagoEn, AbonoEn } from '../types';
import firebase from 'firebase/compat/app';

const names = ['Juan Pérez', 'María García', 'Carlos Rodríguez', 'Ana Martínez', 'Luis Hernández', 'Laura Gómez', 'José López', 'Sofía González', 'Miguel Sánchez', 'Elena Ramírez', 'Diego Fernández', 'Lucía Moreno'];
const addresses = ['Av. Siempre Viva 742', 'Calle Falsa 123', 'Rivadavia 500', 'Corrientes 800', '9 de Julio 100', 'Belgrano 250', 'San Martín 330', 'Pueyrredón 990', 'Av. del Libertador 1500', 'Sarmiento 450'];
const contents = ['Caja con repuestos', 'Documentos importantes', 'Ropa variada', 'Electrónicos', 'Herramientas', 'Juguetes', 'Libros', 'Artículos de cocina'];
const users = ['Franco Peron', 'Usuario Empleado'];
const statuses = [EstadoEnvio.EnCamino, EstadoEnvio.EnEntrega, EstadoEnvio.Entregado];

const getRandom = (arr: any[]) => arr[Math.floor(Math.random() * arr.length)];
const getRandomInt = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
const getRandomDate = (start: Date, end: Date) => new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));

export const seedDatabase = async () => {
    const metaRef = db.collection('_meta').doc('seeding');
    const doc = await metaRef.get();

    if (doc.exists && doc.data()?.isSeeded) {
        // console.log("Database has already been seeded.");
        return;
    }

    console.log("Seeding database with initial data...");

    const batch = db.batch();
    const encomiendasCollection = db.collection('encomiendas');

    const lastEncomiendaSnapshot = await encomiendasCollection.orderBy('numeroComprobante', 'desc').limit(1).get();
    let startNumeroComprobante = 1;
    if (!lastEncomiendaSnapshot.empty) {
        startNumeroComprobante = (lastEncomiendaSnapshot.docs[0].data().numeroComprobante || 0) + 1;
    }
    
    const totalToSeed = 12;
    for (let i = 0; i < totalToSeed; i++) {
        const remitente = getRandom(names);
        let destinatario = getRandom(names);
        while (remitente === destinatario) {
            destinatario = getRandom(names);
        }

        const status = statuses[i % statuses.length]; // Distribute statuses somewhat evenly
        const pagoEn = getRandom([PagoEn.Origen, PagoEn.Destino]);
        const abonoEn = pagoEn === PagoEn.Destino ? AbonoEn.Efectivo : getRandom(Object.values(AbonoEn));

        const encomienda: Omit<Encomienda, 'id'> = {
            numeroComprobante: startNumeroComprobante + i,
            fechaCreacion: firebase.firestore.Timestamp.fromDate(getRandomDate(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), new Date())),
            remitente: remitente,
            remitenteDomicilio: getRandom(addresses),
            remitenteTelefono: `299-${getRandomInt(4000000, 6999999)}`,
            destinatario: destinatario,
            domicilio: getRandom(addresses),
            destinatarioTelefono: `299-${getRandomInt(4000000, 6999999)}`,
            diceContener: getRandom(contents),
            cantidad: getRandomInt(1, 5),
            valorDeclarado: getRandom([0, 5000, 10000, 15000, 20000]),
            contrareembolso: getRandom([0, 0, 0, 2500, 4000]),
            observaciones: getRandom(['Frágil', 'Entregar en horario comercial', 'Llamar antes de llegar', '']),
            pagoEn: pagoEn,
            abonoEn: abonoEn,
            precio: getRandomInt(3000, 15000),
            estado: status,
            recibioUsuario: getRandom(users),
            entregoUsuario: status === EstadoEnvio.Entregado ? getRandom(users) : undefined,
            // Firms will be empty for seeded data
        };

        const newDocRef = encomiendasCollection.doc();
        batch.set(newDocRef, encomienda);
    }

    batch.set(metaRef, { isSeeded: true, seededAt: firebase.firestore.FieldValue.serverTimestamp() });

    try {
        await batch.commit();
        console.log("Database seeded successfully!");
    } catch (error) {
        console.error("Error seeding database:", error);
    }
};
