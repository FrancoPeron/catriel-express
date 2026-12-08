import * as XLSX from 'xlsx';
import { SheetSpec, buildWorkbook, safeFileName } from './excelBuilder';

// En la web el archivo se descarga directamente (en el teléfono se comparte: excelService.ts).
export const exportToExcel = async (sheets: SheetSpec[], fileName: string): Promise<void> => {
  XLSX.writeFile(buildWorkbook(sheets), safeFileName(fileName), { bookType: 'xlsx', cellDates: true });
};
