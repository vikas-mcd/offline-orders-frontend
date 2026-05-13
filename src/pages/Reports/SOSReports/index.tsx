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
  comp_name: string;
};

const ALL_STORES_OPTION_VALUE = "__all__";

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

const toStoreRows = (payload: unknown): StoreRow[] => {
  const rows = getArrayPayload(payload);

  return rows
    .map((row) => {
      if (!row || typeof row !== "object") return null;
      const data = row as Record<string, unknown>;

      const storeCode =
        data.store_code ?? data.storeCode ?? data.code ?? data.store_id ?? data.storeId ?? data.id;
      const compName =
        data.comp_name ??
        data.compName ??
        data.store_name ??
        data.storeName ??
        data.outlet_name ??
        data.outletName ??
        data.name;

      if (!storeCode || !compName) return null;

      return {
        store_code: String(storeCode),
        comp_name: String(compName),
      };
    })
    .filter((value): value is StoreRow => value !== null);
};

const reportTypeOptions = [
  { value: "veg", label: "Veg" },
  { value: "nonveg", label: "Non-Veg" },
  { value: "veg+nonveg", label: "Veg + Non-Veg" },
  { value: "front-counter", label: "Front Counter" },
  { value: "drive-thru", label: "Drive-Thru" },
  { value: "delivery", label: "Delivery" },
];

const spanOptions = [
  { value: "1", label: "15 minutes" },
  { value: "2", label: "30 minutes" },
  { value: "3", label: "60 minutes" },
];

const SOSReports: React.FC = () => {
  const navigate = useNavigate();

  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [selectedStoreCodes, setSelectedStoreCodes] = useState<string[]>([]);
  const [reportType, setReportType] = useState("");
  const [span, setSpan] = useState("");
  const [swRatio, setSwRatio] = useState(false);
  const [omWise, setOmWise] = useState(false);

  const [stores, setStores] = useState<StoreRow[]>([]);
  const [storesError, setStoresError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const isDateRangeValid = useMemo(() => {
    if (!fromDate || !toDate) return true;
    return fromDate <= toDate;
  }, [fromDate, toDate]);

  useEffect(() => {
    let isMounted = true;

    const loadStores = async () => {
      try {
        setStoresError(null);

        const response = await api.get("/master/stores");
        const parsedStores = toStoreRows(response.data);

        if (!isMounted) return;

        setStores(parsedStores);
      } catch (error: any) {
        if (!isMounted) return;

        setStores([]);
        setStoresError(error?.message ?? "Failed to load stores");
      }
    };

    loadStores();

    return () => {
      isMounted = false;
    };
  }, []);

  const storeOptions = useMemo(
    () =>
      [
        { value: ALL_STORES_OPTION_VALUE, text: "ALL" },
        ...stores
          .slice()
          .sort((a, b) => a.comp_name.localeCompare(b.comp_name))
          .map((store) => ({
            value: store.store_code,
            text: `${store.store_code} - ${store.comp_name}`,
          })),
      ],
    [stores],
  );

  const handleStoresChange = (nextValues: string[]) => {
    const hasAll = nextValues.includes(ALL_STORES_OPTION_VALUE);
    const valuesWithoutAll = nextValues.filter((value) => value !== ALL_STORES_OPTION_VALUE);

    if (hasAll) {
      if (selectedStoreCodes.includes(ALL_STORES_OPTION_VALUE)) {
        setSelectedStoreCodes(valuesWithoutAll);
      } else {
        setSelectedStoreCodes([ALL_STORES_OPTION_VALUE]);
      }
      return;
    }

    setSelectedStoreCodes(valuesWithoutAll);
  };

  const effectiveStoreCodes = useMemo(() => {
    if (selectedStoreCodes.includes(ALL_STORES_OPTION_VALUE)) {
      return stores.map((store) => store.store_code);
    }

    return selectedStoreCodes;
  }, [selectedStoreCodes, stores]);

  const isFormValid =
    fromDate &&
    toDate &&
    effectiveStoreCodes.length > 0 &&
    reportType &&
    span &&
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

    if (!effectiveStoreCodes.length) {
      setSubmitError("Please select at least one store");
      return;
    }

    if (!reportType) {
      setSubmitError("Please select Report Type");
      return;
    }

    if (!span) {
      setSubmitError("Please select Span");
      return;
    }

    try {
      setIsSubmitting(true);

      const payload = {
        from_date: fromDate,
        to_date: toDate,
        store: effectiveStoreCodes,
        report_type: reportType,
        span: Number(span),
        sw_ratio: swRatio,
        omwise: swRatio ? false : omWise,
      };

      const response = await api.post("/reports/sos", payload);

      const reportId = `sos-report-${Date.now()}`;
      localStorage.setItem(reportId, JSON.stringify(response.data));
      window.open(
        `/reports/sos-reports/result?reportId=${encodeURIComponent(reportId)}`,
        "_blank",
        "noopener,noreferrer",
      );
    } catch (error: any) {
      setSubmitError(error?.message ?? "Failed to generate SOS report");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <PageMeta title="SOS Reports" description="SOS Reports" />
      <div className="flex items-center justify-between gap-3">
        <PageBreadcrumb pageTitle="SOS Reports" />
        <Button variant="outline" onClick={() => navigate("/reports")}>Back</Button>
      </div>

      <div className="mt-2 rounded border bg-white p-4">
        <h1 className="mb-4 text-lg font-semibold text-gray-900 dark:text-white/90">SOS Reports</h1>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          <DatePicker
            id="sos-report-from-date"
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
            id="sos-report-to-date"
            label="To Date"
            placeholder="DD-MM-YYYY"
            displayFormat="d-m-Y"
            defaultDate={toDate || undefined}
            minDate={fromDate || undefined}
            onChange={(_, dateStr) => setToDate(dateStr)}
          />

          <MultiSelect
            label="Stores"
            options={storeOptions}
            value={selectedStoreCodes}
            onChange={handleStoresChange}
            placeholder={storesError ? `${storesError} - retry later` : "Select stores"}
            disabled={false}
          />

          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">
              Report Type
            </label>
            <Select
              options={reportTypeOptions}
              defaultValue={reportType}
              onChange={setReportType}
              placeholder="Select report type"
              className="dark:bg-gray-900"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">
              Span
            </label>
            <Select
              options={spanOptions}
              defaultValue={span}
              onChange={setSpan}
              placeholder="Select span"
              className="dark:bg-gray-900"
            />
          </div>

          <div className="flex flex-wrap items-center gap-6 pt-8">
            <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
              <input
                id="sos-sw-ratio"
                type="checkbox"
                checked={swRatio}
                onChange={(event) => setSwRatio(event.target.checked)}
                className="h-4 w-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500/20 dark:border-gray-700"
              />
              S/W Ratio
            </label>

            <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
              <input
                id="sos-om-wise"
                type="checkbox"
                checked={omWise}
                onChange={(event) => setOmWise(event.target.checked)}
                className="h-4 w-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500/20 dark:border-gray-700"
              />
              OM Wise
            </label>
          </div>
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

export default SOSReports;
