import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import PageBreadcrumb from "../../../components/common/PageBreadCrumb";
import PageMeta from "../../../components/common/PageMeta";
import DatePicker from "../../../components/form/date-picker";
import MultiSelect from "../../../components/form/MultiSelect";
import Select from "../../../components/form/Select";
import Button from "../../../components/ui/button/Button";
import api from "../../../lib/api";

type StoreRow = {
  store_code: string;
  location_name: string;
  region: string | null;
  region_id: number | null;
};

type RegionRow = {
  region_id: number;
  region_name: string;
};

const ALL_STORES_OPTION_VALUE = "__all_stores__";

const getArrayPayload = (payload: unknown): unknown[] => {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== "object") return [];

  const source = payload as Record<string, unknown>;
  const candidates = [source.data, source.items, source.list, source.result, source.stores];
  for (const c of candidates) {
    if (Array.isArray(c)) return c;
  }

  // common: { data: { data: [] } }
  const nested = source.data as Record<string, unknown> | undefined;
  if (nested && Array.isArray(nested.data)) return nested.data;
  if (nested && Array.isArray(nested.items)) return nested.items;
  if (nested && Array.isArray(nested.result)) return nested.result;
  if (nested && Array.isArray(nested.stores)) return nested.stores;

  // common: { result: { data: [] } } / { result: { stores: [] } }
  const nestedResult = source.result as Record<string, unknown> | undefined;
  if (nestedResult && Array.isArray(nestedResult.data)) return nestedResult.data;
  if (nestedResult && Array.isArray(nestedResult.stores)) return nestedResult.stores;

  return [];
};

const toStoreRows = (payload: unknown): StoreRow[] => {
  const rows = getArrayPayload(payload);

  return rows
    .map((row) => {
      if (!row || typeof row !== "object") return null;
      const r = row as Record<string, unknown>;

      const storeCode =
        r.store_code ?? r.storeCode ?? r.code ?? r.store_id ?? r.storeId ?? r.id;
      const locationName =
        r.location_name ?? r.locationName ?? r.store_name ?? r.storeName ?? r.name;
      const region = r.region ?? r.region_name ?? r.regionName ?? r.state_name ?? r.stateName;
      const regionIdRaw = r.region_id ?? r.regionId ?? r.state_id ?? r.stateId;

      if (!storeCode || !locationName) return null;

      const regionId = regionIdRaw === undefined || regionIdRaw === null
        ? null
        : Number(regionIdRaw);

      return {
        store_code: String(storeCode),
        location_name: String(locationName),
        region: region === undefined || region === null ? null : String(region),
        region_id: Number.isNaN(regionId) ? null : regionId,
      };
    })
    .filter((x): x is StoreRow => x !== null);
};

const toRegionRows = (payload: unknown): RegionRow[] => {
  const rows = getArrayPayload(payload);

  return rows
    .map((row) => {
      if (!row || typeof row !== "object") return null;
      const r = row as Record<string, unknown>;

      const regionIdRaw = r.region_id ?? r.regionId ?? r.id;
      const regionNameRaw = r.region_name ?? r.regionName ?? r.name;

      if (regionIdRaw === undefined || regionNameRaw === undefined || regionNameRaw === null) {
        return null;
      }

      const regionId = Number(regionIdRaw);
      if (Number.isNaN(regionId)) return null;

      return {
        region_id: regionId,
        region_name: String(regionNameRaw),
      };
    })
    .filter((x): x is RegionRow => x !== null);
};

