import React, { useEffect, useState } from "react";
import api from "../../lib/api";
import { useSidebar } from "../../context/SidebarContext";
import MultiSelect from "../../components/form/MultiSelect";

interface SyncStatus {
  business_date: string;
  is_synced: boolean;
  status: string | null;
  failure_category?: string | null;
}

interface Store {
  store_code: string;
  location_name: string;
  sync: SyncStatus[];
}

interface MatrixData {
  month_year: string;
  days: string[];
  stores: Store[];
}

type SummaryCounts = {
  notSynced: number;
  success: number;
  failed: number;
  other: number;
};

type FailureBreakdown = Record<string, number>;

const getCurrentMonthInputValue = () => {
  const now = new Date();
  const year = String(now.getFullYear());
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
};

const inputMonthToMonthYear = (value: string) => {
  // value: YYYY-MM => MMYYYY
  const [year, month] = value.split("-");
  if (!year || !month) return "";
  return `${month}${year}`;
};

const isFutureBusinessDate = (businessDate: string) => {
  if (!businessDate || businessDate.length !== 8) return false;

  const year = Number(businessDate.slice(0, 4));
  const month = Number(businessDate.slice(4, 6));
  const day = Number(businessDate.slice(6, 8));
  if (!year || !month || !day) return false;

  const date = new Date(year, month - 1, day);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return date.getTime() > today.getTime();
};

const statusColor = (sync: SyncStatus, isFuture: boolean) => {
  if (isFuture) return "bg-white";
  if (!sync.is_synced && sync.status === null) return "bg-gray-300";
  if (sync.is_synced && sync.status === "FAILED") {
    switch (sync.failure_category) {
      case "FILE_NOT_AVAILABLE":
        return "bg-red-300";
      case "CORRUPTED_OR_UNZIP_FAILED":
        return "bg-red-500";
      default:
        return "bg-red-400";
    }
  }
  if (sync.is_synced && sync.status === "SUCCESS") return "bg-green-400";
  return "bg-gray-100";
};

