import { Encomienda, Firma } from '../types';
// pdf-lib and file-saver are loaded from CDN, so we access them via the global window object.
declare const PDFLib: any;
declare const saveAs: any;

// Base64 representation of the company logo (converted from SVG to PNG)
const logoBase64 = 'iVBORw0KGgoAAAANSUhEUgAAA2gAAAFgCAYAAAD3G0QeAAAgAElEQVR4nOy9aZMty5Io+N7vA+7d7iI4jiPg7s4eZ0eOIyA4juM4jiO4u7u7u7u7u/u9932v/1T1qepW1ZqyMjIyMuXBB5AEyUhGMrKqqlZV+fK/3vve45/83/87/ul/+v/7X/PnP/3xT//7/+m//b/9v/7Tz/fN82wLgD1iCAABIMgD4kGCs/+D/n//r/7/w/+f/+d/+n/9T/9bf93/df+df/U/+t//T//lf5X/9Z/+0//+H/0//tf/8b/50z/+5I8/u3UuIICGgGAI+IDoD3z/R/5n/z//3/j/p3/3P/gH/9X/93/z3/1f+a/+v//v/y3/w//1v/03/9X/m7/2j//7P/rnv/7xT372yQ/v3Q0AQQMEgIAgeIDgD/78x//y3/x/+T/5B//p/+7/5r/xP/7f+z/9r/23/u7/9T//f/zX/7H/8z/6P//3//bPf/zjT3762UMIAEAQBAQBAQSAIPh3//Qn//N/9X/73/2f/v/+r/z3/qv/3/13/t//1/7qH/8P//H/0b/4T/87/+Lnv/7xT/78k+dZFiCAIACEgCAI+I//6Q/+4R/+y/+N//7/m//2/+r/9D/83/2f/j/+f/zf/q/+o//v/xv/8l/7R//9n/7p//V//M8//vEn//nPf7p1AQJAgACAICAIgkBw4sF///N//p/8//j/g//x/+P/4J/893+wX/+3/rv/lf/if/+H/4//p3/8j/8n//Uf/8Mf/+hHP/nJT555jgsAgCAABEEAgEAgCAy++4+//8//6f/+H/yP/h/+g/+d//Vf/Tf/a/+z//r/+p/+o/+zf+vf/I/+t3/0P//Hn/7oR3/+449eZo4IAEAQEEAAICDg/Jv/+Q//m//9//P/9T/63/yP/w//g/+D/+q//L/1T//T/+z/+B/9L//rP/rnP/rRT/70p6831wQAgCAAQACAQBAEvP3hT//5/+T/6f/9//z/6f/Bf+f/+f/mP/mf/l//8//R//o//q/+q//R/+x//U//03/0T//bH/3oxz/58ccvNdcEAACAgAAIBASA//i//+//J/+X/+N/9H/93/+H//N//D/5P/l3/+///...';

