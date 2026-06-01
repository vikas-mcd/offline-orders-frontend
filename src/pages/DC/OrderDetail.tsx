import { useEffect, useState } from "react";
import { useParams } from "react-router";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import PageMeta from "../../components/common/PageMeta";
import api from "../../lib/api";

type DCOrderDetailItem = {
  category: string;
  item_code: string;
  descp: string;
  packunit: string;
  order_qty: number;
};

type DCOrderDetail = {
  order_no: string;
  store_name: string;
  store_code: string;
  order_date: string;
  delivery_date: string;
  ordering_manager: string;
  items: DCOrderDetailItem[];
};

const formatDisplayDate = (value: string) => {
  const [year, month, day] = String(value ?? "").split("-");
  if (!year || !month || !day) {
    return value;
  }

  return `${day}-${month}-${year}`;
};

const normalizeOrderDetail = (payload: unknown): DCOrderDetail => {
  const response = payload && typeof payload === "object"
    ? (payload as Record<string, unknown>)
    : {};
  const data = response.data && typeof response.data === "object"
    ? (response.data as Record<string, unknown>)
    : response;

  const itemsSource = Array.isArray(data.items)
    ? data.items
    : Array.isArray(response.items)
      ? response.items
      : [];

  return {
    order_no: String(data.order_no ?? response.order_no ?? "").trim(),
    store_name: String(data.store_name ?? response.store_name ?? "").trim(),
    store_code: String(data.store_code ?? response.store_code ?? "").trim(),
    order_date: String(data.order_date ?? response.order_date ?? "").trim(),
    delivery_date: String(data.delivery_date ?? response.delivery_date ?? "").trim(),
    ordering_manager: String(data.ordering_manager ?? response.ordering_manager ?? "-").trim() || "-",
    items: itemsSource
      .map((item) => {
        if (!item || typeof item !== "object") {
          return null;
        }

        const row = item as Record<string, unknown>;
        return {
          category: String(row.category ?? "").trim(),
          item_code: String(row.item_code ?? "").trim(),
          descp: String(row.descp ?? "").trim(),
          packunit: String(row.packunit ?? "").trim(),
          order_qty: Number(row.order_qty ?? 0),
        } satisfies DCOrderDetailItem;
      })
      .filter((item): item is DCOrderDetailItem => Boolean(item)),
  };
};

