import { useEffect, useMemo, useState } from "react";
import Chart from "react-apexcharts";
import type { ApexOptions } from "apexcharts";
import api from "../../../../../lib/api";
import { formatMetricValue, parseGraphRows, type GraphRow, type SalesMetricType, wrapLabelLines } from "../salesGraphShared";

type Top10OverallSalesBarChartProps = {
  fromDate: string;
  toDate: string;
  regionId: number | null;
  type: SalesMetricType;
  isDateInvalid: boolean;
};

export default function Top10OverallSalesBarChart({
  fromDate,
  toDate,
  regionId,
  type,
  isDateInvalid,
}: Top10OverallSalesBarChartProps) {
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
        const response = await api.post("/graphs/top-10-overall-sales", {
          from_date: fromDate,
          to_date: toDate,
          state_id: regionId,
          region_id: regionId,
          type,
        });

        if (!cancelled) {
          const parsed = parseGraphRows(response.data, type, [
            "store_name",
            "storeName",
            "location_name",
            "name",
            "label",
            "x",
          ]).slice(0, 10);
          setRows(parsed);
        }
      } catch (err) {
        if (!cancelled) {
          const message =
            typeof err === "string"
              ? err
              : (err as { message?: string })?.message ?? "Failed to load top 10 overall sales";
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
      colors: ["#ed0100"],
      chart: {
        fontFamily: "Outfit, sans-serif",
        type: "bar",
        toolbar: { show: false },
      },
      plotOptions: {
        bar: {
          horizontal: false,
          columnWidth: "48%",
          borderRadius: 4,
          borderRadiusApplication: "end",
        },
      },
      dataLabels: { enabled: false },
      stroke: {
        show: true,
        width: 2,
        colors: ["transparent"],
      },
      xaxis: {
        categories: rows.map((row) => wrapLabelLines(row.label)) as unknown as string[],
        axisBorder: { show: false },
        axisTicks: { show: false },
        labels: {
          rotate: 0,
          trim: false,
          hideOverlappingLabels: false,
          minHeight: 96,
          maxHeight: 140,
          style: {
            fontSize: "10px",
          },
        },
      },
      grid: {
        yaxis: { lines: { show: true } },
      },
      legend: {
        show: false,
      },
      yaxis: {
        labels: {
          formatter: (value) => formatMetricValue(value, type),
        },
      },
      tooltip: {
        y: {
          formatter: (value) => formatMetricValue(value, type),
        },
      },
    }),
    [rows, type],
  );

  const chartSeries = useMemo(
    () => [
      {
        name: type === "t_c" ? "Count" : "Sales",
        data: rows.map((row) => row.value),
      },
    ],
    [rows, type],
  );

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

  return <Chart options={chartOptions} series={chartSeries} type="bar" height={300} />;
}
