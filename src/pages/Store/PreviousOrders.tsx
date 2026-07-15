import { FormEvent, useState } from "react";
import { useNavigate } from "react-router";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import PageMeta from "../../components/common/PageMeta";
import Label from "../../components/form/Label";
import api from "../../lib/api";
import { clearAuthSession, getStoredUser } from "../../lib/authSession";

type StoreOrderItem = {
  id: number;
  itemId: number;
  category: string;
  packno: string;
  description: string;
  orderQty: string;
};

type StoreOrder = {
  id: number;
  orderNo: string;
  storeCode: string;
  storeName: string;
  orderManagerId: string;
  orderManagerName: string;
  orderDate: string;
  deliveryDate: string;
  cutOfDate: string;
  expectedDeliveryDate: string;
  downloaded: number;
  createdAt: string;
  updatedAt: string;
  detailCount: number;
  details: StoreOrderItem[];
};

const formatIsoDate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const toNumber = (value: unknown) => {
  const parsedValue = Number(value);
  return Number.isFinite(parsedValue) ? parsedValue : 0;
};

const normalizeIsoDate = (value: unknown) => {
  const rawValue = String(value ?? "").trim();
  if (!rawValue) {
    return "";
  }

  return rawValue.split("T")[0] ?? rawValue;
};

const formatDisplayDate = (value: string) => {
  const normalizedValue = normalizeIsoDate(value);
  const [year, month, day] = normalizedValue.split("-");

  if (!year || !month || !day) {
    return normalizedValue || "-";
  }

  return `${day}-${month}-${year}`;
};

const normalizeOrderItems = (payload: unknown): StoreOrderItem[] => {
  if (!Array.isArray(payload)) {
    return [];
  }

  return payload
    .map((item) => {
      if (!item || typeof item !== "object") {
        return null;
      }

      const row = item as Record<string, unknown>;
      const itemId = Number(row.item_id ?? row.itemId ?? 0);
      const parsedOrderQty = Number(row.order_qty ?? row.orderQty ?? 0);
      const orderQty = Number.isFinite(parsedOrderQty) ? Math.ceil(parsedOrderQty) : 0;

      return {
        id: toNumber(row.id),
        itemId: Number.isFinite(itemId) ? itemId : 0,
        category: String(row.Category ?? row.category ?? "-").trim() || "-",
        packno: String(row.Packno ?? row.packno ?? "-").trim() || "-",
        description: String(row.Descp ?? row.description ?? "-").trim() || "-",
        orderQty: String(orderQty),
      } satisfies StoreOrderItem;
    })
    .filter((item): item is StoreOrderItem => Boolean(item));
};

const normalizeOrders = (payload: unknown): StoreOrder[] => {
  const response = payload && typeof payload === "object"
    ? (payload as Record<string, unknown>)
    : {};

  const source = Array.isArray(payload)
    ? payload
    : Array.isArray(response.orders)
      ? response.orders
      : response.data && typeof response.data === "object" && Array.isArray((response.data as Record<string, unknown>).orders)
        ? ((response.data as Record<string, unknown>).orders as unknown[])
        : Array.isArray(response.data)
          ? response.data
          : [];

  return source
    .map((item) => {
      if (!item || typeof item !== "object") {
        return null;
      }

      const row = item as Record<string, unknown>;

      return {
        id: toNumber(row.id),
        orderNo: String(row.order_no ?? row.orderNo ?? "-").trim() || "-",
        storeCode: String(row.store_code ?? row.storeCode ?? "").trim(),
        storeName: String(row.store_name ?? row.storeName ?? "").trim(),
        orderManagerId: String(row.order_manager_id ?? row.orderManagerId ?? "").trim(),
        orderManagerName: String(row.order_manager_name ?? row.orderManagerName ?? "").trim(),
        orderDate: normalizeIsoDate(row.order_date ?? row.orderDate),
        deliveryDate: normalizeIsoDate(row.delivery_date ?? row.deliveryDate),
        cutOfDate: normalizeIsoDate(row.cut_of_date ?? row.cutOfDate ?? row.cutofday),
        expectedDeliveryDate: normalizeIsoDate(row.expected_delivery_date ?? row.expectedDeliveryDate),
        downloaded: toNumber(row.downloaded),
        createdAt: normalizeIsoDate(row.created_at ?? row.createdAt),
        updatedAt: normalizeIsoDate(row.updated_at ?? row.updatedAt),
        detailCount: toNumber(row.detail_count ?? row.detailCount),
        details: normalizeOrderItems(row.details),
      } satisfies StoreOrder;
    })
    .filter((item): item is StoreOrder => Boolean(item));
};