const ReportsSyncing: React.FC = () => {
  const { isExpanded, isHovered, isMobileOpen } = useSidebar();

  const [data, setData] = useState<MatrixData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedStoreCodes, setSelectedStoreCodes] = useState<string[]>([]);
  const [monthInput, setMonthInput] = useState(getCurrentMonthInputValue());
  const [activeFailureCategory, setActiveFailureCategory] = useState<string | null>(null);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window === "undefined" ? true : window.matchMedia("(min-width: 1024px)").matches,
  );

  useEffect(() => {
    setLoading(true);
    setError(null);

    const monthYear = inputMonthToMonthYear(monthInput);

    api
      .post("/dashboard/report-generation-matrix", { month_year: monthYear })
      .then((res) => setData(res.data))
      .catch((err) => {
        const message =
          typeof err === "string"
            ? err
            : (err?.message ?? "Failed to load report syncing data");
        setError(message);
      })
      .finally(() => setLoading(false));
  }, [monthInput]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const media = window.matchMedia("(min-width: 1024px)");
    const onChange = () => setIsDesktop(media.matches);

    onChange();
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  if (loading) return <div>Loading...</div>;
  if (error) return <div className="text-red-600">{error}</div>;
  if (!data) return <div>No data available</div>;

  const maxMonthInput = getCurrentMonthInputValue();

  const storeOptions = data.stores.map((store) => ({
    value: store.store_code,
    text: `${store.store_code} - ${store.location_name}`,
  }));

  const visibleStores = selectedStoreCodes.length
    ? data.stores.filter((store) => selectedStoreCodes.includes(store.store_code))
    : data.stores;

  const summary = visibleStores.reduce<SummaryCounts>(
    (acc, store) => {
      for (const sync of store.sync) {
        if (isFutureBusinessDate(sync.business_date)) continue;

        if (!sync.is_synced && sync.status === null) acc.notSynced += 1;
        else if (sync.is_synced && sync.status === "SUCCESS") acc.success += 1;
        else if (sync.is_synced && sync.status === "FAILED") acc.failed += 1;
        else acc.other += 1;
      }
      return acc;
    },
    { notSynced: 0, success: 0, failed: 0, other: 0 },
  );

  const failureBreakdown = visibleStores.reduce<FailureBreakdown>((acc, store) => {
    for (const sync of store.sync) {
      if (isFutureBusinessDate(sync.business_date)) continue;

      if (sync.is_synced && sync.status === "FAILED") {
        const key = sync.failure_category || "UNKNOWN";
        acc[key] = (acc[key] ?? 0) + 1;
      }
    }
    return acc;
  }, {});

  const failureCategories = Object.entries(failureBreakdown)
    .sort((a, b) => b[1] - a[1])
    .map(([category, count]) => ({ category, count }));

  const getFailureCategoryLabel = (category: string) => {
    switch (category) {
      case "FILE_NOT_AVAILABLE":
        return "F.N.A";
      case "CORRUPTED_OR_UNZIP_FAILED":
        return "Corrupted";
      case "UNKNOWN":
        return "Unknown";
      default:
        return category;
    }
  };

  const getFailureChipClasses = (category: string, isActive: boolean) => {
    const ring = isActive
      ? "ring-2 ring-red-400 ring-offset-2 ring-offset-white dark:ring-offset-gray-900"
      : "";

    switch (category) {
      case "FILE_NOT_AVAILABLE":
        return `bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-200 ${ring}`;
      case "CORRUPTED_OR_UNZIP_FAILED":
        return `bg-red-200 text-red-900 dark:bg-red-900/40 dark:text-red-100 ${ring}`;
      case "UNKNOWN":
        return `bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-200 ${ring}`;
      default:
        return `bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-200 ${ring}`;
    }
  };

  const storeColWidth = 200;
  const dayColWidth = 40;
  const rowHeightClass = "h-10";
  const gridTemplateColumns = `${storeColWidth}px repeat(${data.days.length}, ${dayColWidth}px)`;

  const sidebarWidth = isDesktop && !isMobileOpen ? (isExpanded || isHovered ? 340 : 140) : 0;
  const pageMaxWidth = sidebarWidth ? `calc(100vw - ${sidebarWidth}px)` : "100vw";

  return (
    <div className="h-full w-full min-h-0 min-w-0 flex flex-col" style={{ maxWidth: pageMaxWidth }}>
      <div className="bg-white border rounded p-3 mb-3 relative z-50">
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">
              Month
            </label>
            <input
              type="month"
              value={monthInput}
              max={maxMonthInput}
              onChange={(e) => {
                const value = e.target.value;
                if (!value) return;
                setMonthInput(value > maxMonthInput ? maxMonthInput : value);
              }}
              className="w-full min-h-11 rounded-lg border border-gray-300 py-1.5 px-3 shadow-theme-xs outline-hidden transition focus:border-brand-300 focus:shadow-focus-ring dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 dark:focus:border-brand-300"
            />
          </div>

          <MultiSelect
            label="Stores"
            options={storeOptions}
            value={selectedStoreCodes}
            onChange={setSelectedStoreCodes}
            placeholder="All stores"
          />

          <div className="lg:col-span-2">
            <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">
              Summary
            </label>
            <div className="min-h-11 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-700 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-300">
              <div className="no-scrollbar flex items-center gap-2 overflow-x-auto whitespace-nowrap">
                <span className="inline-flex items-center rounded-full bg-gray-200 px-2.5 py-1 text-xs font-medium text-gray-800 dark:bg-gray-800 dark:text-gray-200">
                  Not synced: {summary.notSynced}
                </span>
                <span className="inline-flex items-center rounded-full bg-green-100 px-2.5 py-1 text-xs font-medium text-green-800 dark:bg-green-900/30 dark:text-green-200">
                  Success: {summary.success}
                </span>
                <span className="inline-flex items-center rounded-full bg-red-100 px-2.5 py-1 text-xs font-medium text-red-800 dark:bg-red-900/30 dark:text-red-200">
                  Failed: {summary.failed}
                </span>
                {summary.other > 0 && (
                  <span className="inline-flex items-center rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700 dark:bg-gray-800 dark:text-gray-300">
                    Other: {summary.other}
                  </span>
                )}


                {failureCategories.map(({ category, count }) => {
                    const isActive = activeFailureCategory === category;
                    const label = getFailureCategoryLabel(category);

                    return (
                      <button
                        key={category}
                        type="button"
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium outline-hidden transition focus:shadow-focus-ring ${getFailureChipClasses(
                          category,
                          isActive,
                        )}`}
                        title={
                          isActive
                            ? `Showing ${label} only (click to clear)`
                            : `Click to show ${label} failures`
                        }
                        onClick={() =>
                          setActiveFailureCategory((current) =>
                            current === category ? null : category,
                          )
                        }
                      >
                        <span className="truncate max-w-[160px]">{label}</span>
                        <span className="tabular-nums">{count}</span>
                      </button>
                    );
                  })}

                  {activeFailureCategory && (
                    <button
                      type="button"
                      className="inline-flex items-center rounded-full bg-gray-200 px-2.5 py-1 text-xs font-medium text-gray-800 outline-hidden transition focus:shadow-focus-ring dark:bg-gray-800 dark:text-gray-200"
                      onClick={() => setActiveFailureCategory(null)}
                      title="Clear failure filter"
                    >
                      Clear
                    </button>
                  )}
                </div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1 min-h-0 w-full overflow-auto bg-white border rounded relative z-10">
        <div className="relative w-max">
          {/* Sticky header row (dates) */}
          <div className="sticky top-0 z-30 grid" style={{ gridTemplateColumns }}>
            <div
              className={`${rowHeightClass} sticky left-0 z-40 flex items-center px-2 border-b border-r bg-white font-semibold text-sm`}
              title="Store"
            >
              Store
            </div>
            {data.days.map((day) => (
              <div
                key={day}
                className={`${rowHeightClass} flex items-center justify-center border-b border-r bg-gray-50 font-semibold text-xs`}
                title={day}
              >
                {day.slice(6, 8)}
              </div>
            ))}
          </div>

          {/* Body grid */}
          <div className="grid" style={{ gridTemplateColumns }}>
            {visibleStores.flatMap((store) => {
              const storeLabel = `${store.store_code} - ${store.location_name}`;
              return [
                <div
                  key={`${store.store_code}-store`}
                  className={`${rowHeightClass} sticky left-0 z-20 flex items-center px-2 border-b border-r bg-white text-sm whitespace-nowrap overflow-hidden text-ellipsis`}
                  title={storeLabel}
                >
                  {storeLabel}
                </div>,
                ...store.sync.map((sync) => (
                  (() => {
                    const isFuture = isFutureBusinessDate(sync.business_date);
                    const isFilteredOut =
                      !isFuture &&
                      activeFailureCategory &&
                      !(sync.status === "FAILED" && sync.failure_category === activeFailureCategory);

                    const title = isFuture
                      ? `${sync.business_date}: FUTURE`
                      : `${sync.business_date}: ${sync.status || "NOT_SYNCED"}${
                          sync.status === "FAILED" && sync.failure_category
                            ? ` (${sync.failure_category})`
                            : ""
                        }`;

                    return (
                      <div
                        key={`${store.store_code}-${sync.business_date}`}
                        className={`${rowHeightClass} flex items-center justify-center border-b border-r ${statusColor(sync, isFuture)} ${isFilteredOut ? "opacity-25" : ""}`}
                        title={title}
                      >
                        {!isFuture && sync.status === "FAILED" && <span>✗</span>}
                        {!isFuture && sync.status === "SUCCESS" && <span>✓</span>}
                      </div>
                    );
                  })()
                )),
              ];
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReportsSyncing;
