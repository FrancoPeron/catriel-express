import { Encomienda } from '../types';

// html2canvas and jspdf are loaded from CDN
declare const html2canvas: any;
declare const jspdf: any;

export const generatePdfFromHtml = async (elementId: string, fileName: string): Promise<void> => {
    const input = document.getElementById(elementId);
    if (!input) {
        console.error(`Element with id "${elementId}" not found.`);
        alert('No se pudo generar el PDF. El elemento de la plantilla no fue encontrado.');
        return;
    }

    try {
        const canvas = await html2canvas(input, {
            scale: 2, // Higher scale for better quality
            useCORS: true,
            logging: false,
            width: input.scrollWidth,
            height: input.scrollHeight,
        });
        
        const imgData = canvas.toDataURL('image/png');
        
        // A4 dimensions in mm: 210 x 297
        const pdf = new jspdf.jsPDF({
            orientation: 'portrait',
            unit: 'mm',
            format: 'a4'
        });

        const pdfWidth = pdf.internal.pageSize.getWidth();
        const pdfHeight = pdf.internal.pageSize.getHeight();

        pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
        pdf.save(fileName);

    } catch (error) {
        console.error("Error generating PDF from HTML:", error);
        alert("No se pudo generar el PDF. Revise la consola para más detalles.");
    }
};