export default function DcOrderDetailPage() {
  const { orderId } = useParams();
  const [orderDetail, setOrderDetail] = useState<DCOrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orderId) {
      setError("Order not found.");
      setLoading(false);
      return;
    }

    let cancelled = false;

    const loadOrderDetail = async () => {
      setLoading(true);
      setError(null);

      try {
        const response = await api.get(`/dc/order/view/${orderId}`);

        if (cancelled) {
          return;
        }

        setOrderDetail(normalizeOrderDetail(response.data));
      } catch (requestError) {
        if (!cancelled) {
          setOrderDetail(null);
          setError(typeof requestError === "string" ? requestError : "Unable to load order details.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadOrderDetail();

    return () => {
      cancelled = true;
    };
  }, [orderId]);

  const handlePrint = () => {
    window.print();
  };

  const handleExportPdf = () => {
    if (!orderDetail) {
      return;
    }

    const detailRows = [
      ["Order Number", orderDetail.order_no],
      ["Store Name", orderDetail.store_name],
      ["Store Code", orderDetail.store_code],
      ["Ordering Date", formatDisplayDate(orderDetail.order_date)],
      ["Delivery Date", formatDisplayDate(orderDetail.delivery_date)],
      ["Ordering Manager", orderDetail.ordering_manager],
    ];

    const document = new jsPDF();

    document.setFontSize(16);
    document.text(`DC Order ${orderDetail.order_no}`, 14, 18);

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
      head: [["Category", "Item Code", "Description", "UOM", "Ordering Qty"]],
      body: orderDetail.items.map((item) => [
        item.category,
        item.item_code,
        item.descp,
        item.packunit,
        String(item.order_qty),
      ]),
      styles: {
        fontSize: 10,
      },
      headStyles: {
        fillColor: [31, 41, 55],
      },
    });

    document.save(`${orderDetail.order_no || "dc-order"}.pdf`);
  };

  const handleExcelDownload = async () => {
    if (!orderId || !orderDetail) {
      return;
    }

    setDownloading(true);

    try {
      const response = await api.get(`/dc/order/view/${orderId}/excel`, {
        responseType: "blob",
      });

      const blobUrl = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      const safeStoreName = orderDetail.store_name.trim() || "store";
      const safeStoreCode = orderDetail.store_code.trim() || `dc-order-${orderId}`;
      link.href = blobUrl;
      link.download = `${safeStoreName} (${safeStoreCode}).xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(blobUrl);
    } catch (requestError) {
      setError(typeof requestError === "string" ? requestError : "Unable to download order Excel.");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <>
      <PageMeta title="DC Order Detail" description="View DC order details" />
      <main className="min-h-screen bg-gray-50 px-4 pb-6 pt-10 sm:px-6">
        <div className="mx-auto max-w-7xl space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand-700">
                Order Detail
              </p>
              <h1 className="mt-1 text-2xl font-semibold text-gray-900">
                {orderDetail?.order_no || "DC Order"}
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 transition hover:border-brand-300 hover:text-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
                onClick={handleExcelDownload}
                disabled={downloading || loading || !orderDetail}
                type="button"
              >
                {downloading ? "Downloading..." : "Download Excel"}
              </button>
              <button
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 transition hover:border-brand-300 hover:text-brand-700"
                onClick={handlePrint}
                type="button"
              >
                Print
              </button>
              <button
                className="rounded-lg bg-brand-500 px-3 py-2 text-sm font-medium text-white transition hover:bg-brand-600"
                onClick={handleExportPdf}
                type="button"
              >
                Export PDF
              </button>
            </div>
          </div>

          {error ? (
            <div className="rounded-xl bg-error-50 px-4 py-3 text-sm text-error-700">
              {error}
            </div>
          ) : null}

          {loading ? (
            <div className="rounded-[1.5rem] bg-white p-5 shadow-sm ring-1 ring-gray-200 sm:p-6">
              <p className="text-sm text-gray-500">Loading order details...</p>
            </div>
          ) : orderDetail ? (
            <div className="rounded-[1.5rem] bg-white p-5 shadow-sm ring-1 ring-gray-200 sm:p-6">
              {(() => {
                const detailRows = [
                  ["Order Number", orderDetail.order_no],
                  ["Store Name", orderDetail.store_name],
                  ["Store Code", orderDetail.store_code],
                  ["Ordering Date", formatDisplayDate(orderDetail.order_date)],
                  ["Delivery Date", formatDisplayDate(orderDetail.delivery_date)],
                  ["Ordering Manager", orderDetail.ordering_manager],
                ];

                return (
              <div className="overflow-hidden rounded-2xl border border-gray-200">
                <table className="min-w-full bg-white">
                  <tbody>
                    {detailRows.map(([label, value]) => (
                      <tr key={label} className="border-b border-gray-200 last:border-b-0">
                        <td className="w-52 border-r border-gray-200 bg-gray-50 px-4 py-3 text-sm font-semibold text-gray-700">
                          {label}
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-900">{value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
                );
              })()}

              <div className="mt-5 overflow-x-auto rounded-2xl border border-gray-200">
                <table className="min-w-full bg-white">
                  <thead className="bg-gray-50">
                    <tr>
                      {["Category", "Item Code", "Description", "UOM", "Ordering Qty"].map((header) => (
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
                    {orderDetail.items.length ? orderDetail.items.map((item, index) => (
                      <tr key={`${item.item_code}-${index}`} className="border-b border-gray-200 last:border-b-0">
                        <td className="border-r border-gray-200 px-3 py-2.5 text-sm text-gray-700">{item.category}</td>
                        <td className="border-r border-gray-200 px-3 py-2.5 text-sm text-gray-700">{item.item_code}</td>
                        <td className="border-r border-gray-200 px-3 py-2.5 text-sm text-gray-700">{item.descp}</td>
                        <td className="border-r border-gray-200 px-3 py-2.5 text-sm text-gray-700">{item.packunit}</td>
                        <td className="px-3 py-2.5 text-sm text-gray-700">{item.order_qty}</td>
                      </tr>
                    )) : (
                      <tr>
                        <td className="px-4 py-8 text-center text-sm text-gray-500" colSpan={5}>
                          No order items found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
        </div>
      </main>
    </>
  );
}