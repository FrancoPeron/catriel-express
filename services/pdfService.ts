import { Encomienda } from '../types';

// pdf-lib is loaded from a CDN script in index.html. The global variable is PDFLib.
declare const PDFLib: any;

const formatCurrency = (amount: number | undefined | null) => {
    if (typeof amount !== 'number') {
        return '0,00';
    }
    return amount.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export const generatePdfFromTemplate = async (encomienda: Encomienda): Promise<void> => {
    try {
        const { PDFDocument, rgb } = PDFLib;

        const templateUrl = '/Comprobante.pdf';
        const response = await fetch(templateUrl);
        if (!response.ok) {
            throw new Error(`Error al cargar la plantilla PDF: ${response.status} ${response.statusText}. Verifique que el archivo exista en la ruta correcta: ${templateUrl}`);
        }
        const existingPdfBytes = await response.arrayBuffer();


        const pdfDoc = await PDFDocument.load(existingPdfBytes);
        const page = pdfDoc.getPages()[0];
        
        const posData = {
          // Final adjustments
          numeroComprobante: { x: 222, y: 662 }, // 6px right, 3px up
          fechaCreacion: { x: 383, y: 659.5 }, // 8px left, 3px up
          
          // Row moved down 8px from a previous state
          pagoEn: { x: 123, y: 362 },
          abonoEn: { x: 312, y: 362 },
          precio: { x: 481, y: 362 },

          // Unchanged fields
          remitente: { x: 137, y: 573 },
          destinatario: { x: 393, y: 573 },
          remitenteDomicilio: { x: 142, y: 532 },
          domicilio: { x: 408, y: 532 },
          diceContener: { x: 160, y: 491 },
          cantidad: { x: 400, y: 491 },
          valorDeclarado: { x: 179, y: 450 },
          contrareembolso: { x: 459, y: 450 },
        };

        for (const [key, pos] of Object.entries(posData)) {
            const value = (encomienda as any)[key];
            if (value !== undefined && value !== null) {
                let text = '';
                
                if (key === 'fechaCreacion' && value?.toDate) {
                    text = value.toDate().toLocaleDateString('es-AR');
                } else if (['precio', 'valorDeclarado', 'contrareembolso'].includes(key)) {
                    text = formatCurrency(value); // Removed '$' prefix
                } else {
                    text = String(value);
                }

                page.drawText(text, {
                  x: pos.x,
                  y: pos.y,
                  size: 11,
                  color: rgb(0, 0, 0),
                });
            }
        }
        
        // Handle signatures
        const ySignatureOffset = -20;
        // Left side: Sender's signature (firmaEntrega) - Made larger and moved right
        if (encomienda.firmaEntrega) {
            const { dataUrl, aclaracion } = encomienda.firmaEntrega;
            const pngImageBytes = Uint8Array.from(atob(dataUrl.split(",")[1]), c => c.charCodeAt(0));
            const pngImage = await pdfDoc.embedPng(pngImageBytes);
            page.drawImage(pngImage, { x: 70, y: 138 + ySignatureOffset, width: 170, height: 85 });
            page.drawText(aclaracion, { x: 230, y: 138 + ySignatureOffset, size: 11, color: rgb(0, 0, 0) });
        }

        // Right side: Receiver's signature (firmaRecibo) - Made larger and moved right
        if (encomienda.firmaRecibo) {
            const { dataUrl, aclaracion } = encomienda.firmaRecibo;
            const pngImageBytes = Uint8Array.from(atob(dataUrl.split(",")[1]), c => c.charCodeAt(0));
            const pngImage = await pdfDoc.embedPng(pngImageBytes);
            page.drawImage(pngImage, { x: 345, y: 138 + ySignatureOffset, width: 170, height: 85 });
            page.drawText(aclaracion, { x: 505, y: 138 + ySignatureOffset, size: 11, color: rgb(0, 0, 0) });
        }

        const pdfBytes = await pdfDoc.save();
        const blob = new Blob([pdfBytes], { type: "application/pdf" });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = `Comprobante_${encomienda.numeroComprobante}.pdf`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(link.href);

    } catch (error) {
        console.error("Error al generar el PDF desde la plantilla:", error);
        alert("No se pudo generar el comprobante. Revise la consola del navegador (F12) para más detalles sobre el error.");
    }
};