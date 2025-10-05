
// xlsx and file-saver are loaded from CDN, so we access them via the global window object.
declare const XLSX: any;
declare const saveAs: any;

export const exportToExcel = (data: any[], fileName: string): void => {
  try {
    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = { Sheets: { 'data': worksheet }, SheetNames: ['data'] };
    const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;charset=UTF-8' });
    saveAs(blob, fileName);
  } catch (error) {
    console.error("Error exporting to Excel:", error);
    alert('Hubo un error al generar el archivo Excel.');
  }
};
