"use client";

import { Download, FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ExportButtonsProps<T extends object> {
  data: T[];
  filename: string;
  disabled?: boolean;
}

function escapeCsvValue(val: unknown): string {
  if (val === null || val === undefined) return "";
  const str = typeof val === "object" ? JSON.stringify(val) : String(val);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function ExportButtons<T extends object>({
  data,
  filename,
  disabled,
}: ExportButtonsProps<T>) {
  const handleExportCsv = () => {
    if (!data.length) return;
    const headers = Object.keys(data[0] as Record<string, unknown>);
    const rows = data.map((row) =>
      headers
        .map((h) => escapeCsvValue((row as Record<string, unknown>)[h]))
        .join(",")
    );
    const csvContent = [headers.join(","), ...rows].join("\r\n");
    downloadBlob(
      new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" }),
      `${filename}.csv`
    );
  };

  const handleExportExcel = () => {
    if (!data.length) return;
    const headers = Object.keys(data[0] as Record<string, unknown>);
    const headerHtml = headers
      .map((h) => `<th style="font-weight:bold;background:#f3f4f6;">${h}</th>`)
      .join("");
    const rowsHtml = data
      .map((row) => {
        const cells = headers
          .map((h) => {
            const val = (row as Record<string, unknown>)[h];
            const str =
              val === null || val === undefined
                ? ""
                : typeof val === "object"
                  ? JSON.stringify(val)
                  : String(val);
            return `<td>${str.replace(/</g, "&lt;").replace(/>/g, "&gt;")}</td>`;
          })
          .join("");
        return `<tr>${cells}</tr>`;
      })
      .join("");

    const excelHtml = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
        <head><meta charset="utf-8" /></head>
        <body><table border="1"><thead><tr>${headerHtml}</tr></thead><tbody>${rowsHtml}</tbody></table></body>
      </html>
    `;
    downloadBlob(
      new Blob([excelHtml], { type: "application/vnd.ms-excel;charset=utf-8;" }),
      `${filename}.xls`
    );
  };

  const isDisabled = disabled || data.length === 0;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={isDisabled}
        onClick={handleExportCsv}
      >
        <Download className="mr-1.5 h-3.5 w-3.5" />
        Export CSV
      </Button>
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={isDisabled}
        onClick={handleExportExcel}
      >
        <FileSpreadsheet className="mr-1.5 h-3.5 w-3.5" />
        Export Excel
      </Button>
    </div>
  );
}
