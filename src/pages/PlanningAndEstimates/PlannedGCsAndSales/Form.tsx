import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router";
import PageMeta from "../../../components/common/PageMeta";
import PageBreadcrumb from "../../../components/common/PageBreadCrumb";
import DatePicker from "../../../components/form/date-picker";
import MultiSelect from "../../../components/form/MultiSelect";
import Select from "../../../components/form/Select";
import Input from "../../../components/form/input/InputField";
import Button from "../../../components/ui/button/Button";
import api from "../../../lib/api";
import {
  toMasterUserOptions,
  toStoreOptions,
  type MasterUserOption,
  type StoreOption,
} from "./utils";

type FormValues = {
  store_id: string;
  from_date: string;
  to_date: string;
  instore_gc: string;
  instore_sales: string;
  drivethru_gc: string;
  drivethru_sales: string;
  mccafe_gc: string;
  mccafe_sales: string;
  mds_gc: string;
  mds_sales: string;
  desert_gc: string;
  desert_sales: string;
  breakfast_gc: string;
  breakfast_sales: string;
  total_spod_gc: string;
  total_spod_sales: string;
  unit: "PerDay" | "PerMonth";
};

const defaultValues: FormValues = {
  store_id: "",
  from_date: "",
  to_date: "",
  instore_gc: "0",
  instore_sales: "0",
  drivethru_gc: "0",
  drivethru_sales: "0",
  mccafe_gc: "0",
  mccafe_sales: "0",
  mds_gc: "0",
  mds_sales: "0",
  desert_gc: "0",
  desert_sales: "0",
  breakfast_gc: "0",
  breakfast_sales: "0",
  total_spod_gc: "0",
  total_spod_sales: "0",
  unit: "PerDay",
};

const asNumber = (value: string) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const computeTotalSpodGc = (values: FormValues) =>
  asNumber(values.instore_gc) +
  asNumber(values.drivethru_gc) +
  asNumber(values.mccafe_gc) +
  asNumber(values.mds_gc) +
  asNumber(values.desert_gc);

const computeTotalSpodSales = (values: FormValues) =>
  asNumber(values.instore_sales) +
  asNumber(values.drivethru_sales) +
  asNumber(values.mccafe_sales) +
  asNumber(values.mds_sales) +
  asNumber(values.desert_sales);

const withComputedTotals = (values: FormValues): FormValues => ({
  ...values,
  total_spod_gc: String(computeTotalSpodGc(values)),
  total_spod_sales: String(computeTotalSpodSales(values)),
});

