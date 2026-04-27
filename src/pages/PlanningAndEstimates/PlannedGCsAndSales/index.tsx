import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ColumnDef } from "@tanstack/react-table";
import { useNavigate } from "react-router";
import PageMeta from "../../../components/common/PageMeta";
import PageBreadcrumb from "../../../components/common/PageBreadCrumb";
import DataTable from "../../../components/tables/DataTable";
import DatePicker from "../../../components/form/date-picker";
import Select from "../../../components/form/Select";
import MultiSelect from "../../../components/form/MultiSelect";
import Input from "../../../components/form/input/InputField";
import Button from "../../../components/ui/button/Button";
import { Modal } from "../../../components/ui/modal";
import api from "../../../lib/api";
import {
  type MasterUserOption,
  type StoreOption,
  type PlannedSalesItem,
  toMasterUserOptions,
  toStoreOptions,
  toPlannedSalesRows,
  getArrayPayload,
  formatDateDDMMYYYY,
} from "./utils";

type ListResponse = {
  total?: number;
  total_records?: number;
  count?: number;
  rows?: unknown;
  items?: unknown;
  data?: unknown;
};

type BulkUploadSummary = {
  totalRows: number;
  processed: number;
  inserted: number;
  updated: number;
  failed: number;
  failedMessages: string[];
};

