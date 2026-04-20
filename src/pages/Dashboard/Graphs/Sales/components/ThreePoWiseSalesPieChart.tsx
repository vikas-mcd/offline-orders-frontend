import { useEffect, useMemo, useState } from "react";
import Chart from "react-apexcharts";
import type { ApexOptions } from "apexcharts";
import api from "../../../../../lib/api";
import { formatMetricValue, parseGraphRows, type GraphRow, type SalesMetricType } from "../salesGraphShared";

type ThreePoWiseSalesPieChartProps = {
  fromDate: string;
  toDate: string;
  regionId: number | null;
  type: SalesMetricType;
  isDateInvalid: boolean;
};

export default function ThreePoWiseSalesPieChart({
  fromDate,
  toDate,
  regionId,
  type,
  isDateInvalid,
}: ThreePoWiseSalesPieChartProps) {
  const [rows, setRows] = useState<GraphRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isDateInvalid) {
      setRows([]);
      setError(null);
      setLoading(false);
      return;
    }

    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError(null);

      try {
        const response = await api.post("/graphs/3po-wise-pie", {
          from_date: fromDate,
          to_date: toDate,
          state_id: regionId,
          region_id: regionId,
          type,
        });

        if (!cancelled) {
          const parsed = parseGraphRows(response.data, type, [
            "platform",
            "three_po_name",
            "threePoName",
            "provider_name",
            "providerName",
            "partner_name",
            "partnerName",
            "name",
            "label",
            "x",
          ]);
          setRows(parsed);
        }
      } catch (err) {
        if (!cancelled) {
          const message =
            typeof err === "string"
              ? err
              : (err as { message?: string })?.message ?? "Failed to load 3PO-wise sales";
          setError(message);
          setRows([]);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [fromDate, toDate, regionId, type, isDateInvalid]);

  const chartOptions: ApexOptions = useMemo(
    () => ({
      chart: {
        fontFamily: "Outfit, sans-serif",
        type: "pie",
        dropShadow: {
          enabled: false,
        },
      },
      labels: rows.map((row) => row.label),
      legend: {
        position: "bottom",
        fontSize: "11px",
        labels: {
          colors: "#111827",
        },
      },
      tooltip: {
        theme: "light",
        fillSeriesColor: false,
        custom: ({ series, seriesIndex, w }) => {
          const label = w.globals.labels[seriesIndex] ?? "";
          const rawValue = Number(series[seriesIndex] ?? 0);
          const formatted = formatMetricValue(rawValue, type);
          return `<div style="background:#ffffff;color:#111827;font-size:12px;font-weight:500;line-height:1.3;box-shadow:none;"><div style="font-weight:600;margin-bottom:2px;">${label}</div><div>${formatted}</div></div>`;
        },
        y: {
          formatter: (value) => formatMetricValue(value, type),
        },
      },
      dataLabels: {
        formatter: (value) => `${Number(value).toFixed(1)}%`,
        style: {
          fontSize: "11px",
          fontWeight: "600",
        //   colors: ["#111827"],
        },
        background: {
          enabled: true,
          foreColor: "#111827",
          borderRadius: 4,
          padding: 3,
          opacity: 0.9,
          borderWidth: 0,
        },
        dropShadow: {
          enabled: false,
        },
      },
      stroke: {
        width: 1,
      },
    }),
    [rows, type],
  );

  const chartSeries = useMemo(() => rows.map((row) => row.value), [rows]);

  if (isDateInvalid) {
    return <div className="text-xs text-gray-500 dark:text-gray-400">Pick a valid date range.</div>;
  }

  if (loading) {
    return <div className="text-xs text-gray-500 dark:text-gray-400">Loading chart...</div>;
  }

  if (error) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-2 text-xs text-red-700 dark:border-red-900/40 dark:bg-red-900/20 dark:text-red-200">
        {error}
      </div>
    );
  }

  if (!rows.length) {
    return <div className="text-xs text-gray-500 dark:text-gray-400">No data available.</div>;
  }

  return <Chart options={chartOptions} series={chartSeries} type="pie" height={300} />;
}
