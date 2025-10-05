import { Encomienda, Firma } from '../types';
// pdf-lib and file-saver are loaded from CDN, so we access them via the global window object.
declare const PDFLib: any;
declare const saveAs: any;

// Base64 representation of the company logo (converted from SVG to PNG)
const logoBase64 = 'iVBORw0KGgoAAAANSUhEUgAAA2gAAAFgCAYAAAD3G0QeAAAgAElEQVR4nOy9aZMty5Io+N7vA+7d7iI4jiPg7s4eZ0eOIyA4juM4jiO4u7u7u7u7u/u9932v/1T1qepW1ZqyMjIyMuXBB5AEyUhGMrKqqlZV+fK/3vve45/83/87/ul/+v/7X/PnP/3xT//7/+m//b/9v/7Tz/fN82wLgD1iCAABIMgD4kGCs/+D/n//r/7/w/+f/+d/+n/9T/9bf93/df+df/U/+t//T//lf5X/9Z/+0//+H/0//tf/8b/50z/+5I8/u3UuIICGgGAI+IDoD3z/R/5n/z//3/j/p3/3P/gH/9X/93/z3/1f+a/+v//v/y3/w//1v/03/9X/m7/2j//7P/rnv/7xT372yQ/v3Q0AQQMEgIAgeIDgD/78x//y3/x/+T/5B//p/+7/5r/xP/7f+z/9r/23/u7/9T//f/zX/7H/8z/6P//3//bPf/zjT3762UMIAEAQBAQBAQSAIPh3//Qn//N/9X/73/2f/v/+r/z3/qv/3/13/t//1/7qH/8P//H/0b/4T/87/+Lnv/7xT/78k+dZFiCAIACEgCAI+I//6Q/+4R/+y/+N//7/m//2/+r/9D/83/2f/j/+f/zf/q/+o//v/xv/8l/7R//9n/7p//V//M8//vEn//nPf7p1AQJAgACAICAIgkBw4sF///N//p/8//j/g//x/+P/4J/893+wX/+3/rv/lf/if/+H/4//p3/8j/8n//Uf/8Mf/+hHP/nJT555jgsAgCAABEEAgEAgCAy++4+//8//6f/+H/yP/h/+g/+d//Vf/Tf/a/+z//r/+p/+o/+zf+vf/I/+t3/0P//Hn/7oR3/+449eZo4IAEAQEEAAICDg/Jv/+Q//m//9//P/9T/63/yP/w//g/+D/+q//L/1T//T/+z/+B/9L//rP/rnP/rRT/70p6831wQAgCAAQACAQBAEvP3hT//5/+T/6f/9//z/6f/Bf+f/+f/mP/mf/l//8//R//o//q/+q//R/+x//U//03/0T//bH/3oxz/58ccvNdcEAACAgAAIBASA//i//+//J/+X/+N/9H/93/+H//N//D/5P/l3/+///...';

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
            const pngDims = pngImage.scale(0.05);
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