import type { StudentMatchPair } from '../../../entities/emaktab/model';
import { buildXlsBytes, type XlsRow } from '../../../shared/utils/xlsExport';

export interface AssessmentExportMeta {
  subjectName?: string;
  className?: string;
  date?: string;
  quarter?: number;
}

const EMAKTAB_EXPORT_HEADERS = [
  'T/r',
  'eMaktab ID',
  "O'quvchi F.I.SH",
  'CHSB Balli',
  'Foiz',
  'eMaktab Bahosi (5)',
  'Holati',
];

function buildEmaktabDataRows(pairs: StudentMatchPair[]): XlsRow[] {
  const dataRows: XlsRow[] = [];
  let fallbackIndex = 1;

  for (const pair of pairs) {
    const orderIndex = pair.emaktabStudent?.orderIndex ?? fallbackIndex++;
    const emaktabId = pair.emaktabStudent?.emaktabId ?? 'CHSB-NOMZOD';
    const fullName =
      pair.emaktabStudent?.fullName ?? pair.chsbCandidate?.fullName ?? "Noma'lum";

    let scoreStr = '-';
    let percentageStr = '-';
    let gradeVal: string | number = '';
    let statusNote = "Qatnashmadi (sababsiz)";

    if (pair.chsbCandidate && pair.chsbCandidate.status === 'submitted') {
      scoreStr = `${pair.chsbCandidate.score}/${pair.chsbCandidate.maxScore}`;
      percentageStr = `${pair.chsbCandidate.percentage}%`;
      gradeVal = pair.finalGrade5 !== null ? pair.finalGrade5 : '';
      statusNote =
        pair.status === 'exact'
          ? "100% mos (Topshirdi)"
          : pair.status === 'fuzzy'
          ? `O'xshash moslik (${Math.round(pair.confidenceScore * 100)}%)`
          : 'CHSB topshirgan (eMaktabda yo‘q)';
    } else if (pair.absenceReason === 'sababli') {
      statusNote = 'Qatnashmadi (sababli)';
    }

    dataRows.push([
      orderIndex,
      emaktabId,
      fullName,
      scoreStr,
      percentageStr,
      gradeVal,
      statusNote,
    ]);
  }

  return dataRows;
}

/**
 * eMaktab XLS (.xls) eksporti uchun jadval qatorlarini shakllantiradi.
 */
export function buildEmaktabXlsRows(
  pairs: StudentMatchPair[],
  meta?: AssessmentExportMeta
): XlsRow[] {
  const rows: XlsRow[] = [];
  if (meta?.subjectName || meta?.className) {
    const metaParts: string[] = [];
    if (meta.className) metaParts.push(`Sinf: ${meta.className}`);
    if (meta.subjectName) metaParts.push(`Fan: ${meta.subjectName}`);
    if (meta.quarter) metaParts.push(`Chorak: ${meta.quarter}`);
    if (meta.date) metaParts.push(`Sana: ${meta.date}`);
    rows.push([metaParts.join(' | ')]);
  }
  rows.push(EMAKTAB_EXPORT_HEADERS);
  rows.push(...buildEmaktabDataRows(pairs));
  return rows;
}

/**
 * eMaktab uchun haqiqiy Excel (.xls / BIFF8) binary faylini yaratadi.
 */
export function generateEmaktabXls(
  pairs: StudentMatchPair[],
  meta?: AssessmentExportMeta
): Uint8Array {
  return buildXlsBytes(buildEmaktabXlsRows(pairs, meta), 'eMaktab Baholar');
}

/**
 * eMaktab tizimi uchun standart CSV formatini shakllantiradi (moslik uchun saqlangan).
 */
export function generateEmaktabCsv(
  pairs: StudentMatchPair[],
  meta?: AssessmentExportMeta
): string {
  const BOM = '\uFEFF';
  const rows: string[] = [];

  if (meta?.subjectName || meta?.className) {
    const metaParts: string[] = [];
    if (meta.className) metaParts.push(`Sinf: ${meta.className}`);
    if (meta.subjectName) metaParts.push(`Fan: ${meta.subjectName}`);
    if (meta.quarter) metaParts.push(`Chorak: ${meta.quarter}`);
    if (meta.date) metaParts.push(`Sana: ${meta.date}`);
    rows.push(`# ${metaParts.join(' | ')}`);
  }

  rows.push(EMAKTAB_EXPORT_HEADERS.map(escapeCsvValue).join(','));
  for (const dataRow of buildEmaktabDataRows(pairs)) {
    rows.push(dataRow.map((v) => escapeCsvValue(String(v ?? ''))).join(','));
  }

  return BOM + rows.join('\r\n');
}

/**
 * eMaktab veb-sahifasidagi baholar ustuniga bitta Ctrl+V bilan
 * to'g'ridan-to'g'ri joylashtirish uchun vertikal ustun formatini generatsiya qiladi.
 */