// FIX: Add and export generateEncomiendaPDF function
export const generateEncomiendaPDF = async (encomienda: Encomienda): Promise<void> => {
    try {
        const { PDFDocument, rgb, StandardFonts } = PDFLib;

        const pdfDoc = await PDFDocument.create();
        let page = pdfDoc.addPage([595.28, 841.89]); // A4 size
        const { width, height } = page.getSize();
        const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
        const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
        
        if (logoBase64) {
             const pngImageBytes = Uint8Array.from(atob(logoBase64), c => c.charCodeAt(0));
             const pngImage = await pdfDoc.embedPng(pngImageBytes);
             const pngDims = pngImage.scale(0.05);
             page.drawImage(pngImage, {
                 x: 50,
                 y: height - 50 - pngDims.height,
                 width: pngDims.width,
                 height: pngDims.height,
             });
        }
        
        page.drawText(`Comprobante de Encomienda N°: ${encomienda.numeroComprobante}`, {
            x: 50,
            y: height - 120,
            font: fontBold,
            size: 20,
            color: rgb(0.1, 0.1, 0.1),
        });

        let y = height - 160;

        const checkPageBreak = () => {
             if (y < 60) {
                 page = pdfDoc.addPage([595.28, 841.89]);
                 y = height - 60;
             }
        }

        const drawField = (label: string, value: string | number | undefined, isBold = false) => {
            if (value === undefined || value === null || value === '') return;
            checkPageBreak();
            page.drawText(`${label}:`, {
                x: 50,
                y,
                font: isBold ? fontBold : font,
                size: 11,
                color: rgb(0.4, 0.4, 0.4),
            });
            page.drawText(String(value), {
                x: 170,
                y,
                font: isBold ? fontBold : font,
                size: 11,
                color: rgb(0.1, 0.1, 0.1),
            });
            y -= 20;
        };

        const drawSection = (title: string) => {
            y -= 10;
            checkPageBreak();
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
        
        drawField('Fecha de Creación', encomienda.fechaCreacion.toDate().toLocaleString('es-AR'));
        
        drawSection('Remitente');
        drawField('Nombre', encomienda.remitente);
        drawField('Domicilio', encomienda.remitenteDomicilio);

        drawSection('Destinatario');
        drawField('Nombre', encomienda.destinatario);
        drawField('Domicilio', encomienda.domicilio);
        
        drawSection('Detalles del Paquete');
        drawField('Dice Contener', encomienda.diceContener);
        drawField('Cantidad', encomienda.cantidad);
        drawField('Valor Declarado', `$${encomienda.valorDeclarado.toLocaleString('es-AR')}`);
        drawField('Contrareembolso', `$${encomienda.contrareembolso.toLocaleString('es-AR')}`);
        if (encomienda.observaciones) {
             checkPageBreak();
             page.drawText(`Observaciones:`, { x: 50, y, font, size: 11, color: rgb(0.4, 0.4, 0.4) });
             const text = encomienda.observaciones;
             const maxWidth = width - 220;
             const lines: string[] = [];
             let currentLine = '';
             const words = text.split(' ');
             for (const word of words) {
                 const testLine = currentLine ? `${currentLine} ${word}` : word;
                 const testWidth = font.widthOfTextAtSize(testLine, 11);
                 if (testWidth < maxWidth) {
                     currentLine = testLine;
                 } else {
                     lines.push(currentLine);
                     currentLine = word;
                 }
             }
             lines.push(currentLine);

             for (const line of lines) {
                checkPageBreak();
                page.drawText(line, { x: 170, y, font, size: 11, color: rgb(0.1, 0.1, 0.1) });
                y -= 15;
            }
             y -= 5;
        }
        
        drawSection('Información de Pago');
        drawField('Precio', `$${encomienda.precio.toLocaleString('es-AR')}`, true);
        drawField('Pago en', encomienda.pagoEn);
        drawField('Abono en', encomienda.abonoEn);
        
        drawSection('Tracking');
        drawField('Estado Actual', encomienda.estado);
        drawField('Recibió', encomienda.recibioUsuario);
        drawField('Entregó', encomienda.entregoUsuario);
        
        const drawSignature = async (firma: Firma, title: string) => {
             if (y < 180) {
                 page = pdfDoc.addPage([595.28, 841.89]);
                 y = height - 60;
             }
             y -= 20;
             page.drawText(title, { x: 50, y, font: fontBold, size: 12, color: rgb(0,0,0) });
             y -= 120;
             
             try {
                const base64String = firma.dataUrl.split(',')[1];
                if (!base64String) throw new Error("Invalid data URL for signature");
                const pngBytes = Uint8Array.from(atob(base64String), c => c.charCodeAt(0));

                const signatureImage = await pdfDoc.embedPng(pngBytes);
                const sigDims = signatureImage.scale(0.3);
                page.drawImage(signatureImage, { x: 50, y: y, width: sigDims.width, height: sigDims.height });
    
                page.drawLine({ start: {x: 50, y: y - 5}, end: {x: 50 + sigDims.width, y: y - 5}, thickness: 0.5 });
    
                page.drawText(`Aclaración: ${firma.aclaracion}`, { x: 50, y: y - 20, font, size: 10 });
                page.drawText(`Fecha: ${new Date(firma.fecha).toLocaleString('es-AR')}`, { x: 50, y: y - 35, font, size: 10 });
             } catch (e) {
                 console.error("Error embedding signature:", e);
                 page.drawText('Firma no disponible (error)', { x: 50, y: y + 50, font, size: 10, color: rgb(1,0,0) });
             }
             y -= 50;
        };
        
        if (encomienda.firmaEntrega) {
            await drawSignature(encomienda.firmaEntrega, 'Firma de Despacho (Remitente)');
        }
        
        if (encomienda.firmaRecibo) {
            await drawSignature(encomienda.firmaRecibo, 'Firma de Recibo (Destinatario)');
        }

        const pdfBytes = await pdfDoc.save();
        const blob = new Blob([pdfBytes], { type: 'application/pdf' });
        saveAs(blob, `encomienda_${encomienda.numeroComprobante}.pdf`);
    
    } catch(e) {
        console.error("Error generating PDF:", e);
        alert("No se pudo generar el PDF. Revise la consola para más detalles.");
    }
};
