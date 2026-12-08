// Comprobante en PDF: se completa la plantilla public/Comprobante.pdf con los datos y las firmas de la encomienda.
// En el teléfono se guarda y se comparte; en la web se descarga.
import { Asset } from 'expo-asset';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import { Platform } from 'react-native';
import { Encomienda } from '../types';
import { getFirmaImage } from './encomiendaService';

const formatCurrency = (amount: number | undefined | null) =>
  (typeof amount === 'number' ? amount : 0).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const decodeBase64 = (value: string) => Uint8Array.from(atob(value), char => char.charCodeAt(0));

const loadTemplate = async (): Promise<Uint8Array> => {
  const template = Asset.fromModule(require('../public/Comprobante.pdf'));
  await template.downloadAsync();

  if (Platform.OS === 'web') {
    const response = await fetch(template.uri);
    if (!response.ok) throw new Error(`No se pudo cargar la plantilla PDF (${response.status}).`);
    return new Uint8Array(await response.arrayBuffer());
  }

  if (!template.localUri) throw new Error('No se pudo cargar la plantilla PDF del comprobante.');
  const base64 = await FileSystem.readAsStringAsync(template.localUri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  return decodeBase64(base64);
};

export interface ComprobantePdf {
  base64: string;
  fileName: string;
}

// Arma el PDF del comprobante sobre la plantilla. Se usa tanto para verlo dentro de la app como para descargarlo.
export const buildComprobantePdf = async (encomienda: Encomienda): Promise<ComprobantePdf> => {
  const pdfDoc = await PDFDocument.load(await loadTemplate());
  const page = pdfDoc.getPages()[0];
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const coordinates: Record<string, { x: number; y: number }> = {
    numeroComprobante: { x: 222, y: 660 },
    fechaCreacion: { x: 383, y: 658.5 },
    pagoEn: { x: 123, y: 361 },
    abonoEn: { x: 312, y: 361 },
    precio: { x: 481, y: 361 },
    remitente: { x: 137, y: 572 },
    destinatario: { x: 393, y: 572 },
    remitenteDomicilio: { x: 142, y: 531 },
    domicilio: { x: 408, y: 531 },
    diceContener: { x: 160, y: 490 },
    cantidad: { x: 400, y: 490 },
    valorDeclarado: { x: 179, y: 449 },
    contrareembolso: { x: 459, y: 449 },
  };

  for (const [key, position] of Object.entries(coordinates)) {
    const value = encomienda[key as keyof Encomienda];
    if (value === undefined || value === null) continue;
    const text = key === 'fechaCreacion'
      ? encomienda.fechaCreacion.toDate().toLocaleDateString('es-AR')
      : ['precio', 'valorDeclarado', 'contrareembolso'].includes(key)
        ? formatCurrency(value as number)
        : String(value);
    page.drawText(text, { ...position, size: 11, color: rgb(0, 0, 0) });
  }

  // x: borde izquierdo del espacio de la firma; aclaracionX: centro de la palabra "Aclaración" en la plantilla.
  const drawSignature = async (signature: Encomienda['firmaEntrega'], x: number, aclaracionX: number, tipo: 'entrega' | 'recibo') => {
    if (!signature) return;
    let dataUrl: string | null;
    try {
      dataUrl = await getFirmaImage(encomienda.id, tipo, signature);
    } catch (error) {
      throw new Error('No se pudo cargar la firma del comprobante. Verificá tu conexión e intentá nuevamente.', { cause: error });
    }
    if (!dataUrl) return;
    const image = await pdfDoc.embedPng(decodeBase64(dataUrl.split(',')[1]));
    // Se ajusta dentro del espacio de 170×85 sin deformarla, centrada horizontalmente.
    const scale = Math.min(170 / image.width, 85 / image.height);
    const width = image.width * scale;
    const height = image.height * scale;
    page.drawImage(image, { x: x + (170 - width) / 2, y: 117, width, height });
    // La aclaración va centrada justo arriba de la palabra "Aclaración", achicando la letra si el nombre es largo.
    const aclaracion = (signature.aclaracion || '').trim();
    if (!aclaracion) return;
    const size = Math.max(7, Math.min(10, (10 * 120) / font.widthOfTextAtSize(aclaracion, 10)));
    const textWidth = font.widthOfTextAtSize(aclaracion, size);
    page.drawText(aclaracion, { x: aclaracionX - textWidth / 2, y: 96, size, font, color: rgb(0, 0, 0) });
  };

  await drawSignature(encomienda.firmaEntrega, 40, 236, 'entrega');
  await drawSignature(encomienda.firmaRecibo, 315, 519, 'recibo');

  const base64 = await pdfDoc.saveAsBase64();
  const safeName = (encomienda.destinatario || 'Destinatario').replace(/[^A-Za-z0-9-]+/g, '_').slice(0, 60);
  return { base64, fileName: `ID_${encomienda.numeroComprobante}_${safeName}_CatrielExpress.pdf` };
};

// Descarga el PDF (web) o abre el menú del teléfono para guardarlo o compartirlo.
export const saveComprobantePdf = async ({ base64, fileName }: ComprobantePdf): Promise<void> => {
  if (Platform.OS === 'web') {
    const blob = new Blob([decodeBase64(base64)], { type: 'application/pdf' });
    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = fileName;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
    return;
  }

  const uri = `${FileSystem.cacheDirectory}${fileName}`;
  await FileSystem.writeAsStringAsync(uri, base64, { encoding: FileSystem.EncodingType.Base64 });

  if (!await Sharing.isAvailableAsync()) {
    throw new Error('La opción para compartir archivos no está disponible en este dispositivo.');
  }
  await Sharing.shareAsync(uri, {
    mimeType: 'application/pdf',
    dialogTitle: 'Compartir comprobante',
    UTI: 'com.adobe.pdf',
  });
};

export const generatePdfFromTemplate = async (encomienda: Encomienda): Promise<void> =>
  saveComprobantePdf(await buildComprobantePdf(encomienda));
