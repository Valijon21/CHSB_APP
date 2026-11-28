import * as XLSX from 'xlsx';

export type XlsCell = string | number | boolean | null | undefined;
export type XlsRow = XlsCell[];

export interface XlsSheetInput {
  name: string;
  rows: XlsRow[];
}

/**
 * Normalizes a file name to always use `.xls` extension.
 */
export function ensureXlsFilename(filename: string): string {
  const trimmed = filename.trim() || 'eksport';
  return trimmed.replace(/\.(csv|xlsx|xls|txt)$/i, '') + '.xls';
}

/**
 * Generates an Excel 97-2003 binary workbook (.xls / BIFF8) byte array.
 */
export function buildXlsBytes(rows: XlsRow[], sheetName = 'Jadval'): Uint8Array {
  return buildMultiSheetXlsBytes([{ name: sheetName, rows }]);
}

export function buildMultiSheetXlsBytes(sheets: XlsSheetInput[]): Uint8Array {
  const wb = XLSX.utils.book_new();
  const safeSheets = sheets.length > 0 ? sheets : [{ name: 'Jadval', rows: [[]] }];

  for (const sheet of safeSheets) {
    const cleanRows = sheet.rows.map((row) =>
      row.map((cell) => (cell === undefined || cell === null ? '' : cell))
    );
    const ws = XLSX.utils.aoa_to_sheet(cleanRows);
    const safeName = (sheet.name || 'Jadval').slice(0, 31).replace(/[\\/?*[\]:]/g, '_');
    XLSX.utils.book_append_sheet(wb, ws, safeName);
  }

  const output = XLSX.write(wb, { bookType: 'biff8', type: 'array' }) as ArrayBuffer | Uint8Array;
  return output instanceof Uint8Array ? output : new Uint8Array(output);
}

/**
 * Builds and triggers a browser file download in `.xls` (BIFF8 Excel) format.
 */
export function downloadXlsWorkbook(
  filename: string,
  rows: XlsRow[],
  sheetName = 'Jadval'
): Uint8Array {
  const bytes = buildXlsBytes(rows, sheetName);
  const safeFileName = ensureXlsFilename(filename);

  if (typeof document !== 'undefined' && typeof window !== 'undefined') {
    const bufferCopy = new Uint8Array(bytes.byteLength);
    bufferCopy.set(bytes);
    const blob = new Blob([bufferCopy.buffer], { type: 'application/vnd.ms-excel' });
    const createUrl =
      window.URL?.createObjectURL ||
      (typeof URL !== 'undefined' ? URL.createObjectURL : undefined);

    if (typeof createUrl === 'function') {
      const url = createUrl(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', safeFileName);
      link.style.display = 'none';
      document.body.appendChild(link);
      link.addEventListener('click', (e) => {
        if (typeof navigator !== 'undefined' && navigator.userAgent?.includes('jsdom')) {
          e.preventDefault();
        }
      });
      link.click();
      document.body.removeChild(link);
      const revokeUrl =
        window.URL?.revokeObjectURL ||
        (typeof URL !== 'undefined' ? URL.revokeObjectURL : undefined);
      if (typeof revokeUrl === 'function') {
        revokeUrl(url);
      }
    }
  }

  return bytes;
}
