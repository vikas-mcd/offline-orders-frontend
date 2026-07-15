import { useCallback, useEffect, useState } from "react";
import api from "../../lib/api";

type DCOrderRecord = {
  id: number;
  order_no: string;
  store_code: string;
  store_name: string;
  order_date: string;
  delivery_date: string;
  order_manager_name: string;
  downloaded: number;
};

type DCOrdersResponse = {
  userid: string;
  page: number;
  page_size: number;
  total_orders: number;
  total_pages: number;
  orders: DCOrderRecord[];
};

const DEFAULT_PAGE_SIZE = 10;

const downloadExcelBlob = (blobData: BlobPart, fileName: string) => {
  const blobUrl = window.URL.createObjectURL(new Blob([blobData]));
  const link = document.createElement("a");
  link.href = blobUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(blobUrl);
};

const toApiDate = (value: string) => {
  const [day, month, year] = value.split("-");
  if (!day || !month || !year) {
    return "";
  }

  return `${year}-${month}-${day}`;
};

const formatDisplayDate = (value: string) => {
  const [year, month, day] = String(value ?? "").split("-");
  if (!year || !month || !day) {
    return value;
  }

  return `${day}-${month}-${year}`;
};

const normalizeOrdersResponse = (payload: unknown): DCOrdersResponse => {
  const response = payload && typeof payload === "object"
    ? (payload as Record<string, unknown>)
    : {};
  const data = response.data && typeof response.data === "object"
    ? (response.data as Record<string, unknown>)
    : response;

  const ordersSource = Array.isArray(data.orders)
    ? data.orders
    : Array.isArray(response.orders)
      ? response.orders
      : [];

  const orders = ordersSource
    .map((item) => {
      if (!item || typeof item !== "object") {
        return null;
      }

      const order = item as Record<string, unknown>;
      const id = Number(order.id);
      const orderNo = String(order.order_no ?? "").trim();

      if (!Number.isFinite(id) || !orderNo) {
        return null;
      }

      return {
        id,
        order_no: orderNo,
        store_code: String(order.store_code ?? "").trim(),
        store_name: String(order.store_name ?? "").trim(),
        order_date: String(order.order_date ?? "").trim(),
        delivery_date: String(order.delivery_date ?? "").trim(),
        order_manager_name: String(order.order_manager_name ?? "-").trim() || "-",
        downloaded: Number(order.downloaded ?? 0),
      } satisfies DCOrderRecord;
    })
    .filter((item): item is DCOrderRecord => Boolean(item));

  return {
    userid: String(data.userid ?? response.userid ?? "").trim(),
    page: Number(data.page ?? response.page ?? 1) || 1,
    page_size: Number(data.page_size ?? response.page_size ?? DEFAULT_PAGE_SIZE) || DEFAULT_PAGE_SIZE,
    total_orders: Number(data.total_orders ?? response.total_orders ?? orders.length) || 0,
    total_pages: Number(data.total_pages ?? response.total_pages ?? 1) || 1,
    orders,
  };
};

