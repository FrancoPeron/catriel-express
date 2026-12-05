import { Asset } from 'expo-asset';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { PDFDocument, rgb } from 'pdf-lib';
import { Platform } from 'react-native';
import { Encomienda } from '../types';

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

export const generatePdfFromTemplate = async (encomienda: Encomienda): Promise<void> => {
  const pdfDoc = await PDFDocument.load(await loadTemplate());
  const page = pdfDoc.getPages()[0];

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

  const drawSignature = async (signature: Encomienda['firmaEntrega'], x: number) => {
    if (!signature) return;
    const image = await pdfDoc.embedPng(decodeBase64(signature.dataUrl.split(',')[1]));
    page.drawImage(image, { x, y: 117, width: 170, height: 85 });
    page.drawText(signature.aclaracion || '', { x: x + 155, y: 117, size: 9, color: rgb(0, 0, 0) });
  };

  await drawSignature(encomienda.firmaEntrega, 40);
  await drawSignature(encomienda.firmaRecibo, 315);

  const base64 = await pdfDoc.saveAsBase64();
  const safeName = (encomienda.destinatario || 'Destinatario').replace(/[^A-Za-z0-9-]+/g, '_').slice(0, 60);
  const fileName = `ID_${encomienda.numeroComprobante}_${safeName}_CatrielExpress.pdf`;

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
