import { deflateRawSync } from "node:zlib";
import type { ReportRow } from "./analytics";

export type { ReportRow };

export interface ReportPayload {
  propertyName: string;
  generatedAt: string;
  filterSummary: string;
  groupSummary: string;
  rows: ReportRow[];
}

/* ------------------------------------------------------------------ */
/* XLSX (minimal Office Open XML, no external dependency)             */
/* ------------------------------------------------------------------ */

function xmlEscape(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function inlineCell(value: string, style: number): string {
  return `<c r="__REF__" s="${style}" t="inlineStr"><is><t xml:space="preserve">${xmlEscape(value)}</t></is></c>`;
}

function columnName(index: number): string {
  let n = index + 1;
  let name = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    name = String.fromCharCode(65 + rem) + name;
    n = Math.floor((n - 1) / 26);
  }
  return name;
}

function buildSheetXml(payload: ReportPayload): string {
  const headers = [
    "Kelompok",
    "Subkelompok",
    "Nama",
    "Kredensial (Username)",
    "Email",
    "Role",
    "Departemen",
    "Cohort",
    "Status Akun",
    "Status Learning Journey",
    "Terakhir Aktif",
    "Tanggal Mulai",
    "Tanggal Selesai",
    "Durasi",
    "Progres Item",
    "Penguasaan AI (%)",
    "AI Auto Summary",
  ];
  const widths = [26, 24, 26, 20, 28, 16, 20, 12, 12, 26, 22, 14, 14, 20, 26, 16, 70];
  const cols = widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("");

  const rowsXml: string[] = [];
  let rowNo = 1;
  const addRow = (values: string[], style: number) => {
    const cells = values
      .map((value, idx) => (value === "" ? "" : inlineCell(value, style).replace("__REF__", `${columnName(idx)}${rowNo}`)))
      .join("");
    rowsXml.push(`<row r="${rowNo}"${style === 1 ? ' ht="24" customHeight="1"' : ""}>${cells}</row>`);
    rowNo += 1;
  };

  addRow([`Ruang Tinjauan — Daftar Akun & Rekap Trainee`], 1);
  addRow([payload.propertyName], 2);
  addRow([`Diekspor: ${payload.generatedAt}`], 2);
  addRow([`Filter: ${payload.filterSummary}`], 2);
  addRow([`Pengelompokan: ${payload.groupSummary}`], 2);
  addRow([], 0);
  const headerRow = rowNo;
  addRow(headers, 3);
  const firstDataRow = rowNo;
  for (const row of payload.rows) {
    addRow(
      [
        row.group,
        row.subgroup,
        row.name,
        row.username,
        row.email,
        row.role,
        row.department,
        row.cohort,
        row.accountStatus,
        row.learningStatus,
        row.lastActive,
        row.trainingStart,
        row.trainingEnd,
        row.duration,
        row.progress,
        row.aiScore,
        row.aiSummary,
      ],
      6,
    );
  }
  if (payload.rows.length === 0) {
    addRow(["Tidak ada data pada filter ini."], 2);
  }
  const lastRow = Math.max(firstDataRow, rowNo - 1);
  const lastCol = columnName(headers.length - 1);

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<dimension ref="A1:${lastCol}${lastRow}"/>
<sheetViews><sheetView tabSelected="1" workbookViewId="0"><pane ySplit="${headerRow}" topLeftCell="A${firstDataRow}" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A${firstDataRow}" sqref="A${firstDataRow}"/></sheetView></sheetViews>
<sheetFormatPr defaultRowHeight="15"/>
<cols>${cols}</cols>
<sheetData>${rowsXml.join("")}</sheetData>
<autoFilter ref="A${headerRow}:${lastCol}${lastRow}"/>
</worksheet>`;
}

const XLSX_STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<fonts count="4">
<font><sz val="11"/><color rgb="FF1F2937"/><name val="Calibri"/></font>
<font><b/><sz val="15"/><color rgb="FF1E6B44"/><name val="Calibri"/></font>
<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
<font><sz val="10"/><color rgb="FF5B6264"/><name val="Calibri"/></font>
</fonts>
<fills count="4">
<fill><patternFill patternType="none"/></fill>
<fill><patternFill patternType="gray125"/></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FF1E6B44"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFE3F2E9"/><bgColor indexed="64"/></patternFill></fill>
</fills>
<borders count="2">
<border><left/><right/><top/><bottom/><diagonal/></border>
<border><left style="thin"><color rgb="FFD9D4CB"/></left><right style="thin"><color rgb="FFD9D4CB"/></right><top style="thin"><color rgb="FFD9D4CB"/></top><bottom style="thin"><color rgb="FFD9D4CB"/></bottom><diagonal/></border>
</borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="7">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="2" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(data: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i += 1) {
    crc = CRC_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function dosDateTime(date: Date): { time: number; date: number } {
  const year = Math.max(1980, date.getFullYear());
  return {
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2),
    date: ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
  };
}

function buildZip(entries: Array<{ name: string; content: string | Buffer }>): Buffer {
  const now = dosDateTime(new Date());
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, "utf8");
    const data = Buffer.isBuffer(entry.content) ? entry.content : Buffer.from(entry.content, "utf8");
    const compressed = deflateRawSync(data);
    const checksum = crc32(data);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(8, 8);
    local.writeUInt16LE(now.time, 10);
    local.writeUInt16LE(now.date, 12);
    local.writeUInt32LE(checksum, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    localParts.push(local, nameBuf, compressed);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(now.time, 12);
    central.writeUInt16LE(now.date, 14);
    central.writeUInt32LE(checksum, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    centralParts.push(central, nameBuf);

    offset += local.length + nameBuf.length + compressed.length;
  }

  const centralStart = offset;
  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(centralStart, 16);
  eocd.writeUInt16LE(0, 20);
  return Buffer.concat([...localParts, centralBuf, eocd]);
}

export function buildAnalyticsXlsx(payload: ReportPayload): Buffer {
  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`;
  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;
  const workbook = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets><sheet name="Ruang Tinjauan" sheetId="1" r:id="rId1"/></sheets>
</workbook>`;
  const workbookRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;
  return buildZip([
    { name: "[Content_Types].xml", content: contentTypes },
    { name: "_rels/.rels", content: rootRels },
    { name: "xl/workbook.xml", content: workbook },
    { name: "xl/_rels/workbook.xml.rels", content: workbookRels },
    { name: "xl/styles.xml", content: XLSX_STYLES },
    { name: "xl/worksheets/sheet1.xml", content: buildSheetXml(payload) },
  ]);
}

/* ------------------------------------------------------------------ */
/* PDF (simple vector text report, A4 landscape)                      */
/* ------------------------------------------------------------------ */

const PAGE_W = 841.89;
const PAGE_H = 595.28;
const MARGIN = 26;
const BODY_SIZE = 6.6;
const ROW_H = 12.5;

function pdfSafe(value: string): string {
  return value
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\u2026/g, "...")
    .replace(/\u00b7/g, "|")
    .replace(/[^\x20-\x7e]/g, "?");
}

function pdfEscape(value: string): string {
  return pdfSafe(value).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function fitText(value: string, maxWidth: number, size: number): string {
  const text = pdfSafe(value);
  const maxChars = Math.max(1, Math.floor(maxWidth / (size * 0.5)));
  if (text.length <= maxChars) return text;
  return `${text.slice(0, Math.max(0, maxChars - 3)).trimEnd()}...`;
}

interface PdfColumn {
  label: string;
  width: number;
  align?: "left" | "right";
}

const PDF_COLUMNS: PdfColumn[] = [
  { label: "Nama", width: 92 },
  { label: "Kredensial", width: 82 },
  { label: "Role & Departemen", width: 104 },
  { label: "Status", width: 96 },
  { label: "Terakhir Aktif", width: 72 },
  { label: "Mulai - Selesai", width: 88 },
  { label: "Durasi", width: 46 },
  { label: "Progres", width: 56 },
  { label: "AI", width: 28, align: "right" },
  { label: "AI Auto Summary", width: 125.89 },
];

class PdfCanvas {
  pages: string[] = [];
  private current: string[] = [];

  constructor() {
    this.newPage();
  }

  newPage(): void {
    if (this.current.length > 0) this.pages.push(this.current.join("\n"));
    this.current = [];
  }

  private push(op: string): void {
    this.current.push(op);
  }

  fillRect(x: number, y: number, w: number, h: number, rgb: [number, number, number]): void {
    this.push(`q ${rgb[0]} ${rgb[1]} ${rgb[2]} rg ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f Q`);
  }

  line(x1: number, y1: number, x2: number, y2: number): void {
    this.push(`q 0.86 0.84 0.80 RG 0.5 w ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S Q`);
  }

  text(value: string, x: number, y: number, size: number, opts?: { bold?: boolean; rgb?: [number, number, number]; align?: "left" | "right" }): void {
    const font = opts?.bold ? "/F2" : "/F1";
    const rgb = opts?.rgb ?? [0.16, 0.2, 0.26];
    const safe = pdfEscape(value);
    const width = pdfSafe(value).length * size * 0.5;
    const drawX = opts?.align === "right" ? x - width : x;
    this.push(`BT ${font} ${size} Tf ${rgb[0]} ${rgb[1]} ${rgb[2]} rg 1 0 0 1 ${drawX.toFixed(2)} ${y.toFixed(2)} Tm (${safe}) Tj ET`);
  }

  finish(): string[] {
    if (this.current.length > 0) {
      this.pages.push(this.current.join("\n"));
      this.current = [];
    }
    return [...this.pages];
  }
}

export function buildAnalyticsPdf(payload: ReportPayload): Buffer {
  const canvas = new PdfCanvas();
  const left = MARGIN;
  const tableWidth = PDF_COLUMNS.reduce((sum, column) => sum + column.width, 0);
  let y = PAGE_H - MARGIN;
  let pageNumber = 1;

  const drawTableHeader = () => {
    const headerTop = y;
    canvas.fillRect(left, headerTop - 16, tableWidth, 16, [0.12, 0.42, 0.27]);
    let x = left;
    for (const column of PDF_COLUMNS) {
      canvas.text(
        fitText(column.label, column.width - 6, 7),
        column.align === "right" ? x + column.width - 3 : x + 3,
        headerTop - 11,
        7,
        { bold: true, rgb: [1, 1, 1], align: column.align },
      );
      x += column.width;
    }
    y = headerTop - 16;
  };

  const startPage = () => {
    if (pageNumber > 1) {
      canvas.newPage();
      y = PAGE_H - MARGIN;
    }
    canvas.fillRect(left, y - 22, tableWidth, 22, [0.89, 0.95, 0.91]);
    canvas.text("Ruang Tinjauan - Daftar Akun & Rekap Trainee", left + 6, y - 15, 13, {
      bold: true,
      rgb: [0.12, 0.42, 0.27],
    });
    canvas.text(`Halaman ${pageNumber}`, left + tableWidth - 6, y - 14, 8, {
      rgb: [0.4, 0.43, 0.47],
      align: "right",
    });
    y -= 26;
    canvas.text(`${payload.propertyName}  |  Diekspor: ${payload.generatedAt}`, left, y, 8.2, {
      rgb: [0.32, 0.35, 0.38],
    });
    y -= 12;
    canvas.text(`Filter: ${payload.filterSummary}`, left, y, 8.2, { rgb: [0.32, 0.35, 0.38] });
    y -= 11;
    canvas.text(`Pengelompokan: ${payload.groupSummary}`, left, y, 8.2, { rgb: [0.32, 0.35, 0.38] });
    y -= 16;
    drawTableHeader();
    pageNumber += 1;
  };

  startPage();

  let lastGroup = "";
  let lastSubgroup = "";

  const ensureSpace = (needed: number) => {
    if (y - needed < MARGIN + 12) startPage();
  };

  for (const row of payload.rows) {
    if (row.group !== lastGroup) {
      ensureSpace(22);
      canvas.fillRect(left, y - 14, tableWidth, 14, [0.89, 0.95, 0.91]);
      canvas.text(fitText(`Kelompok: ${row.group}`, tableWidth - 10, 8), left + 4, y - 10, 8, {
        bold: true,
        rgb: [0.12, 0.42, 0.27],
      });
      y -= 14;
      lastGroup = row.group;
      lastSubgroup = "";
    }
    if (row.subgroup !== lastSubgroup) {
      ensureSpace(13);
      canvas.fillRect(left, y - 12.5, tableWidth, 12.5, [0.97, 0.96, 0.94]);
      canvas.text(fitText(`Subkelompok: ${row.subgroup}`, tableWidth - 10, 7.2), left + 8, y - 9, 7.2, {
        bold: true,
        rgb: [0.32, 0.35, 0.38],
      });
      y -= 12.5;
      lastSubgroup = row.subgroup;
    }
    ensureSpace(ROW_H);

    const statusText = `${row.accountStatus} | ${row.learningStatus}`;
    const roleDept = [row.role, row.department].filter(Boolean).join(" - ");
    const period = [row.trainingStart, row.trainingEnd].filter((part) => part && part !== "—").join(" - ") || "—";
    const aiSummary = row.aiSummary ? row.aiSummary.replace(/\s+/g, " ").trim() : "Belum ada";
    const cells = [
      row.name,
      row.username || "—",
      roleDept || "—",
      statusText,
      row.lastActive,
      period,
      row.duration,
      row.progress,
      row.aiScore,
      aiSummary,
    ];

    let x = left;
    PDF_COLUMNS.forEach((column, index) => {
      const value = fitText(cells[index] ?? "", column.width - 6, BODY_SIZE);
      canvas.text(
        value,
        column.align === "right" ? x + column.width - 3 : x + 3,
        y - 9,
        BODY_SIZE,
        { align: column.align },
      );
      x += column.width;
    });
    y -= ROW_H;
    canvas.line(left, y, left + tableWidth, y);
  }

  if (payload.rows.length === 0) {
    canvas.text("Tidak ada data pada filter ini.", left + 4, y - 14, 9, { rgb: [0.42, 0.45, 0.48] });
  }

  const streams = canvas.finish();
  const pageCount = Math.max(1, streams.length);
  const objects: Array<Buffer | string> = [];
  // 1 catalog, 2 pages, 3 F1, 4 F2, then page/content pairs from 5 onward.
  const firstPageObj = 5;
  const kids = Array.from({ length: pageCount }, (_, i) => `${firstPageObj + i * 2} 0 R`).join(" ");
  objects.push("<< /Type /Catalog /Pages 2 0 R >>");
  objects.push(`<< /Type /Pages /Kids [${kids}] /Count ${pageCount} >>`);
  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");

  for (let i = 0; i < pageCount; i += 1) {
    const contentObj = firstPageObj + i * 2 + 1;
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObj} 0 R >>`,
    );
    const stream = Buffer.from(streams[i], "latin1");
    const streamObj = Buffer.concat([
      Buffer.from(`<< /Length ${stream.length} >>\nstream\n`, "latin1"),
      stream,
      Buffer.from("\nendstream", "latin1"),
    ]);
    objects.push(streamObj);
  }

  const chunks: Buffer[] = [];
  chunks.push(Buffer.from("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n", "latin1"));
  let offset = chunks[0].length;
  const offsets: number[] = [0];
  objects.forEach((object, index) => {
    offsets.push(offset);
    const body = Buffer.isBuffer(object) ? object : Buffer.from(object, "latin1");
    const wrapped = Buffer.concat([
      Buffer.from(`${index + 1} 0 obj\n`, "latin1"),
      body,
      Buffer.from("\nendobj\n", "latin1"),
    ]);
    chunks.push(wrapped);
    offset += wrapped.length;
  });

  const xrefStart = offset;
  const xrefLines = [`xref`, `0 ${objects.length + 1}`, `0000000000 65535 f `];
  for (let i = 1; i <= objects.length; i += 1) {
    xrefLines.push(`${String(offsets[i]).padStart(10, "0")} 00000 n `);
  }
  const trailer = Buffer.from(
    `${xrefLines.join("\n")}\ntrailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`,
    "latin1",
  );
  chunks.push(trailer);
  return Buffer.concat(chunks);
}
