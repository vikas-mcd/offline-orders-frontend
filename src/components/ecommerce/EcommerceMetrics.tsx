import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ContentIcon,
  PlaylistIcon,
  PlugInIcon,
  ScreenIcon,
  StoreIcon,
} from "../../icons";
import api from "../../lib/api";
import Badge from "../ui/badge/Badge";

interface DashboardSummaryResponse {
  totals: {
    stores: number;
    screens: number;
    schedules: number;
    playlists: number;
    content: number;
    devices: number;
  };
  screen_health: {
    online: number;
    offline: number;
    content_update_pending: number;
    online_percentage: number;
  };
  device_health: {
    online: number;
    offline: number;
    online_percentage: number;
  };
  content_mix: {
    video: number;
    image: number;
    total_size_bytes: number;
    total_duration_seconds: number;
  };
}

const formatNumber = (value: number) => new Intl.NumberFormat("en-US").format(value);

export default function EcommerceMetrics() {
  const [summary, setSummary] = useState<DashboardSummaryResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    const fetchSummary = async () => {
      try {
        setIsLoading(true);
        const response = await api.get<DashboardSummaryResponse>("/dashboard/summary");
        if (isMounted) {
          setSummary(response.data);
          setError(null);
        }
      } catch {
        if (isMounted) {
          setError("Unable to load dashboard summary");
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    fetchSummary();

    return () => {
      isMounted = false;
    };
  }, []);

  const metrics = useMemo(() => {
    if (!summary) {
      return [];
    }

    return [
      {
        label: "Stores",
        value: summary.totals.stores,
        subText: `${summary.totals.screens} screens`,
        icon: <StoreIcon className="text-gray-800 size-6 dark:text-white/90" />,
      },
      {
        label: "Screens",
        value: summary.totals.screens,
        subText: `${summary.screen_health.online} online / ${summary.screen_health.offline} offline`,
        icon: <ScreenIcon className="text-gray-800 size-6 dark:text-white/90" />,
        badge: {
          color: summary.screen_health.online_percentage >= 50 ? "success" as const : "error" as const,
          text: `${summary.screen_health.online_percentage}%`,
          isPositive: summary.screen_health.online_percentage >= 50,
        },
      },
      {
        label: "Devices",
        value: summary.totals.devices,
        subText: `${summary.device_health.online} online / ${summary.device_health.offline} offline`,
        icon: <PlugInIcon className="text-gray-800 size-6 dark:text-white/90" />,
        badge: {
          color: summary.device_health.online_percentage >= 50 ? "success" as const : "error" as const,
          text: `${summary.device_health.online_percentage}%`,
          isPositive: summary.device_health.online_percentage >= 50,
        },
      },
      {
        label: "Schedules",
        value: summary.totals.schedules,
        subText: "Active schedules",
        icon: <PlaylistIcon className="text-gray-800 size-6 dark:text-white/90" />,
      },
      {
        label: "Playlists",
        value: summary.totals.playlists,
        subText: "Total playlists",
        icon: <PlaylistIcon className="text-gray-800 size-6 dark:text-white/90" />,
      },
      {
        label: "Content",
        value: summary.totals.content,
        subText: `${summary.content_mix.video} video / ${summary.content_mix.image} image`,
        icon: <ContentIcon className="text-gray-800 size-6 dark:text-white/90" />,
      },
    ];
  }, [summary]);

  if (isLoading) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white p-5 text-sm text-gray-500 dark:border-gray-800 dark:bg-white/[0.03] dark:text-gray-400 md:p-6">
        Loading dashboard summary...
      </div>
    );
  }

  if (error || !summary) {
    return (
      <div className="rounded-2xl border border-error-200 bg-white p-5 text-sm text-error-600 dark:border-error-800 dark:bg-white/[0.03] md:p-6">
        {error || "Unable to load dashboard summary"}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 md:gap-6">
      {metrics.map((metric) => (
        <div
          key={metric.label}
          className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03] md:p-6"
        >
          <div className="flex items-center justify-center w-12 h-12 bg-gray-100 rounded-xl dark:bg-gray-800">
            {metric.icon}
          </div>

          <div className="flex items-end justify-between mt-5">
            <div>
              <span className="text-sm text-gray-500 dark:text-gray-400">{metric.label}</span>
              <h4 className="mt-2 font-bold text-gray-800 text-title-sm dark:text-white/90">
                {formatNumber(metric.value)}
              </h4>
              <span className="text-xs text-gray-500 dark:text-gray-400">{metric.subText}</span>
            </div>

            {metric.badge ? (
              <Badge color={metric.badge.color}>
                {metric.badge.isPositive ? <ArrowUpIcon /> : <ArrowDownIcon />}
                {metric.badge.text}
              </Badge>
            ) : null}
          </div>
        </div>
      ))}
    </div>
  );
}
