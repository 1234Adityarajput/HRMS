import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";

export type ExportFormat = "csv" | "xlsx" | "pdf";

export interface ExportColumn<T> {
  key: keyof T | string;
  header: string;
  width?: number;
  formatter?: (row: T) => string | number | boolean | null | undefined;
}

export interface ExportPayload<T> {
  filename: string;
  title: string;
  subtitle?: string;
  columns: ExportColumn<T>[];
  rows: T[];
  generatedAt: string;
  generatedBy: string;
}

function resolveCellValue<T extends Record<string, unknown>>(
  row: T,
  col: ExportColumn<T>
): string | number | boolean {
  const raw = col.formatter
    ? col.formatter(row)
    : (row[col.key as keyof T] as unknown);
  if (raw === null || raw === undefined) return "";
  if (typeof raw === "number" || typeof raw === "boolean") return raw;
  return String(raw);
}

function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsvExport<T extends Record<string, unknown>>(
  payload: ExportPayload<T>
): { content: string; mimeType: string; filename: string } {
  const headers = payload.columns.map((c) => escapeCsvCell(c.header)).join(",");
  const lines = payload.rows.map((row) =>
    payload.columns
      .map((col) => escapeCsvCell(resolveCellValue(row, col)))
      .join(",")
  );

  return {
    content: [headers, ...lines].join("\r\n"),
    mimeType: "text/csv;charset=utf-8",
    filename: payload.filename.endsWith(".csv")
      ? payload.filename
      : `${payload.filename}.csv`,
  };
}

export interface DocumentExportAdapter {
  readonly format: ExportFormat;
  render<T extends Record<string, unknown>>(
    payload: ExportPayload<T>
  ): Promise<{ buffer: Buffer; mimeType: string; filename: string }>;
}

export class CsvExportAdapter implements DocumentExportAdapter {
  public readonly format: ExportFormat = "csv";

  async render<T extends Record<string, unknown>>(
    payload: ExportPayload<T>
  ): Promise<{ buffer: Buffer; mimeType: string; filename: string }> {
    const csv = buildCsvExport(payload);
    return {
      buffer: Buffer.from(csv.content, "utf-8"),
      mimeType: csv.mimeType,
      filename: csv.filename,
    };
  }
}

export class ExcelExportAdapter implements DocumentExportAdapter {
  public readonly format: ExportFormat = "xlsx";

  async render<T extends Record<string, unknown>>(
    payload: ExportPayload<T>
  ): Promise<{ buffer: Buffer; mimeType: string; filename: string }> {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = payload.generatedBy;
    workbook.created = new Date();

    const sheet = workbook.addWorksheet("Report");

    // Title block
    sheet.addRow([payload.title]);
    sheet.getRow(1).font = { bold: true, size: 14, color: { argb: "FF1E293B" } };
    sheet.addRow([
      `Generated: ${payload.generatedAt} | By: ${payload.generatedBy}${
        payload.subtitle ? ` | ${payload.subtitle}` : ""
      }`,
    ]);
    sheet.getRow(2).font = { size: 10, color: { argb: "FF64748B" } };
    sheet.addRow([]);

    // Headers
    const headerRow = sheet.addRow(payload.columns.map((c) => c.header));
    headerRow.eachCell((cell) => {
      cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF4F46E5" },
      };
      cell.alignment = { vertical: "middle", horizontal: "left" };
    });

    for (const row of payload.rows) {
      sheet.addRow(payload.columns.map((col) => resolveCellValue(row, col)));
    }

    payload.columns.forEach((col, index) => {
      const column = sheet.getColumn(index + 1);
      column.width = col.width ?? Math.max(col.header.length + 6, 16);
    });

    const arrayBuf = await workbook.xlsx.writeBuffer();
    return {
      buffer: Buffer.from(arrayBuf),
      mimeType:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      filename: payload.filename.endsWith(".xlsx")
        ? payload.filename
        : `${payload.filename}.xlsx`,
    };
  }
}

export class PdfExportAdapter implements DocumentExportAdapter {
  public readonly format: ExportFormat = "pdf";

  async render<T extends Record<string, unknown>>(
    payload: ExportPayload<T>
  ): Promise<{ buffer: Buffer; mimeType: string; filename: string }> {
    const doc = new PDFDocument({
      layout: "landscape",
      margin: 36,
      size: "A4",
    });

    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));

    const finished = new Promise<Buffer>((resolve, reject) => {
      doc.on("end", () => resolve(Buffer.concat(chunks)));
      doc.on("error", reject);
    });

    doc.fontSize(16).fillColor("#0F172A").text(payload.title);
    doc
      .moveDown(0.3)
      .fontSize(9)
      .fillColor("#64748B")
      .text(
        `Generated: ${payload.generatedAt}  |  By: ${payload.generatedBy}${
          payload.subtitle ? `  |  ${payload.subtitle}` : ""
        }`
      );
    doc.moveDown(0.8);

    const usableWidth = doc.page.width - 72;
    const colCount = Math.max(1, payload.columns.length);
    const colWidth = usableWidth / colCount;

    const drawHeader = () => {
      const y = doc.y;
      doc.rect(36, y, usableWidth, 20).fill("#4F46E5");
      doc.fillColor("#FFFFFF").fontSize(8.5);
      payload.columns.forEach((col, i) => {
        doc.text(col.header, 40 + i * colWidth, y + 5, {
          width: colWidth - 6,
          ellipsis: true,
          lineBreak: false,
        });
      });
      doc.y = y + 24;
    };

    drawHeader();

    if (payload.rows.length === 0) {
      doc
        .fontSize(10)
        .fillColor("#64748B")
        .text("No matching records found for this report criteria.", 36, doc.y + 8);
    } else {
      payload.rows.forEach((row, idx) => {
        if (doc.y > doc.page.height - 60) {
          doc.addPage();
          drawHeader();
        }
        const y = doc.y;
        if (idx % 2 === 1) {
          doc.rect(36, y - 2, usableWidth, 18).fill("#F8FAFC");
        }
        doc.fillColor("#0F172A").fontSize(8);
        payload.columns.forEach((col, i) => {
          doc.text(
            String(resolveCellValue(row, col)),
            40 + i * colWidth,
            y + 2,
            {
              width: colWidth - 6,
              ellipsis: true,
              lineBreak: false,
            }
          );
        });
        doc.y = y + 18;
      });
    }

    doc.end();
    const buffer = await finished;

    return {
      buffer,
      mimeType: "application/pdf",
      filename: payload.filename.endsWith(".pdf")
        ? payload.filename
        : `${payload.filename}.pdf`,
    };
  }
}

export function getExportAdapter(format: ExportFormat): DocumentExportAdapter {
  if (format === "xlsx") return new ExcelExportAdapter();
  if (format === "pdf") return new PdfExportAdapter();
  return new CsvExportAdapter();
}
