
import { Encomienda } from '../types';
// pdf-lib is loaded from CDN, so we access it via the global window object.
declare const PDFLib: any;

export const generateEncomiendaPDF = async (encomienda: Encomienda) => {
  const { PDFDocument, rgb, StandardFonts } = PDFLib;

  try {
    const pdfDoc = await PDFDocument.create();
    const page = pdfDoc.addPage();
    const { width, height } = page.getSize();
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

    let y = height - 50;

    const drawText = (text: string, x: number, yPos: number, options: { font?: any, size?: number, color?: any } = {}) => {
        page.drawText(text, {
            x,
            y: yPos,
            font: options.font || font,
            size: options.size || 11,
            color: options.color || rgb(0, 0, 0),
        });
        return (options.size || 11) + 5; // Return line height
    };
    
    // Header
    y -= drawText(`Comprobante de Encomienda N°: ${encomienda.numeroComprobante}`, 50, y, { font: boldFont, size: 20 });
    y -= 20;

    // Details
    const fecha = encomienda.fechaCreacion.toDate().toLocaleString('es-AR');
    drawText(`Fecha: ${fecha}`, 50, y);
    y -= drawText(`Estado: ${encomienda.estado}`, 350, y);
    y -= 20;
    
    // Sender and Receiver
    drawText('Remitente', 50, y, { font: boldFont, size: 14 });
    drawText('Destinatario', 350, y, { font: boldFont, size: 14 });
    y -= 20;

    drawText(encomienda.remitente, 50, y);
    drawText(encomienda.destinatario, 350, y);
    y -= 15;
    drawText(encomienda.remitenteDomicilio, 50, y);
    y -= drawText(encomienda.domicilio, 350, y);
    y -= 30;

    // Content
    drawText('Detalles del Envío:', 50, y, { font: boldFont, size: 14 });
    y -= 20;
    drawText(`Dice Contener: ${encomienda.diceContener}`, 50, y);
    y -= 15;
    drawText(`Cantidad de Bultos: ${encomienda.cantidad}`, 50, y);
    y -= 15;
    drawText(`Observaciones: ${encomienda.observaciones || 'N/A'}`, 50, y, {size: 10});
    y -= 40;
    
    // Payment
    drawText('Detalles del Pago:', 50, y, { font: boldFont, size: 14 });
    y -= 20;
    drawText(`Pago en: ${encomienda.pagoEn}`, 50, y);
    drawText(`Abono en: ${encomienda.abonoEn}`, 200, y);
    y -= 20;

    drawText(`Valor Declarado: $${encomienda.valorDeclarado.toLocaleString('es-AR')}`, 50, y);
    y -= 15;
    drawText(`Contrareembolso: $${encomienda.contrareembolso.toLocaleString('es-AR')}`, 50, y);
    y -= 15;
    y -= drawText(`Precio: $${encomienda.precio.toLocaleString('es-AR')}`, 50, y, { font: boldFont, size: 14 });
    y -= 30;

    // Signatures
    const addSignature = async (firma: any, title: string, x: number, yPos: number) => {
        if (!firma) return yPos;
        drawText(title, x, yPos, { font: boldFont, size: 14 });
        yPos -= 120;
        try {
            const pngImage = await pdfDoc.embedPng(firma.dataUrl);
            const pngDims = pngImage.scale(0.25);
            page.drawImage(pngImage, { x, y: yPos, width: pngDims.width, height: pngDims.height });
            drawText(`Firma: ${firma.aclaracion}`, x, yPos - 15);
            const firmaFecha = new Date(firma.fecha).toLocaleString('es-AR');
            drawText(`Fecha: ${firmaFecha}`, x, yPos - 30);
        } catch(e) {
            console.error("Failed to embed signature image:", e);
             drawText(`(Error al cargar firma)`, x, yPos + 50);
        }
        return yPos;
    };

    let firmaY = y > 200 ? y : 200; // Ensure there's enough space for signatures
    await addSignature(encomienda.firmaEntrega, 'Firma Entrega', 50, firmaY);
    await addSignature(encomienda.firmaRecibo, 'Firma Recibo', 350, firmaY);


    // Save and download
    const pdfBytes = await pdfDoc.save();
    const blob = new Blob([pdfBytes], { type: 'application/pdf' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `comprobante_${encomienda.numeroComprobante}_${encomienda.destinatario.replace(/\s/g, '_')}.pdf`;
    link.click();
    URL.revokeObjectURL(link.href);

  } catch (error) {
    console.error("Error generating PDF:", error);
    alert('Hubo un error al generar el PDF.');
  }
};
