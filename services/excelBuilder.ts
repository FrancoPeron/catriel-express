import * as XLSX from 'xlsx';

// Arma el libro de Excel (igual en la web y en el teléfono; cambia solo cómo se entrega el archivo).

export type Cell = string | number | Date | null | undefined;

/** Hoja con una tabla: una fila por registro, con filtro, columnas de dinero/fecha y fila de total. */
export type TableSheet = {
  kind: 'table';
  name: string;
  rows: Record<string, Cell>[];
  money?: string[];
  dates?: string[];
  /** Columnas que se suman en la fila TOTAL (la suma respeta el filtro que se aplique en Excel). */
  totals?: string[];
};

/** Hoja libre: filas tal cual (para el resumen). Las celdas numéricas de las columnas indicadas van como pesos. */
export type FreeSheet = {
  kind: 'free';
  name: string;
  rows: Cell[][];
  moneyColumns?: number[];
  widths?: number[];
};

export type SheetSpec = TableSheet | FreeSheet;

const MONEY = '"$"#,##0';
const DATE = 'dd/mm/yyyy';

const textWidth = (value: Cell) => {
  if (value instanceof Date) return 10;
  if (typeof value === 'number') return String(Math.round(value)).length + 4;
  return String(value ?? '').length;
};

// Fecha → número de día de Excel, con el día del calendario local. Si se guardara la fecha con hora,
// la diferencia horaria (Argentina es UTC−3) puede correrla un día al abrirla.
const excelDay = (date: Date) => (Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(1899, 11, 30)) / 86400000;

const tableSheet = (spec: TableSheet): XLSX.WorkSheet => {
  const headers = Object.keys(spec.rows[0] ?? {});
  const rows = spec.rows.map(row => Object.fromEntries(Object.entries(row).map(([key, value]) => [key, value instanceof Date ? excelDay(value) : value])));
  const worksheet = XLSX.utils.json_to_sheet(rows, { header: headers });
  const lastRow = spec.rows.length; // fila 0 = encabezados
  headers.forEach((header, column) => {
    const money = spec.money?.includes(header);
    const date = spec.dates?.includes(header);
    if (!money && !date) return;
    for (let row = 1; row <= lastRow; row += 1) {
      const cell = worksheet[XLSX.utils.encode_cell({ r: row, c: column })];
      if (!cell) continue;
      if (money && cell.t === 'n') cell.z = MONEY;
      if (date && (cell.t === 'd' || cell.t === 'n')) cell.z = DATE;
    }
  });

  // Filtro en los encabezados (solo sobre los datos, sin la fila de total).
  if (lastRow > 0) {
    worksheet['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: lastRow, c: headers.length - 1 } }) };
  }

  // Fila TOTAL con SUBTOTAL(109, ...): suma solo las filas visibles cuando se filtra en Excel.
  if (spec.totals?.length && lastRow > 0) {
    const totalRow = lastRow + 2;
    worksheet[XLSX.utils.encode_cell({ r: totalRow, c: 0 })] = { t: 's', v: 'TOTAL' };
    spec.totals.forEach(header => {
      const column = headers.indexOf(header);
      if (column < 0) return;
      const letter = XLSX.utils.encode_col(column);
      const sum = spec.rows.reduce((total, row) => total + (Number(row[header]) || 0), 0);
      worksheet[XLSX.utils.encode_cell({ r: totalRow, c: column })] = { t: 'n', v: sum, f: `SUBTOTAL(109,${letter}2:${letter}${lastRow + 1})`, z: MONEY };
    });
    worksheet['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: totalRow, c: Math.max(headers.length - 1, 0) } });
  }

  worksheet['!cols'] = headers.map(header => ({
    wch: Math.min(48, Math.max(header.length, ...spec.rows.map(row => textWidth(row[header]))) + 2),
  }));
  return worksheet;
};

const freeSheet = (spec: FreeSheet): XLSX.WorkSheet => {
  const worksheet = XLSX.utils.aoa_to_sheet(spec.rows, { cellDates: true });
  spec.rows.forEach((row, rowIndex) => row.forEach((value, column) => {
    if (typeof value !== 'number' || !spec.moneyColumns?.includes(column)) return;
    const cell = worksheet[XLSX.utils.encode_cell({ r: rowIndex, c: column })];
    if (cell) cell.z = MONEY;
  }));
  const columns = Math.max(...spec.rows.map(row => row.length));
  worksheet['!cols'] = Array.from({ length: columns }, (_, column) => ({
    wch: spec.widths?.[column] ?? Math.min(48, Math.max(8, ...spec.rows.map(row => textWidth(row[column]))) + 2),
  }));
  return worksheet;
};

export const buildWorkbook = (sheets: SheetSpec[]): XLSX.WorkBook => {
  const workbook = XLSX.utils.book_new();
  for (const sheet of sheets) {
    XLSX.utils.book_append_sheet(workbook, sheet.kind === 'table' ? tableSheet(sheet) : freeSheet(sheet), sheet.name.slice(0, 31));
  }
  return workbook;
};

// Deja espacios y acentos ("Catriel Express - Hospital - 2026-11.xlsx"); solo saca lo que no vale en un nombre de archivo.
export const safeFileName = (fileName: string) => fileName.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim();