const getCurrentMonthYear = () => {
  const now = new Date();
  const year = String(now.getFullYear());
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${month}${year}`;
};

const formatDateYYYYMMDD = (value: string) => value; // input type=date gives YYYY-MM-DD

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

const SalesRegister: React.FC = () => {
  const navigate = useNavigate();

  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const [stores, setStores] = useState<StoreRow[]>([]);
  const [storesError, setStoresError] = useState<string | null>(null);
  const [regions, setRegions] = useState<RegionRow[]>([]);
  const [regionsError, setRegionsError] = useState<string | null>(null);
  const [selectedRegion, setSelectedRegion] = useState<string>("");
  const [selectedStoreCodes, setSelectedStoreCodes] = useState<string[]>([]);
  const [combineData, setCombineData] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const isDateRangeValid = useMemo(() => {
    if (!fromDate || !toDate) return true;
    // Dates are in YYYY-MM-DD, so lexicographic compare works.
    return fromDate <= toDate;
  }, [fromDate, toDate]);

  useEffect(() => {
    let isMounted = true;

    const loadRegions = async () => {
      try {
        setRegionsError(null);
        const response = await api.get("/master/regions");
        const parsed = toRegionRows(response.data);
        if (!isMounted) return;
        setRegions(parsed);
        if (!parsed.length) {
          setRegionsError("No regions available");
        }
      } catch (err: any) {
        if (!isMounted) return;
        setRegions([]);
        setRegionsError(err?.message ?? "Failed to load regions");
      }
    };

    loadRegions();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    const loadStores = async () => {
      try {
        setStoresError(null);

        const selectedRegionId = selectedRegion ? Number(selectedRegion) : null;
        const response = await api.get("/master/stores", {
          params:
            selectedRegionId !== null && !Number.isNaN(selectedRegionId)
              ? { state_id: selectedRegionId }
              : undefined,
        });

        const parsed = toStoreRows(response.data);
        if (!isMounted) return;

        setStores(parsed);
        if (!parsed.length) {
          setStoresError("No stores available");
        }
      } catch {
        if (selectedRegion) {
          if (!isMounted) return;
          setStores([]);
          setStoresError("Failed to load stores");
          return;
        }

        try {
          const fallbackResponse = await api.post("/dashboard/stld-parsing", {
            month_year: getCurrentMonthYear(),
          });

          const storesPayload = (fallbackResponse.data ?? {}) as Record<string, unknown>;
          const storesArray = Array.isArray(storesPayload.stores) ? (storesPayload.stores as unknown[]) : [];
          const parsedFallback = storesArray
            .map((row) => {
              if (!row || typeof row !== "object") return null;
              const r = row as Record<string, unknown>;
              const storeCode = r.store_code;
              const locationName = r.location_name;
              if (!storeCode || !locationName) return null;
              return {
                store_code: String(storeCode),
                location_name: String(locationName),
                region: null,
                region_id: null,
              } as StoreRow;
            })
            .filter((x): x is StoreRow => x !== null);

          if (!isMounted) return;
          setStores(parsedFallback);
          setStoresError(parsedFallback.length ? null : "No stores available");
        } catch (err: any) {
          if (!isMounted) return;
          setStores([]);
          setStoresError(err?.message ?? "Failed to load stores");
        }
      }
    };

    loadStores();

    return () => {
      isMounted = false;
    };
  }, [selectedRegion]);

  const regionOptions = useMemo(
    () =>
      regions
        .slice()
        .sort((a, b) => a.region_name.localeCompare(b.region_name))
        .map((region) => ({ value: String(region.region_id), label: region.region_name })),
    [regions],
  );

  const regionNameToId = useMemo(() => {
    const map = new Map<string, number>();
    regions.forEach((region) => {
      map.set(region.region_name.trim().toLowerCase(), region.region_id);
    });
    return map;
  }, [regions]);

  const visibleStores = useMemo(() => {
    if (!selectedRegion) return stores;

    const selectedRegionId = Number(selectedRegion);
    if (Number.isNaN(selectedRegionId)) return stores;

    return stores.filter((store) => {
      if (store.region_id !== null) {
        return store.region_id === selectedRegionId;
      }

      if (!store.region) {
        return false;
      }

      const mappedRegionId = regionNameToId.get(store.region.trim().toLowerCase());
      return mappedRegionId !== undefined && mappedRegionId === selectedRegionId;
    });
  }, [stores, selectedRegion, regionNameToId]);

  const storeOptions = useMemo(
    () => [
      { value: ALL_STORES_OPTION_VALUE, text: "All Stores" },
      ...visibleStores.map((s) => ({
        value: s.store_code,
        text: `${s.store_code} - ${s.location_name}`,
      })),
    ],
    [visibleStores],
  );

  const handleStoresChange = (nextValues: string[]) => {
    const includesAll = nextValues.includes(ALL_STORES_OPTION_VALUE);
    const withoutAll = nextValues.filter((value) => value !== ALL_STORES_OPTION_VALUE);

    if (includesAll) {
      if (selectedStoreCodes.includes(ALL_STORES_OPTION_VALUE)) {
        setSelectedStoreCodes(withoutAll);
      } else {
        setSelectedStoreCodes([ALL_STORES_OPTION_VALUE]);
      }
      return;
    }

    setSelectedStoreCodes(withoutAll);
  };

  const effectiveSelectedStoreCodes = useMemo(() => {
    if (selectedStoreCodes.includes(ALL_STORES_OPTION_VALUE)) {
      return visibleStores.map((store) => store.store_code);
    }

    return selectedStoreCodes.filter((code) => code !== ALL_STORES_OPTION_VALUE);
  }, [selectedStoreCodes, visibleStores]);

  // Keep selected stores consistent if region filter changes
  useEffect(() => {
    if (!selectedStoreCodes.length) return;
    if (selectedStoreCodes.includes(ALL_STORES_OPTION_VALUE)) return;

    const allowed = new Set(visibleStores.map((s) => s.store_code));
    const next = selectedStoreCodes.filter((code) => allowed.has(code));
    if (next.length !== selectedStoreCodes.length) {
      setSelectedStoreCodes(next);
    }
  }, [visibleStores, selectedStoreCodes]);

  const isFormValid =
    fromDate && toDate && effectiveSelectedStoreCodes.length > 0 && isDateRangeValid;

  const onSubmit = async () => {
    setSubmitError(null);

    if (!isFormValid) {
      if (!fromDate || !toDate) {
        setSubmitError("Please select From Date and To Date");
      } else if (!isDateRangeValid) {
        setSubmitError("To Date must be on or after From Date");
      } else {
        setSubmitError("Please select at least one store");
      }
      return;
    }

    try {
      setIsSubmitting(true);

      const payload = {
        from_date: formatDateYYYYMMDD(fromDate),
        to_date: formatDateYYYYMMDD(toDate),
        stores_list: effectiveSelectedStoreCodes,
        combine_data: combineData,
      };

      const response = await api.post("/reports/sales_register", payload, {
        responseType: "blob",
      });

      const blob = new Blob([response.data], {
        type:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });

      const filename = `sales_register_${payload.from_date}_${payload.to_date}.xlsx`;
      downloadBlob(blob, filename);
    } catch (err: any) {
      setSubmitError(err?.message ?? "Failed to download report");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <PageMeta title="Sales Register" description="Sales Register report" />
      <div className="flex items-center justify-between gap-3">
        <PageBreadcrumb pageTitle="Sales Register" />
        <Button variant="outline" onClick={() => navigate("/reports")}>Back</Button>
      </div>

      <div className="bg-white border rounded p-4 mt-2">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          <DatePicker
            id="sales-register-from-date"
            label="From Date"
            placeholder="DD-MM-YYYY"
            displayFormat="d-m-Y"
            defaultDate={fromDate || undefined}
            maxDate={toDate || undefined}
            onChange={(_, dateStr) => {
              setFromDate(dateStr);
              if (toDate && dateStr && dateStr > toDate) {
                setToDate("");
              }
            }}
          />

          <DatePicker
            id="sales-register-to-date"
            label="To Date"
            placeholder="DD-MM-YYYY"
            displayFormat="d-m-Y"
            defaultDate={toDate || undefined}
            minDate={fromDate || undefined}
            onChange={(_, dateStr) => setToDate(dateStr)}
          />

          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">
              Region
            </label>
            <Select
              options={regionOptions}
              defaultValue={selectedRegion}
              onChange={setSelectedRegion}
              placeholder={regionsError ? regionsError : regionOptions.length ? "All regions" : "No regions"}
              className="dark:bg-gray-900"
            />
          </div>

          <MultiSelect
            label="Stores"
            options={storeOptions}
            value={selectedStoreCodes}
            onChange={handleStoresChange}
            placeholder={storesError ? storesError : "Select stores"}
            disabled={!!storesError}
          />
        </div>

        <div className="mt-4 flex items-center gap-2">
          <input
            id="combine-data"
            type="checkbox"
            checked={combineData}
            onChange={(e) => setCombineData(e.target.checked)}
            className="h-4 w-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500/20 dark:border-gray-700"
          />
          <label
            htmlFor="combine-data"
            className="text-sm text-gray-700 dark:text-gray-300"
          >
            Combine all data in single sheet
          </label>
        </div>

        {submitError && (
          <div className="mt-4 text-sm text-red-600">{submitError}</div>
        )}

        {!submitError && !isDateRangeValid && (
          <div className="mt-4 text-sm text-red-600">To Date must be on or after From Date</div>
        )}

        <div className="mt-5 flex items-center justify-end">
          <Button onClick={onSubmit} disabled={!isFormValid || isSubmitting}>
            {isSubmitting ? "Downloading..." : "Download Excel"}
          </Button>
        </div>
      </div>
    </>
  );
};

export default SalesRegister;
