"use client";

import { usePathname } from "next/navigation";
import { Download, FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";

function extractTableData(): { headers: string[]; rows: string[][] } | null {
  if (typeof document === "undefined") return null;
  const table = document.querySelector("main table");
  if (!table) return null;

  const headerCells = Array.from(table.querySelectorAll("thead th"));
  const headers = headerCells.map((th) => (th.textContent ?? "").trim());

  const bodyRows = Array.from(table.querySelectorAll("tbody tr"));
  const rows = bodyRows
    .map((tr) =>
      Array.from(tr.querySelectorAll("td")).map((td) =>
        (td.textContent ?? "").replace(/\s+/g, " ").trim()
      )
    )
    .filter((r) => r.length > 0);

  if (rows.length === 0) return null;
  return { headers, rows };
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

function escapeCsv(val: string): string {
  if (/[",\n\r]/.test(val)) return `"${val.replace(/"/g, '""')}"`;
  return val;
}

export function GlobalExportButtons({ filename }: { filename: string }) {
  const pathname = usePathname();
  if (!pathname || pathname === "/dashboard") return null;

  const safeName =
    filename
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "export";

  const handleCsv = () => {
    const data = extractTableData();
    if (!data) return;
    const lines = [
      ...(data.headers.length ? [data.headers.map(escapeCsv).join(",")] : []),
      ...data.rows.map((r) => r.map(escapeCsv).join(",")),
    ];
    downloadBlob(
      new Blob(["\uFEFF" + lines.join("\r\n")], {
        type: "text/csv;charset=utf-8;",
      }),
      `${safeName}.csv`
    );
  };

  const handleExcel = () => {
    const data = extractTableData();
    if (!data) return;
    const ths = data.headers
      .map((h) => `<th style="font-weight:bold;background:#f3f4f6;">${h}</th>`)
      .join("");
    const trs = data.rows
      .map(
        (r) =>
          `<tr>${r
            .map((c) => `<td>${c.replace(/</g, "&lt;").replace(/>/g, "&gt;")}</td>`)
            .join("")}</tr>`
      )
      .join("");
    const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8" /></head><body><table border="1">${ths ? `<thead><tr>${ths}</tr></thead>` : ""}<tbody>${trs}</tbody></table></body></html>`;
    downloadBlob(
      new Blob([html], { type: "application/vnd.ms-excel;charset=utf-8;" }),
      `${safeName}.xls`
    );
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button type="button" size="sm" variant="outline" onClick={handleCsv}>
        <Download className="mr-1.5 h-3.5 w-3.5" />
        Export CSV
      </Button>
      <Button type="button" size="sm" variant="outline" onClick={handleExcel}>
        <FileSpreadsheet className="mr-1.5 h-3.5 w-3.5" />
        Export Excel
      </Button>
    </div>
  );
}
