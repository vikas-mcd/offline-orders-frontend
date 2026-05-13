import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import PageBreadcrumb from "../../../components/common/PageBreadCrumb";
import PageMeta from "../../../components/common/PageMeta";
import FullScreenLoader from "../../../components/common/FullScreenLoader";
import Label from "../../../components/form/Label";
import MultiSelect from "../../../components/form/MultiSelect";
import Button from "../../../components/ui/button/Button";
import api from "../../../lib/api";

type StoreOption = {
  store_code: string;
  location_name: string;
};

const ALL_STORES_VALUE = "__all_stores__";

const getArrayPayload = (payload: unknown): unknown[] => {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== "object") return [];

  const source = payload as Record<string, unknown>;
  const candidates = [source.data, source.items, source.list, source.result, source.stores];

  for (const candidate of candidates) {
    if (Array.isArray(candidate)) return candidate;
  }

  const nestedData = source.data as Record<string, unknown> | undefined;
  if (nestedData && Array.isArray(nestedData.data)) return nestedData.data;
  if (nestedData && Array.isArray(nestedData.items)) return nestedData.items;
  if (nestedData && Array.isArray(nestedData.result)) return nestedData.result;
  if (nestedData && Array.isArray(nestedData.stores)) return nestedData.stores;

  const nestedResult = source.result as Record<string, unknown> | undefined;
  if (nestedResult && Array.isArray(nestedResult.data)) return nestedResult.data;
  if (nestedResult && Array.isArray(nestedResult.stores)) return nestedResult.stores;

  return [];
};

const toStoreOptions = (payload: unknown): StoreOption[] => {
  const rows = getArrayPayload(payload);

  return rows
    .map((row) => {
      if (!row || typeof row !== "object") return null;
      const data = row as Record<string, unknown>;


      const storeCodeRaw = data.store_code;
      const locationNameRaw = data.comp_name;

      if (!storeCodeRaw || !locationNameRaw) return null;

      return {
        store_code: String(storeCodeRaw),
        location_name: String(locationNameRaw),
      };
    })
    .filter((row): row is StoreOption => row !== null);
};

const getCurrentMonthValue = () => {
  const now = new Date();
  const year = String(now.getFullYear());
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
};

const toMonthYearPayload = (monthValue: string) => {
  const [year, month] = monthValue.split("-");
  if (!year || !month || year.length !== 4 || month.length !== 2) return "";
  return `${month}${year.slice(-2)}`;
};

const getFilenameFromContentDisposition = (contentDisposition?: string) => {
  if (!contentDisposition) return null;

  const utf8Match = contentDisposition.match(/filename\*=UTF-8''([^;]+)/i);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1]);
    } catch {
      return utf8Match[1];
    }
  }

  const plainMatch = contentDisposition.match(/filename="?([^";]+)"?/i);
  return plainMatch?.[1] ?? null;
};

const downloadBlob = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

