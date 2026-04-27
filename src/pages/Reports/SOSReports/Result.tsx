import React, { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router";
import * as XLSX from "xlsx";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import PageMeta from "../../../components/common/PageMeta";
import Button from "../../../components/ui/button/Button";

type SOSRow = Record<string, string | number | boolean | null>;

type SOSReportResponse = {
  from_date: string;
  to_date: string;
  selected_store_codes: string;
  report_type: string;
  span_minutes: number;
  sw_ratio: boolean;
  omwise: boolean;
  rows: SOSRow[];
};

const hiddenColumns = new Set(["store_code", "store_name", "report_date", "slot_start", "slot_end"]);

const toPlainTableRows = (rawRows: SOSRow[]) =>
  rawRows.map((row) => {
    const tableRow: Record<string, string> = {};
    Object.keys(row).forEach((key) => {
      tableRow[key] = String(row[key] ?? "");
    });
    return tableRow;
  });

const formatHHMM = (value: unknown) => {
  const raw = String(value ?? "").trim();
  if (!raw) return "";

  const digits = raw.replace(/\D/g, "");
  if (!digits) return raw;

  const padded = digits.padStart(4, "0").slice(-4);
  const hh = padded.slice(0, 2);
  const mm = padded.slice(2, 4);
  return `${hh}:${mm}`;
};

const toTableRows = (rawRows: SOSRow[], includeTimeColumn = true) => {
  return rawRows.map((rawRow) => {
    const row = { ...rawRow };

    const slotStart = row.slot_start;
    const slotEnd = row.slot_end;
    const formattedSlotStart = formatHHMM(slotStart);
    const formattedSlotEnd = formatHHMM(slotEnd);

    const tableRow: Record<string, string> = {};

    if (includeTimeColumn) {
      tableRow.time =
        formattedSlotStart && formattedSlotEnd
          ? `${formattedSlotStart} - ${formattedSlotEnd}`
          : "";
    }

    Object.keys(row).forEach((key) => {
      if (hiddenColumns.has(key)) return;
      tableRow[key] = String(row[key] ?? "");
    });

    return tableRow;
  });
};

const formatLabel = (value: string) =>
  value
    .replace(/_/g, " ")
    .replace(/%/g, " %")
    .trim();

const normalizeColumnKey = (value: string) => value.toLowerCase().replace(/\s+/g, "").trim();

const shouldPreserveRawColumn = (column: string) => {
  const key = normalizeColumnKey(column);
  return (
    key.includes("code") ||
    key.includes("name") ||
    key.includes("date") ||
    key.includes("time") ||
    key.includes("city") ||
    key.includes("state")
  );
};

const formatNumberLikeValue = (value: string, column: string) => {
  if (!value.trim()) return value;
  if (shouldPreserveRawColumn(column)) return value;

  const hasPercent = value.includes("%");
  const cleaned = value.replace(/,/g, "").replace(/%/g, "").trim();

  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return value;

  const parsed = Number(cleaned);
  if (Number.isNaN(parsed)) return value;

  const decimals = cleaned.includes(".") ? cleaned.split(".")[1].length : 0;
  const formatted = parsed.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

  return hasPercent ? `${formatted}%` : formatted;
};

const isTimeColumn = (column: string) => column.trim().toLowerCase() === "time";

const isTotalRow = (
  row: Record<string, string>,
  rowIndex: number,
  totalRows: number,
  swRatio: boolean,
) => {
  if (swRatio) return false;
  return rowIndex === totalRows - 1 && !String(row.time ?? "").trim();
};

const reportTypeLabelMap: Record<string, string> = {
  veg: "Veg",
  nonveg: "Non-Veg",
  "veg+nonveg": "Veg + Non-Veg",
  "front-counter": "Front Counter",
  "drive-thru": "Drive-Thru",
  delivery: "Delivery",
};

const formatDateDDMMYYYY = (dateValue?: string) => {
  if (!dateValue) return "-";
  const parts = dateValue.split("-");
  if (parts.length !== 3) return dateValue;
  const [year, month, day] = parts;
  return `${day}-${month}-${year}`;
};

const SOSReportsResult: React.FC = () => {
  const location = useLocation();

  const stateData = (location.state as { data?: SOSReportResponse } | null)?.data;
  const [reportData, setReportData] = useState<SOSReportResponse | null>(stateData ?? null);

  useEffect(() => {
    if (stateData) {
      setReportData(stateData);
      return;
    }

    const params = new URLSearchParams(location.search);
    const reportId = params.get("reportId");
    if (!reportId) return;

    const persistedData = localStorage.getItem(reportId);
    if (!persistedData) return;

    try {
      setReportData(JSON.parse(persistedData) as SOSReportResponse);
    } catch {
      setReportData(null);
    }
  }, [location.search, stateData]);

  const rows = reportData?.rows ?? [];
  const shouldIncludeTimeColumn = !reportData?.omwise;

  const tableRows = useMemo(
    () => (reportData?.sw_ratio ? toPlainTableRows(rows) : toTableRows(rows, shouldIncludeTimeColumn)),
    [rows, reportData?.sw_ratio, shouldIncludeTimeColumn],
  );

  const columns = useMemo(() => {
    if (!tableRows.length) return [] as string[];
    return Object.keys(tableRows[0]).filter((column) => shouldIncludeTimeColumn || !isTimeColumn(column));
  }, [tableRows]);

  const exportRows = useMemo(
    () =>
      tableRows.map((row) => {
        const exportRow: Record<string, string> = {};
        columns.forEach((column) => {
          exportRow[column] = formatNumberLikeValue(String(row[column] ?? ""), column);
        });
        return exportRow;
      }),
    [tableRows, columns],
  );

  const exportExcel = () => {
    if (!exportRows.length) return;

    const worksheet = XLSX.utils.json_to_sheet(exportRows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "SOS Report");
    XLSX.writeFile(workbook, `sos_report_${reportData?.from_date}_${reportData?.to_date}.xlsx`);
  };

  const exportPdf = () => {
    if (!exportRows.length) return;

    const pdf = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });

    autoTable(pdf, {
      head: [columns.map((column) => formatLabel(column))],
      body: exportRows.map((row) => columns.map((column) => String(row[column] ?? ""))),
      styles: { fontSize: 7, cellPadding: 3 },
      headStyles: { fillColor: [59, 130, 246] },
      margin: { top: 50, right: 16, bottom: 16, left: 16 },
      didDrawPage: () => {
        pdf.setFontSize(12);
        pdf.text("SOS Report", 16, 30);
      },
    });

    pdf.save(`sos_report_${reportData?.from_date}_${reportData?.to_date}.pdf`);
  };

  return (
    <>
      <PageMeta title="SOS Reports Result" description="SOS Reports Result" />
      <div className="min-h-screen bg-gray-50 px-4 py-6 dark:bg-gray-950 md:px-8">
      <div className="mx-auto max-w-[1600px] rounded-2xl border border-gray-200 bg-white p-5 shadow-theme-sm dark:border-gray-800 dark:bg-gray-900">
        <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <h1 className="text-xl font-semibold text-gray-900 dark:text-white/90">SOS Reports Result</h1>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={exportExcel} disabled={!tableRows.length}>Export Excel</Button>
            <Button variant="outline" onClick={exportPdf} disabled={!tableRows.length}>Export PDF</Button>
          </div>
        </div>

        {!reportData ? (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-600 dark:border-red-900/40 dark:bg-red-500/10">
            No report data found. Please generate the report again.
          </div>
        ) : (
          <>
            <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div className="rounded-xl border border-gray-200 bg-gray-50 p-3 dark:border-gray-800 dark:bg-gray-800/60">
                <div className="text-xs text-gray-500 dark:text-gray-400">From</div>
                <div className="text-sm font-medium text-gray-900 dark:text-white/90">{formatDateDDMMYYYY(reportData.from_date)}</div>
              </div>
              <div className="rounded-xl border border-gray-200 bg-gray-50 p-3 dark:border-gray-800 dark:bg-gray-800/60">
                <div className="text-xs text-gray-500 dark:text-gray-400">To</div>
                <div className="text-sm font-medium text-gray-900 dark:text-white/90">{formatDateDDMMYYYY(reportData.to_date)}</div>
              </div>
              <div className="rounded-xl border border-gray-200 bg-gray-50 p-3 dark:border-gray-800 dark:bg-gray-800/60">
                <div className="text-xs text-gray-500 dark:text-gray-400">Report Type</div>
                <div className="text-sm font-medium text-gray-900 dark:text-white/90">{reportTypeLabelMap[reportData.report_type] ?? reportData.report_type}</div>
              </div>
            </div>

            <div className="mb-5 rounded-xl border border-gray-200 bg-gray-50 p-3 dark:border-gray-800 dark:bg-gray-800/60">
              <div className="text-xs text-gray-500 dark:text-gray-400">Stores</div>
              <div className="mt-1 whitespace-normal break-words text-sm font-medium text-gray-900 dark:text-white/90">
                {reportData.selected_store_codes || "-"}
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
              <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-800">
                <thead className="bg-[#666666] text-[#ffffff]">
                  <tr>
                    {columns.map((column) => (
                      <th
                        key={column}
                        className="whitespace-nowrap px-3 py-2 text-left text-xs font-semibold uppercase tracking-wider text-[#ffffff]"
                      >
                        {formatLabel(column)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white dark:divide-gray-800 dark:bg-gray-900">
                  {tableRows.length === 0 ? (
                    <tr>
                      <td className="px-3 py-4 text-sm text-gray-500 dark:text-gray-400" colSpan={Math.max(columns.length, 1)}>
                        No rows returned for selected filters.
                      </td>
                    </tr>
                  ) : (
                    tableRows.map((row, index) => (
                      <tr
                        key={`row-${index}`}
                        className={
                          isTotalRow(row, index, tableRows.length, Boolean(reportData?.sw_ratio))
                            ? "bg-[#666666] text-[#ffffff]"
                            : "odd:bg-white even:bg-gray-50/50 dark:odd:bg-gray-900 dark:even:bg-gray-800/30"
                        }
                      >
                        {columns.map((column) => (
                          <td
                            key={`${index}-${column}`}
                            className={`whitespace-nowrap px-3 py-2 text-sm ${
                              isTotalRow(row, index, tableRows.length, Boolean(reportData?.sw_ratio))
                                ? "bg-[#666666] font-medium text-[#ffffff]"
                                : !reportData?.sw_ratio && isTimeColumn(column)
                                ? "bg-[#666666] font-medium text-[#ffffff]"
                                : "text-gray-700 dark:text-gray-300"
                            }`}
                          >
                            {formatNumberLikeValue(String(row[column] ?? ""), column)}
                          </td>
                        ))}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
      </div>
    </>
  );
};

export default SOSReportsResult;
