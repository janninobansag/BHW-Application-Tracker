import { readFile } from "node:fs/promises";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, PrintScaling, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type { HouseholdProfile } from "./household-profile.js";
import { householdProfileReport, PROFILE_REPORT_LOCATION, PROFILE_REPORT_MEMBER_ROWS, type ProfileReportPage } from "./household-profile-report.js";

const PAGE = { width: 1008, height: 612, margin: 24 };
const black = rgb(0, 0, 0);
const line = (page: PDFPage, x1: number, y1: number, x2: number, y2: number, width = .55) => page.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: width, color: black });

function fit(value: string, font: PDFFont, size: number, width: number, min = 5.4) {
  let result = size;
  while (result > min && font.widthOfTextAtSize(value, result) > width) result -= .2;
  return result;
}

function draw(page: PDFPage, value: string, x: number, y: number, width: number, font: PDFFont, size = 8, align: "left" | "center" = "left") {
  const words = String(value || "").replace(/\s+/gu, " ").trim().split(" ").filter(Boolean);
  const wrap = (textSize: number) => {
    const lines: string[] = [];
    for (const word of words) {
      const previous = lines.length - 1;
      if (previous >= 0 && font.widthOfTextAtSize(`${lines[previous]} ${word}`, textSize) <= width) { lines[previous] += ` ${word}`; continue; }
      let fragment = "";
      for (const character of word) {
        if (fragment && font.widthOfTextAtSize(fragment + character, textSize) > width) { lines.push(fragment); fragment = character; }
        else fragment += character;
      }
      if (fragment) lines.push(fragment);
    }
    return lines;
  };
  let textSize = size;
  let lines = wrap(textSize);
  while (lines.length > 3 && textSize > 4.5) { textSize = Math.max(4.5, textSize - .25); lines = wrap(textSize); }
  if (lines.length > 3) {
    lines = lines.slice(0, 3);
    while (lines[2] && font.widthOfTextAtSize(`${lines[2]}...`, textSize) > width) lines[2] = lines[2].slice(0, -1);
    lines[2] += "...";
  }
  for (const [index, segment] of lines.entries()) {
    const finalSize = fit(segment, font, textSize, width, 4.5);
    const offset = align === "center" ? Math.max(0, (width - font.widthOfTextAtSize(segment, finalSize)) / 2) : 0;
    page.drawText(segment, { x: x + offset, y: y - index * (finalSize + 1), size: finalSize, font, color: black });
  }
}

function box(page: PDFPage, x: number, top: number, width: number, height: number, label: string, value: string, regular: PDFFont, bold: PDFFont) {
  page.drawRectangle({ x, y: top - height, width, height, borderWidth: .55, borderColor: black });
  draw(page, label, x + 5, top - 10, width - 10, bold, 6.4);
  draw(page, value, x + 5, top - 23, width - 10, regular, 8.3);
}

function table(page: PDFPage, top: number, { columns, rows, remarksHeader }: ProfileReportPage, regular: PDFFont, bold: PDFFont) {
  const x = PAGE.margin;
  const headerHeight = 37;
  const rowHeight = 28;
  const totalWidth = columns.reduce((sum, [, width]) => sum + width, 0);
  const bottom = top - headerHeight - PROFILE_REPORT_MEMBER_ROWS * rowHeight;
  page.drawRectangle({ x, y: bottom, width: totalWidth, height: top - bottom, borderColor: black, borderWidth: .75 });
  line(page, x, top - headerHeight, x + totalWidth, top - headerHeight, .75);
  for (let row = 1; row < PROFILE_REPORT_MEMBER_ROWS; row++) line(page, x, top - headerHeight - row * rowHeight, x + totalWidth, top - headerHeight - row * rowHeight);
  const remarksTop = top - 17;
  const remarksStart = columns.length - 2;
  let edge = x;
  for (const [index, [label, width]] of columns.entries()) {
    const isRemark = Boolean(remarksHeader) && index >= remarksStart;
    if (index) line(page, edge, bottom, edge, isRemark && index > remarksStart ? remarksTop : top);
    if (remarksHeader && index === remarksStart) {
      line(page, edge, remarksTop, x + totalWidth, remarksTop);
      draw(page, remarksHeader, edge + 3, top - 11, x + totalWidth - edge - 6, bold, 6.6, "center");
    }
    draw(page, label, edge + 3, isRemark ? remarksTop - 13 : top - 13, width - 6, bold, 6.6, "center");
    for (let row = 0; row < PROFILE_REPORT_MEMBER_ROWS; row++) {
      const value = rows[row]?.[index];
      const rowTop = top - headerHeight - row * rowHeight;
      if (value === true) {
        const center = edge + width / 2;
        const middle = rowTop - rowHeight / 2;
        line(page, center - 4, middle, center - 1, middle - 3, 1.2);
        line(page, center - 1, middle - 3, center + 5, middle + 4, 1.2);
      } else if (typeof value === "string") {
        draw(page, value, edge + 3, rowTop - 11, width - 6, regular, 7.2);
      }
    }
    edge += width;
  }
}

function heading(page: PDFPage, label: string, pageNumber: number, bold: PDFFont, regular: PDFFont) {
  draw(page, PROFILE_REPORT_LOCATION, PAGE.margin, 588, 960, regular, 8, "center");
  draw(page, label, PAGE.margin, 568, 960, bold, 13, "center");
  draw(page, `${pageNumber} of 2`, 930, 26, 50, regular, 7, "center");
}

export async function makeHouseholdProfilePdf(profile: HouseholdProfile): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  document.setTitle("Household Profile");
  document.registerFontkit(fontkit);
  document.catalog.getOrCreateViewerPreferences().setPrintScaling(PrintScaling.None);
  const [regularBytes, boldBytes] = await Promise.all(["Regular", "Bold"].map((weight) => readFile(new URL(`../assets/fonts/NotoSans-${weight}.ttf`, import.meta.url))));
  const regular = await document.embedFont(regularBytes, { subset: true });
  const bold = await document.embedFont(boldBytes, { subset: true });
  for (const [index, report] of householdProfileReport(profile).entries()) {
    const page = document.addPage([PAGE.width, PAGE.height]);
    heading(page, report.title, index + 1, bold, regular);
    const detailTops = [548, 508, 472];
    const detailHeights = [40, 36, 39];
    report.details.forEach((fields, row) => {
      let x = PAGE.margin;
      for (const [label, value, width] of fields) {
        box(page, x, detailTops[row], width, detailHeights[row], label, value, regular, bold);
        x += width;
      }
    });
    table(page, index === 0 ? 425 : 461, report, regular, bold);
    const noteBaselines = index === 0 ? [91, 76, 54] : [91, 66, 49];
    report.notes.forEach((note, row) => draw(page, note, 26, noteBaselines[row], 940, regular, row < (index === 0 ? 2 : 1) ? 7 : 8));
  }
  return document.save();
}
