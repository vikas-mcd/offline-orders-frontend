import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ColumnDef } from "@tanstack/react-table";
import PageMeta from "../../components/common/PageMeta";
import PageBreadcrumb from "../../components/common/PageBreadCrumb";
import DataTable from "../../components/tables/DataTable";
import Button from "../../components/ui/button/Button";
import Badge from "../../components/ui/badge/Badge";
import StoreFormModal from "./Components/StoreFormModal";
import api from "../../lib/api";

type StoreItem = Record<string, unknown>;

type StoresResponse = {
  items?: unknown;
  total?: number;
  page?: number;
  page_size?: number;
  total_pages?: number;
};

const getString = (value: unknown, fallback = "-") => {
  if (value === undefined || value === null) return fallback;
  const text = String(value);
  return text.trim() ? text : fallback;
};

const getArrayPayload = (payload: unknown): unknown[] => {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== "object") return [];

  const source = payload as Record<string, unknown>;
  const candidates = [source.items, source.data, source.result, source.list];
  for (const c of candidates) {
    if (Array.isArray(c)) return c;
  }

  const nestedData = source.data as Record<string, unknown> | undefined;
  if (nestedData && Array.isArray(nestedData.items)) return nestedData.items;

  return [];
};

const useDebouncedValue = <T,>(value: T, delayMs: number) => {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const handle = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(handle);
  }, [value, delayMs]);

  return debounced;
};

const toUpper = (value: unknown) => String(value ?? "").trim().toUpperCase();

const getStatusBadgeColor = (status: string) => {
  const normalized = toUpper(status);
  if (normalized === "ACTIVE") return "success" as const;
  if (normalized === "INACTIVE") return "error" as const;
  return "light" as const;
};

type StoreFormMode = "create" | "edit";

const MasterStores: React.FC = () => {
  const [rows, setRows] = useState<StoreItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalRecords, setTotalRecords] = useState(0);

  const [searchValue, setSearchValue] = useState("");
  const debouncedSearch = useDebouncedValue(searchValue, 400);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<StoreFormMode>("create");
  const [editingRow, setEditingRow] = useState<StoreItem | null>(null);

  const fetchStores = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const payload: Record<string, unknown> = {
        page: currentPage,
        page_size: pageSize,
      };

      if (debouncedSearch.trim()) payload.search = debouncedSearch.trim();

      const res = await api.post<StoresResponse>("/master/store/all", payload);
      const data = res?.data ?? {};

      const items = getArrayPayload(data.items ?? data);
      setRows(items.map((x) => (x && typeof x === "object" ? (x as StoreItem) : { value: x })));

      const total = Number((data as StoresResponse).total ?? items.length ?? 0);
      setTotalRecords(Number.isFinite(total) ? total : items.length);

      const totalPages = Number((data as StoresResponse).total_pages);
      if (Number.isFinite(totalPages) && totalPages > 0 && currentPage > totalPages) {
        setCurrentPage(totalPages);
      }
    } catch (err) {
      const message =
        typeof err === "string"
          ? err
          : ((err as { message?: string } | null | undefined)?.message ?? "Failed to load stores");
      setError(message);
      setRows([]);
      setTotalRecords(0);
    } finally {
      setLoading(false);
    }
  }, [currentPage, debouncedSearch, pageSize]);

  useEffect(() => {
    fetchStores();
  }, [fetchStores]);

  const onSearchChange = (value: string) => {
    setSearchValue(value);
    setCurrentPage(1);
  };

  const openCreate = () => {
    setFormMode("create");
    setEditingRow(null);
    setIsFormOpen(true);
  };

  const openEdit = (row: StoreItem) => {
    setFormMode("edit");
    setEditingRow(row);
    setIsFormOpen(true);
  };

  const columns = useMemo<ColumnDef<StoreItem>[]>(
    () => [
      {
        header: "Store Code",
        accessorFn: (row) =>
          (row.store_code ?? row.storeCode ?? row.code ?? row.store_id ?? row.storeId ?? row.id) as unknown,
        cell: ({ getValue }) => <span className="font-medium">{getString(getValue())}</span>,
      },
      {
        header: "Store Name",
        accessorFn: (row) =>
          (row.location_name ?? row.locationName ?? row.store_name ?? row.storeName ?? row.name) as unknown,
        cell: ({ getValue }) => <span>{getString(getValue())}</span>,
      },
      {
        header: "Status",
        accessorFn: (row) => (row.location_status ?? row.locationStatus ?? row.status) as unknown,
        cell: ({ getValue }) => {
          const status = toUpper(getValue());
          return (
            <Badge color={getStatusBadgeColor(status)} variant="light" size="sm">
              {status || "-"}
            </Badge>
          );
        },
      },
      {
        id: "actions",
        header: "Actions",
        enableSorting: false,
        cell: ({ row }) => (
          <Button size="sm" variant="outline" className="py-2" onClick={() => openEdit(row.original)}>
            Edit
          </Button>
        ),
      },
    ],
    [openEdit],
  );

  return (
    <>
      <PageMeta title="Stores" description="Browse stores master data" />
      <PageBreadcrumb pageTitle="Stores" />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-gray-800 dark:text-white/90">Stores</h2>
        </div>

        <div className="flex items-center gap-2">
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

          <Button variant="outline" onClick={() => fetchStores()} disabled={loading}>
            Refresh
          </Button>
          <Button onClick={openCreate} disabled={loading}>
            Add Store
          </Button>
        </div>
      </div>

      {error ? (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/40 dark:bg-red-900/20 dark:text-red-200">
          {error}
        </div>
      ) : null}

      {loading ? <div className="mb-2 text-sm text-gray-500 dark:text-gray-400">Loading...</div> : null}

      <div className="rounded-xl bg-white p-4 shadow-theme-xs dark:bg-white/[0.03]">
        <DataTable
          columns={columns}
          data={rows}
          searchValue={searchValue}
          onSearchChange={onSearchChange}
          currentPage={currentPage}
          pageSize={pageSize}
          totalRecords={totalRecords}
          onPageChange={(page) => setCurrentPage(page)}
        />
      </div>

      <StoreFormModal
        isOpen={isFormOpen}
        mode={formMode}
        storeRow={editingRow}
        onClose={() => {
          setIsFormOpen(false);
          setEditingRow(null);
        }}
        onSaved={() => {
          fetchStores();
        }}
      />
    </>
  );
};

export default MasterStores;
