import { useEffect, useState } from "react";
import api from "../../lib/api";

type CategoryItem = {
  id: string;
  packno: string;
  category: string;
  description: string;
  packunit: string;
  currentOrderValue: number;
  maxAllowedQty: number;
  previousAvgOrderValue: number;
  raw: Record<string, unknown>;
};

type QuantityState = Record<string, string>;

const unrestrictedQuantityCategories = new Set(["BUNS", "FRESH PRODUCE", "TOMATOES"]);

const usesUnrestrictedQuantityInput = (category: string, group: "normal" | "mnr") => (
  group === "mnr" || unrestrictedQuantityCategories.has(category.trim().toUpperCase())
);

const normalizeItemRows = (payload: unknown, fallbackCategory: string): CategoryItem[] => {
  const response = payload && typeof payload === "object"
    ? (payload as Record<string, unknown>)
    : {};

  const source = Array.isArray(payload)
    ? payload
    : Array.isArray(response.items)
      ? response.items
      : response.data && typeof response.data === "object" && Array.isArray((response.data as Record<string, unknown>).items)
        ? ((response.data as Record<string, unknown>).items as unknown[])
        : Array.isArray(response.data)
          ? response.data
          : [];

  return source
    .map((item) => {
      if (!item || typeof item !== "object") {
        return null;
      }

      const row = item as Record<string, unknown>;
      const id = String(row.id ?? "").trim();
      const packno = String(row.Packno ?? "-").trim() || "-";
      const category = String(row.Category ?? fallbackCategory).trim() || fallbackCategory;
      const description = String(row.Descp ?? "-").trim() || "-";
      const packunit = String(row.packunit ?? "-").trim() || "-";
      const parsedCurrentOrderValue = Number(row.current_order_value ?? 0);
      const currentOrderValue = Number.isFinite(parsedCurrentOrderValue)
        ? Math.ceil(parsedCurrentOrderValue)
        : 0;
      const parsedMaxAllowedQty = Number(row.max_allowed_qty ?? row.max_allowed_key ?? 0);
      const maxAllowedQty = Number.isFinite(parsedMaxAllowedQty)
        ? Math.ceil(parsedMaxAllowedQty)
        : 0;
      const parsedPreviousAvgOrderValue = Number(row.previous_avg_order_value ?? 0);
      const previousAvgOrderValue = Number.isFinite(parsedPreviousAvgOrderValue)
        ? Math.round(parsedPreviousAvgOrderValue)
        : 0;

      if (!id) {
        return null;
      }

      return {
        id,
        packno,
        category,
        description,
        packunit,
        currentOrderValue: Number.isFinite(currentOrderValue) && currentOrderValue > 0
          ? currentOrderValue
          : 0,
        maxAllowedQty: Number.isFinite(maxAllowedQty) && maxAllowedQty >= 0
          ? maxAllowedQty
          : 0,
        previousAvgOrderValue: Number.isFinite(previousAvgOrderValue) && previousAvgOrderValue > 0
          ? previousAvgOrderValue
          : 0,
        raw: row,
      };
    })
    .filter((item): item is CategoryItem => Boolean(item));
};

const clampQuantity = (value: string, maxValue: number) => {
  const sanitizedValue = value.replace(/\D/g, "");
  const numericValue = Number(sanitizedValue || "0");

  if (!Number.isFinite(numericValue) || numericValue <= 0) {
    return "0";
  }

  return String(Math.min(numericValue, Math.max(maxValue, 0)));
};

const sanitizeNonNegativeInteger = (value: string) => {
  const sanitizedValue = value.replace(/\D/g, "");
  const numericValue = Number(sanitizedValue || "0");

  if (!Number.isFinite(numericValue) || numericValue < 0) {
    return "0";
  }

  return String(numericValue);
};