export function generateClipboardColumn(pairs: StudentMatchPair[]): string {
  // Faqat eMaktab ro'yxatidagi o'quvchilar tartibi bo'yicha ketma-ket
  const emaktabPairs = pairs.filter((p) => p.emaktabStudent !== undefined);

  return emaktabPairs
    .map((p) => {
      if (p.finalGrade5 !== null && p.finalGrade5 !== undefined) {
        return String(p.finalGrade5);
      }
      // Agar qatnashmagan bo'lsa, eMaktab katakchasi bo'sh qoldiriladi
      return '';
    })
    .join('\r\n');
}

/**
 * Kelgusida rasmiy eMaktab API / Davlat ta'lim tizimi bilan
 * integratsiya qilish uchun to'liq tuzilmali JSON payloadi.
 */
export function generateEmaktabSyncPayload(
  pairs: StudentMatchPair[],
  meta: { assessmentId: string; subject: string; quarter: number; tenantSlug?: string }
) {
  return {
    source: 'CHSB_PLATFORM_V2',
    timestamp: new Date().toISOString(),
    assessment: {
      id: meta.assessmentId,
      subject: meta.subject,
      quarter: meta.quarter,
      tenant: meta.tenantSlug ?? 'default',
    },
    grades: pairs
      .filter((p) => p.emaktabStudent !== undefined)
      .map((p) => ({
        emaktabId: p.emaktabStudent!.emaktabId,
        fullName: p.emaktabStudent!.fullName,
        chsbCandidateId: p.chsbCandidate?.candidateId ?? null,
        score: p.chsbCandidate?.score ?? 0,
        percentage: p.chsbCandidate?.percentage ?? 0,
        grade5: p.finalGrade5,
        matchStatus: p.status,
        confidence: p.confidenceScore,
        isAbsent: p.chsbCandidate === undefined || p.chsbCandidate.status !== 'submitted',
        absenceReason: p.absenceReason ?? 'none',
      })),
  };
}

/**
 * CSV qatoridagi qiymatlarni vergul va qo'shtirnoqlardan himoyalash
 */
function escapeCsvValue(val: string): string {
  if (val.includes(',') || val.includes('"') || val.includes('\n') || val.includes('\r')) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return val;
}

export interface QuarterJournalExportRow {
  orderIndex: number;
  studentName: string;
  emaktabId?: string | null;
  formativeScore?: number | null;
  bsbScore?: number | null;
  chsbScore?: number | null;
  totalScore100?: number | null;
  grade5?: string | number | null;
  note?: string;
}

const QUARTER_JOURNAL_HEADERS = ['№', 'F.I.Sh.', 'eMaktab ID', 'FB (10)', 'BSB (50)', 'ChSB (40)', 'Jami (100)', 'Baho', 'Izoh'];

export function buildQuarterJournalXlsRows(rows: QuarterJournalExportRow[]): XlsRow[] {
  const xlsRows: XlsRow[] = [QUARTER_JOURNAL_HEADERS];
  rows.forEach((r, idx) => {
    const clean = (val: string | number | null | undefined): string | number => {
      if (val === null || val === undefined || val === '') return '';
      if (typeof val === 'number') return val;
      return String(val).replace(/[\r\n]+/g, ' ').trim();
    };
    xlsRows.push([
      r.orderIndex || idx + 1,
      clean(r.studentName),
      clean(r.emaktabId),
      clean(r.formativeScore),
      clean(r.bsbScore),
      clean(r.chsbScore),
      clean(r.totalScore100),
      clean(r.grade5),
      clean(r.note),
    ]);
  });
  return xlsRows;
}

export function generateQuarterJournalXls(rows: QuarterJournalExportRow[]): Uint8Array {
  return buildXlsBytes(buildQuarterJournalXlsRows(rows), 'Choraklik Jurnal');
}

/**
 * Maktab va eMaktab choraklik jurnali bilan to'liq mos UTF-8 BOM nuqtali vergul (;) CSV eksporti.
 * Ustunlar: №;F.I.Sh.;eMaktab ID;FB (10);BSB (50);ChSB (40);Jami (100);Baho;Izoh
 */
export function generateQuarterJournalCsv(rows: QuarterJournalExportRow[]): string {
  const BOM = '\uFEFF';
  const lines: string[] = [QUARTER_JOURNAL_HEADERS.join(';')];

  rows.forEach((r, idx) => {
    const clean = (val: string | number | null | undefined): string => {
      if (val === null || val === undefined || val === '') return '';
      return String(val).replace(/;/g, ',').replace(/[\r\n]+/g, ' ').trim();
    };
    lines.push(
      [
        String(r.orderIndex || idx + 1),
        clean(r.studentName),
        clean(r.emaktabId),
        clean(r.formativeScore),
        clean(r.bsbScore),
        clean(r.chsbScore),
        clean(r.totalScore100),
        clean(r.grade5),
        clean(r.note),
      ].join(';')
    );
  });

  return BOM + lines.join('\r\n');
}

