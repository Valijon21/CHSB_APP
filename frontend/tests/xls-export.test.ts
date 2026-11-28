import { describe, it, expect } from 'vitest';
import * as XLSX from 'xlsx';
import { buildXlsBytes, ensureXlsFilename } from '../src/shared/utils/xlsExport';
import {
  generateEmaktabXls,
  generateQuarterJournalXls,
} from '../src/features/emaktab/services/emaktabExportService';
import { parseExcelFileClientSide } from '../src/features/emaktab/services/clientExcelParser';
import type { StudentMatchPair } from '../src/entities/emaktab/model';

describe('Global XLS Export & eMaktab .xls Round-trip', () => {
  it('normalizes filenames to .xls', () => {
    expect(ensureXlsFilename('eMaktab_9-A_Matematika.csv')).toBe('eMaktab_9-A_Matematika.xls');
    expect(ensureXlsFilename('oquvchilar_shablon')).toBe('oquvchilar_shablon.xls');
    expect(ensureXlsFilename('Qaydnoma.xlsx')).toBe('Qaydnoma.xls');
  });

  it('generates genuine BIFF8 .xls readable by SheetJS', () => {
    const bytes = buildXlsBytes([
      ['№', 'F.I.Sh.', 'Ball'],
      [1, 'Abduraximova Zuxra', 38.5],
      [2, 'Olimov Jasurbek', 32],
    ]);

    expect(bytes.byteLength).toBeGreaterThan(100);
    const wb = XLSX.read(bytes, { type: 'array' });
    expect(wb.SheetNames.length).toBe(1);
    const sheet = wb.Sheets[wb.SheetNames[0]!]!;
    const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1 });
    expect(rows[0]).toEqual(['№', 'F.I.Sh.', 'Ball']);
    expect(rows[1]).toEqual([1, 'Abduraximova Zuxra', 38.5]);
  });

  it('round-trips eMaktab XLS roster export back through parseExcelFileClientSide', async () => {
    const pairs: StudentMatchPair[] = [
      {
        matchId: 'm-1',
        emaktabStudent: {
          emaktabId: '1000001990090',
          fullName: 'Abduraximova Zuxra Farxod qizi',
          normalizedName: 'abduraximova zuxra farxod qizi',
          orderIndex: 1,
        },
        chsbCandidate: {
          candidateId: 'c-1',
          fullName: 'Zuxra Abduraximova',
          normalizedName: 'zuxra abduraximova',
          score: 36,
          maxScore: 40,
          percentage: 90,
          status: 'submitted',
        },
        confidenceScore: 1,
        status: 'exact',
        manualOverride: false,
        finalGrade5: 5,
        absenceReason: 'none',
      },
    ];

    const xlsBytes = generateEmaktabXls(pairs, { className: '10-A', subjectName: 'Algebra', quarter: 1 });
    const wb = XLSX.read(xlsBytes, { type: 'array' });
    const rows = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[wb.SheetNames[0]!]!, { header: 1 });
    expect(String(rows[0]?.[0] || '')).toContain('Sinf: 10-A');
    expect(rows[1]).toContain('eMaktab Bahosi (5)');
    expect(rows[2]).toContain('1000001990090');
    expect(rows[2]).toContain(5);

    const sampleBytes = buildXlsBytes([
      ['T/r', 'eMaktab ID', "O'quvchi F.I.SH", 'Jinsi'],
      [1, '1000001990090', 'Abduraximova Zuxra Farxod qizi', 'F'],
    ]);
    const buf = sampleBytes.slice().buffer;
    const mockFile = {
      name: '10-A-Algebra.xls',
      arrayBuffer: async () => buf,
    } as unknown as File;
    const parsed = await parseExcelFileClientSide(mockFile);
    expect(parsed.success).toBe(true);
    expect(parsed.students[0]?.emaktabId).toBe('1000001990090');
    expect(parsed.students[0]?.fullName).toContain('Abduraximova Zuxra');
  });

  it('generates quarter journal .xls with 10+50+40 headers', () => {
    const bytes = generateQuarterJournalXls([
      {
        orderIndex: 1,
        studentName: 'Aliyeva Madina',
        emaktabId: '1000003546584',
        formativeScore: 10,
        bsbScore: 45,
        chsbScore: 36,
        totalScore100: 91,
        grade5: 5,
        note: "A'lo",
      },
    ]);
    const wb = XLSX.read(bytes, { type: 'array' });
    const rows = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[wb.SheetNames[0]!]!, { header: 1 });
    expect(rows[0]).toEqual(['№', 'F.I.Sh.', 'eMaktab ID', 'FB (10)', 'BSB (50)', 'ChSB (40)', 'Jami (100)', 'Baho', 'Izoh']);
    expect(rows[1]?.[1]).toBe('Aliyeva Madina');
    expect(rows[1]?.[6]).toBe(91);
  });
});
