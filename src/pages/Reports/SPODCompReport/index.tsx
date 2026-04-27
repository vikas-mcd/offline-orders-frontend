import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import PageBreadcrumb from "../../../components/common/PageBreadCrumb";
import PageMeta from "../../../components/common/PageMeta";
import DatePicker from "../../../components/form/date-picker";
import MultiSelect from "../../../components/form/MultiSelect";
import Select from "../../../components/form/Select";
import Button from "../../../components/ui/button/Button";
import api from "../../../lib/api";

type MasterUserOption = {
  user_id: string;
  name: string;
};

type StoreOption = {
  store_id: string;
  store_code: string;
  location_name: string;
};

type ReportTypeOption = "in_store" | "drive_thru" | "mccafe" | "mds" | "desert_counter" | "breakfast";

const ALL_STORES_VALUE = "__all_stores__";

const getArrayPayload = (payload: unknown): unknown[] => {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== "object") return [];

  const source = payload as Record<string, unknown>;
  const candidates = [source.data, source.items, source.list, source.result, source.stores, source.oms, source.ocs];

  for (const candidate of candidates) {
    if (Array.isArray(candidate)) return candidate;
  }

  const nestedData = source.data as Record<string, unknown> | undefined;
  if (nestedData && Array.isArray(nestedData.data)) return nestedData.data;
  if (nestedData && Array.isArray(nestedData.items)) return nestedData.items;
  if (nestedData && Array.isArray(nestedData.result)) return nestedData.result;
  if (nestedData && Array.isArray(nestedData.stores)) return nestedData.stores;
  if (nestedData && Array.isArray(nestedData.oms)) return nestedData.oms;
  if (nestedData && Array.isArray(nestedData.ocs)) return nestedData.ocs;

  const nestedResult = source.result as Record<string, unknown> | undefined;
  if (nestedResult && Array.isArray(nestedResult.data)) return nestedResult.data;
  if (nestedResult && Array.isArray(nestedResult.items)) return nestedResult.items;
  if (nestedResult && Array.isArray(nestedResult.stores)) return nestedResult.stores;

  return [];
};

const toMasterUserOptions = (payload: unknown, type: "om" | "oc"): MasterUserOption[] => {
  const rows = getArrayPayload(payload);

  return rows
    .map((row) => {
      if (!row || typeof row !== "object") return null;
      const data = row as Record<string, unknown>;

      const rawUserId =
        data[`${type}_user_id`] ??
        data.user_id ??
        data.userId ??
        data.id ??
        data.value;

      const rawName =
        data[`${type}_name`] ??
        data.name ??
        data.full_name ??
        data.fullName ??
        data.user_name ??
        data.userName ??
        data.username ??
        data.label ??
        data.title;

      if (rawUserId === undefined || rawUserId === null || rawName === undefined || rawName === null) {
        return null;
      }

      return {
        user_id: String(rawUserId),
        name: String(rawName),
      };
    })
    .filter((item): item is MasterUserOption => item !== null);
};

const toStoreOptions = (payload: unknown): StoreOption[] => {
  const rows = getArrayPayload(payload);
  return rows
    .map((row) => {
      if (!row || typeof row !== "object") return null;
      const data = row as Record<string, unknown>;

      const storeId = data.store_id ?? data.storeId ?? data.id ?? data.store_code ?? data.storeCode ?? data.code;
      const storeCode = data.store_code ?? data.storeCode ?? data.code ?? storeId;
      const locationName = data.comp_name ?? data.location_name ?? data.locationName ?? data.store_name ?? data.storeName;

      if (!storeId || !storeCode || !locationName) return null;
      return {
        store_id: String(storeId),
        store_code: String(storeCode),
        location_name: String(locationName),
      };
    })
    .filter((item): item is StoreOption => item !== null);
};

