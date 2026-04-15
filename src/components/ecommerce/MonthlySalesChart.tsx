import Chart from "react-apexcharts";
import { ApexOptions } from "apexcharts";
import { useEffect, useMemo, useState } from "react";
import api from "../../lib/api";

interface ScreenStatusResponse {
  total: number;
  online: number;
  offline: number;
  online_percentage: number;
  offline_percentage: number;
}

interface TopStore {
  location_id: number | null;
  store_id: string | null;
  location_name: string | null;
  total_screens: number;
  online_screens: number;
  offline_screens: number;
}

interface TopStoresResponse {
  limit: number;
  data: TopStore[];
}

export default function MonthlySalesChart() {
  const [screenStatus, setScreenStatus] = useState<ScreenStatusResponse | null>(null);
  const [topStores, setTopStores] = useState<TopStore[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    const fetchDashboardVisualData = async () => {
      try {
        setIsLoading(true);
        const [screenStatusResponse, topStoresResponse] = await Promise.all([
          api.get<ScreenStatusResponse>("/dashboard/screen-status"),
          api.get<TopStoresResponse>("/dashboard/top-stores", {
            params: { limit: 10 },
          }),
        ]);

        if (isMounted) {
          setScreenStatus(screenStatusResponse.data);
          setTopStores(topStoresResponse.data.data || []);
          setError(null);
        }
      } catch {
        if (isMounted) {
          setError("Unable to load dashboard charts");
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    fetchDashboardVisualData();

    return () => {
      isMounted = false;
    };
  }, []);

  const storeCategories = useMemo(
    () =>
      topStores.map(
        (store) => store.location_name || store.store_id || `Store ${store.location_id ?? "-"}`,
      ),
    [topStores],
  );

  const series = useMemo(
    () => [
      {
        name: "Online Screens",
        data: topStores.map((store) => Number(store.online_screens || 0)),
      },
      {
        name: "Offline Screens",
        data: topStores.map((store) => Number(store.offline_screens || 0)),
      },
    ],
    [topStores],
  );

  const options: ApexOptions = {
    colors: ["#465fff", "#9cb9ff"],
    chart: {
      fontFamily: "Outfit, sans-serif",
      type: "bar",
      height: 260,
      toolbar: {
        show: false,
      },
    },
    plotOptions: {
      bar: {
        horizontal: false,
        columnWidth: "55%",
        borderRadius: 5,
        borderRadiusApplication: "end",
      },
    },
    states: {
      hover: {
        filter: {
          type: "none",
        },
      },
      active: {
        filter: {
          type: "none",
        },
      },
    },
    dataLabels: {
      enabled: false,
    },
    stroke: {
      show: true,
      width: 2,
      colors: ["transparent"],
    },
    xaxis: {
      categories: storeCategories,
      axisBorder: {
        show: false,
      },
      axisTicks: {
        show: false,
      },
      labels: {
        rotate: -25,
      },
    },
    legend: {
      show: true,
      position: "top",
      horizontalAlign: "left",
      fontFamily: "Outfit",
    },
    yaxis: {
      title: {
        text: undefined,
      },
    },
    grid: {
      yaxis: {
        lines: {
          show: true,
        },
      },
    },
    fill: {
      opacity: 1,
    },

    tooltip: {
      y: {
        formatter: (val: number) => `${val} screens`,
      },
    },
  };

  if (isLoading) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white px-5 py-6 text-sm text-gray-500 dark:border-gray-800 dark:bg-white/[0.03] dark:text-gray-400 sm:px-6">
        Loading dashboard charts...
      </div>
    );
  }

  if (error || !screenStatus) {
    return (
      <div className="rounded-2xl border border-error-200 bg-white px-5 py-6 text-sm text-error-600 dark:border-error-800 dark:bg-white/[0.03] sm:px-6">
        {error || "Unable to load dashboard charts"}
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-gray-200 bg-white px-5 pt-5 dark:border-gray-800 dark:bg-white/[0.03] sm:px-6 sm:pt-6">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
            Top Stores by Screens
          </h3>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Online vs offline screens across top 10 stores
          </p>

          <div className="max-w-full mt-4 overflow-x-auto custom-scrollbar">
            <div className="-ml-5 min-w-[720px] xl:min-w-full pl-2">
              <Chart options={options} series={series} type="bar" height={260} />
            </div>
          </div>
        </div>

        <div className="lg:col-span-4">
          <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
            Screen Status
          </h3>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Real-time online and offline distribution
          </p>

          <div className="mt-6 space-y-4">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-gray-600 dark:text-gray-300">Online</span>
                <span className="text-sm font-medium text-gray-800 dark:text-white/90">
                  {screenStatus.online} ({screenStatus.online_percentage}%)
                </span>
              </div>
              <div className="w-full h-2 bg-gray-100 rounded-full dark:bg-gray-800">
                <div
                  className="h-2 rounded-full bg-brand-500"
                  style={{ width: `${screenStatus.online_percentage}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-gray-600 dark:text-gray-300">Offline</span>
                <span className="text-sm font-medium text-gray-800 dark:text-white/90">
                  {screenStatus.offline} ({screenStatus.offline_percentage}%)
                </span>
              </div>
              <div className="w-full h-2 bg-gray-100 rounded-full dark:bg-gray-800">
                <div
                  className="h-2 rounded-full bg-gray-400"
                  style={{ width: `${screenStatus.offline_percentage}%` }}
                />
              </div>
            </div>

            <div className="rounded-xl border border-gray-200 p-4 dark:border-gray-800">
              <p className="text-sm text-gray-500 dark:text-gray-400">Total Screens</p>
              <p className="mt-1 text-xl font-semibold text-gray-800 dark:text-white/90">
                {screenStatus.total}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
