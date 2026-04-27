import React, { useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { useLocation } from "react-router";
import PageMeta from "../../../components/common/PageMeta";
import Button from "../../../components/ui/button/Button";

type ReportRow = Record<string, string | number | boolean | null>;

type CompPlannedResponse = {
  from_date?: string;
  to_date?: string;
  report_type?: string;
  reportType?: string;
  less_discount_and_packaging_charges_adjustment?: boolean;
  previous_from_date?: string;
  previous_to_date?: string;
  comp_stores?: ReportRow[];
  temp_closed_current_year?: ReportRow[];
  temp_closed_last_year?: ReportRow[];
  non_comp_stores?: ReportRow[];
  rows?: ReportRow[];
  [key: string]: unknown;
};

type DisplayRow = {
  stcd: string;
  restaurantName: string;
  ocName: string;
  omName: string;
  currentDays: string;
  salesPlan: string;
  salesActual: string;
  salesAchv: string;
  salesAvgPlan: string;
  salesAvgActual: string;
  gcPlan: string;
  gcActual: string;
  gcAchv: string;
  gcAvgPlan: string;
  gcAvgActual: string;
  acPlan: string;
  acActual: string;
  lastYearDays: string;
  lastYearSale: string;
  lastYearAvgSale: string;
  lastYearCompSale: string;
  lastYearGC: string;
  lastYearAvgGC: string;
  lastYearCompGC: string;
  lastYearAC: string;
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

const isNumericLike = (value: string) => {
  const trimmed = value.trim();
  if (!trimmed) return false;
  return /^-?[\d,.]+%?$/.test(trimmed);
};

const formatPrintedOn = () =>
  new Date().toLocaleString("en-US", {
    weekday: "long",
    month: "long",
    day: "2-digit",
    year: "numeric",
  });

const formatReportType = (reportType?: string) => {
  const value = String(reportType ?? "").trim();
  if (!value) return "-";

  const map: Record<string, string> = {
    in_store: "In Store",
    drive_thru: "Drive Thru",
    mccafe: "McCafe",
    mds: "MDS",
    desert_counter: "Desert Counter",
    breakfast: "Breakfast",
  };

  return map[value] ?? value;
};

const normalizeRows = (rows: ReportRow[]): DisplayRow[] => {
  return rows.map((row) => {
    const valueMap = buildRowValueMap(row);

    const openingDateRaw = getMappedValue(valueMap, [
      "opening_date",
      "opening date",
      "opendate",
      "store_opening_date",
    ]);

    const currentDaysRaw = getMappedValue(valueMap, ["current_days", "days", "curr_days", "days_current"]);
    const salesPlanRaw = getMappedValue(valueMap, ["planned_sales", "plan_sale", "plan_sales", "planned_sale"]);
    const salesActualRaw = getMappedValue(valueMap, ["current_actual_sale", "actual_sale", "actual_sales", "current_sale", "sale"]);
    const gcPlanRaw = getMappedValue(valueMap, ["planned_gc", "plan_gc"]);
    const gcActualRaw = getMappedValue(valueMap, ["actual_gc", "current_gc", "gc", "current_tc", "tc", "curr_tc"]);
    const acPlanRaw = getMappedValue(valueMap, ["plan_ac", "planned_ac"]);
    const acActualRaw = getMappedValue(valueMap, ["current_ac", "actual_ac", "ac"]);

    const lastYearDaysRaw = getMappedValue(valueMap, ["previous_days", "last_year_days", "ly_days", "days_ly", "last days"]);
    const lastYearSaleRaw = getMappedValue(valueMap, ["previous_total_sale", "last_year_sale", "ly_sale", "sale_ly", "last sale"]);
    const lastYearAvgSaleRaw = getMappedValue(valueMap, ["previous_avg_sale", "last_year_avg_sale", "ly_avg_sale", "avg_sale_ly"]);
    const lastYearCompSaleRaw = getMappedValue(valueMap, ["comp_sale_pct", "comp_sale", "comp sale", "compsale", "last_year_comp_sale"]);
    const lastYearGCRaw = getMappedValue(valueMap, ["previous_gc", "last_year_gc", "ly_gc", "gc_ly", "previous_tc", "last_year_tc", "ly_tc", "tc_ly"]);
    const lastYearAvgGCRaw = getMappedValue(valueMap, ["previous_avg_gc", "last_year_avg_gc", "ly_avg_gc", "avg_gc_ly", "previous_avg_tc", "last_year_avg_tc", "ly_avg_tc"]);
    const lastYearCompGCRaw = getMappedValue(valueMap, ["comp_gc_pct", "comp_gc", "comp gc", "compgc", "last_year_comp_gc", "comp_tc_pct", "comp_tc", "comp tc", "comptc", "last_year_comp_tc"]);
    const lastYearACRaw = getMappedValue(valueMap, ["previous_ac", "last_year_ac", "ly_ac", "ac_ly"]);
    const salesAchvRaw = getMappedValue(valueMap, ["sales_percentage_acheived", "sales_percentage_achieved", "sale_achv_pct", "sales_achv_pct", "sale_achv", "sales_achv", "sale_percent_achv", "sales_percent_achv"]);
    const gcAchvRaw = getMappedValue(valueMap, ["gc_percentage_acheived", "gc_percentage_achieved", "gc_achv_pct", "gc_achv", "gc_percent_achv"]);
    const currentAvgPlanSaleRaw = getMappedValue(valueMap, ["current_avg_plan_sale", "avg_plan_sale", "average_plan_sale", "avg_planned_sale"]);
    const currentAvgActualSaleRaw = getMappedValue(valueMap, ["current_avg_actual_sale", "avg_actual_sale", "average_actual_sale", "avg_sale", "current_avg_sale"]);
    const currentAvgPlanGCRaw = getMappedValue(valueMap, ["current_avg_plan_gc", "avg_plan_gc", "average_plan_gc", "avg_planned_gc"]);
    const currentAvgActualGCRaw = getMappedValue(valueMap, ["current_avg_actual_gc", "avg_actual_gc", "average_actual_gc", "avg_gc"]);

    const planSaleNum = parseNumber(salesPlanRaw);
    const planGcNum = parseNumber(gcPlanRaw);
    const actualSaleNum = parseNumber(salesActualRaw);
    const actualGcNum = parseNumber(gcActualRaw);
    const lySaleNum = parseNumber(lastYearSaleRaw);
    const lyGcNum = parseNumber(lastYearGCRaw);

    const acPlanComputed = planGcNum > 0 ? formatDecimal(planSaleNum / planGcNum) : "";
    const acActualComputed = actualGcNum > 0 ? formatDecimal(actualSaleNum / actualGcNum) : "";
    const acLastYearComputed = lyGcNum > 0 ? formatDecimal(lySaleNum / lyGcNum) : "";
    const salesAchvComputed = planSaleNum > 0 ? formatPercent(((actualSaleNum - planSaleNum) / planSaleNum) * 100) : "";
    const gcAchvComputed = planGcNum > 0 ? formatPercent(((actualGcNum - planGcNum) / planGcNum) * 100) : "";
    const lastYearDaysNum = parseNumber(lastYearDaysRaw);
    const lastYearAvgGcComputed = lastYearDaysNum > 0 ? formatDecimal(lyGcNum / lastYearDaysNum) : "";

    return {
      stcd: getMappedValue(valueMap, ["store_code", "stcd", "store code"]),
      restaurantName: getMappedValue(valueMap, ["store_name", "restaurant_name", "restaurant name", "name"]),
      ocName: getMappedValue(valueMap, ["oc_name", "oc", "oc manager", "ocmanager"]),
      omName: getMappedValue(valueMap, ["om_name", "om", "om manager", "ommanager"]),
      currentDays: formatInputNumber(currentDaysRaw, "int"),
      salesPlan: formatInputNumber(salesPlanRaw, "decimal"),
      salesActual: formatInputNumber(salesActualRaw, "decimal"),
      salesAchv: salesAchvRaw ? formatInputNumber(salesAchvRaw, "percent") : salesAchvComputed,
      salesAvgPlan: formatInputNumber(currentAvgPlanSaleRaw, "decimal"),
      salesAvgActual: formatInputNumber(currentAvgActualSaleRaw, "decimal"),
      gcPlan: formatInputNumber(gcPlanRaw, "int"),
      gcActual: formatInputNumber(gcActualRaw, "int"),
      gcAchv: gcAchvRaw ? formatInputNumber(gcAchvRaw, "percent") : gcAchvComputed,
      gcAvgPlan: formatInputNumber(currentAvgPlanGCRaw, "decimal"),
      gcAvgActual: formatInputNumber(currentAvgActualGCRaw, "decimal"),
      acPlan: acPlanRaw ? formatInputNumber(acPlanRaw, "decimal") : acPlanComputed,
      acActual: acActualRaw ? formatInputNumber(acActualRaw, "decimal") : acActualComputed,
      lastYearDays: formatInputNumber(lastYearDaysRaw, "int"),
      lastYearSale: formatInputNumber(lastYearSaleRaw, "decimal"),
      lastYearAvgSale: formatInputNumber(lastYearAvgSaleRaw, "decimal"),
      lastYearCompSale: formatInputNumber(lastYearCompSaleRaw, "percent"),
      lastYearGC: formatInputNumber(lastYearGCRaw, "int"),
      lastYearAvgGC: lastYearAvgGCRaw ? formatInputNumber(lastYearAvgGCRaw, "decimal") : lastYearAvgGcComputed,
      lastYearCompGC: formatInputNumber(lastYearCompGCRaw, "percent"),
      lastYearAC: lastYearACRaw ? formatInputNumber(lastYearACRaw, "decimal") : acLastYearComputed,
      state: getMappedValue(valueMap, ["state", "state_name"]),
      city: getMappedValue(valueMap, ["city", "city_name"]),
      openingDate: openingDateRaw ? formatDateDDMMYYYY(openingDateRaw) : "",
    };
  });
};

const toExportRows = (rows: DisplayRow[]) =>
  rows.map((row) => ({
    STCD: row.stcd,
    "Restaurant Name": row.restaurantName,
    OC: row.ocName,
    OM: row.omName,
    "Current Days": row.currentDays,
    "Plan Sale": row.salesPlan,
    "Actual Sale": row.salesActual,
    "Sale % Achv": row.salesAchv,
    "Avg Plan Sale": row.salesAvgPlan,
    "Avg Actual Sale": row.salesAvgActual,
    "Plan GC": row.gcPlan,
    "Actual GC": row.gcActual,
    "GC % Achv": row.gcAchv,
    "Avg Plan GC": row.gcAvgPlan,
    "Avg Actual GC": row.gcAvgActual,
    "Plan AC": row.acPlan,
    "Actual AC": row.acActual,
    "Last Year Days": row.lastYearDays,
    "Last Year Sale": row.lastYearSale,
    "Last Year Avg Sale": row.lastYearAvgSale,
    "Last Year Comp Sale": row.lastYearCompSale,
    "Last Year GC": row.lastYearGC,
    "Last Year Avg GC": row.lastYearAvgGC,
    "Last Year Comp GC": row.lastYearCompGC,
    "Last Year AC": row.lastYearAC,
    State: row.state,
    City: row.city,
    "Opening Date": row.openingDate,
  }));

const getTotalRow = (rows: DisplayRow[]): DisplayRow => {
  const currentDaysTotal = rows.reduce((sum, row) => sum + parseNumber(row.currentDays), 0);
  const salesPlanTotal = rows.reduce((sum, row) => sum + parseNumber(row.salesPlan), 0);
  const salesActualTotal = rows.reduce((sum, row) => sum + parseNumber(row.salesActual), 0);
  const gcPlanTotal = rows.reduce((sum, row) => sum + parseNumber(row.gcPlan), 0);
  const gcActualTotal = rows.reduce((sum, row) => sum + parseNumber(row.gcActual), 0);

  const lastYearDaysTotal = rows.reduce((sum, row) => sum + parseNumber(row.lastYearDays), 0);
  const lastYearSaleTotal = rows.reduce((sum, row) => sum + parseNumber(row.lastYearSale), 0);
  const lastYearGCTotal = rows.reduce((sum, row) => sum + parseNumber(row.lastYearGC), 0);

  const salesAchv = salesPlanTotal > 0 ? ((salesActualTotal - salesPlanTotal) / salesPlanTotal) * 100 : 0;
  const gcAchv = gcPlanTotal > 0 ? ((gcActualTotal - gcPlanTotal) / gcPlanTotal) * 100 : 0;

  const salesAvgPlan = currentDaysTotal > 0 ? salesPlanTotal / currentDaysTotal : 0;
  const salesAvgActual = currentDaysTotal > 0 ? salesActualTotal / currentDaysTotal : 0;
  const gcAvgPlan = currentDaysTotal > 0 ? gcPlanTotal / currentDaysTotal : 0;
  const gcAvgActual = currentDaysTotal > 0 ? gcActualTotal / currentDaysTotal : 0;

  const acPlan = gcPlanTotal > 0 ? salesPlanTotal / gcPlanTotal : 0;
  const acActual = gcActualTotal > 0 ? salesActualTotal / gcActualTotal : 0;

  const lastYearAvgSale = lastYearDaysTotal > 0 ? lastYearSaleTotal / lastYearDaysTotal : 0;
  const lastYearCompSale = lastYearSaleTotal > 0 ? ((salesActualTotal - lastYearSaleTotal) / lastYearSaleTotal) * 100 : 0;
  const lastYearAvgGC = lastYearDaysTotal > 0 ? lastYearGCTotal / lastYearDaysTotal : 0;
  const lastYearCompGC = lastYearGCTotal > 0 ? ((gcActualTotal - lastYearGCTotal) / lastYearGCTotal) * 100 : 0;
  const lastYearAC = lastYearGCTotal > 0 ? lastYearSaleTotal / lastYearGCTotal : 0;

  return {
    stcd: "",
    restaurantName: "Total",
    ocName: "",
    omName: "",
    currentDays: formatInteger(currentDaysTotal),
    salesPlan: formatDecimal(salesPlanTotal),
    salesActual: formatDecimal(salesActualTotal),
    salesAchv: formatPercent(salesAchv),
    salesAvgPlan: formatDecimal(salesAvgPlan),
    salesAvgActual: formatDecimal(salesAvgActual),
    gcPlan: formatInteger(gcPlanTotal),
    gcActual: formatInteger(gcActualTotal),
    gcAchv: formatPercent(gcAchv),
    gcAvgPlan: formatDecimal(gcAvgPlan),
    gcAvgActual: formatDecimal(gcAvgActual),
    acPlan: formatDecimal(acPlan),
    acActual: formatDecimal(acActual),
    lastYearDays: formatInteger(lastYearDaysTotal),
    lastYearSale: formatDecimal(lastYearSaleTotal),
    lastYearAvgSale: formatDecimal(lastYearAvgSale),
    lastYearCompSale: formatPercent(lastYearCompSale),
    lastYearGC: formatInteger(lastYearGCTotal),
    lastYearAvgGC: formatDecimal(lastYearAvgGC),
    lastYearCompGC: formatPercent(lastYearCompGC),
    lastYearAC: formatDecimal(lastYearAC),
    state: "",
    city: "",
    openingDate: "",
  };
};

const getAveragePerStorePerDayRow = (rows: DisplayRow[]): DisplayRow => {
  const currentDaysTotal = rows.reduce((sum, row) => sum + parseNumber(row.currentDays), 0);
  const salesPlanTotal = rows.reduce((sum, row) => sum + parseNumber(row.salesPlan), 0);
  const salesActualTotal = rows.reduce((sum, row) => sum + parseNumber(row.salesActual), 0);
  const gcPlanTotal = rows.reduce((sum, row) => sum + parseNumber(row.gcPlan), 0);
  const gcActualTotal = rows.reduce((sum, row) => sum + parseNumber(row.gcActual), 0);

  const lastYearDaysTotal = rows.reduce((sum, row) => sum + parseNumber(row.lastYearDays), 0);
  const lastYearSaleTotal = rows.reduce((sum, row) => sum + parseNumber(row.lastYearSale), 0);
  const lastYearGCTotal = rows.reduce((sum, row) => sum + parseNumber(row.lastYearGC), 0);

  const avgPlanSale = currentDaysTotal > 0 ? salesPlanTotal / currentDaysTotal : 0;
  const avgActualSale = currentDaysTotal > 0 ? salesActualTotal / currentDaysTotal : 0;
  const avgPlanGC = currentDaysTotal > 0 ? gcPlanTotal / currentDaysTotal : 0;
  const avgActualGC = currentDaysTotal > 0 ? gcActualTotal / currentDaysTotal : 0;

  const saleAchv = avgPlanSale > 0 ? ((avgActualSale - avgPlanSale) / avgPlanSale) * 100 : 0;
  const gcAchv = avgPlanGC > 0 ? ((avgActualGC - avgPlanGC) / avgPlanGC) * 100 : 0;

  const planAC = avgPlanGC > 0 ? avgPlanSale / avgPlanGC : 0;
  const actualAC = avgActualGC > 0 ? avgActualSale / avgActualGC : 0;

  const avgLastYearSale = lastYearDaysTotal > 0 ? lastYearSaleTotal / lastYearDaysTotal : 0;
  const avgLastYearGC = lastYearDaysTotal > 0 ? lastYearGCTotal / lastYearDaysTotal : 0;

  return {
    stcd: "Average",
    restaurantName: "per store per day",
    ocName: "",
    omName: "",
    currentDays: "",
    salesPlan: formatDecimal(avgPlanSale),
    salesActual: formatDecimal(avgActualSale),
    salesAchv: formatPercent(saleAchv),
    salesAvgPlan: formatDecimal(avgPlanSale),
    salesAvgActual: formatDecimal(avgActualSale),
    gcPlan: formatDecimal(avgPlanGC),
    gcActual: formatDecimal(avgActualGC),
    gcAchv: formatPercent(gcAchv),
    gcAvgPlan: formatDecimal(avgPlanGC),
    gcAvgActual: formatDecimal(avgActualGC),
    acPlan: formatDecimal(planAC),
    acActual: formatDecimal(actualAC),
    lastYearDays: "",
    lastYearSale: formatDecimal(avgLastYearSale),
    lastYearAvgSale: formatDecimal(avgLastYearSale),
    lastYearCompSale: "",
    lastYearGC: formatDecimal(avgLastYearGC),
    lastYearAvgGC: formatDecimal(avgLastYearGC),
    lastYearCompGC: "",
    lastYearAC: avgLastYearGC > 0 ? formatDecimal(avgLastYearSale / avgLastYearGC) : "",
    state: "",
    city: "",
    openingDate: "",
  };
};

const SPODCompReportResult: React.FC = () => {
  const location = useLocation();

  const stateData = (location.state as { data?: CompPlannedResponse } | null)?.data;
  const [reportData, setReportData] = useState<CompPlannedResponse | null>(stateData ?? null);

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
      setReportData(JSON.parse(persistedData) as CompPlannedResponse);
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

  const tempClosedCurrentYearSourceRows = useMemo(
    () => (Array.isArray(reportData?.temp_closed_current_year) ? reportData.temp_closed_current_year : [] as ReportRow[]),
    [reportData?.temp_closed_current_year],
  );

  const tempClosedLastYearSourceRows = useMemo(
    () => (Array.isArray(reportData?.temp_closed_last_year) ? reportData.temp_closed_last_year : [] as ReportRow[]),
    [reportData?.temp_closed_last_year],
  );

  const compTableRows = useMemo(() => normalizeRows(compSourceRows), [compSourceRows]);
  const nonCompTableRows = useMemo(() => normalizeRows(nonCompSourceRows), [nonCompSourceRows]);
  const tempClosedCurrentYearTableRows = useMemo(() => normalizeRows(tempClosedCurrentYearSourceRows), [tempClosedCurrentYearSourceRows]);
  const tempClosedLastYearTableRows = useMemo(() => normalizeRows(tempClosedLastYearSourceRows), [tempClosedLastYearSourceRows]);

  const compExportRows = useMemo(() => toExportRows(compTableRows), [compTableRows]);
  const nonCompExportRows = useMemo(() => toExportRows(nonCompTableRows), [nonCompTableRows]);
  const tempClosedCurrentYearExportRows = useMemo(() => toExportRows(tempClosedCurrentYearTableRows), [tempClosedCurrentYearTableRows]);
  const tempClosedLastYearExportRows = useMemo(() => toExportRows(tempClosedLastYearTableRows), [tempClosedLastYearTableRows]);

  const reportTitle = reportData?.less_discount_and_packaging_charges_adjustment
    ? "[984] SPOD Comp Report (Date Wise) Less Discount"
    : "[984] SPOD Comp Report (Date Wise)";

  const allSectionRows = useMemo(
    () => [
      ...compTableRows,
      ...tempClosedCurrentYearTableRows,
      ...tempClosedLastYearTableRows,
      ...nonCompTableRows,
    ],
    [compTableRows, tempClosedCurrentYearTableRows, tempClosedLastYearTableRows, nonCompTableRows],
  );

  const systemWideTotalRow = useMemo(() => getTotalRow(allSectionRows), [allSectionRows]);
  const systemWideAverageRow = useMemo(() => getAveragePerStorePerDayRow(allSectionRows), [allSectionRows]);

  const exportExcel = () => {
    if (!compExportRows.length && !tempClosedCurrentYearExportRows.length && !tempClosedLastYearExportRows.length && !nonCompExportRows.length) return;

    const workbook = XLSX.utils.book_new();

    if (compExportRows.length) {
      const compWorksheet = XLSX.utils.json_to_sheet(compExportRows);
      XLSX.utils.book_append_sheet(workbook, compWorksheet, "Comp Stores");
    }

    if (tempClosedCurrentYearExportRows.length) {
      const tempClosedCurrentYearWorksheet = XLSX.utils.json_to_sheet(tempClosedCurrentYearExportRows);
      XLSX.utils.book_append_sheet(workbook, tempClosedCurrentYearWorksheet, "Temp Closed Current Year");
    }

    if (tempClosedLastYearExportRows.length) {
      const tempClosedLastYearWorksheet = XLSX.utils.json_to_sheet(tempClosedLastYearExportRows);
      XLSX.utils.book_append_sheet(workbook, tempClosedLastYearWorksheet, "Temp Closed Last Year");
    }

    if (nonCompExportRows.length) {
      const nonCompWorksheet = XLSX.utils.json_to_sheet(nonCompExportRows);
      XLSX.utils.book_append_sheet(workbook, nonCompWorksheet, "Non Comp Stores");
    }

    XLSX.writeFile(workbook, `spod_comp_report_${reportData?.from_date ?? "from"}_${reportData?.to_date ?? "to"}.xlsx`);
  };

  const exportPdf = () => {
    if (!compExportRows.length && !tempClosedCurrentYearExportRows.length && !tempClosedLastYearExportRows.length && !nonCompExportRows.length) return;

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
    nextY = renderPdfTable("Temp Closed Current Year", tempClosedCurrentYearExportRows, nextY);
    nextY = renderPdfTable("Temp Closed Last Year", tempClosedLastYearExportRows, nextY);
    nextY = renderPdfTable("Non Comp Stores", nonCompExportRows, nextY);

    pdf.setFontSize(12);
    pdf.text("SPOD Comp Report (984)", 16, 20);

    pdf.save(`spod_comp_report_${reportData?.from_date ?? "from"}_${reportData?.to_date ?? "to"}.pdf`);
  };

  const renderTable = (title: string, tableRows: DisplayRow[]) => (
      <table className="min-w-[2200px] border-collapse">
        <thead>
          <tr className="text-gray-900 border-none">
            <th className="whitespace-nowrap border border-black px-2 py-1 text-left text-[10px] font-semibold" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
              {title}
            </th>
            <th colSpan={27} className="px-2 py-1 text-[10px]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
              &nbsp;
            </th>
          </tr>
          <tr className="bg-[#666666] text-[#ffffff]">
            <th rowSpan={3} className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold uppercase tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>STCD</th>
            <th rowSpan={3} className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold uppercase tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>Restaurant Name</th>
            <th rowSpan={3} className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold uppercase tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>OC</th>
            <th rowSpan={3} className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold uppercase tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>OM</th>
            <th rowSpan={3} className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold uppercase tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>Days</th>
            <th colSpan={12} className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold uppercase tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>Current Period</th>
            <th colSpan={8} className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold uppercase tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>Last Year</th>
            <th rowSpan={3} className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold uppercase tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>State</th>
            <th rowSpan={3} className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold uppercase tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>City</th>
            <th rowSpan={3} className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold uppercase tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>Opening Date</th>
          </tr>
          <tr className="bg-[#666666]">
            <th colSpan={5} className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold uppercase tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>Sales</th>
            <th colSpan={5} className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold uppercase tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>GCs</th>
            <th colSpan={2} className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold uppercase tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>AC</th>

            <th rowSpan={2} className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold uppercase tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>Days</th>
            <th colSpan={3} className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold uppercase tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>Sales</th>
            <th colSpan={3} className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold uppercase tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>GCs</th>
            <th colSpan={1} className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold uppercase tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>AC</th>
          </tr>
          <tr className="bg-[#666666]">
            <th className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>Plan Sale</th>
            <th className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>Actual Sale</th>
            <th className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>Sale % Achv</th>
            <th className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>Avg Plan Sale</th>
            <th className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>Avg. Actual Sale</th>

            <th className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>Plan GC</th>
            <th className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>Actual GC</th>
            <th className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>GC % Achv</th>
            <th className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>Avg Plan GC</th>
            <th className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>Avg. Actual GC</th>

            <th className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>Plan AC</th>
            <th className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>Actual AC</th>

            <th className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>Sale</th>
            <th className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>Avg Sale</th>
            <th className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>Comp Sale</th>

            <th className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>GC</th>
            <th className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>Avg GC</th>
            <th className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>Comp GC</th>

            <th className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold tracking-wider text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>AC</th>
          </tr>
        </thead>
        <tbody className="bg-white">
          {tableRows.length === 0 ? (
            <tr>
              <td className="border border-black px-3 py-4 text-sm text-gray-500" colSpan={28}>
                No rows returned for selected filters.
              </td>
            </tr>
          ) : (
            tableRows.map((row, index) => {
              const cells = [
                row.stcd,
                row.restaurantName,
                row.ocName,
                row.omName,
                row.currentDays,
                row.salesPlan,
                row.salesActual,
                row.salesAchv,
                row.salesAvgPlan,
                row.salesAvgActual,
                row.gcPlan,
                row.gcActual,
                row.gcAchv,
                row.gcAvgPlan,
                row.gcAvgActual,
                row.acPlan,
                row.acActual,
                row.lastYearDays,
                row.lastYearSale,
                row.lastYearAvgSale,
                row.lastYearCompSale,
                row.lastYearGC,
                row.lastYearAvgGC,
                row.lastYearCompGC,
                row.lastYearAC,
                row.state,
                row.city,
                row.openingDate,
              ];

              return (
                <tr key={`row-${index}`} className="bg-white">
                  {cells.map((value, columnIndex) => (
                    <td
                      key={`${index}-${columnIndex}`}
                      className={`whitespace-nowrap border border-black px-2 py-1 text-[10px] text-gray-900 ${
                        columnIndex === 0
                          ? "text-center"
                          : isNumericLike(String(value ?? ""))
                          ? "text-right"
                          : "text-center"
                      }`}
                      style={{ fontFamily: "Verdana, Arial, sans-serif" }}
                    >
                      {String(value ?? "")}
                    </td>
                  ))}
                </tr>
              );
            })
          )}

          {(() => {
            const totalRow = getTotalRow(tableRows);
            const averageRow = getAveragePerStorePerDayRow(tableRows);
            const totalCells = [
              totalRow.stcd,
              totalRow.restaurantName,
              totalRow.ocName,
              totalRow.omName,
              totalRow.currentDays,
              totalRow.salesPlan,
              totalRow.salesActual,
              totalRow.salesAchv,
              totalRow.salesAvgPlan,
              totalRow.salesAvgActual,
              totalRow.gcPlan,
              totalRow.gcActual,
              totalRow.gcAchv,
              totalRow.gcAvgPlan,
              totalRow.gcAvgActual,
              totalRow.acPlan,
              totalRow.acActual,
              totalRow.lastYearDays,
              totalRow.lastYearSale,
              totalRow.lastYearAvgSale,
              totalRow.lastYearCompSale,
              totalRow.lastYearGC,
              totalRow.lastYearAvgGC,
              totalRow.lastYearCompGC,
              totalRow.lastYearAC,
              totalRow.state,
              totalRow.city,
              totalRow.openingDate,
            ];

            const averageCells = [
              averageRow.stcd,
              averageRow.restaurantName,
              averageRow.ocName,
              averageRow.omName,
              averageRow.currentDays,
              averageRow.salesPlan,
              averageRow.salesActual,
              averageRow.salesAchv,
              averageRow.salesAvgPlan,
              averageRow.salesAvgActual,
              averageRow.gcPlan,
              averageRow.gcActual,
              averageRow.gcAchv,
              averageRow.gcAvgPlan,
              averageRow.gcAvgActual,
              averageRow.acPlan,
              averageRow.acActual,
              averageRow.lastYearDays,
              averageRow.lastYearSale,
              averageRow.lastYearAvgSale,
              averageRow.lastYearCompSale,
              averageRow.lastYearGC,
              averageRow.lastYearAvgGC,
              averageRow.lastYearCompGC,
              averageRow.lastYearAC,
              averageRow.state,
              averageRow.city,
              averageRow.openingDate,
            ];

            return (
              <>
                <tr className="bg-gray-100 font-semibold">
                  {totalCells.map((value, columnIndex) => (
                    <td
                      key={`total-${columnIndex}`}
                      className={`whitespace-nowrap border border-black px-2 py-1 text-[10px] text-gray-900 ${
                        columnIndex === 0
                          ? "text-center"
                          : isNumericLike(String(value ?? ""))
                          ? "text-right"
                          : "text-center"
                      }`}
                      style={{ fontFamily: "Verdana, Arial, sans-serif" }}
                    >
                      {String(value ?? "")}
                    </td>
                  ))}
                </tr>

                <tr className="bg-gray-100 font-semibold">
                  {averageCells.map((value, columnIndex) => (
                    <td
                      key={`avg-${columnIndex}`}
                      className={`whitespace-nowrap border border-black px-2 py-1 text-[10px] text-gray-900 ${
                        columnIndex === 0
                          ? "text-center"
                          : isNumericLike(String(value ?? ""))
                          ? "text-right"
                          : "text-center"
                      }`}
                      style={{ fontFamily: "Verdana, Arial, sans-serif" }}
                    >
                      {String(value ?? "")}
                    </td>
                  ))}
                </tr>
              </>
            );
          })()}
        </tbody>
      </table>
  );

  return (
    <>
      <PageMeta title="SPOD Comp Report (984) Result" description="SPOD Comp Report (984) Result" />
      <div className="min-h-screen bg-white">
        <div className="mx-auto max-w-[2200px] rounded border border-gray-300 bg-white p-5">
          <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <h1 className="text-xl font-semibold text-gray-900"></h1>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                onClick={exportExcel}
                disabled={!compExportRows.length && !tempClosedCurrentYearExportRows.length && !tempClosedLastYearExportRows.length && !nonCompExportRows.length}
              >
                Export Excel
              </Button>
              <Button
                variant="outline"
                onClick={exportPdf}
                disabled={!compExportRows.length && !tempClosedCurrentYearExportRows.length && !tempClosedLastYearExportRows.length && !nonCompExportRows.length}
              >
                Export PDF
              </Button>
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
                <div className="mt-1 text-sm font-medium text-gray-900">
                  Report Type: {formatReportType(reportData.report_type ?? reportData.reportType)}
                </div>
                <div className="mt-1 text-xs font-medium text-gray-700">Printed On: {formatPrintedOn()}</div>
              </div>

              <div className="overflow-x-auto">
                {renderTable("Comp Stores", compTableRows)}

                <div className="mt-5">
                  {renderTable("Temp Closed Current Year", tempClosedCurrentYearTableRows)}
                </div>

                <div className="mt-5">
                  {renderTable("Temp Closed Last Year", tempClosedLastYearTableRows)}
                </div>

                <div className="mt-5">
                  {renderTable("Non Comp Stores", nonCompTableRows)}
                </div>

                {allSectionRows.length > 0 && (
                  <div className="mt-6">
                    <table className="w-full min-w-[2200px] border-collapse">
                    <thead>
                      <tr className="text-gray-900 border-none">
                        <th className="whitespace-nowrap border border-black px-2 py-1 text-left text-[10px] font-semibold" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          System wide
                        </th>
                        <th colSpan={13} className="px-2 py-1 text-[10px]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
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
                          Plan Sale
                        </th>
                        <th className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          Actual Sale
                        </th>
                        <th className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          Sale % Achv
                        </th>
                        <th className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          Avg Plan Sale
                        </th>
                        <th className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          Avg Actual Sale
                        </th>
                        <th className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          Plan GC
                        </th>
                        <th className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          Actual GC
                        </th>
                        <th className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          GC % Achv
                        </th>
                        <th className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          Avg Plan GC
                        </th>
                        <th className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          Avg Actual GC
                        </th>
                        <th className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          Plan AC
                        </th>
                        <th className="whitespace-nowrap border border-black px-2 py-1 text-center text-[10px] font-semibold text-[#ffffff]" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          Actual AC
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white">
                      <tr className="bg-gray-100 font-semibold">
                        <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          Total
                        </td>
                        <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          {systemWideTotalRow.currentDays}
                        </td>
                        <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          {systemWideTotalRow.salesPlan}
                        </td>
                        <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          {systemWideTotalRow.salesActual}
                        </td>
                        <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          {systemWideTotalRow.salesAchv}
                        </td>
                        <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          {systemWideTotalRow.salesAvgPlan}
                        </td>
                        <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          {systemWideTotalRow.salesAvgActual}
                        </td>
                        <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          {systemWideTotalRow.gcPlan}
                        </td>
                        <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          {systemWideTotalRow.gcActual}
                        </td>
                        <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          {systemWideTotalRow.gcAchv}
                        </td>
                        <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          {systemWideTotalRow.gcAvgPlan}
                        </td>
                        <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          {systemWideTotalRow.gcAvgActual}
                        </td>
                        <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          {systemWideTotalRow.acPlan}
                        </td>
                        <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          {systemWideTotalRow.acActual}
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
                          {systemWideAverageRow.salesPlan}
                        </td>
                        <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          {systemWideAverageRow.salesActual}
                        </td>
                        <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          {systemWideAverageRow.salesAchv}
                        </td>
                        <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          {systemWideAverageRow.salesAvgPlan}
                        </td>
                        <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          {systemWideAverageRow.salesAvgActual}
                        </td>
                        <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          {systemWideAverageRow.gcPlan}
                        </td>
                        <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          {systemWideAverageRow.gcActual}
                        </td>
                        <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          {systemWideAverageRow.gcAchv}
                        </td>
                        <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          {systemWideAverageRow.gcAvgPlan}
                        </td>
                        <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          {systemWideAverageRow.gcAvgActual}
                        </td>
                        <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          {systemWideAverageRow.acPlan}
                        </td>
                        <td className="whitespace-nowrap border border-black px-2 py-1 text-right text-[10px] text-gray-900" style={{ fontFamily: "Verdana, Arial, sans-serif" }}>
                          {systemWideAverageRow.acActual}
                        </td>
                      </tr>
                    </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
};

export default SPODCompReportResult;
