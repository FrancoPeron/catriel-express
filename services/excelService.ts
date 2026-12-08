import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as XLSX from 'xlsx';
import { SheetSpec, buildWorkbook, safeFileName } from './excelBuilder';

// En el teléfono el archivo se guarda en la caché y se abre el menú de compartir (WhatsApp, Drive, mail...).
export const exportToExcel = async (sheets: SheetSpec[], fileName: string): Promise<void> => {
  const base64 = XLSX.write(buildWorkbook(sheets), { bookType: 'xlsx', type: 'base64', cellDates: true });
  const uri = `${FileSystem.cacheDirectory}${safeFileName(fileName)}`;
  await FileSystem.writeAsStringAsync(uri, base64, { encoding: FileSystem.EncodingType.Base64 });
  if (!await Sharing.isAvailableAsync()) {
    throw new Error('La opción para compartir archivos no está disponible en este dispositivo.');
  }
  await Sharing.shareAsync(uri, {
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    dialogTitle: 'Compartir Excel',
    UTI: 'org.openxmlformats.spreadsheetml.sheet',
  });
};