const PlannedGCsAndSalesForm: React.FC = () => {
  const navigate = useNavigate();
  const { plannedSalesId } = useParams<{ plannedSalesId: string }>();
  const isEdit = Boolean(plannedSalesId);

  const [formValues, setFormValues] = useState<FormValues>(defaultValues);
  const [selectedOmUserId, setSelectedOmUserId] = useState("");
  const [selectedOcUserId, setSelectedOcUserId] = useState("");
  const [selectedStoreIds, setSelectedStoreIds] = useState<string[]>([]);
  const [oms, setOms] = useState<MasterUserOption[]>([]);
  const [ocs, setOcs] = useState<MasterUserOption[]>([]);
  const [stores, setStores] = useState<StoreOption[]>([]);
  const [omsLoading, setOmsLoading] = useState(false);
  const [ocsLoading, setOcsLoading] = useState(false);
  const [storesLoading, setStoresLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const omOptions = useMemo(
    () =>
      oms
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((item) => ({ value: item.user_id, label: item.name.toUpperCase() })),
    [oms],
  );

  const ocOptions = useMemo(
    () =>
      ocs
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((item) => ({ value: item.user_id, label: item.name.toUpperCase() })),
    [ocs],
  );

  const storeMultiOptions = useMemo(
    () =>
      stores
        .slice()
        .sort((a, b) => a.location_name.localeCompare(b.location_name))
        .map((store) => ({
          value: store.store_code,
          text: `${store.store_code} - ${store.location_name}`,
        })),
    [stores],
  );

  const loadOms = useCallback(async () => {
    try {
      setOmsLoading(true);
      const response = await api.get("/master/oms");
      setOms(toMasterUserOptions(response.data, "om"));
    } catch {
      setOms([]);
    } finally {
      setOmsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOms();
  }, [loadOms]);

  useEffect(() => {
    if (!selectedOmUserId) {
      setOcs([]);
      return;
    }

    let mounted = true;

    const run = async () => {
      try {
        setOcsLoading(true);
        const response = await api.get("/master/ocs", {
          params: { om_user_id: selectedOmUserId },
        });

        if (!mounted) return;
        setOcs(toMasterUserOptions(response.data, "oc"));
      } catch {
        if (!mounted) return;
        setOcs([]);
      } finally {
        if (mounted) setOcsLoading(false);
      }
    };

    void run();

    return () => {
      mounted = false;
    };
  }, [selectedOmUserId]);

  useEffect(() => {
    if (!selectedOmUserId) {
      setStores([]);
      return;
    }

    let mounted = true;

    const run = async () => {
      try {
        setStoresLoading(true);

        const params: Record<string, string> = {
          om_user_id: selectedOmUserId,
        };

        if (selectedOcUserId) {
          params.oc_user_id = selectedOcUserId;
        }

        const response = await api.get("/master/stores", { params });
        if (!mounted) return;
        setStores(toStoreOptions(response.data));
      } catch {
        if (!mounted) return;
        setStores([]);
      } finally {
        if (mounted) setStoresLoading(false);
      }
    };

    void run();

    return () => {
      mounted = false;
    };
  }, [selectedOcUserId, selectedOmUserId]);

  useEffect(() => {
    if (!isEdit || !plannedSalesId) {
      setFormValues(defaultValues);
      setSelectedOmUserId("");
      setSelectedOcUserId("");
      setSelectedStoreIds([]);
      return;
    }

    let mounted = true;

    const run = async () => {
      try {
        setError(null);
        const response = await api.get(`/planned/planned-sales/${encodeURIComponent(plannedSalesId)}`);
        const data = (response.data ?? {}) as Record<string, unknown>;

        if (!mounted) return;

        setFormValues({
          store_id: String(data.store_id ?? data.storeId ?? ""),
          from_date: String(data.from_date ?? data.fromDate ?? ""),
          to_date: String(data.to_date ?? data.toDate ?? ""),
          instore_gc: String(data.instore_gc ?? data.instoreGc ?? "0"),
          instore_sales: String(data.instore_sales ?? data.instoreSales ?? "0"),
          drivethru_gc: String(data.drivethru_gc ?? data.drivethruGc ?? "0"),
          drivethru_sales: String(data.drivethru_sales ?? data.drivethruSales ?? "0"),
          mccafe_gc: String(data.mccafe_gc ?? data.mccafeGc ?? "0"),
          mccafe_sales: String(data.mccafe_sales ?? data.mccafeSales ?? "0"),
          mds_gc: String(data.mds_gc ?? data.mdsGc ?? "0"),
          mds_sales: String(data.mds_sales ?? data.mdsSales ?? "0"),
          desert_gc: String(data.desert_gc ?? data.desertGc ?? "0"),
          desert_sales: String(data.desert_sales ?? data.desertSales ?? "0"),
          breakfast_gc: String(data.breakfast_gc ?? data.breakfastGc ?? "0"),
          breakfast_sales: String(data.breakfast_sales ?? data.breakfastSales ?? "0"),
          total_spod_gc: String(data.total_spod_gc ?? data.totalSpodGc ?? "0"),
          total_spod_sales: String(data.total_spod_sales ?? data.totalSpodSales ?? "0"),
          unit: String(data.unit ?? "PerDay") === "PerMonth" ? "PerMonth" : "PerDay",
        });
        setSelectedStoreIds([]);

        const omUserId = data.om_user_id ?? data.omUserId;
        const ocUserId = data.oc_user_id ?? data.ocUserId;

        setSelectedOmUserId(omUserId === undefined || omUserId === null ? "" : String(omUserId));
        setSelectedOcUserId(ocUserId === undefined || ocUserId === null ? "" : String(ocUserId));
      } catch (err: any) {
        if (!mounted) return;
        setError(err?.message ?? "Failed to load planned sales record");
      }
    };

    void run();

    return () => {
      mounted = false;
    };
  }, [isEdit, plannedSalesId]);

  const isDateRangeValid = useMemo(() => {
    if (!formValues.from_date || !formValues.to_date) return true;
    return formValues.from_date <= formValues.to_date;
  }, [formValues.from_date, formValues.to_date]);

  useEffect(() => {
    setFormValues((prev) => {
      const withTotals = withComputedTotals(prev);
      if (
        withTotals.total_spod_gc === prev.total_spod_gc &&
        withTotals.total_spod_sales === prev.total_spod_sales
      ) {
        return prev;
      }
      return withTotals;
    });
  }, [
    formValues.instore_gc,
    formValues.instore_sales,
    formValues.drivethru_gc,
    formValues.drivethru_sales,
    formValues.mccafe_gc,
    formValues.mccafe_sales,
    formValues.mds_gc,
    formValues.mds_sales,
    formValues.desert_gc,
    formValues.desert_sales,
  ]);

  const onSave = async () => {
    setError(null);

    if (isEdit) {
      if (!formValues.store_id) {
        setError("Please select Store");
        return;
      }
    } else if (!selectedStoreIds.length) {
      setError("Please select at least one store");
      return;
    }

    if (!selectedOmUserId) {
      setError("Please select OM");
      return;
    }

    if (!formValues.from_date || !formValues.to_date) {
      setError("Please select From Date and To Date");
      return;
    }

    if (!isDateRangeValid) {
      setError("To Date must be on or after From Date");
      return;
    }

    const numericFields: Array<keyof FormValues> = [
      "instore_gc",
      "instore_sales",
      "drivethru_gc",
      "drivethru_sales",
      "mccafe_gc",
      "mccafe_sales",
      "mds_gc",
      "mds_sales",
      "desert_gc",
      "desert_sales",
      "breakfast_gc",
      "breakfast_sales",
      "total_spod_gc",
      "total_spod_sales",
    ];

    for (const fieldName of numericFields) {
      const numericValue = Number(formValues[fieldName]);
      if (!Number.isFinite(numericValue) || numericValue < 0) {
        setError("All GC/Sales values must be non-negative numbers");
        return;
      }
    }

    try {
      setIsSaving(true);

      const valuesWithTotals = withComputedTotals(formValues);

      const basePayload = {
        from_date: valuesWithTotals.from_date,
        to_date: valuesWithTotals.to_date,
        instore_gc: Math.floor(asNumber(valuesWithTotals.instore_gc)),
        instore_sales: asNumber(valuesWithTotals.instore_sales),
        drivethru_gc: Math.floor(asNumber(valuesWithTotals.drivethru_gc)),
        drivethru_sales: asNumber(valuesWithTotals.drivethru_sales),
        mccafe_gc: Math.floor(asNumber(valuesWithTotals.mccafe_gc)),
        mccafe_sales: asNumber(valuesWithTotals.mccafe_sales),
        mds_gc: Math.floor(asNumber(valuesWithTotals.mds_gc)),
        mds_sales: asNumber(valuesWithTotals.mds_sales),
        desert_gc: Math.floor(asNumber(valuesWithTotals.desert_gc)),
        desert_sales: asNumber(valuesWithTotals.desert_sales),
        breakfast_gc: Math.floor(asNumber(valuesWithTotals.breakfast_gc)),
        breakfast_sales: asNumber(valuesWithTotals.breakfast_sales),
        total_spod_gc: Math.floor(asNumber(valuesWithTotals.total_spod_gc)),
        total_spod_sales: asNumber(valuesWithTotals.total_spod_sales),
        unit: valuesWithTotals.unit,
        plan_gc: Math.floor(asNumber(valuesWithTotals.total_spod_gc)),
        plan_sales: asNumber(valuesWithTotals.total_spod_sales),
      };

      if (isEdit && plannedSalesId) {
        const payload = {
          ...basePayload,
          store_id: formValues.store_id,
        };
        await api.put(`/planned/planned-sales/${encodeURIComponent(plannedSalesId)}`, payload);
      } else {
        const payload = {
          ...basePayload,
          store_ids: selectedStoreIds,
        };
        await api.post("/planned/planned-sales", payload);
      }

      navigate("/planning-estimates/planned-gcs-sales");
    } catch (err: any) {
      setError(err?.message ?? "Failed to save planned sales");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <PageMeta
        title={isEdit ? "Edit Planned GCs and Sales" : "Add Planned GCs and Sales"}
        description={isEdit ? "Edit Planned GCs and Sales" : "Add Planned GCs and Sales"}
      />
      <div className="flex items-center justify-between gap-3">
        <PageBreadcrumb pageTitle={isEdit ? "Edit Planned GCs and Sales" : "Add Planned GCs and Sales"} />
        <Button variant="outline" onClick={() => navigate("/planning-estimates/planned-gcs-sales")}>Back</Button>
      </div>

      <div className="mt-2 rounded border bg-white p-4">
        <h1 className="mb-4 text-lg font-semibold text-gray-900 dark:text-white/90">
          {isEdit ? "Edit Planned GCs and Sales" : "Add Planned GCs and Sales"}
        </h1>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {!isEdit ? (
            <>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">OM</label>
                <Select
                  key={`planned-sales-form-om-${selectedOmUserId || "empty"}`}
                  options={omOptions}
                  defaultValue={selectedOmUserId}
                  onChange={(value) => {
                    setSelectedOmUserId(value);
                    setSelectedOcUserId("");
                    setSelectedStoreIds([]);
                    setFormValues((prev) => ({ ...prev, store_id: "" }));
                  }}
                  placeholder={omsLoading ? "Loading OMs..." : "Select OM"}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">OC</label>
                <Select
                  key={`planned-sales-form-oc-${selectedOmUserId || "empty"}-${selectedOcUserId || "empty"}`}
                  options={ocOptions}
                  defaultValue={selectedOcUserId}
                  onChange={(value) => {
                    setSelectedOcUserId(value);
                    setSelectedStoreIds([]);
                    setFormValues((prev) => ({ ...prev, store_id: "" }));
                  }}
                  placeholder={
                    !selectedOmUserId
                      ? "Select OM first"
                      : ocsLoading
                      ? "Loading OCs..."
                      : "Select OC"
                  }
                />
              </div>

              <div className="md:col-span-2">
                <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">Store</label>
                <MultiSelect
                  label=""
                  options={storeMultiOptions}
                  value={selectedStoreIds}
                  onChange={(values) => setSelectedStoreIds(values)}
                  disabled={!selectedOmUserId || storesLoading}
                  placeholder={!selectedOmUserId ? "Select OM first" : "Select one or more stores"}
                />
              </div>
            </>
          ) : null}

          <DatePicker
            id="planned-sales-from-date"
            label="From Date"
            placeholder="DD-MM-YYYY"
            displayFormat="d-m-Y"
            defaultDate={formValues.from_date || undefined}
            maxDate={formValues.to_date || undefined}
            onChange={(_, dateStr) => {
              setFormValues((prev) => {
                const next = { ...prev, from_date: dateStr };
                if (next.to_date && dateStr && dateStr > next.to_date) {
                  next.to_date = "";
                }
                return next;
              });
            }}
          />

          <DatePicker
            id="planned-sales-to-date"
            label="To Date"
            placeholder="DD-MM-YYYY"
            displayFormat="d-m-Y"
            defaultDate={formValues.to_date || undefined}
            minDate={formValues.from_date || undefined}
            onChange={(_, dateStr) => setFormValues((prev) => ({ ...prev, to_date: dateStr }))}
          />

          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">Instore GC</label>
            <Input
              type="number"
              min={0}
              step={1}
              value={formValues.instore_gc}
              onChange={(e) => setFormValues((prev) => ({ ...prev, instore_gc: e.target.value }))}
              placeholder="Enter instore GC"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">Instore Sales</label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-500 dark:text-gray-400">₹</span>
              <Input
                type="number"
                min={0}
                step={0.01}
                value={formValues.instore_sales}
                onChange={(e) => setFormValues((prev) => ({ ...prev, instore_sales: e.target.value }))}
                placeholder="Enter instore sales"
                className="pl-8"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">DriveThru GC</label>
            <Input
              type="number"
              min={0}
              step={1}
              value={formValues.drivethru_gc}
              onChange={(e) => setFormValues((prev) => ({ ...prev, drivethru_gc: e.target.value }))}
              placeholder="Enter drivethru GC"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">DriveThru Sales</label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-500 dark:text-gray-400">₹</span>
              <Input
                type="number"
                min={0}
                step={0.01}
                value={formValues.drivethru_sales}
                onChange={(e) => setFormValues((prev) => ({ ...prev, drivethru_sales: e.target.value }))}
                placeholder="Enter drivethru sales"
                className="pl-8"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">McCafe GC</label>
            <Input
              type="number"
              min={0}
              step={1}
              value={formValues.mccafe_gc}
              onChange={(e) => setFormValues((prev) => ({ ...prev, mccafe_gc: e.target.value }))}
              placeholder="Enter mccafe GC"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">McCafe Sales</label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-500 dark:text-gray-400">₹</span>
              <Input
                type="number"
                min={0}
                step={0.01}
                value={formValues.mccafe_sales}
                onChange={(e) => setFormValues((prev) => ({ ...prev, mccafe_sales: e.target.value }))}
                placeholder="Enter mccafe sales"
                className="pl-8"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">MDS GC</label>
            <Input
              type="number"
              min={0}
              step={1}
              value={formValues.mds_gc}
              onChange={(e) => setFormValues((prev) => ({ ...prev, mds_gc: e.target.value }))}
              placeholder="Enter mds GC"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">MDS Sales</label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-500 dark:text-gray-400">₹</span>
              <Input
                type="number"
                min={0}
                step={0.01}
                value={formValues.mds_sales}
                onChange={(e) => setFormValues((prev) => ({ ...prev, mds_sales: e.target.value }))}
                placeholder="Enter mds sales"
                className="pl-8"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">Desert GC</label>
            <Input
              type="number"
              min={0}
              step={1}
              value={formValues.desert_gc}
              onChange={(e) => setFormValues((prev) => ({ ...prev, desert_gc: e.target.value }))}
              placeholder="Enter desert GC"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">Desert Sales</label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-500 dark:text-gray-400">₹</span>
              <Input
                type="number"
                min={0}
                step={0.01}
                value={formValues.desert_sales}
                onChange={(e) => setFormValues((prev) => ({ ...prev, desert_sales: e.target.value }))}
                placeholder="Enter desert sales"
                className="pl-8"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">Breakfast GC</label>
            <Input
              type="number"
              min={0}
              step={1}
              value={formValues.breakfast_gc}
              onChange={(e) => setFormValues((prev) => ({ ...prev, breakfast_gc: e.target.value }))}
              placeholder="Enter breakfast GC"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">Breakfast Sales</label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-500 dark:text-gray-400">₹</span>
              <Input
                type="number"
                min={0}
                step={0.01}
                value={formValues.breakfast_sales}
                onChange={(e) => setFormValues((prev) => ({ ...prev, breakfast_sales: e.target.value }))}
                placeholder="Enter breakfast sales"
                className="pl-8"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">Total SPOD GC</label>
            <Input type="number" value={formValues.total_spod_gc} readOnly className="bg-gray-50 dark:bg-gray-800"/>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">Total SPOD Sales</label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-500 dark:text-gray-400">₹</span>
              <Input type="number" value={formValues.total_spod_sales} readOnly className="pl-8 bg-gray-50 dark:bg-gray-800" />
            </div>
          </div>

          <div className="md:col-span-2">
            <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-400">Unit</label>
            <div className="flex items-center gap-6">
              <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                <input
                  type="radio"
                  name="planned-sales-unit"
                  value="PerDay"
                  checked={formValues.unit === "PerDay"}
                  onChange={() => setFormValues((prev) => ({ ...prev, unit: "PerDay" }))}
                  className="h-4 w-4"
                />
                Per day
              </label>

              <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                <input
                  type="radio"
                  name="planned-sales-unit"
                  value="PerMonth"
                  checked={formValues.unit === "PerMonth"}
                  onChange={() => setFormValues((prev) => ({ ...prev, unit: "PerMonth" }))}
                  className="h-4 w-4"
                />
                Per Month
              </label>
            </div>
          </div>
        </div>

        {error ? <div className="mt-4 text-sm text-red-600">{error}</div> : null}

        <div className="mt-5 flex items-center justify-end gap-2">
          <Button variant="outline" onClick={() => navigate("/planning-estimates/planned-gcs-sales")} disabled={isSaving}>
            Cancel
          </Button>
          <Button onClick={onSave} disabled={isSaving}>
            {isSaving ? "Saving..." : isEdit ? "Update" : "Create"}
          </Button>
        </div>
      </div>
    </>
  );
};

export default PlannedGCsAndSalesForm;
