import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as XLSX from 'xlsx';

export const exportToExcel = async (data: Record<string, string | number>[], fileName: string): Promise<void> => {
  if (!data.length) throw new Error('No hay datos para exportar.');

  const worksheet = XLSX.utils.json_to_sheet(data, { cellDates: true });
  const range = XLSX.utils.decode_range(worksheet['!ref'] || 'A1:A1');
  const headers = Object.keys(data[0]);
  const currencyColumns = new Set(['Precio', 'Contrareembolso', 'Valor Declarado']);

  headers.forEach((header, column) => {
    if (!currencyColumns.has(header)) return;
    for (let row = range.s.r + 1; row <= range.e.r; row += 1) {
      const cell = worksheet[XLSX.utils.encode_cell({ r: row, c: column })];
      if (cell?.t === 'n') cell.z = '$#,##0.00';
    }
  });
  worksheet['!cols'] = headers.map(header => ({
    wch: Math.max(header.length, ...data.map(row => String(row[header] ?? '').length)) + 2,
  }));
  if (worksheet['!ref']) worksheet['!autofilter'] = { ref: worksheet['!ref'] };

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Resumen');
  const base64 = XLSX.write(workbook, { bookType: 'xlsx', type: 'base64', cellDates: true });
  const sanitizedFileName = fileName.replace(/[^A-Za-z0-9_.-]+/g, '_');
  const uri = `${FileSystem.cacheDirectory}${sanitizedFileName}`;
  await FileSystem.writeAsStringAsync(uri, base64, { encoding: FileSystem.EncodingType.Base64 });
  if (!await Sharing.isAvailableAsync()) {
    throw new Error('La opción para compartir archivos no está disponible en este dispositivo.');
  }
  await Sharing.shareAsync(uri, {
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    dialogTitle: 'Compartir resumen',
    UTI: 'org.openxmlformats.spreadsheetml.sheet',
  });
};
