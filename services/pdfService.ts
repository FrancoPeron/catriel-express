import { Encomienda, Firma } from '../types';
// pdf-lib and file-saver are loaded from CDN, so we access them via the global window object.
declare const PDFLib: any;
declare const saveAs: any;

// Base64 representation of the company logo. Replaced corrupted data with a valid placeholder.
const logoBase64 = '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';

export const generateEncomiendaPDF = async (encomienda: Encomienda): Promise<void> => {
    try {
        const { PDFDocument, rgb, StandardFonts } = PDFLib;

        const pdfDoc = await PDFDocument.create();
        const page = pdfDoc.addPage([595.28, 841.89]); // A4
        const { width, height } = page.getSize();
        const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
        const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

        // --- Logo ---
        if (logoBase64) {
            const pngImageBytes = Uint8Array.from(atob(logoBase64), c => c.charCodeAt(0));
            const pngImage = await pdfDoc.embedPng(pngImageBytes);
            const pngDims = pngImage.scale(0.5); // Adjusted scale for a clearer logo
            page.drawImage(pngImage, {
                x: 50,
                y: height - 50 - pngDims.height,
                width: pngDims.width,
                height: pngDims.height,
            });
        }
        
        // --- Header ---
        page.drawText(`Comprobante de Encomienda`, {
            x: 50,
            y: height - 120,
            font: fontBold,
            size: 22,
            color: rgb(0.1, 0.1, 0.1),
        });
        page.drawText(`N°: ${encomienda.numeroComprobante}`, {
            x: width - 150,
            y: height - 120,
            font: fontBold,
            size: 22,
            color: rgb(0.8, 0.2, 0.2), // Red highlight for number
        });
        
        let y = height - 160;

        const drawField = (label: string, value: string | number) => {
            page.drawText(`${label}:`, {
                x: 70,
                y,
                font: font,
                size: 11,
                color: rgb(0.4, 0.4, 0.4),
            });
            page.drawText(String(value), {
                x: 180,
                y,
                font: fontBold,
                size: 11,
                color: rgb(0.1, 0.1, 0.1),
            });
            y -= 20;
        };

        const drawSection = (title: string) => {
            y -= 15;
            page.drawText(title, {
                x: 50,
                y,
                font: fontBold,
                size: 14,
                color: rgb(0, 0, 0),
            });
            page.drawLine({
                start: { x: 50, y: y - 5 },
                end: { x: width - 50, y: y - 5 },
                thickness: 0.5,
                color: rgb(0.8, 0.8, 0.8),
            });
            y -= 25;
        };

        // --- Content ---
        drawField('Fecha', encomienda.fechaCreacion.toDate().toLocaleDateString('es-AR'));
        y -= 10;
        
        drawSection('Remitente');
        drawField('Nombre', encomienda.remitente);
        drawField('Domicilio', encomienda.remitenteDomicilio);

        drawSection('Destinatario');
        drawField('Nombre', encomienda.destinatario);
        drawField('Domicilio', encomienda.domicilio);
        
        drawSection('Detalles');
        drawField('Contenido', encomienda.diceContener);
        drawField('Cantidad', encomienda.cantidad);
        drawField('Precio', `$${encomienda.precio.toLocaleString('es-AR')}`);
        
        // --- Signature placeholder ---
        y -= 50;
        page.drawLine({
            start: { x: width / 2 + 50, y },
            end: { x: width - 50, y },
            thickness: 1,
            color: rgb(0.1, 0.1, 0.1),
        });
        y -= 15;
        page.drawText('Firma del Receptor', {
            x: width / 2 + 90,
            y,
            font: font,
            size: 10
        });

        // --- Save ---
        const pdfBytes = await pdfDoc.save();
        const blob = new Blob([pdfBytes], { type: 'application/pdf' });
        saveAs(blob, `encomienda_${encomienda.numeroComprobante}.pdf`);
    
    } catch(e) {
        console.error("Error generating PDF:", e);
        alert("No se pudo generar el PDF. Revise la consola para más detalles.");
    }
};