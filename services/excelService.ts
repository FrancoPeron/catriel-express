// xlsx and file-saver are loaded from CDN, so we access them via the global window object.
declare const XLSX: any;
declare const saveAs: any;

export const exportToExcel = (data: any[], fileName: string): void => {
  try {
    if (!data || data.length === 0) {
        alert("No hay datos para exportar.");
        return;
    }
    
    const worksheet = XLSX.utils.json_to_sheet(data, { cellDates: true });

    // --- Styling ---

    const range = XLSX.utils.decode_range(worksheet['!ref'] || 'A1:A1');
    const headers = Object.keys(data[0]);

    // 1. Style Headers
    for (let C = range.s.c; C <= range.e.c; ++C) {
        const address = XLSX.utils.encode_cell({ r: 0, c: C });
        if (!worksheet[address]) continue;
        worksheet[address].s = {
            font: {
                bold: true,
                sz: 14,
                color: { rgb: "FFFFFFFF" }
            },
            fill: {
                fgColor: { rgb: "FF78350F" } // primary-900 from palette
            },
            alignment: {
                vertical: "center",
                horizontal: "center"
            }
        };
    }

    // 2. Format Price and Date Columns
    const priceColumns = ['Precio', 'Contrareembolso', 'Valor Declarado'];
    const priceColumnIndices = headers.map((h, i) => priceColumns.includes(h) ? i : -1).filter(i => i !== -1);

    for (let R = range.s.r + 1; R <= range.e.r; ++R) {
        for (const C of priceColumnIndices) {
            const address = XLSX.utils.encode_cell({ r: R, c: C });
            if (!worksheet[address] || worksheet[address].t !== 'n') continue;
            worksheet[address].z = '$#,##0.00'; // Currency format
        }
    }
    
    // 3. Auto-fit column widths
    const colWidths = headers.map((header, i) => ({
        wch: data.reduce((w, r) => Math.max(w, (r[header]?.toString() || "").length), header.length) + 2
    }));
    worksheet['!cols'] = colWidths;
    
    // 4. Add autofilter for dynamic table functionality
    if (worksheet['!ref']) {
        worksheet['!autofilter'] = { ref: worksheet['!ref'] };
    }

    // --- End Styling ---

    const workbook = { Sheets: { 'Resumen': worksheet }, SheetNames: ['Resumen'] };
    const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;charset=UTF-8' });
    saveAs(blob, fileName);
  } catch (error) {
    console.error("Error exporting to Excel:", error);
    alert('Hubo un error al generar el archivo Excel.');
  }
};