export default function OrderTable({
  selectedDate,
  selectedStore,
}: {
  selectedDate: string;
  selectedStore: string;
}) {
  const [orders, setOrders] = useState<DCOrderRecord[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [totalOrders, setTotalOrders] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [bulkDownloading, setBulkDownloading] = useState(false);
  const [downloadingOrderId, setDownloadingOrderId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await api.get("/dc/orders", {
        params: {
          ...(selectedStore !== "all" ? { store_code: selectedStore } : {}),
          ...(selectedDate ? { order_date: toApiDate(selectedDate) } : {}),
          page,
          page_size: pageSize,
        },
      });

      const normalizedResponse = normalizeOrdersResponse(response.data);
      setOrders(normalizedResponse.orders);
      setTotalOrders(normalizedResponse.total_orders);
      setTotalPages(normalizedResponse.total_pages);
      setPage(normalizedResponse.page);
      setPageSize(normalizedResponse.page_size);
    } catch (requestError) {
      setOrders([]);
      setTotalOrders(0);
      setTotalPages(1);
      setError(
        typeof requestError === "string"
          ? requestError
          : "Unable to load DC orders.",
      );
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, selectedDate, selectedStore]);

  useEffect(() => {
    setPage(1);
  }, [selectedDate, selectedStore]);

  useEffect(() => {
    let cancelled = false;

    const syncOrders = async () => {
      await loadOrders();

      if (cancelled) {
        return;
      }
    };

    syncOrders();

    return () => {
      cancelled = true;
    };
  }, [loadOrders]);

  const refreshOrders = async () => {
    await loadOrders();
  };

  const handleExcelDownload = async (orderId: number, storeName: string, storeCode: string) => {
    setDownloadingOrderId(orderId);
    setError(null);

    try {
      const response = await api.get(`/dc/order/view/${orderId}/excel`, {
        responseType: "blob",
      });

      const safeStoreName = storeName.trim() || "store";
      const safeStoreCode = storeCode.trim() || `dc-order-${orderId}`;
      downloadExcelBlob(response.data, `${safeStoreName} (${safeStoreCode}).xlsx`);
      await refreshOrders();
    } catch (requestError) {
      setError(typeof requestError === "string" ? requestError : "Unable to download order Excel.");
    } finally {
      setDownloadingOrderId(null);
    }
  };

  const handleBulkExcelDownload = async () => {
    setBulkDownloading(true);
    setError(null);

    try {
      const response = await api.get("/dc/orders/bulk-download/excel", {
        params: {
          ...(selectedStore !== "all" ? { store_code: selectedStore } : {}),
          ...(selectedDate ? { order_date: toApiDate(selectedDate) } : {}),
        },
        responseType: "blob",
      });

      const fileSuffix = [selectedStore !== "all" ? selectedStore : "all-stores", selectedDate || "all-dates"]
        .filter(Boolean)
        .join("_");
      downloadExcelBlob(response.data, `dc-orders-${fileSuffix}.xlsx`);
      await refreshOrders();
    } catch (requestError) {
      setError(typeof requestError === "string" ? requestError : "Unable to download bulk order Excel.");
    } finally {
      setBulkDownloading(false);
    }
  };

  return (
    <div className="rounded-[1.5rem] bg-white p-5 shadow-sm ring-1 ring-gray-200 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand-700">
            Received Orders
          </p>
        </div>
        <button
          className="rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-60"
          onClick={handleBulkExcelDownload}
          disabled={loading || bulkDownloading || downloadingOrderId !== null || !orders.length}
          type="button"
        >
          {bulkDownloading ? "Downloading..." : "Bulk Download"}
        </button>
      </div>

      {error ? (
        <div className="mt-3 rounded-xl bg-error-50 px-3 py-2 text-sm text-error-700">
          {error}
        </div>
      ) : null}

      <div className="mt-4 overflow-x-auto rounded-2xl border border-gray-200">
        <table className="min-w-full bg-white">
          <thead className="bg-gray-50">
            <tr>
              {[
                "S. No.",
                "Store Code",
                "Store Name",
                "Order No.",
                "Ordering Manager",
                "Order Date",
                "Delivery Date",
                "Action",
              ].map((header) => (
                <th
                  key={header}
                  className="border-b border-r border-gray-200 px-3 py-2.5 text-left text-sm font-semibold text-gray-700 last:border-r-0"
                >
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td className="px-4 py-8 text-center text-sm text-gray-500" colSpan={8}>
                  Loading orders...
                </td>
              </tr>
            ) : orders.length ? (
              orders.map((row, index) => (
                <tr key={row.id} className="border-b border-gray-200 last:border-b-0">
                  <td className="border-r border-gray-200 px-3 py-2.5 text-sm text-gray-700">
                    {(page - 1) * pageSize + index + 1}
                  </td>
                  <td className="border-r border-gray-200 px-3 py-2.5 text-sm text-gray-700">{row.store_code}</td>
                  <td className="border-r border-gray-200 px-3 py-2.5 text-sm text-gray-700">{row.store_name}</td>
                  <td className="border-r border-gray-200 px-3 py-2.5 text-sm text-gray-700">{row.order_no}</td>
                  <td className="border-r border-gray-200 px-3 py-2.5 text-sm text-gray-700">{row.order_manager_name}</td>
                  <td className="border-r border-gray-200 px-3 py-2.5 text-sm text-gray-700">{formatDisplayDate(row.order_date)}</td>
                  <td className="border-r border-gray-200 px-3 py-2.5 text-sm text-gray-700">{formatDisplayDate(row.delivery_date)}</td>
                  <td className="px-3 py-2.5">
                    <div className="flex gap-2">
                      <button
                        className="rounded-lg bg-gray-900 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-black"
                        onClick={() => window.open(`/dc/orders/${row.id}`, "_blank", "noopener,noreferrer")}
                        type="button"
                      >
                        View
                      </button>
                      <button
                        className={[
                          "rounded-lg px-3 py-1.5 text-sm font-medium text-white transition",
                          row.downloaded === 1
                            ? "bg-success-600 hover:bg-success-700"
                            : "bg-warning-500 hover:bg-warning-600",
                        ].join(" ")}
                        onClick={() => handleExcelDownload(row.id, row.store_name, row.store_code)}
                        disabled={downloadingOrderId === row.id}
                        type="button"
                      >
                        {downloadingOrderId === row.id ? "Downloading..." : row.downloaded === 1 ? "Downloaded" : "Download"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td className="px-4 py-8 text-center text-sm text-gray-500" colSpan={8}>
                  No orders match the selected filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-gray-500">
          Total orders: {totalOrders}
        </p>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className="flex items-center gap-2 text-sm text-gray-600">
            Page size
            <select
              className="h-9 rounded-lg border border-gray-300 bg-white px-2 text-sm text-gray-800 outline-hidden focus:border-brand-300"
              value={pageSize}
              onChange={(event) => {
                setPage(1);
                setPageSize(Number(event.target.value));
              }}
            >
              {[10, 20, 50].map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>

          <div className="flex items-center gap-2">
            <button
              className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 transition hover:border-brand-300 hover:text-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={loading || page <= 1}
              type="button"
            >
              Previous
            </button>
            <span className="text-sm text-gray-600">
              Page {page} of {Math.max(totalPages, 1)}
            </span>
            <button
              className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 transition hover:border-brand-300 hover:text-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
              onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
              disabled={loading || page >= totalPages}
              type="button"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}