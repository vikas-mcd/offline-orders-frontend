import React, { useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { useLocation } from "react-router";
import PageMeta from "../../../components/common/PageMeta";
import Button from "../../../components/ui/button/Button";

type ReportRow = Record<string, string | number | boolean | null>;

type MTDCompResponse = {
  from_date?: string;
  to_date?: string;
  less_discount_and_packaging_charges_adjustment?: boolean;
  previous_from_date?: string;
  previous_to_date?: string;
  current_period_label?: string;
  previous_period_label?: string;
  comp_stores?: ReportRow[];
  non_comp_stores?: ReportRow[];
  rows?: ReportRow[];
  [key: string]: unknown;
};

type DisplayRow = {
  stcd: string;
  restaurantName: string;
  currentDays: string;
  currentSale: string;
  currentAvgSale: string;
  currentTC: string;
  currentAC: string;
  lastYearDays: string;
  lastYearSale: string;
  lastYearCompSale: string;
  lastYearTC: string;
  lastYearCompTC: string;
  state: string;
  city: string;
  openingDate: string;
};

const formatDateDDMMYYYY = (dateValue?: string) => {
  if (!dateValue) return "-";
  const parts = dateValue.split("-");
  if (parts.length !== 3) return dateValue;
  const [year, month, day] = parts;
  return `${day}-${month}-${year}`;
};

const parseNumber = (value: string) => {
  const trimmed = value.trim();
  if (!trimmed) return 0;
  const cleaned = trimmed.replace(/,/g, "").replace(/%/g, "");
  const num = Number(cleaned);
  return Number.isNaN(num) ? 0 : num;
};

const formatDecimal = (value: number, fractionDigits = 2) => {
  if (!Number.isFinite(value)) return "";
  return value.toLocaleString("en-US", {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
};

const formatInteger = (value: number) => {
  if (!Number.isFinite(value)) return "";
  return value.toLocaleString("en-US", { maximumFractionDigits: 0 });
};

const formatPercent = (value: number) => {
  if (!Number.isFinite(value)) return "";
  return `${value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}%`;
};

const formatInputNumber = (
  value: string,
  type: "int" | "decimal" | "percent",
  fractionDigits = 2,
) => {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) return "";

  const hasPercent = trimmed.includes("%");
  const numeric = parseNumber(trimmed);

  if (!Number.isFinite(numeric)) return trimmed;

  if (type === "int") return formatInteger(numeric);
  if (type === "percent" || hasPercent) return formatPercent(numeric);
  return formatDecimal(numeric, fractionDigits);
};

const isNumericLike = (value: string) => {
  const trimmed = value.trim();
  if (!trimmed) return false;
  return /^-?[\d,.]+%?$/.test(trimmed);
};

const normalizeKey = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");

const buildRowValueMap = (row: ReportRow) => {
  const map = new Map<string, string>();
  Object.keys(row).forEach((key) => {
    map.set(normalizeKey(key), String(row[key] ?? ""));
  });
  return map;
};

const getMappedValue = (valueMap: Map<string, string>, candidates: string[]) => {
  for (const candidate of candidates) {
    const found = valueMap.get(normalizeKey(candidate));
    if (found !== undefined) return found;
  }
  return "";
};

const getRowVariant = (row: Record<string, string>) => {
  const merged = Object.values(row).join(" ").trim().toLowerCase();
  if (merged.includes("average") && merged.includes("per store")) return "average";
  if (merged.includes("total")) return "total";
  return "normal";
};

const formatPrintedOn = () =>
  new Date().toLocaleString("en-US", {
    weekday: "long",
    month: "long",
    day: "2-digit",
    year: "numeric",
  });

const normalizeRows = (rows: ReportRow[]): DisplayRow[] => {
  return rows.map((row) => {
    const valueMap = buildRowValueMap(row);

    const openingDateRaw = getMappedValue(valueMap, [
      "opening_date",
      "opening date",
      "opendate",
      "store_opening_date",
    ]);

    return {
      stcd: getMappedValue(valueMap, ["store_code", "stcd", "store code"]),
      restaurantName: getMappedValue(valueMap, ["store_name", "restaurant_name", "restaurant name", "name"]),
      currentDays: formatInputNumber(getMappedValue(valueMap, ["current_days", "days", "curr_days", "days_current"]), "int"),
      currentSale: formatInputNumber(getMappedValue(valueMap, ["current_total_sale", "current_sale", "sale", "curr_sale", "sale_current"]), "decimal"),
      currentAvgSale: formatInputNumber(getMappedValue(valueMap, ["current_avg_sale", "avg_sale", "avg sale", "avg", "average_sale", "avgsale"]), "decimal"),
      currentTC: formatInputNumber(getMappedValue(valueMap, ["current_tc", "tc", "curr_tc"]), "int"),
      currentAC: formatInputNumber(getMappedValue(valueMap, ["current_ac", "ac", "curr_ac"]), "decimal"),
      lastYearDays: formatInputNumber(getMappedValue(valueMap, ["previous_days", "last_year_days", "ly_days", "days_ly", "last days"]), "int"),
      lastYearSale: formatInputNumber(getMappedValue(valueMap, ["previous_total_sale", "last_year_sale", "ly_sale", "sale_ly", "last sale"]), "decimal"),
      lastYearCompSale: formatInputNumber(getMappedValue(valueMap, ["comp_sale_pct", "comp_sale", "comp sale", "compsale", "last_year_comp_sale"]), "percent"),
      lastYearTC: formatInputNumber(getMappedValue(valueMap, ["previous_tc", "last_year_tc", "ly_tc", "tc_ly", "last tc"]), "int"),
      lastYearCompTC: formatInputNumber(getMappedValue(valueMap, ["comp_tc_pct", "comp_tc", "comp tc", "comptc", "last_year_comp_tc"]), "percent"),
      state: getMappedValue(valueMap, ["state", "state_name"]),
      city: getMappedValue(valueMap, ["city", "city_name"]),
      openingDate: openingDateRaw ? formatDateDDMMYYYY(openingDateRaw) : "",
    };
  });
};

const getSummaryRows = (rows: DisplayRow[]) => {
  const detailRows = rows.filter((row) => {
    const variant = getRowVariant({
      stcd: row.stcd,
      restaurantName: row.restaurantName,
      currentDays: row.currentDays,
      currentSale: row.currentSale,
      currentAvgSale: row.currentAvgSale,
      currentTC: row.currentTC,
      currentAC: row.currentAC,
      lastYearDays: row.lastYearDays,
      lastYearSale: row.lastYearSale,
      lastYearCompSale: row.lastYearCompSale,
      lastYearTC: row.lastYearTC,
      lastYearCompTC: row.lastYearCompTC,
      state: row.state,
      city: row.city,
      openingDate: row.openingDate,
    });
    return variant === "normal";
  });

  const currentDaysTotal = detailRows.reduce((sum, row) => sum + parseNumber(row.currentDays), 0);
  const currentSaleTotal = detailRows.reduce((sum, row) => sum + parseNumber(row.currentSale), 0);
  const currentTCTotal = detailRows.reduce((sum, row) => sum + parseNumber(row.currentTC), 0);

  const lastYearDaysTotal = detailRows.reduce((sum, row) => sum + parseNumber(row.lastYearDays), 0);
  const lastYearSaleTotal = detailRows.reduce((sum, row) => sum + parseNumber(row.lastYearSale), 0);
  const lastYearTCTotal = detailRows.reduce((sum, row) => sum + parseNumber(row.lastYearTC), 0);

  const currentACTotal = currentTCTotal ? currentSaleTotal / currentTCTotal : 0;
  const compSalePct = lastYearSaleTotal ? ((currentSaleTotal - lastYearSaleTotal) / lastYearSaleTotal) * 100 : 0;
  const compTCPct = lastYearTCTotal ? ((currentTCTotal - lastYearTCTotal) / lastYearTCTotal) * 100 : 0;

  const avgCurrentSalePerStorePerDay = currentDaysTotal ? currentSaleTotal / currentDaysTotal : 0;
  const avgCurrentTCPerStorePerDay = currentDaysTotal ? currentTCTotal / currentDaysTotal : 0;
  const avgLastYearSalePerStorePerDay = lastYearDaysTotal ? lastYearSaleTotal / lastYearDaysTotal : 0;
  const avgLastYearTCPerStorePerDay = lastYearDaysTotal ? lastYearTCTotal / lastYearDaysTotal : 0;

  const totalRow: DisplayRow = {
    stcd: "",
    restaurantName: "Total",
    currentDays: formatInteger(currentDaysTotal),
    currentSale: formatDecimal(currentSaleTotal),
    currentAvgSale: "",
    currentTC: formatInteger(currentTCTotal),
    currentAC: formatDecimal(currentACTotal),
    lastYearDays: formatInteger(lastYearDaysTotal),
    lastYearSale: formatDecimal(lastYearSaleTotal),
    lastYearCompSale: formatPercent(compSalePct),
    lastYearTC: formatInteger(lastYearTCTotal),
    lastYearCompTC: formatPercent(compTCPct),
    state: "",
    city: "",
    openingDate: "",
  };

  const averageRow: DisplayRow = {
    stcd: "Average",
    restaurantName: "per store per day",
    currentDays: "",
    currentSale: formatDecimal(avgCurrentSalePerStorePerDay),
    currentAvgSale: "",
    currentTC: formatDecimal(avgCurrentTCPerStorePerDay),
    currentAC: "",
    lastYearDays: "",
    lastYearSale: formatDecimal(avgLastYearSalePerStorePerDay),
    lastYearCompSale: "",
    lastYearTC: formatDecimal(avgLastYearTCPerStorePerDay),
    lastYearCompTC: "",
    state: "",
    city: "",
    openingDate: "",
  };

  return { totalRow, averageRow };
};

const getSystemWideSummary = (rows: DisplayRow[]) => {
  const detailRows = rows.filter((row) => {
    const variant = getRowVariant({
      stcd: row.stcd,
      restaurantName: row.restaurantName,
      currentDays: row.currentDays,
      currentSale: row.currentSale,
      currentAvgSale: row.currentAvgSale,
      currentTC: row.currentTC,
      currentAC: row.currentAC,
      lastYearDays: row.lastYearDays,
      lastYearSale: row.lastYearSale,
      lastYearCompSale: row.lastYearCompSale,
      lastYearTC: row.lastYearTC,
      lastYearCompTC: row.lastYearCompTC,
      state: row.state,
      city: row.city,
      openingDate: row.openingDate,
    });
    return variant === "normal";
  });

  const totalDays = detailRows.reduce((sum, row) => sum + parseNumber(row.currentDays), 0);
  const totalSale = detailRows.reduce((sum, row) => sum + parseNumber(row.currentSale), 0);
  const totalTC = detailRows.reduce((sum, row) => sum + parseNumber(row.currentTC), 0);
  const totalAC = totalTC ? totalSale / totalTC : 0;

  const avgSalePerStorePerDay = totalDays ? totalSale / totalDays : 0;
  const avgTCPerStorePerDay = totalDays ? totalTC / totalDays : 0;

  return {
    totalDays: formatInteger(totalDays),
    totalSale: formatDecimal(totalSale),
    totalTC: formatInteger(totalTC),
    totalAC: formatDecimal(totalAC),
    avgSalePerStorePerDay: formatDecimal(avgSalePerStorePerDay),
    avgTCPerStorePerDay: formatDecimal(avgTCPerStorePerDay),
  };
};

const toExportRows = (rows: DisplayRow[]) =>
  rows.map((row) => ({
    STCD: row.stcd,
    "Restaurant Name": row.restaurantName,
    Days: row.currentDays,
    "Current Period Sale": row.currentSale,
    "Current Period Avg. Sale": row.currentAvgSale,
    "Current Period TC": row.currentTC,
    "Current Period AC": row.currentAC,
    "Last Year Days": row.lastYearDays,
    "Last Year Sale": row.lastYearSale,
    "Last Year Comp Sale": row.lastYearCompSale,
    "Last Year TC": row.lastYearTC,
    "Last Year Comp TC": row.lastYearCompTC,
    State: row.state,
    City: row.city,
    "Opening Date": row.openingDate,
  }));

type SummaryRows = ReturnType<typeof getSummaryRows>;

const MTDCompReportResult: React.FC = () => {
  const location = useLocation();

  const stateData = (location.state as { data?: MTDCompResponse } | null)?.data;
  const [reportData, setReportData] = useState<MTDCompResponse | null>(stateData ?? null);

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
      setReportData(JSON.parse(persistedData) as MTDCompResponse);
    } catch {
      setReportData(null);
    }
  }, [location.search, stateData]);

  const compSourceRows = useMemo(() => {
    if (Array.isArray(reportData?.comp_stores)) return reportData.comp_stores;
    if (Array.isArray(reportData?.rows)) return reportData.rows;
    return [] as ReportRow[];
  }, [reportData?.comp_stores, reportData?.rows]);

  const nonCompSourceRows = useMemo(
    () => (Array.isArray(reportData?.non_comp_stores) ? reportData.non_comp_stores : [] as ReportRow[]),
    [reportData?.non_comp_stores],
  );

  const compTableRows = useMemo(() => normalizeRows(compSourceRows), [compSourceRows]);
  const nonCompTableRows = useMemo(() => normalizeRows(nonCompSourceRows), [nonCompSourceRows]);

  const compExportRows = useMemo(() => toExportRows(compTableRows), [compTableRows]);
  const nonCompExportRows = useMemo(() => toExportRows(nonCompTableRows), [nonCompTableRows]);

  const compSummaryRows = useMemo(() => getSummaryRows(compTableRows), [compTableRows]);
  const nonCompSummaryRows = useMemo(() => getSummaryRows(nonCompTableRows), [nonCompTableRows]);
  const systemWideSummary = useMemo(
    () => getSystemWideSummary([...compTableRows, ...nonCompTableRows]),
    [compTableRows, nonCompTableRows],
  );

  const isNewMTDCompReport = location.pathname.includes("/reports/mtd-comp-report-new/");
  const baseReportCode = isNewMTDCompReport ? "983" : "258";
  const reportName = isNewMTDCompReport ? "MTD Comp Report New" : "MTD Comp Report";
  const reportTitle = reportData?.less_discount_and_packaging_charges_adjustment
    ? `[${baseReportCode}] ${reportName} (Date Wise) Less Discount`
    : `[${baseReportCode}] ${reportName} (Date Wise)`;

  const exportExcel = () => {
    if (!compExportRows.length && !nonCompExportRows.length) return;

    const workbook = XLSX.utils.book_new();

    if (compExportRows.length) {
      const compWorksheet = XLSX.utils.json_to_sheet(compExportRows);
      XLSX.utils.book_append_sheet(workbook, compWorksheet, "Comp Stores");
    }

    if (nonCompExportRows.length) {
      const nonCompWorksheet = XLSX.utils.json_to_sheet(nonCompExportRows);
      XLSX.utils.book_append_sheet(workbook, nonCompWorksheet, "Non Comp Stores");
    }

    XLSX.writeFile(workbook, `mtd_comp_report_${reportData?.from_date ?? "from"}_${reportData?.to_date ?? "to"}.xlsx`);
  };

  const exportPdf = () => {
    if (!compExportRows.length && !nonCompExportRows.length) return;

    const pdf = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });

    const renderPdfTable = (title: string, rows: Record<string, string>[], startY: number) => {
      if (!rows.length) return startY;

      pdf.setFontSize(10);
      pdf.text(title, 16, startY);

      autoTable(pdf, {
        startY: startY + 6,
        head: [Object.keys(rows[0])],
        body: rows.map((row) => Object.keys(row).map((column) => String(row[column as keyof typeof row] ?? ""))),
        styles: { fontSize: 7, cellPadding: 3 },
        headStyles: { fillColor: [102, 102, 102], textColor: [255, 255, 255] },
        margin: { right: 16, bottom: 16, left: 16 },
      });

      const lastY = (pdf as any).lastAutoTable?.finalY ?? startY + 20;
      return lastY + 14;
    };

    let nextY = 30;
    nextY = renderPdfTable("Comp Stores", compExportRows, nextY);
    nextY = renderPdfTable("Non Comp Stores", nonCompExportRows, nextY);

    pdf.setFontSize(12);
    pdf.text(`${reportName} (${baseReportCode})`, 16, 20);

    pdf.save(`mtd_comp_report_${reportData?.from_date ?? "from"}_${reportData?.to_date ?? "to"}.pdf`);
  };

  const renderTable = (
    title: string,
    tableRows: DisplayRow[],
    summaryRows: SummaryRows,
    showPreviousColumns = true,
  ) => (
    <div className="overflow-x-auto">
      <table className="min-w-full border-collapse">
        <thead>
          <tr className="text-gray-900 border-none">
            <th className="whitespace-nowrap border border-black px-2 py-1 text-left text-[10px] font-semibold" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
              {title}
            </th>
            <th colSpan={showPreviousColumns ? 14 : 9} className="px-2 py-1 text-[10px]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
              &nbsp;
            </th>
          </tr>
          <tr className="bg-[#666666] text-[#ffffff]">
            <th rowSpan={2} className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold uppercase tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>STCD</th>
            <th rowSpan={2} className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold uppercase tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>Restaurant Name</th>
            <th rowSpan={2} className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold uppercase tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>Days</th>
            <th colSpan={4} className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold uppercase tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>Current Period</th>
            {showPreviousColumns && (
              <>
                <th rowSpan={2} className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold uppercase tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>Days</th>
                <th colSpan={4} className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold uppercase tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>Previous Period</th>
              </>
            )}
            <th rowSpan={2} className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold uppercase tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>State</th>
            <th rowSpan={2} className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold uppercase tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>City</th>
            <th rowSpan={2} className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold uppercase tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>Opening Date</th>
          </tr>
          <tr className="bg-[#666666]">
            <th className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold uppercase tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>Sale</th>
            <th className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold uppercase tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>Avg. Sale</th>
            <th className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold uppercase tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>TC</th>
            <th className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold uppercase tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>AC</th>
            {showPreviousColumns && (
              <>
                <th className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold uppercase tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>Sale</th>
                <th className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold uppercase tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>Comp Sale</th>
                <th className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold uppercase tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>TC</th>
                <th className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold uppercase tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>Comp TC</th>
              </>
            )}
          </tr>
        </thead>
        <tbody className="bg-white">
          {tableRows.length === 0 ? (
            <tr>
              <td className="border border-black px-3 py-4 text-sm text-gray-500" colSpan={showPreviousColumns ? 15 : 10}>
                No rows returned for selected filters.
              </td>
            </tr>
          ) : (
            tableRows.map((row, index) => {
              const rowVariant = getRowVariant({
                stcd: row.stcd,
                restaurantName: row.restaurantName,
                currentDays: row.currentDays,
                currentSale: row.currentSale,
                currentAvgSale: row.currentAvgSale,
                currentTC: row.currentTC,
                currentAC: row.currentAC,
                lastYearDays: row.lastYearDays,
                lastYearSale: row.lastYearSale,
                lastYearCompSale: row.lastYearCompSale,
                lastYearTC: row.lastYearTC,
                lastYearCompTC: row.lastYearCompTC,
                state: row.state,
                city: row.city,
                openingDate: row.openingDate,
              });
              const isSummaryRow = rowVariant === "total" || rowVariant === "average";

              return (
              <tr
                key={`row-${index}`}
                className={isSummaryRow ? "bg-gray-100" : "bg-white"}
              >
                {[
                  row.stcd,
                  row.restaurantName,
                  row.currentDays,
                  row.currentSale,
                  row.currentAvgSale,
                  row.currentTC,
                  row.currentAC,
                  ...(showPreviousColumns
                    ? [
                        row.lastYearDays,
                        row.lastYearSale,
                        row.lastYearCompSale,
                        row.lastYearTC,
                        row.lastYearCompTC,
                      ]
                    : []),
                  row.state,
                  row.city,
                  row.openingDate,
                ].map((value, columnIndex) => (
                  <td
                    key={`${index}-${columnIndex}`}
                    className={`whitespace-nowrap border border-black px-2 py-1 text-[10px] text-gray-900 ${
                      columnIndex === 0
                        ? "text-center"
                        : isNumericLike(String(value ?? ""))
                        ? "text-right"
                        : "text-center"
                    } ${isSummaryRow ? "font-semibold" : "font-normal"}`}
                    style={{ fontFamily: "Verdana, Arial, sans-serif" }}
                  >
                    {String(value ?? "")}
                  </td>
                ))}
              </tr>
            );
          })
          )}

          {tableRows.length > 0 && (
            <>
              <tr className="bg-gray-100 font-semibold">
                <td colSpan={2} className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                  Total
                </td>
                <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>{summaryRows.totalRow.currentDays}</td>
                <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>{summaryRows.totalRow.currentSale}</td>
                <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>{summaryRows.totalRow.currentAvgSale}</td>
                <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>{summaryRows.totalRow.currentTC}</td>
                <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>{summaryRows.totalRow.currentAC}</td>
                {showPreviousColumns && (
                  <>
                    <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>{summaryRows.totalRow.lastYearDays}</td>
                    <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>{summaryRows.totalRow.lastYearSale}</td>
                    <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>{summaryRows.totalRow.lastYearCompSale}</td>
                    <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>{summaryRows.totalRow.lastYearTC}</td>
                    <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>{summaryRows.totalRow.lastYearCompTC}</td>
                  </>
                )}
                <td className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>&nbsp;</td>
                <td className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>&nbsp;</td>
                <td className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>&nbsp;</td>
              </tr>

              <tr className="bg-gray-100 font-semibold">
                <td colSpan={2} className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                  Average per store per day
                </td>
                <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>&nbsp;</td>
                <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>{summaryRows.averageRow.currentSale}</td>
                <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>&nbsp;</td>
                <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>{summaryRows.averageRow.currentTC}</td>
                <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>&nbsp;</td>
                {showPreviousColumns && (
                  <>
                    <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>&nbsp;</td>
                    <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>{summaryRows.averageRow.lastYearSale}</td>
                    <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>&nbsp;</td>
                    <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>{summaryRows.averageRow.lastYearTC}</td>
                    <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>&nbsp;</td>
                  </>
                )}
                <td className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>&nbsp;</td>
                <td className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>&nbsp;</td>
                <td className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>&nbsp;</td>
              </tr>
            </>
          )}
        </tbody>
      </table>
    </div>
  );

  return (
    <>
      <PageMeta title={`${reportName} (${baseReportCode}) Result`} description={`${reportName} (${baseReportCode}) Result`} />
      <div className="min-h-screen bg-white">
        <div className="mx-auto max-w-[1800px] rounded border border-gray-300 bg-white p-5">
          <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <h1 className="text-xl font-semibold text-gray-900"></h1>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" onClick={exportExcel} disabled={!compExportRows.length && !nonCompExportRows.length}>Export Excel</Button>
              <Button variant="outline" onClick={exportPdf} disabled={!compExportRows.length && !nonCompExportRows.length}>Export PDF</Button>
            </div>
          </div>

          {!reportData ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-600 dark:border-red-900/40 dark:bg-red-500/10">
              No report data found. Please generate the report again.
            </div>
          ) : (
            <>
              <div className="mb-4 p-3 text-center">
                <div className="text-lg font-semibold text-gray-900">Home Office</div>
                <div className="text-xs text-gray-700">Delhi, India.</div>
                <div className="mt-2 text-sm font-semibold text-gray-900">{reportTitle}</div>
                <div className="mt-1 text-sm font-medium text-gray-900">
                  From: {formatDateDDMMYYYY(reportData.from_date)} &nbsp; To: {formatDateDDMMYYYY(reportData.to_date)}
                </div>
                <div className="mt-1 text-xs font-medium text-gray-700">
                  Printed On: {formatPrintedOn()}
                </div>
              </div>

              {renderTable("Comp Stores", compTableRows, compSummaryRows)}

              {nonCompTableRows.length > 0 && (
                <div className="mt-5">
                  {renderTable("Non Comp Stores", nonCompTableRows, nonCompSummaryRows, false)}
                </div>
              )}

              {(compTableRows.length > 0 || nonCompTableRows.length > 0) && (
                <div className="mt-6 overflow-x-auto">
                  <table className="w-full min-w-full border-collapse">
                    <thead>
                      <tr className="text-gray-900 border-none">
                        <th className="whitespace-nowrap border border-black px-2 py-1 text-left text-[10px] font-semibold" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          System wide
                        </th>
                        <th colSpan={4} className="px-2 py-1 text-[10px]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          &nbsp;
                        </th>
                      </tr>
                      <tr className="bg-[#666666]">
                        <th className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          &nbsp;
                        </th>
                        <th className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          Days
                        </th>
                        <th className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          Sale
                        </th>
                        <th className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          TC
                        </th>
                        <th className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          AC
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white">
                      <tr className="bg-gray-100 font-semibold">
                        <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          Total
                        </td>
                        <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          {systemWideSummary.totalDays}
                        </td>
                        <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          {systemWideSummary.totalSale}
                        </td>
                        <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          {systemWideSummary.totalTC}
                        </td>
                        <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          {systemWideSummary.totalAC}
                        </td>
                      </tr>
                      <tr className="bg-gray-100 font-semibold">
                        <td className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          Average Per Store Per Day
                        </td>
                        <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          &nbsp;
                        </td>
                        <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          {systemWideSummary.avgSalePerStorePerDay}
                        </td>
                        <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          {systemWideSummary.avgTCPerStorePerDay}
                        </td>
                        <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          &nbsp;
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
};

export default MTDCompReportResult;