const toCurrency = (value: number) =>
  `₹ ${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const asNumber = (value: string) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const computeTotalSpodGc = (values: {
  instore_gc: string;
  drivethru_gc: string;
  mccafe_gc: string;
  mds_gc: string;
  desert_gc: string;
}) =>
  asNumber(values.instore_gc) +
  asNumber(values.drivethru_gc) +
  asNumber(values.mccafe_gc) +
  asNumber(values.mds_gc) +
  asNumber(values.desert_gc);

const computeTotalSpodSales = (values: {
  instore_sales: string;
  drivethru_sales: string;
  mccafe_sales: string;
  mds_sales: string;
  desert_sales: string;
}) =>
  asNumber(values.instore_sales) +
  asNumber(values.drivethru_sales) +
  asNumber(values.mccafe_sales) +
  asNumber(values.mds_sales) +
  asNumber(values.desert_sales);

const normalizeBulkUploadSummary = (payload: unknown): BulkUploadSummary | null => {
  const candidates: unknown[] = [payload];

  if (payload && typeof payload === "object") {
    const data = payload as Record<string, unknown>;
    candidates.push(data.data, data.result, data.summary);
  }

  const toNum = (value: unknown) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  };

  for (const candidate of candidates) {
    if (!candidate || typeof candidate !== "object") continue;
    const source = candidate as Record<string, unknown>;

    const hasCore =
      "total_rows" in source ||
      "totalRows" in source ||
      "processed" in source ||
      "inserted" in source ||
      "updated" in source ||
      "failed" in source;

    if (!hasCore) continue;

    const failedRaw =
      source.failed_row_messages ??
      source.failed_rows ??
      source.errors ??
      source.messages ??
      [];

    const failedMessages = Array.isArray(failedRaw)
      ? failedRaw.map((item) => {
          if (typeof item === "string") return item;
          if (item && typeof item === "object") {
            const row = (item as Record<string, unknown>).row ?? (item as Record<string, unknown>).row_number;
            const message =
              (item as Record<string, unknown>).message ??
              (item as Record<string, unknown>).error ??
              JSON.stringify(item);

            if (row !== undefined && row !== null) {
              return `Row ${String(row)}: ${String(message)}`;
            }

            return String(message);
          }
          return String(item);
        })
      : [];

    return {
      totalRows: toNum(source.total_rows ?? source.totalRows),
      processed: toNum(source.processed),
      inserted: toNum(source.inserted),
      updated: toNum(source.updated),
      failed: toNum(source.failed),
      failedMessages,
    };
  }

  return null;
};

const PlannedGCsAndSalesList: React.FC = () => {
  const navigate = useNavigate();

  const [rows, setRows] = useState<PlannedSalesItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalRecords, setTotalRecords] = useState(0);
  const [searchValue, setSearchValue] = useState("");

  const [selectedOmUserId, setSelectedOmUserId] = useState("");
  const [selectedOcUserId, setSelectedOcUserId] = useState("");
  const [selectedStoreIds, setSelectedStoreIds] = useState<string[]>([]);

  const [oms, setOms] = useState<MasterUserOption[]>([]);
  const [ocs, setOcs] = useState<MasterUserOption[]>([]);
  const [stores, setStores] = useState<StoreOption[]>([]);

  const [loadingOms, setLoadingOms] = useState(false);
  const [loadingOcs, setLoadingOcs] = useState(false);
  const [loadingStores, setLoadingStores] = useState(false);

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingId, setEditingId] = useState("");
  const [editStoreCode, setEditStoreCode] = useState("");
  const [editStoreId, setEditStoreId] = useState("");
  const [editFromDate, setEditFromDate] = useState("");
  const [editToDate, setEditToDate] = useState("");
  const [editInstoreGc, setEditInstoreGc] = useState("0");
  const [editInstoreSales, setEditInstoreSales] = useState("0");
  const [editDrivethruGc, setEditDrivethruGc] = useState("0");
  const [editDrivethruSales, setEditDrivethruSales] = useState("0");
  const [editMccafeGc, setEditMccafeGc] = useState("0");
  const [editMccafeSales, setEditMccafeSales] = useState("0");
  const [editMdsGc, setEditMdsGc] = useState("0");
  const [editMdsSales, setEditMdsSales] = useState("0");
  const [editDesertGc, setEditDesertGc] = useState("0");
  const [editDesertSales, setEditDesertSales] = useState("0");
  const [editBreakfastGc, setEditBreakfastGc] = useState("0");
  const [editBreakfastSales, setEditBreakfastSales] = useState("0");
  const [editTotalSpodGc, setEditTotalSpodGc] = useState("0");
  const [editTotalSpodSales, setEditTotalSpodSales] = useState("0");
  const [editUnit, setEditUnit] = useState<"PerDay" | "PerMonth">("PerDay");
  const [editError, setEditError] = useState<string | null>(null);
  const [isEditSaving, setIsEditSaving] = useState(false);
  const [isEditLoading, setIsEditLoading] = useState(false);

  const [isBulkUploading, setIsBulkUploading] = useState(false);
  const [bulkUploadError, setBulkUploadError] = useState<string | null>(null);
  const [bulkUploadSummary, setBulkUploadSummary] = useState<BulkUploadSummary | null>(null);
  const [isBulkUploadModalOpen, setIsBulkUploadModalOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadOms = useCallback(async () => {
    try {
      setLoadingOms(true);
      const response = await api.get("/master/oms");
      setOms(toMasterUserOptions(response.data, "om"));
    } catch {
      setOms([]);
    } finally {
      setLoadingOms(false);
    }
  }, []);

  useEffect(() => {
    void loadOms();
  }, [loadOms]);

  useEffect(() => {
    setSelectedOcUserId("");
    setSelectedStoreIds([]);

    if (!selectedOmUserId) {
      setOcs([]);
      return;
    }

    let mounted = true;

    const run = async () => {
      try {
        setLoadingOcs(true);
        const response = await api.get("/master/ocs", {
          params: { om_user_id: selectedOmUserId },
        });
        if (!mounted) return;
        setOcs(toMasterUserOptions(response.data, "oc"));
      } catch {
        if (!mounted) return;
        setOcs([]);
      } finally {
        if (mounted) setLoadingOcs(false);
      }
    };

    void run();
    return () => {
      mounted = false;
    };
  }, [selectedOmUserId]);

  useEffect(() => {
    setSelectedStoreIds([]);

    if (!selectedOmUserId) {
      setStores([]);
      return;
    }

    let mounted = true;

    const run = async () => {
      try {
        setLoadingStores(true);
        const params: Record<string, string> = { om_user_id: selectedOmUserId };
        if (selectedOcUserId) params.oc_user_id = selectedOcUserId;

        const response = await api.get("/master/stores", { params });
        if (!mounted) return;
        setStores(toStoreOptions(response.data));
      } catch {
        if (!mounted) return;
        setStores([]);
      } finally {
        if (mounted) setLoadingStores(false);
      }
    };

    void run();
    return () => {
      mounted = false;
    };
  }, [selectedOmUserId, selectedOcUserId]);

  const fetchRows = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const params: Record<string, string | number> = {
        page: currentPage,
        page_size: pageSize,
      };

      if (searchValue.trim()) params.search = searchValue.trim();
      if (selectedOmUserId) params.om_user_id = selectedOmUserId;
      if (selectedOcUserId) params.oc_user_id = selectedOcUserId;
      if (selectedStoreIds.length === 1) params.store_id = selectedStoreIds[0];
      if (selectedStoreIds.length > 1) params.store_ids = selectedStoreIds.join(",");

      const response = await api.get<ListResponse>("/planned/planned-sales", { params });
      const data = response.data ?? {};
      const parsedRows = toPlannedSalesRows(data);

      if (!parsedRows.length) {
        const fallbackRows = toPlannedSalesRows((data as ListResponse).rows ?? (data as ListResponse).items ?? (data as ListResponse).data);
        setRows(fallbackRows);
      } else {
        setRows(parsedRows);
      }

      const total = Number(
        (data as ListResponse).total ??
          (data as ListResponse).total_records ??
          (data as ListResponse).count ??
          getArrayPayload(data).length,
      );
      setTotalRecords(Number.isFinite(total) ? total : 0);
    } catch (err: any) {
      setRows([]);
      setTotalRecords(0);
      setError(err?.message ?? "Failed to load planned sales");
    } finally {
      setLoading(false);
    }
  }, [currentPage, pageSize, searchValue, selectedOcUserId, selectedOmUserId, selectedStoreIds]);

  useEffect(() => {
    void fetchRows();
  }, [fetchRows]);

  const omOptions = useMemo(
    () => oms.map((item) => ({ value: item.user_id, label: item.name.toUpperCase() })),
    [oms],
  );

  const ocOptions = useMemo(
    () => ocs.map((item) => ({ value: item.user_id, label: item.name.toUpperCase() })),
    [ocs],
  );

  const storeOptions = useMemo(
    () =>
      stores.map((store) => ({
        value: store.store_id,
        text: `${store.store_code} - ${store.location_name}`,
      })),
    [stores],
  );

  const resetEditModal = () => {
    setEditingId("");
    setEditStoreCode("");
    setEditStoreId("");
    setEditFromDate("");
    setEditToDate("");
    setEditInstoreGc("0");
    setEditInstoreSales("0");
    setEditDrivethruGc("0");
    setEditDrivethruSales("0");
    setEditMccafeGc("0");
    setEditMccafeSales("0");
    setEditMdsGc("0");
    setEditMdsSales("0");
    setEditDesertGc("0");
    setEditDesertSales("0");
    setEditBreakfastGc("0");
    setEditBreakfastSales("0");
    setEditTotalSpodGc("0");
    setEditTotalSpodSales("0");
    setEditUnit("PerDay");
    setEditError(null);
  };

  const openEditModal = async (plannedSalesId: string) => {
    try {
      setIsEditLoading(true);
      setEditError(null);

      const response = await api.get(`/planned/planned-sales/${encodeURIComponent(plannedSalesId)}`);
      const data = (response.data ?? {}) as Record<string, unknown>;

      setEditingId(plannedSalesId);
      setEditStoreCode(String(data.store_code ?? data.storeCode ?? data.store_id ?? data.storeId ?? ""));
      setEditStoreId(String(data.store_id ?? data.storeId ?? ""));
      setEditFromDate(String(data.from_date ?? data.fromDate ?? ""));
      setEditToDate(String(data.to_date ?? data.toDate ?? ""));

      const instoreGc = String(data.instore_gc ?? data.instoreGc ?? "0");
      const instoreSales = String(data.instore_sales ?? data.instoreSales ?? "0");
      const drivethruGc = String(data.drivethru_gc ?? data.drivethruGc ?? "0");
      const drivethruSales = String(data.drivethru_sales ?? data.drivethruSales ?? "0");
      const mccafeGc = String(data.mccafe_gc ?? data.mccafeGc ?? "0");
      const mccafeSales = String(data.mccafe_sales ?? data.mccafeSales ?? "0");
      const mdsGc = String(data.mds_gc ?? data.mdsGc ?? "0");
      const mdsSales = String(data.mds_sales ?? data.mdsSales ?? "0");
      const desertGc = String(data.desert_gc ?? data.desertGc ?? "0");
      const desertSales = String(data.desert_sales ?? data.desertSales ?? "0");
      const breakfastGc = String(data.breakfast_gc ?? data.breakfastGc ?? "0");
      const breakfastSales = String(data.breakfast_sales ?? data.breakfastSales ?? "0");

      setEditInstoreGc(instoreGc);
      setEditInstoreSales(instoreSales);
      setEditDrivethruGc(drivethruGc);
      setEditDrivethruSales(drivethruSales);
      setEditMccafeGc(mccafeGc);
      setEditMccafeSales(mccafeSales);
      setEditMdsGc(mdsGc);
      setEditMdsSales(mdsSales);
      setEditDesertGc(desertGc);
      setEditDesertSales(desertSales);
      setEditBreakfastGc(breakfastGc);
      setEditBreakfastSales(breakfastSales);

      const computedTotalGc = computeTotalSpodGc({
        instore_gc: instoreGc,
        drivethru_gc: drivethruGc,
        mccafe_gc: mccafeGc,
        mds_gc: mdsGc,
        desert_gc: desertGc,
      });
      const computedTotalSales = computeTotalSpodSales({
        instore_sales: instoreSales,
        drivethru_sales: drivethruSales,
        mccafe_sales: mccafeSales,
        mds_sales: mdsSales,
        desert_sales: desertSales,
      });

      setEditTotalSpodGc(String(data.total_spod_gc ?? data.totalSpodGc ?? computedTotalGc));
      setEditTotalSpodSales(String(data.total_spod_sales ?? data.totalSpodSales ?? computedTotalSales));
      setEditUnit(String(data.unit ?? "PerDay") === "PerMonth" ? "PerMonth" : "PerDay");
      setIsEditModalOpen(true);
    } catch (err: any) {
      setEditError(err?.message ?? "Failed to load planned sales record");
    } finally {
      setIsEditLoading(false);
    }
  };

  const onUpdateRecord = async () => {
    setEditError(null);

    if (!editingId) {
      setEditError("Invalid record selected");
      return;
    }

    if (!editStoreId) {
      setEditError("Store is not available for selected record");
      return;
    }

    if (!editFromDate || !editToDate) {
      setEditError("Please select From Date and To Date");
      return;
    }

    if (editFromDate > editToDate) {
      setEditError("To Date must be on or after From Date");
      return;
    }

    const allValues = [
      editInstoreGc,
      editInstoreSales,
      editDrivethruGc,
      editDrivethruSales,
      editMccafeGc,
      editMccafeSales,
      editMdsGc,
      editMdsSales,
      editDesertGc,
      editDesertSales,
      editBreakfastGc,
      editBreakfastSales,
    ];

    const hasInvalid = allValues.some((value) => !Number.isFinite(Number(value)) || Number(value) < 0);
    if (hasInvalid) {
      setEditError("All GC/Sales values must be non-negative numbers");
      return;
    }

    try {
      setIsEditSaving(true);

      const totalSpodGc = computeTotalSpodGc({
        instore_gc: editInstoreGc,
        drivethru_gc: editDrivethruGc,
        mccafe_gc: editMccafeGc,
        mds_gc: editMdsGc,
        desert_gc: editDesertGc,
      });
      const totalSpodSales = computeTotalSpodSales({
        instore_sales: editInstoreSales,
        drivethru_sales: editDrivethruSales,
        mccafe_sales: editMccafeSales,
        mds_sales: editMdsSales,
        desert_sales: editDesertSales,
      });

      const payload = {
        store_id: editStoreId,
        from_date: editFromDate,
        to_date: editToDate,
        instore_gc: Math.floor(asNumber(editInstoreGc)),
        instore_sales: asNumber(editInstoreSales),
        drivethru_gc: Math.floor(asNumber(editDrivethruGc)),
        drivethru_sales: asNumber(editDrivethruSales),
        mccafe_gc: Math.floor(asNumber(editMccafeGc)),
        mccafe_sales: asNumber(editMccafeSales),
        mds_gc: Math.floor(asNumber(editMdsGc)),
        mds_sales: asNumber(editMdsSales),
        desert_gc: Math.floor(asNumber(editDesertGc)),
        desert_sales: asNumber(editDesertSales),
        breakfast_gc: Math.floor(asNumber(editBreakfastGc)),
        breakfast_sales: asNumber(editBreakfastSales),
        total_spod_gc: Math.floor(totalSpodGc),
        total_spod_sales: totalSpodSales,
        unit: editUnit,
        plan_gc: Math.floor(totalSpodGc),
        plan_sales: totalSpodSales,
      };

      await api.put(`/planned/planned-sales/${encodeURIComponent(editingId)}`, payload);
      setIsEditModalOpen(false);
      resetEditModal();
      await fetchRows();
    } catch (err: any) {
      setEditError(err?.message ?? "Failed to update record");
    } finally {
      setIsEditSaving(false);
    }
  };

  const columns = useMemo<ColumnDef<PlannedSalesItem>[]>(
    () => [
      {
        header: "Store",
        accessorFn: (row) => row.store_code || "-",
      },
      {
        header: "OM",
        accessorFn: (row) => row.om_name || "-",
      },
      {
        header: "OC",
        accessorFn: (row) => row.oc_name || "-",
      },
      {
        header: "From Date",
        accessorFn: (row) => formatDateDDMMYYYY(row.from_date),
      },
      {
        header: "To Date",
        accessorFn: (row) => formatDateDDMMYYYY(row.to_date),
      },
      {
        header: "Total SPOD GC",
        accessorFn: (row) => row.total_spod_gc,
      },
      {
        header: "Total SPOD Sales",
        accessorFn: (row) => toCurrency(row.total_spod_sales),
      },
      {
        header: "Unit",
        accessorFn: (row) => row.unit || "-",
      },
      {
        id: "actions",
        header: "Actions",
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex items-center justify-center gap-2">
            <Button
              size="sm"
              variant="outline"
              className="py-2"
              onClick={() => {
                void openEditModal(row.original.id);
              }}
            >
              Edit
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="py-2"
              onClick={async () => {
                const ok = window.confirm("Delete this planned sales record?");
                if (!ok) return;

                try {
                  await api.delete(`/planned/planned-sales/${encodeURIComponent(row.original.id)}`);
                  await fetchRows();
                } catch (err: any) {
                  setError(err?.message ?? "Failed to delete record");
                }
              }}
            >
              Delete
            </Button>
          </div>
        ),
      },
    ],
    [fetchRows],
  );

  useEffect(() => {
    if (!isEditModalOpen) return;

    const totalGc = computeTotalSpodGc({
      instore_gc: editInstoreGc,
      drivethru_gc: editDrivethruGc,
      mccafe_gc: editMccafeGc,
      mds_gc: editMdsGc,
      desert_gc: editDesertGc,
    });
    const totalSales = computeTotalSpodSales({
      instore_sales: editInstoreSales,
      drivethru_sales: editDrivethruSales,
      mccafe_sales: editMccafeSales,
      mds_sales: editMdsSales,
      desert_sales: editDesertSales,
    });

    setEditTotalSpodGc(String(totalGc));
    setEditTotalSpodSales(String(totalSales));
  }, [
    editInstoreGc,
    editInstoreSales,
    editDrivethruGc,
    editDrivethruSales,
    editMccafeGc,
    editMccafeSales,
    editMdsGc,
    editMdsSales,
    editDesertGc,
    editDesertSales,
    isEditModalOpen,
  ]);

  const triggerBulkUploadFilePicker = () => {
    if (loading || isBulkUploading) return;
    fileInputRef.current?.click();
  };

  const onBulkUploadFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setBulkUploadError(null);
    setBulkUploadSummary(null);

    const isXlsxFile = /\.xlsx$/i.test(file.name);
    if (!isXlsxFile) {
      setBulkUploadError("Only .xlsx files are supported for bulk upload.");
      event.target.value = "";
      return;
    }

    try {
      setIsBulkUploading(true);

      const formData = new FormData();
      formData.append("file", file);

      const response = await api.post("/planned/planned-sales/bulk-upload", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      const summary = normalizeBulkUploadSummary(response.data);

      if (summary) {
        setBulkUploadSummary(summary);
      } else {
        setBulkUploadSummary({
          totalRows: 0,
          processed: 0,
          inserted: 0,
          updated: 0,
          failed: 0,
          failedMessages: [],
        });
      }

      await fetchRows();
      setIsBulkUploadModalOpen(false);
    } catch (err: any) {
      const message =
        err?.message ??
        err?.detail ??
        err?.error ??
        "Failed to upload bulk Excel file";
      setBulkUploadError(String(message));
    } finally {
      setIsBulkUploading(false);
      event.target.value = "";
    }
  };

  return (
    <>
      <PageMeta title="Planned GCs and Sales" description="Planned GCs and Sales" />
      <PageBreadcrumb pageTitle="Planned GCs and Sales" />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-gray-800 dark:text-white/90">Planned GCs and Sales</h2>
        </div>

        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx"
            className="hidden"
            onChange={onBulkUploadFileChange}
          />

          <select
            value={String(pageSize)}
            onChange={(e) => {
              const next = Number(e.target.value);
              if (Number.isFinite(next) && next > 0) {
                setPageSize(next);
                setCurrentPage(1);
              }
            }}
            className="h-10 rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 shadow-theme-xs focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 dark:focus:border-brand-800"
            disabled={loading}
            aria-label="Page size"
          >
            {[10, 25, 50, 100].map((size) => (
              <option key={size} value={size} className="dark:bg-gray-900">
                {size} / page
              </option>
            ))}
          </select>

          <Button variant="outline" onClick={() => fetchRows()} disabled={loading}>
            Refresh
          </Button>
          <Button variant="outline" onClick={() => setIsBulkUploadModalOpen(true)} disabled={loading || isBulkUploading}>
            {isBulkUploading ? "Uploading..." : "Bulk Upload (.xlsx)"}
          </Button>
          <Button onClick={() => navigate("/planning-estimates/planned-gcs-sales/add")} disabled={loading}>
            Add Planned Sales
          </Button>
        </div>
      </div>

      <div className="mb-4 rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/[0.03]">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">OM</label>
            <Select
              options={omOptions}
              defaultValue={selectedOmUserId}
              onChange={(value) => {
                setSelectedOmUserId(value);
                setCurrentPage(1);
              }}
              placeholder={loadingOms ? "Loading OMs..." : "Select OM"}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">OC</label>
            <Select
              key={`planned-oc-${selectedOmUserId}`}
              options={ocOptions}
              defaultValue={selectedOcUserId}
              onChange={(value) => {
                setSelectedOcUserId(value);
                setCurrentPage(1);
              }}
              placeholder={
                !selectedOmUserId
                  ? "Select OM first"
                  : loadingOcs
                  ? "Loading OCs..."
                  : "Select OC"
              }
            />
          </div>

          <div>
            <MultiSelect
              label="Stores"
              options={storeOptions}
              value={selectedStoreIds}
              onChange={(values) => {
                setSelectedStoreIds(values);
                setCurrentPage(1);
              }}
              disabled={!selectedOmUserId || loadingStores}
              placeholder={!selectedOmUserId ? "Select OM first" : "Select store(s)"}
            />
          </div>
        </div>
      </div>

      {error ? (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/40 dark:bg-red-900/20 dark:text-red-200">
          {error}
        </div>
      ) : null}

      {bulkUploadError ? (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/40 dark:bg-red-900/20 dark:text-red-200">
          {bulkUploadError}
        </div>
      ) : null}

      {bulkUploadSummary ? (
        <div className="mb-4 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800 dark:border-green-900/40 dark:bg-green-900/20 dark:text-green-200">
          <div className="font-medium">Bulk upload summary</div>
          <div className="mt-1">
            Total Rows: {bulkUploadSummary.totalRows} | Processed: {bulkUploadSummary.processed} | Inserted: {bulkUploadSummary.inserted} | Updated: {bulkUploadSummary.updated} | Failed: {bulkUploadSummary.failed}
          </div>
          {bulkUploadSummary.failedMessages.length > 0 ? (
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {bulkUploadSummary.failedMessages.map((message, index) => (
                <li key={`failed-row-${index}`}>{message}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      <div className="rounded-xl bg-white p-4 shadow-theme-xs dark:bg-white/[0.03]">
        <DataTable
          columns={columns}
          data={rows}
          searchValue={searchValue}
          onSearchChange={(value) => {
            setSearchValue(value);
            setCurrentPage(1);
          }}
          currentPage={currentPage}
          pageSize={pageSize}
          totalRecords={totalRecords}
          onPageChange={(page) => setCurrentPage(page)}
        />
      </div>

      <Modal
        isOpen={isBulkUploadModalOpen}
        onClose={() => {
          if (isBulkUploading) return;
          setIsBulkUploadModalOpen(false);
        }}
        className="max-w-[560px] m-4"
      >
        <div className="rounded-3xl bg-white p-5 dark:bg-gray-900 lg:p-7">
          <h4 className="mb-3 text-xl font-semibold text-gray-800 dark:text-white/90">Bulk Upload Planned Sales</h4>
          <p className="mb-4 text-sm text-gray-600 dark:text-gray-300">
            Download the sample file, fill data in the same format, and upload the completed <strong>.xlsx</strong> file.
          </p>

          <a
            href="/sample/planned_sales/SamplePlannedSales.xlsx"
            download
            className="inline-flex items-center rounded-lg border border-brand-300 bg-brand-50 px-3 py-2 text-sm font-medium text-brand-700 hover:bg-brand-100 dark:border-brand-800/60 dark:bg-brand-500/10 dark:text-brand-300 dark:hover:bg-brand-500/20"
          >
            Download Sample File
          </a>

          <div className="mt-5 flex items-center justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => setIsBulkUploadModalOpen(false)}
              disabled={isBulkUploading}
            >
              Cancel
            </Button>
            <Button onClick={triggerBulkUploadFilePicker} disabled={isBulkUploading}>
              {isBulkUploading ? "Uploading..." : "Choose .xlsx and Upload"}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={isEditModalOpen}
        onClose={() => {
          if (isEditSaving) return;
          setIsEditModalOpen(false);
          resetEditModal();
        }}
        className="max-w-[900px] m-4"
      >
        <div className="max-h-[85vh] overflow-y-auto rounded-3xl bg-white p-4 dark:bg-gray-900 lg:p-8">
          <h4 className="mb-4 text-xl font-semibold text-gray-800 dark:text-white/90">
            Edit Planned GCs and Sales{editStoreCode ? ` - ${editStoreCode}` : ""}
          </h4>

          {(editError || isEditLoading) ? (
            <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/40 dark:bg-red-900/20 dark:text-red-200">
              {isEditLoading ? "Loading record..." : editError}
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <DatePicker
              id={`planned-sales-edit-from-date-${editingId || "new"}`}
              label="From Date"
              placeholder="DD-MM-YYYY"
              displayFormat="d-m-Y"
              defaultDate={editFromDate || undefined}
              maxDate={editToDate || undefined}
              onChange={(_, dateStr) => {
                setEditFromDate(dateStr);
                if (editToDate && dateStr && dateStr > editToDate) {
                  setEditToDate("");
                }
              }}
            />

            <DatePicker
              id={`planned-sales-edit-to-date-${editingId || "new"}`}
              label="To Date"
              placeholder="DD-MM-YYYY"
              displayFormat="d-m-Y"
              defaultDate={editToDate || undefined}
              minDate={editFromDate || undefined}
              onChange={(_, dateStr) => setEditToDate(dateStr)}
            />

            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">Instore GC</label>
              <Input
                type="number"
                min={0}
                step={1}
                value={editInstoreGc}
                onChange={(e) => setEditInstoreGc(e.target.value)}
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
                  value={editInstoreSales}
                  onChange={(e) => setEditInstoreSales(e.target.value)}
                  placeholder="Enter instore sales"
                  className="pl-8"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">DriveThru GC</label>
              <Input type="number" min={0} step={1} value={editDrivethruGc} onChange={(e) => setEditDrivethruGc(e.target.value)} />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">DriveThru Sales</label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-500 dark:text-gray-400">₹</span>
                <Input type="number" min={0} step={0.01} value={editDrivethruSales} onChange={(e) => setEditDrivethruSales(e.target.value)} className="pl-8" />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">McCafe GC</label>
              <Input type="number" min={0} step={1} value={editMccafeGc} onChange={(e) => setEditMccafeGc(e.target.value)} />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">McCafe Sales</label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-500 dark:text-gray-400">₹</span>
                <Input type="number" min={0} step={0.01} value={editMccafeSales} onChange={(e) => setEditMccafeSales(e.target.value)} className="pl-8" />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">MDS GC</label>
              <Input type="number" min={0} step={1} value={editMdsGc} onChange={(e) => setEditMdsGc(e.target.value)} />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">MDS Sales</label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-500 dark:text-gray-400">₹</span>
                <Input type="number" min={0} step={0.01} value={editMdsSales} onChange={(e) => setEditMdsSales(e.target.value)} className="pl-8" />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">Desert GC</label>
              <Input type="number" min={0} step={1} value={editDesertGc} onChange={(e) => setEditDesertGc(e.target.value)} />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">Desert Sales</label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-500 dark:text-gray-400">₹</span>
                <Input type="number" min={0} step={0.01} value={editDesertSales} onChange={(e) => setEditDesertSales(e.target.value)} className="pl-8" />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">Breakfast GC</label>
              <Input type="number" min={0} step={1} value={editBreakfastGc} onChange={(e) => setEditBreakfastGc(e.target.value)} />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">Breakfast Sales</label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-500 dark:text-gray-400">₹</span>
                <Input type="number" min={0} step={0.01} value={editBreakfastSales} onChange={(e) => setEditBreakfastSales(e.target.value)} className="pl-8" />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">Total SPOD GC</label>
              <Input type="number" value={editTotalSpodGc} readOnly className="bg-gray-50 dark:bg-gray-800" />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">Total SPOD Sales</label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-500 dark:text-gray-400">₹</span>
                <Input type="number" value={editTotalSpodSales} readOnly className="pl-8 bg-gray-50 dark:bg-gray-800" />
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-400">Unit</label>
              <div className="flex items-center gap-6">
                <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                  <input
                    type="radio"
                    name="planned-sales-edit-unit"
                    value="PerDay"
                    checked={editUnit === "PerDay"}
                    onChange={() => setEditUnit("PerDay")}
                    className="h-4 w-4"
                  />
                  Per day
                </label>

                <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                  <input
                    type="radio"
                    name="planned-sales-edit-unit"
                    value="PerMonth"
                    checked={editUnit === "PerMonth"}
                    onChange={() => setEditUnit("PerMonth")}
                    className="h-4 w-4"
                  />
                  Per Month
                </label>
              </div>
            </div>
          </div>

          <div className="mt-5 flex items-center justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => {
                if (isEditSaving) return;
                setIsEditModalOpen(false);
                resetEditModal();
              }}
              disabled={isEditSaving}
            >
              Cancel
            </Button>
            <Button onClick={onUpdateRecord} disabled={isEditSaving || isEditLoading}>
              {isEditSaving ? "Updating..." : "Update"}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
};

export default PlannedGCsAndSalesList;