export default function ItemTable({
  group,
  category,
  vendorId,
  orderDate,
  deliveryDate,
  quantities,
  onItemsLoaded,
  onQuantityChange,
}: {
  group: "normal" | "mnr";
  category: string;
  vendorId: number;
  orderDate: string;
  deliveryDate: string;
  quantities: QuantityState;
  onItemsLoaded: (group: "normal" | "mnr", category: string, vendorId: number, items: CategoryItem[]) => void;
  onQuantityChange: (group: "normal" | "mnr", category: string, vendorId: number, itemId: string, value: string) => void;
}) {
  const [items, setItems] = useState<CategoryItem[]>([]);
  const [loadingItems, setLoadingItems] = useState(false);
  const [itemsError, setItemsError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const loadItems = async () => {
      setItems([]);
      setLoadingItems(true);
      setItemsError(null);
      onItemsLoaded(group, category, vendorId, []);

      try {
        const response = await api.post("/store/category/items", {
          category,
          vendor_id: vendorId,
          date: orderDate,
          delivery_date: deliveryDate,
        });

        if (cancelled) {
          return;
        }

        const nextItems = normalizeItemRows(response.data, category);
        setItems(nextItems);
        onItemsLoaded(group, category, vendorId, nextItems);

        if (!nextItems.length) {
          setItemsError("No items found for the selected category.");
        }
      } catch (error) {
        if (!cancelled) {
          setItems([]);
          onItemsLoaded(group, category, vendorId, []);
          setItemsError("Unable to load items for the selected category.");
        }
      } finally {
        if (!cancelled) {
          setLoadingItems(false);
        }
      }
    };

    loadItems();

    return () => {
      cancelled = true;
    };
  }, [category, deliveryDate, group, onItemsLoaded, orderDate, vendorId]);

  const handleQuantityChange = (itemId: string, value: string, maxValue: number) => {
    onQuantityChange(group, category, vendorId, itemId, clampQuantity(value, maxValue));
  };

  const handleUnrestrictedQuantityChange = (itemId: string, value: string) => {
    onQuantityChange(group, category, vendorId, itemId, sanitizeNonNegativeInteger(value));
  };

  return (
    <div className="rounded-[1.5rem] bg-white p-5 shadow-sm ring-1 ring-gray-200 sm:p-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand-700">
            Category Items
          </p>
          <h3 className="mt-1 text-xl font-semibold text-gray-900">{category} item list</h3>
        </div>
        <p className="text-sm text-gray-500">Items are loaded from the selected category vendor.</p>
      </div>

      {loadingItems ? (
        <div className="mt-3 rounded-xl bg-gray-50 px-3 py-2 text-sm text-gray-600">
          Loading items...
        </div>
      ) : null}

      {itemsError ? (
        <div className="mt-3 rounded-xl bg-error-50 px-3 py-2 text-sm text-error-700">
          {itemsError}
        </div>
      ) : null}

      <div className="mt-4 overflow-x-auto rounded-2xl border border-gray-200">
        <table className="min-w-full bg-white">
          <thead className="bg-gray-50">
            <tr>
              {[
                "S. No",
                "ID",
                "Packno",
                "Category",
                "Description",
                // "Avg order qty in last 90 days",
                "Case",
                "Unit",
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
            {items.length ? items.map((item, index) => {
              const isUnrestrictedCategory = usesUnrestrictedQuantityInput(item.category, group);
              const defaultValue = isUnrestrictedCategory
                ? sanitizeNonNegativeInteger(String(item.currentOrderValue))
                : String(clampQuantity(String(item.currentOrderValue), item.maxAllowedQty));
              const rowValue = quantities[item.id] ?? defaultValue;
              const maxAllowedValue = Math.max(item.maxAllowedQty, 0);

              return (
                <tr key={item.id} className="border-b border-gray-200 last:border-b-0">
                  <td className="border-r border-gray-200 px-3 py-2.5 text-sm text-gray-700">{index + 1}</td>
                  <td className="border-r border-gray-200 px-3 py-2.5 text-sm text-gray-700">{item.id}</td>
                  <td className="border-r border-gray-200 px-3 py-2.5 text-sm text-gray-700">{item.packno}</td>
                  <td className="border-r border-gray-200 px-3 py-2.5 text-sm text-gray-700">{item.category}</td>
                  <td className="border-r border-gray-200 px-3 py-2.5 text-sm text-gray-700">{item.description}</td>
                  {/* <td className="border-r border-gray-200 px-3 py-2.5 text-sm text-gray-700">{item.previousAvgOrderValue}</td> */}
                  <td className="border-r border-gray-200 px-3 py-2.5">
                    {isUnrestrictedCategory ? (
                      <input
                        className="h-9 w-20 rounded-lg border border-gray-300 bg-white px-2.5 text-sm text-gray-800 outline-hidden focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        type="text"
                        value={rowValue}
                        onChange={(event) => handleUnrestrictedQuantityChange(item.id, event.target.value)}
                      />
                    ) : (
                      <select
                        className="h-9 w-20 rounded-lg border border-gray-300 bg-white px-2.5 text-sm text-gray-800 outline-hidden focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10"
                        value={rowValue}
                        onChange={(event) => handleQuantityChange(item.id, event.target.value, item.maxAllowedQty)}
                      >
                        {Array.from({ length: maxAllowedValue + 1 }, (_, optionIndex) => (
                          <option key={optionIndex} value={String(optionIndex)}>{optionIndex}</option>
                        ))}
                      </select>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-sm font-medium text-gray-700">{item.packunit}</td>
                </tr>
              );
            }) : (
              <tr>
                <td className="px-4 py-8 text-center text-sm text-gray-500" colSpan={8}>
                  {loadingItems ? "Loading items..." : "No items to display."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

    </div>
  );
}