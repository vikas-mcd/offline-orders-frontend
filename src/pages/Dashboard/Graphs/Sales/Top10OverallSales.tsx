import { useEffect, useMemo, useState } from "react";
import PageMeta from "../../../../components/common/PageMeta";
import PageBreadcrumb from "../../../../components/common/PageBreadCrumb";
import ComponentCard from "../../../../components/common/ComponentCard";
import StateWiseSalesPieChart from "./components/StateWiseSalesPieChart";
import ThreePoWiseSalesPieChart from "./components/ThreePoWiseSalesPieChart";
import Top10OverallSalesBarChart from "./components/Top10OverallSalesBarChart";
import { getMonthStart, getToday, type SalesMetricType, typeOptions } from "./salesGraphShared";
import api from "../../../../lib/api";

type RegionOption = {
  regionId: number;
  regionName: string;
};

export default function Top10OverallSales() {
  const [fromDate, setFromDate] = useState(getMonthStart());
  const [toDate, setToDate] = useState(getToday());
  const [region, setRegion] = useState("all");
  const [type, setType] = useState<SalesMetricType>("total_cash_collection");
  const [regions, setRegions] = useState<RegionOption[]>([]);

  const maxDate = getToday();
  const isDateInvalid = useMemo(
    () => !fromDate || !toDate || fromDate > toDate,
    [fromDate, toDate],
  );

  const regionId = useMemo(() => {
    if (region === "all") return null;
    const parsed = Number(region);
    return Number.isNaN(parsed) ? null : parsed;
  }, [region]);

  useEffect(() => {
    let cancelled = false;

    const loadRegions = async () => {
      try {
        const response = await api.get("/master/regions");
        const payload = response.data;

        const rows = Array.isArray(payload)
          ? payload
          : Array.isArray((payload as { data?: unknown })?.data)
            ? ((payload as { data?: unknown[] }).data ?? [])
            : Array.isArray((payload as { items?: unknown })?.items)
              ? ((payload as { items?: unknown[] }).items ?? [])
              : [];

        const parsed = rows
          .map((item) => {
            if (!item || typeof item !== "object") return null;
            const row = item as Record<string, unknown>;

            const idRaw = row.region_id ?? row.regionId ?? row.id;
            const nameRaw = row.region_name ?? row.regionName ?? row.name;
            if (idRaw === undefined || nameRaw === undefined || nameRaw === null) {
              return null;
            }

            const id = Number(idRaw);
            if (Number.isNaN(id)) return null;

            return {
              regionId: id,
              regionName: String(nameRaw),
            };
          })
          .filter((item): item is RegionOption => item !== null);

        if (!cancelled) {
          setRegions(parsed);
        }
      } catch {
        if (!cancelled) {
          setRegions([]);
        }
      }
    };

    void loadRegions();

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div>
      <PageMeta title="Top 10 Overall Sales" description="" />
      <PageBreadcrumb pageTitle="Sales" />

      <div className="space-y-3">
        <div className="rounded-lg border border-gray-200 bg-white p-3 dark:border-gray-800 dark:bg-white/[0.03]">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-400">
                From Date
              </label>
              <input
                type="date"
                value={fromDate}
                max={toDate || maxDate}
                onChange={(event) => setFromDate(event.target.value)}
                className="h-10 w-full rounded-lg border border-gray-300 bg-transparent px-3 py-2 text-sm shadow-theme-xs focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-400">
                To Date
              </label>
              <input
                type="date"
                value={toDate}
                min={fromDate}
                max={maxDate}
                onChange={(event) => setToDate(event.target.value)}
                className="h-10 w-full rounded-lg border border-gray-300 bg-transparent px-3 py-2 text-sm shadow-theme-xs focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-400">
                Region
              </label>
              <select
                value={region}
                onChange={(event) => setRegion(event.target.value)}
                className="h-10 w-full rounded-lg border border-gray-300 bg-transparent px-3 py-2 text-sm shadow-theme-xs focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
              >
                <option value="all">All Regions</option>
                {regions.map((item) => (
                  <option key={item.regionId} value={String(item.regionId)}>
                    {item.regionName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-400">
                Type
              </label>
              <select
                value={type}
                onChange={(event) => setType(event.target.value as SalesMetricType)}
                className="h-10 w-full rounded-lg border border-gray-300 bg-transparent px-3 py-2 text-sm shadow-theme-xs focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
              >
                {typeOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {isDateInvalid && (
            <div className="mt-2 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs text-red-700 dark:border-red-900/40 dark:bg-red-900/20 dark:text-red-200">
              From date cannot be greater than to date.
            </div>
          )}
        </div>

        <ComponentCard title="Top 10 Overall Sales">
          <Top10OverallSalesBarChart
            fromDate={fromDate}
            toDate={toDate}
            regionId={regionId}
            type={type}
            isDateInvalid={isDateInvalid}
          />
        </ComponentCard>

        <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
          <ComponentCard title="State-wise Sales Pie">
            <StateWiseSalesPieChart
              fromDate={fromDate}
              toDate={toDate}
              type={type}
              isDateInvalid={isDateInvalid}
            />
          </ComponentCard>

          <ComponentCard title="3PO-wise Sales Pie">
            <ThreePoWiseSalesPieChart
              fromDate={fromDate}
              toDate={toDate}
              regionId={regionId}
              type={type}
              isDateInvalid={isDateInvalid}
            />
          </ComponentCard>
        </div>
      </div>
    </div>
  );
}
