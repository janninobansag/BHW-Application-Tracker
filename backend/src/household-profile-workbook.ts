import type { HouseholdProfile } from "./household-profile.js";
import { householdProfileReport, PROFILE_CHECK_MARK, PROFILE_REPORT_LOCATION, PROFILE_REPORT_MEMBER_ROWS, type ProfileReportPage } from "./household-profile-report.js";
import { CHECK_MARK_STYLE, packageHouseholdWorkbook } from "./household-workbook.js";

// Use inline strings so remarks beginning with =, +, or - stay editable text.
const xmlEntities: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;" };
const xmlText = (value: string) => Array.from(value.replace(/_x[\da-f]{4}_/gi, (match) => `_x005F_${match.slice(1)}`), (character) => {
  const code = character.codePointAt(0)!;
  const invalidControl = code < 32 && ![9, 10, 13].includes(code);
  const invalidUnicode = (code >= 0xD800 && code <= 0xDFFF) || code === 0xFFFE || code === 0xFFFF;
  if (invalidControl || invalidUnicode) return "";
  return xmlEntities[character] ?? character;
}).join("");

const columnLetter = (index: number) => String.fromCharCode(65 + index);

function worksheet(report: ProfileReportPage): { sheet: string; printRange: string } {
  const widths = report.columns.map(([, width]) => Math.max(4, Math.round(width / 4.8)));
  const lastColumn = widths.length - 1;
  const rows: string[] = [];
  const merges: string[] = [];
  let row = 1;

  const cell = (col: number, value: string, style: number) => {
    const ref = `${columnLetter(col)}${row}`;
    return value
      ? `<c r="${ref}" t="inlineStr" s="${style}"><is><t xml:space="preserve">${xmlText(value)}</t></is></c>`
      : `<c r="${ref}" s="${style}"/>`;
  };
  const addRow = (cells: string[], height: number) => {
    rows.push(`<row r="${row}" ht="${height}" customHeight="1">${cells.join("")}</row>`);
    row++;
  };
  const merge = (first: number, last: number, lastRow = row) => {
    if (first !== last || row !== lastRow) merges.push(`${columnLetter(first)}${row}:${columnLetter(last)}${lastRow}`);
  };
  const spanningCell = (first: number, last: number, value: string, style: number) => {
    merge(first, last);
    return Array.from({ length: last - first + 1 }, (_, index) => cell(first + index, index === 0 ? value : "", style));
  };
  const edges = report.columns.reduce((positions, [, width]) => [...positions, positions[positions.length - 1] + width], [0]);

  addRow(spanningCell(0, lastColumn, PROFILE_REPORT_LOCATION, 1), 22);
  addRow(spanningCell(0, lastColumn, report.title, 2), 27);
  addRow([], 8);
  for (const group of report.details) {
    let start = 0;
    let position = 0;
    const fields: Array<{ start: number; end: number; label: string; value: string }> = [];
    for (const [index, [label, value, width]] of group.entries()) {
      position += width;
      const remaining = group.length - index - 1;
      let end = start + 1;
      const maxEnd = widths.length - remaining;
      while (end < maxEnd && Math.abs(edges[end + 1] - position) <= Math.abs(edges[end] - position)) end++;
      fields.push({ start, end: end - 1, label, value });
      start = end;
    }
    addRow(fields.flatMap(({ start, end, label }) => spanningCell(start, end, label, 9)), 19);
    addRow(fields.flatMap(({ start, end, value }) => spanningCell(start, end, value, 6)), 24);
  }
  addRow([], 8);

  if (report.remarksHeader) {
    const remarksStart = lastColumn - 1;
    const regularHeaders = report.columns.slice(0, remarksStart);
    addRow([
      ...regularHeaders.map(([label], index) => {
        merge(index, index, row + 1);
        return cell(index, label, 9);
      }),
      ...spanningCell(remarksStart, lastColumn, report.remarksHeader, 9),
    ], 19);
    addRow(report.columns.map(([label], index) => cell(index, index >= remarksStart ? label : "", 9)), 19);
  } else {
    addRow(report.columns.map(([label], index) => cell(index, label, 9)), 38);
  }

  for (let index = 0; index < PROFILE_REPORT_MEMBER_ROWS; index++) {
    const values = report.rows[index] ?? [];
    const lineCount = Math.max(2, ...values.map((value, col) => typeof value === "string"
      ? value.split("\n").reduce((lines, line) => lines + Math.max(1, Math.ceil(line.length / Math.max(3, widths[col] - 1))), 0)
      : 1));
    const cells = widths.map((_, col) => {
      const value = values[col];
      return value === true ? cell(col, PROFILE_CHECK_MARK, CHECK_MARK_STYLE) : cell(col, typeof value === "string" ? value : "", 6);
    });
    addRow(cells, Math.min(180, 14 * lineCount + 4));
  }

  addRow([], 8);
  for (const note of report.notes) addRow(spanningCell(0, lastColumn, note, 8), 17);
  const printRange = `$A$1:$${columnLetter(lastColumn)}$${row - 1}`;
  const columns = widths.map((width, index) => `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`).join("");
  const mergeCells = merges.map((ref) => `<mergeCell ref="${ref}"/>`).join("");
  const sheet = `<?xml version="1.0" encoding="UTF-8"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>
  <sheetViews><sheetView workbookViewId="0" showGridLines="0"/></sheetViews>
  <cols>${columns}</cols>
  <sheetData>${rows.join("")}</sheetData>
  <mergeCells count="${merges.length}">${mergeCells}</mergeCells>
  <printOptions horizontalCentered="1" gridLines="0"/>
  <pageMargins left="0.25" right="0.25" top="0.25" bottom="0.25" header="0.1" footer="0.1"/>
  <pageSetup paperSize="5" orientation="landscape" fitToWidth="1" fitToHeight="1" usePrinterDefaults="0"/>
</worksheet>`;
  return { sheet, printRange };
}

export function makeHouseholdProfileWorkbook(profile: HouseholdProfile): Uint8Array {
  const files: Record<string, string> = {};
  const areas = householdProfileReport(profile).map((report, index) => {
    const { sheet, printRange } = worksheet(report);
    files[`xl/worksheets/sheet${index + 1}.xml`] = sheet;
    return `&apos;Page ${index + 1}&apos;!${printRange}`;
  });
  return packageHouseholdWorkbook(files, areas);
}