const SPODCompReport: React.FC = () => {
  const navigate = useNavigate();

  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [selectedOmUserId, setSelectedOmUserId] = useState("");
  const [selectedOcUserId, setSelectedOcUserId] = useState("");
  const [selectedStoreCodes, setSelectedStoreCodes] = useState<string[]>([]);
  const [reportType, setReportType] = useState<ReportTypeOption>("in_store");
  const [lessDiscountAndPackagingChargesAdjustment, setLessDiscountAndPackagingChargesAdjustment] = useState(false);
  const [removeZeroSales, setRemoveZeroSales] = useState(false);

  const [oms, setOms] = useState<MasterUserOption[]>([]);
  const [ocs, setOcs] = useState<MasterUserOption[]>([]);
  const [stores, setStores] = useState<StoreOption[]>([]);

  const [omsError, setOmsError] = useState<string | null>(null);
  const [ocsError, setOcsError] = useState<string | null>(null);
  const [storesError, setStoresError] = useState<string | null>(null);

  const [isLoadingOms, setIsLoadingOms] = useState(false);
  const [isLoadingOcs, setIsLoadingOcs] = useState(false);
  const [isLoadingStores, setIsLoadingStores] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const isDateRangeValid = useMemo(() => {
    if (!fromDate || !toDate) return true;
    return fromDate <= toDate;
  }, [fromDate, toDate]);

  useEffect(() => {
    let isMounted = true;

    const loadOms = async () => {
      try {
        setIsLoadingOms(true);
        setOmsError(null);

        const response = await api.get("/master/oms");
        const parsedOms = toMasterUserOptions(response.data, "om");

        if (!isMounted) return;

        setOms(parsedOms);
        if (!parsedOms.length) {
          setOmsError("No OM options available");
        }
      } catch (error: any) {
        if (!isMounted) return;
        setOms([]);
        setOmsError(error?.message ?? "Failed to load OMs");
      } finally {
        if (isMounted) {
          setIsLoadingOms(false);
        }
      }
    };

    void loadOms();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    setSelectedOcUserId("");
    setSelectedStoreCodes([]);

    if (!selectedOmUserId) {
      setOcs([]);
      setOcsError(null);
      return;
    }

    let isMounted = true;

    const loadOcs = async () => {
      try {
        setIsLoadingOcs(true);
        setOcsError(null);

        const response = await api.get("/master/ocs", {
          params: { om_user_id: selectedOmUserId },
        });

        const parsedOcs = toMasterUserOptions(response.data, "oc");

        if (!isMounted) return;

        setOcs(parsedOcs);
        if (!parsedOcs.length) {
          setOcsError("No OC options available for selected OM");
        }
      } catch (error: any) {
        if (!isMounted) return;

        setOcs([]);
        setOcsError(error?.message ?? "Failed to load OCs");
      } finally {
        if (isMounted) {
          setIsLoadingOcs(false);
        }
      }
    };

    void loadOcs();

    return () => {
      isMounted = false;
    };
  }, [selectedOmUserId]);

  useEffect(() => {
    setSelectedStoreCodes([]);

    if (!selectedOmUserId) {
      setStores([]);
      setStoresError(null);
      return;
    }

    let isMounted = true;

    const loadStores = async () => {
      try {
        setIsLoadingStores(true);
        setStoresError(null);

        const params: Record<string, string> = {
          om_user_id: selectedOmUserId,
        };

        if (selectedOcUserId) {
          params.oc_user_id = selectedOcUserId;
        }

        const response = await api.get("/master/stores", {
          params,
        });
        const parsedStores = toStoreOptions(response.data);
        if (!isMounted) return;

        setStores(parsedStores);
        if (!parsedStores.length) {
          setStoresError("No stores available for selected OM/OC");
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
  }, [selectedOmUserId, selectedOcUserId]);

  const omOptions = useMemo(
    () =>
      oms
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((om) => ({ value: om.user_id, label: om.name.toUpperCase() })),
    [oms],
  );

  const ocOptions = useMemo(
    () =>
      ocs
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((oc) => ({ value: oc.user_id, label: oc.name.toUpperCase() })),
    [ocs],
  );

  const storeOptions = useMemo(() => {
    const mappedStores = stores
      .slice()
      .sort((a, b) => a.location_name.localeCompare(b.location_name))
      .map((store) => ({
        value: store.store_code,
        text: `${store.store_code} - ${store.location_name}`,
      }));

    if (!mappedStores.length) return mappedStores;

    return [{ value: ALL_STORES_VALUE, text: "All Stores" }, ...mappedStores];
  }, [stores]);

  useEffect(() => {
    if (!stores.length) return;

    const storeCodesSet = new Set(stores.map((store) => store.store_code));
    const filteredSelection = selectedStoreCodes.filter((storeCode) => storeCodesSet.has(storeCode));

    if (filteredSelection.length !== selectedStoreCodes.length) {
      setSelectedStoreCodes(filteredSelection);
    }
  }, [stores, selectedStoreCodes]);

  const allAvailableStoreCodes = useMemo(
    () =>
      stores
        .slice()
        .sort((a, b) => a.location_name.localeCompare(b.location_name))
        .map((store) => store.store_code),
    [stores],
  );

  const onStoreSelectionChange = (nextValues: string[]) => {
    if (nextValues.includes(ALL_STORES_VALUE)) {
      setSelectedStoreCodes(allAvailableStoreCodes);
      return;
    }

    const allowed = new Set(allAvailableStoreCodes);
    setSelectedStoreCodes(nextValues.filter((value) => allowed.has(value)));
  };

  const reportTypeOptions = useMemo(
    () => [
      { value: "in_store", label: "In Store" },
      { value: "drive_thru", label: "Drive Thru" },
      { value: "mccafe", label: "McCafe" },
      { value: "mds", label: "MDS" },
      { value: "desert_counter", label: "Desert Counter" },
      { value: "breakfast", label: "Breakfast" },
    ],
    [],
  );

  const isFormValid =
    fromDate &&
    toDate &&
    selectedOmUserId &&
    selectedStoreCodes.length > 0 &&
    reportType &&
    isDateRangeValid;

  const onGenerate = async () => {
    setSubmitError(null);

    if (!fromDate || !toDate) {
      setSubmitError("Please select From Date and To Date");
      return;
    }

    if (!isDateRangeValid) {
      setSubmitError("To Date must be on or after From Date");
      return;
    }

    if (!selectedOmUserId) {
      setSubmitError("Please select OM");
      return;
    }

    if (!selectedStoreCodes.length) {
      setSubmitError("Please select at least one store");
      return;
    }

    try {
      setIsSubmitting(true);

      const payload = {
        from_date: fromDate,
        to_date: toDate,
        om_user_id: selectedOmUserId,
        ...(selectedOcUserId ? { oc_user_id: selectedOcUserId } : {}),
        store_ids: selectedStoreCodes,
        report_type: reportType,
        less_discount_and_packaging_charges_adjustment: lessDiscountAndPackagingChargesAdjustment,
        remove_zero_sales: removeZeroSales,
      };

      const response = await api.post("/reports/comp_spod", payload);

      const reportId = `spod-comp-report-${Date.now()}`;
      localStorage.setItem(reportId, JSON.stringify(response.data));
      window.open(
        `/reports/spod-comp-report/result?reportId=${encodeURIComponent(reportId)}`,
        "_blank",
        "noopener,noreferrer",
      );
    } catch (error: any) {
      setSubmitError(error?.message ?? "Failed to generate SPOD Comp Report");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <PageMeta title="SPOD Comp Report (984)" description="SPOD Comp Report (984)" />
      <div className="flex items-center justify-between gap-3">
        <PageBreadcrumb pageTitle="SPOD Comp Report (984)" />
        <Button variant="outline" onClick={() => navigate("/reports")}>Back</Button>
      </div>

      <div className="mt-2 rounded border bg-white p-4">
        <h1 className="mb-4 text-lg font-semibold text-gray-900 dark:text-white/90">SPOD Comp Report (984)</h1>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <DatePicker
            id="spod-comp-report-from-date"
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
            id="spod-comp-report-to-date"
            label="To Date"
            placeholder="DD-MM-YYYY"
            displayFormat="d-m-Y"
            defaultDate={toDate || undefined}
            minDate={fromDate || undefined}
            onChange={(_, dateStr) => setToDate(dateStr)}
          />

          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">OM</label>
            <Select
              key={`spod-om-${oms.length}`}
              options={omOptions}
              defaultValue={selectedOmUserId}
              onChange={(value) => setSelectedOmUserId(value)}
              placeholder={isLoadingOms ? "Loading OMs..." : "Select OM"}
            />
            {omsError && <div className="mt-1 text-xs text-red-600">{omsError}</div>}
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">OC</label>
            <Select
              key={`spod-oc-${selectedOmUserId}`}
              options={ocOptions}
              defaultValue={selectedOcUserId}
              onChange={(value) => setSelectedOcUserId(value)}
              placeholder={
                !selectedOmUserId
                  ? "Select OM first"
                  : isLoadingOcs
                  ? "Loading OCs..."
                  : "Select OC"
              }
            />
            {ocsError && <div className="mt-1 text-xs text-red-600">{ocsError}</div>}
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">Report Type</label>
            <Select
              key={`spod-report-type-${reportType}`}
              options={reportTypeOptions}
              defaultValue={reportType}
              onChange={(value) => setReportType(value as ReportTypeOption)}
              placeholder="Select Report Type"
            />
          </div>

          <div className="md:col-span-2">
            <MultiSelect
              label="Store"
              options={storeOptions}
              value={selectedStoreCodes}
              onChange={onStoreSelectionChange}
              disabled={!selectedOmUserId || isLoadingStores}
              placeholder={!selectedOmUserId ? "Select OM first" : "Select store(s)"}
            />
            {storesError && <div className="mt-1 text-xs text-red-600">{storesError}</div>}
          </div>
        </div>

        <div className="mt-2 flex flex-col gap-3">
          <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
            <input
              id="spod-comp-remove-zero-sales"
              type="checkbox"
              checked={removeZeroSales}
              onChange={(event) => setRemoveZeroSales(event.target.checked)}
              className="h-4 w-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500/20 dark:border-gray-700"
            />
            Remove Zero Sale
          </label>
        </div>

        {submitError && <div className="mt-4 text-sm text-red-600">{submitError}</div>}

        <div className="mt-5 flex items-center justify-end">
          <Button onClick={onGenerate} disabled={!isFormValid || isSubmitting}>
            {isSubmitting ? "Generating..." : "Generate"}
          </Button>
        </div>
      </div>
    </>
  );
};

export default SPODCompReport;