const resolveRequestError = (error: unknown) => {
  if (!error) {
    return "Unable to load previous orders.";
  }

  if (typeof error === "string") {
    return error;
  }

  if (typeof error === "object") {
    const value = error as {
      message?: unknown;
      error?: unknown;
      details?: unknown;
      data?: unknown;
    };

    if (typeof value.message === "string" && value.message.trim()) {
      return value.message;
    }

    if (typeof value.error === "string" && value.error.trim()) {
      return value.error;
    }

    if (typeof value.details === "string" && value.details.trim()) {
      return value.details;
    }

    if (value.data && typeof value.data === "object") {
      const data = value.data as Record<string, unknown>;

      if (typeof data.message === "string" && data.message.trim()) {
        return data.message;
      }

      if (typeof data.error === "string" && data.error.trim()) {
        return data.error;
      }
    }
  }

  return "Unable to load previous orders.";
};

export default function StorePreviousOrdersPage() {
  const navigate = useNavigate();
  const user = getStoredUser();
  const today = new Date();
  const firstDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  const [fromDate, setFromDate] = useState(formatIsoDate(firstDayOfMonth));
  const [toDate, setToDate] = useState(formatIsoDate(today));
  const [orders, setOrders] = useState<StoreOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [downloadingOrderId, setDownloadingOrderId] = useState<number | null>(null);
  const [hasSubmitted, setHasSubmitted] = useState(false);

  const displayName = typeof user?.emp_name === "string" && user.emp_name.trim()
    ? user.emp_name
    : typeof user?.name === "string" && user.name.trim()
      ? user.name
      : "store.user";
  const displayStoreName = typeof user?.store_name === "string" && user.store_name.trim()
    ? user.store_name
    : typeof user?.storeName === "string" && user.storeName.trim()
      ? user.storeName
      : "Placeholder Store";
  const displayStoreCode = typeof user?.store_code === "string" && user.store_code.trim()
    ? user.store_code
    : typeof user?.storeCode === "string" && user.storeCode.trim()
      ? user.storeCode
      : "0000";

  const handleLogout = () => {
    clearAuthSession();
    window.location.replace("/");
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!fromDate || !toDate) {
      setError("From date and to date are required.");
      return;
    }

    if (fromDate > toDate) {
      setError("From date cannot be after to date.");
      return;
    }

    setLoading(true);
    setError(null);
    setHasSubmitted(true);

    try {
      const response = await api.post("/store/orders/range", {
        from_date: fromDate,
        to_date: toDate,
      });

      setOrders(normalizeOrders(response.data));
    } catch (requestError) {
      setOrders([]);
      setError(resolveRequestError(requestError));
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadOrderPdf = (order: StoreOrder) => {
    setDownloadingOrderId(order.id);

    try {
      const detailRows = [
        ["Order Number", order.orderNo],
        ["Store Name", order.storeName || displayStoreName],
        ["Store Code", order.storeCode || displayStoreCode],
        ["Order Manager", order.orderManagerName || order.orderManagerId || "-"],
        ["Order Date", formatDisplayDate(order.orderDate)],
        ["Delivery Date", formatDisplayDate(order.deliveryDate)],
        ["Cut Off Date", formatDisplayDate(order.cutOfDate)],
      ];

      const document = new jsPDF();

      document.setFontSize(16);
      document.text(`Store Order ${order.orderNo}`, 14, 18);

      autoTable(document, {
        startY: 26,
        theme: "grid",
        body: detailRows,
        styles: {
          fontSize: 10,
        },
        columnStyles: {
          0: {
            fillColor: [249, 250, 251],
            fontStyle: "bold",
            textColor: [55, 65, 81],
            cellWidth: 48,
          },
        },
      });

      autoTable(document, {
        startY: (document as jsPDF & { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY
          ? ((document as jsPDF & { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 26) + 10
          : 70,
        theme: "grid",
        head: [["Item ID", "Category", "Packno", "Description", "Order Qty"]],
        body: order.details.map((item) => [
          String(item.itemId),
          item.category,
          item.packno,
          item.description,
          item.orderQty,
        ]),
        styles: {
          fontSize: 10,
        },
        headStyles: {
          fillColor: [31, 41, 55],
        },
      });

      document.save(`${order.orderNo || `store-order-${order.id}`}.pdf`);
    } finally {
      setDownloadingOrderId(null);
    }
  };

  return (
    <>
      <PageMeta title="Previous Store Orders" description="View and download previous store orders" />
      <main className="min-h-screen bg-gray-50">
        <header className="fixed inset-x-0 top-0 z-50 border-b border-gray-200 bg-white shadow-sm">
          <div className="mx-auto flex h-18 max-w-7xl items-center justify-between px-6">
            <div className="flex items-center gap-4">
              <img
                width={60}
                height={24}
                src="/images/logo/logo.png"
                alt="Logo"
              />
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-700">Store</p>
                <h1 className="text-xl font-semibold text-gray-900">Previous Orders</h1>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <button
                className="rounded-xl border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 transition hover:border-brand-300 hover:text-brand-700"
                onClick={() => navigate("/home")}
                type="button"
              >
                Back to Home
              </button>
              <div className="text-right">
                <p className="text-sm font-semibold text-gray-900">Hello {displayName}</p>
                <p className="text-xs text-gray-500">{displayStoreName} • {displayStoreCode}</p>
              </div>
              <button
                className="rounded-xl bg-gray-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-black"
                onClick={handleLogout}
                type="button"
              >
                Logout
              </button>
            </div>
          </div>
        </header>

        <section className="mx-auto max-w-7xl px-4 pb-8 pt-24 sm:px-6">
          <div className="space-y-5">
            <div className="rounded-[1.5rem] bg-white p-5 shadow-sm ring-1 ring-gray-200 sm:p-6">
              <div className="max-w-3xl">
                <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand-700">Order Search</p>
                <h2 className="mt-1 text-2xl font-semibold text-gray-900">Find previous orders by date range</h2>
                <p className="mt-2 text-sm text-gray-500">Choose a from date and to date, then load the matching store orders.</p>
              </div>

              <form className="mt-6 grid gap-4 md:grid-cols-[1fr_1fr_auto] md:items-end" onSubmit={handleSubmit}>
                <div>
                  <Label htmlFor="from-date">From Date</Label>
                  <input
                    id="from-date"
                    type="date"
                    value={fromDate}
                    onChange={(event) => setFromDate(event.target.value)}
                    className="mt-2 h-11 w-full rounded-lg border border-gray-300 bg-white px-4 text-sm text-gray-800 shadow-theme-xs outline-hidden focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="to-date">To Date</Label>
                  <input
                    id="to-date"
                    type="date"
                    value={toDate}
                    onChange={(event) => setToDate(event.target.value)}
                    className="mt-2 h-11 w-full rounded-lg border border-gray-300 bg-white px-4 text-sm text-gray-800 shadow-theme-xs outline-hidden focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10"
                    required
                  />
                </div>
                <button
                  className="inline-flex h-11 items-center justify-center rounded-lg bg-gray-900 px-5 text-sm font-semibold text-white transition hover:bg-black disabled:cursor-not-allowed disabled:opacity-60"
                  disabled={loading}
                  type="submit"
                >
                  {loading ? "Loading..." : "Submit"}
                </button>
              </form>

              {error ? (
                <div className="mt-4 rounded-xl bg-error-50 px-4 py-3 text-sm text-error-700">
                  {error}
                </div>
              ) : null}
            </div>

            <div className="rounded-[1.5rem] bg-white p-5 shadow-sm ring-1 ring-gray-200 sm:p-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand-700">Results</p>
                  <h3 className="mt-1 text-xl font-semibold text-gray-900">Previous orders</h3>
                </div>
                <p className="text-sm text-gray-500">
                  {hasSubmitted ? `${orders.length} order${orders.length === 1 ? "" : "s"} found` : "Run a date range search to see previous orders."}
                </p>
              </div>

              <div className="mt-4 overflow-x-auto rounded-2xl border border-gray-200">
                <table className="min-w-full bg-white">
                  <thead className="bg-gray-50">
                    <tr>
                      {[
                        "Order No",
                        "Store",
                        "Order Date",
                        "Delivery Date",
                        "Items",
                        "Actions",
                      ].map((header) => (
                        <th
                          key={header}
                          className="border-b border-r border-gray-200 px-4 py-3 text-left text-sm font-semibold text-gray-700 last:border-r-0"
                        >
                          {header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {!loading && !orders.length ? (
                      <tr>
                        <td className="px-4 py-8 text-center text-sm text-gray-500" colSpan={6}>
                          {hasSubmitted ? "No orders found for the selected date range." : "Search previous orders to load results."}
                        </td>
                      </tr>
                    ) : null}

                    {orders.map((order) => (
                      <tr key={order.id || order.orderNo} className="border-b border-gray-200 last:border-b-0">
                        <td className="border-r border-gray-200 px-4 py-3 text-sm font-medium text-gray-900">{order.orderNo}</td>
                        <td className="border-r border-gray-200 px-4 py-3 text-sm text-gray-700">
                          <div>
                            <p>{order.storeName || displayStoreName}</p>
                            <p className="text-xs text-gray-500">{order.storeCode || displayStoreCode}</p>
                          </div>
                        </td>
                        <td className="border-r border-gray-200 px-4 py-3 text-sm text-gray-700">{formatDisplayDate(order.orderDate)}</td>
                        <td className="border-r border-gray-200 px-4 py-3 text-sm text-gray-700">{formatDisplayDate(order.deliveryDate)}</td>
                        <td className="border-r border-gray-200 px-4 py-3 text-sm text-gray-700">{order.detailCount || order.details.length || 0}</td>
                        <td className="px-4 py-3 text-sm text-gray-700">
                          <button
                            className="rounded-lg bg-gray-900 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-black disabled:cursor-not-allowed disabled:opacity-60"
                            onClick={() => handleDownloadOrderPdf(order)}
                            disabled={downloadingOrderId === order.id}
                            type="button"
                          >
                            {downloadingOrderId === order.id ? "Downloading..." : "Download PDF"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}