const SalesPreMixGMLite: React.FC = () => {
  const navigate = useNavigate();

  const [month, setMonth] = useState(getCurrentMonthValue());
  const [stores, setStores] = useState<StoreOption[]>([]);
  const [storesError, setStoresError] = useState<string | null>(null);
  const [selectedStoreIds, setSelectedStoreIds] = useState<string[]>([]);

  const [isLoadingStores, setIsLoadingStores] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    const loadStores = async () => {
      try {
        setIsLoadingStores(true);
        setStoresError(null);

        const response = await api.get("/master/stores");
        const parsedStores = toStoreOptions(response.data);

        if (!isMounted) return;

        setStores(parsedStores);
        if (!parsedStores.length) {
          setStoresError("No stores available");
        }
      } catch (error: any) {
        if (!isMounted) return;
        setStores([]);
        setStoresError(error?.message ?? "Failed to load stores");
      } finally {
        if (isMounted) {
          setIsLoadingStores(false);
        }
      }
    };

    void loadStores();

    return () => {
      isMounted = false;
    };
  }, []);

  const uniqueStores = useMemo(() => {
    const map = new Map<string, StoreOption>();
    stores.forEach((store) => {
      if (!map.has(store.store_code)) {
        map.set(store.store_code, store);
      }
    });
    return Array.from(map.values());
  }, [stores]);

  const storeOptions = useMemo(() => {
    const options = uniqueStores
      .slice()
      .sort((a, b) => a.location_name.localeCompare(b.location_name))
      .map((store) => ({
        value: store.store_code,
        text: `${store.store_code} - ${store.location_name}`,
      }));

    if (!options.length) return options;
    return [{ value: ALL_STORES_VALUE, text: "All Stores" }, ...options];
  }, [uniqueStores]);

  const handleStoresChange = (nextValues: string[]) => {
    const includesAll = nextValues.includes(ALL_STORES_VALUE);
    const withoutAll = nextValues.filter((value) => value !== ALL_STORES_VALUE);

    if (includesAll) {
      if (selectedStoreIds.includes(ALL_STORES_VALUE)) {
        setSelectedStoreIds(withoutAll);
      } else {
        setSelectedStoreIds([ALL_STORES_VALUE]);
      }
      return;
    }

    setSelectedStoreIds(withoutAll);
  };

  const effectiveStoreIds = useMemo(() => {
    if (selectedStoreIds.includes(ALL_STORES_VALUE)) {
      return uniqueStores.map((store) => store.store_code);
    }
    return selectedStoreIds.filter((storeId) => storeId !== ALL_STORES_VALUE);
  }, [selectedStoreIds, uniqueStores]);

  const isFormValid = Boolean(month) && effectiveStoreIds.length > 0;

  const onSubmit = async () => {
    setSubmitError(null);

    if (!isFormValid) {
      if (!month) {
        setSubmitError("Please select a month");
      } else {
        setSubmitError("Please select at least one store");
      }
      return;
    }

    const monthYear = toMonthYearPayload(month);
    if (!monthYear) {
      setSubmitError("Invalid month selected");
      return;
    }

    try {
      setIsSubmitting(true);

      const response = await api.post(
        "/reports/sales_productmix_gmalite",
        {
          month_year: monthYear,
          store_ids: effectiveStoreIds,
        },
        {
          responseType: "blob",
          headers: {
            Accept: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          },
        },
      );

      const contentDisposition =
        (response.headers?.["content-disposition"] as string | undefined) ??
        (response.headers?.["Content-Disposition"] as string | undefined);

      const filename =
        getFilenameFromContentDisposition(contentDisposition) ??
        `Sales-PMIX-GMALite_${monthYear}.xlsx`;

      const blob = new Blob([response.data], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });

      downloadBlob(blob, filename);
    } catch (error: any) {
      setSubmitError(error?.message ?? "Failed to download report");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <PageMeta
        title="Sales - ProductMix - GMLite"
        description="Sales - ProductMix - GMLite report"
      />

      <div className="flex items-center justify-between gap-3">
        <PageBreadcrumb pageTitle="Sales - ProductMix - GMLite" />
        <Button variant="outline" onClick={() => navigate("/reports")}>Back</Button>
      </div>

      <div className="mt-2 rounded border bg-white p-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <Label htmlFor="sales-premix-gmlite-month">Month</Label>
            <input
              id="sales-premix-gmlite-month"
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="h-11 w-full rounded-lg border border-gray-300 bg-transparent px-4 py-2.5 text-sm text-gray-800 shadow-theme-xs placeholder:text-gray-400 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
            />
          </div>

          <MultiSelect
            label="Stores"
            options={storeOptions}
            value={selectedStoreIds}
            onChange={handleStoresChange}
            placeholder={
              storesError
                ? storesError
                : isLoadingStores
                ? "Loading stores..."
                : "Select stores"
            }
            disabled={!!storesError || isLoadingStores}
          />
        </div>

        {submitError ? (
          <div className="mt-4 text-sm text-red-600">{submitError}</div>
        ) : null}

        <div className="mt-5 flex items-center justify-end">
          <Button onClick={onSubmit} disabled={!isFormValid || isSubmitting}>
            {isSubmitting ? "Generating..." : "Generate"}
          </Button>
        </div>
      </div>

      <FullScreenLoader
        show={isSubmitting}
        message="Generating Sales - PreMix - GMLite report..."
      />
    </>
  );
};

export default SalesPreMixGMLite;
