import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
// import * as XLSX from "xlsx";
import PageMeta from "../../components/common/PageMeta";
import DeleteConfirmModal from "../../components/common/DeleteConfirmModal";
import Label from "../../components/form/Label";
import { Modal } from "../../components/ui/modal";
import api from "../../lib/api";
import { clearAuthSession, getStoredUser } from "../../lib/authSession";
import ItemTable from "./ItemTable";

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

type CategoryQuantitiesState = Record<string, Record<string, string>>;

type CategoryOption = {
  category: string;
  group: "normal" | "mnr";
  canAddItems: boolean;
  vendorId: number;
  orderToVendor: number;
  supplier: number;
  unionOrder: number;
  cutOfDay: string;
  deliveryDate: string;
  dayOfRec: string;
};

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

type SubmissionResult = {
  status: "success" | "error";
  title: string;
  message: string;
};

const unrestrictedQuantityCategories = new Set(["BUNS", "FRESH PRODUCE", "TOMATOES"]);

const usesUnrestrictedQuantityInput = (category: string) => (
  unrestrictedQuantityCategories.has(category.trim().toUpperCase())
);

const formatDate = (date: Date) => {
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();

  return `${day}-${month}-${year}`;
};

const getRelativeDate = (offset: number) => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return formatDate(date);
};

const orderDateOptions = [-1, 0].map(getRelativeDate);

const toApiDate = (value: string) => {
  const [day, month, year] = value.split("-");
  if (!day || !month || !year) {
    return "";
  }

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

const clampEditableOrderQuantity = (value: string, maxValue: number) => {
  const normalizedValue = value.trim();
  const integerPortion = normalizedValue.split(/[^\d]/)[0] ?? "";

  if (!integerPortion) {
    return "0";
  }

  const numericValue = Number(integerPortion);
  if (!Number.isFinite(numericValue) || numericValue < 0) {
    return "0";
  }

  return String(Math.min(numericValue, Math.max(maxValue, 0)));
};

// const parseSheetQuantity = (value: unknown) => {
//   if (typeof value === "number") {
//     return Number.isInteger(value) && value >= 0 ? value : null;
//   }

//   const rawValue = String(value ?? "").trim();
//   if (!rawValue) {
//     return 0;
//   }

//   if (!/^\d+$/.test(rawValue)) {
//     return null;
//   }

//   const numericValue = Number(rawValue);
//   return Number.isSafeInteger(numericValue) ? numericValue : null;
// };

const resolveSubmitError = (error: unknown) => {
  if (!error) {
    return "Unable to submit store order.";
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

  return "Unable to submit store order.";
};

const normalizeCategoryRows = (payload: unknown, group: CategoryOption["group"]): CategoryOption[] => {
  const response = payload && typeof payload === "object"
    ? (payload as Record<string, unknown>)
    : {};

  const source = Array.isArray(payload)
    ? payload
    : Array.isArray(response.categories)
      ? response.categories
      : Array.isArray(response.items)
        ? response.items
        : response.data && typeof response.data === "object" && Array.isArray((response.data as Record<string, unknown>).categories)
          ? ((response.data as Record<string, unknown>).categories as unknown[])
          : response.data && typeof response.data === "object" && Array.isArray((response.data as Record<string, unknown>).items)
            ? ((response.data as Record<string, unknown>).items as unknown[])
            : Array.isArray(response.data)
              ? response.data
              : [];

  const seen = new Set<string>();

  return source
    .map((item) => {
      if (!item || typeof item !== "object") {
        return null;
      }

      const category = item as Record<string, unknown>;
      const categoryName = String(
        category.Category ??
        category.category ??
        category.category_name ??
        category.categoryName ??
        category.name ??
        "",
      ).trim();
      const vendorId = Number(category.vendorid ?? category.vendor_id ?? category.vendorId);

      if (!categoryName || !Number.isFinite(vendorId)) {
        return null;
      }

      const key = `${group}-${categoryName}-${vendorId}`;
      if (seen.has(key)) {
        return null;
      }

      seen.add(key);
      return {
        category: categoryName,
        group,
        canAddItems: Boolean(category.can_add_items ?? category.canAddItems ?? true),
        vendorId,
        orderToVendor: toNumber(category.OrderToVender ?? category.orderToVendor),
        supplier: toNumber(category.Supplier ?? category.supplier),
        unionOrder: toNumber(category.UnionOrder ?? category.unionOrder),
        cutOfDay: normalizeIsoDate(category.cutofday ?? category.cutOfDay),
        deliveryDate: normalizeIsoDate(category.delivery_date ?? category.deliveryDate ?? category.dayofrec ?? category.dayOfRec),
        dayOfRec: normalizeIsoDate(category.dayofrec ?? category.dayOfRec),
      };
    })
    .filter((item): item is CategoryOption => Boolean(item));
};

const normalizeCategories = (payload: unknown): CategoryOption[] => {
  const response = payload && typeof payload === "object"
    ? (payload as Record<string, unknown>)
    : {};

  const normalSource = Array.isArray(response.normal_categories)
    ? response.normal_categories
    : Array.isArray(response.categories)
      ? response.categories
      : Array.isArray(response.items)
        ? response.items
        : response.data && typeof response.data === "object" && Array.isArray((response.data as Record<string, unknown>).normal_categories)
          ? ((response.data as Record<string, unknown>).normal_categories as unknown[])
          : response.data && typeof response.data === "object" && Array.isArray((response.data as Record<string, unknown>).categories)
            ? ((response.data as Record<string, unknown>).categories as unknown[])
            : response.data && typeof response.data === "object" && Array.isArray((response.data as Record<string, unknown>).items)
              ? ((response.data as Record<string, unknown>).items as unknown[])
              : Array.isArray(response.data)
                ? response.data
                : [];

  const mnrSource = Array.isArray(response.mnr_categories)
    ? response.mnr_categories
    : response.data && typeof response.data === "object" && Array.isArray((response.data as Record<string, unknown>).mnr_categories)
      ? ((response.data as Record<string, unknown>).mnr_categories as unknown[])
      : [];

  return [
    ...normalizeCategoryRows(normalSource, "normal"),
    ...normalizeCategoryRows(mnrSource, "mnr"),
  ];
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
      const orderQty = Number.isFinite(parsedOrderQty)
        ? Math.ceil(parsedOrderQty)
        : 0;

      return {
        id: toNumber(row.id),
        itemId: Number.isFinite(itemId) ? itemId : 0,
        category: String(row.Category ?? row.category ?? "-").trim() || "-",
        packno: String(row.Packno ?? row.packno ?? "-").trim() || "-",
        description: String(row.Descp ?? row.description ?? "-").trim() || "-",
        orderQty: String(orderQty),
      };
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
      };
    })
    .filter((item): item is StoreOrder => Boolean(item));
};

const resolveCategoryError = (error: unknown) => {
  if (!error) {
    return "Unable to load categories.";
  }

  if (typeof error === "string") {
    return error;
  }

  if (typeof error === "object") {
    const value = error as {
      message?: unknown;
      error?: unknown;
    };

    if (typeof value.message === "string" && value.message.trim()) {
      return value.message;
    }

    if (typeof value.error === "string" && value.error.trim()) {
      return value.error;
    }
  }

  return "Unable to load categories.";
};

const getCategoryKey = (group: CategoryOption["group"], category: string, vendorId: number) => `${group}::${category}::${vendorId}`;

export default function StoreHomePage() {
  const navigate = useNavigate();
  const user = getStoredUser();
  const [orderDate, setOrderDate] = useState("");
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [orders, setOrders] = useState<StoreOrder[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<CategoryOption | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<StoreOrder | null>(null);
  const [visitedCategoryKeys, setVisitedCategoryKeys] = useState<Record<string, boolean>>({});
  const [categoryQuantities, setCategoryQuantities] = useState<CategoryQuantitiesState>({});
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [categoryError, setCategoryError] = useState<string | null>(null);
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [deletingOrder, setDeletingOrder] = useState(false);
  const [updatingOrderItems, setUpdatingOrderItems] = useState(false);
  const [downloadingOrderPdf, setDownloadingOrderPdf] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [submitConfirmOpen, setSubmitConfirmOpen] = useState(false);
  const [categoriesReloadToken, setCategoriesReloadToken] = useState(0);
  const [editedOrderItems, setEditedOrderItems] = useState<Record<number, string>>({});
  const [sheetMessage, setSheetMessage] = useState<string | null>(null);
  // const [sheetLoading, setSheetLoading] = useState(false);
  const [submissionResult, setSubmissionResult] = useState<SubmissionResult | null>(null);
  // const sheetUploadRef = useRef<HTMLInputElement | null>(null);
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

  const refreshSelectedDate = () => {
    setCategoriesReloadToken((current) => current + 1);
  };

  const resetOrderForm = () => {
    setOrderDate("");
    setCategories([]);
    setOrders([]);
    setVisitedCategoryKeys({});
    setCategoryQuantities({});
    setSelectedCategory(null);
    setSelectedOrder(null);
    setCategoryError(null);
    setSheetMessage(null);
    setLoadingCategories(false);
  };

  const openSubmissionResult = (
    status: SubmissionResult["status"],
    message: string,
    title?: string,
  ) => {
    setSubmissionResult({
      status,
      title: title ?? (status === "success" ? "Order placed successfully" : "Order placement failed"),
      message,
    });
  };

  const syncCategoryItems = useCallback((group: CategoryOption["group"], category: string, vendorId: number, items: CategoryItem[]) => {
    const categoryKey = getCategoryKey(group, category, vendorId);

    setCategoryQuantities((current) => {
      const existing = current[categoryKey] ?? {};
      const nextEntries = items.reduce<Record<string, string>>((accumulator, item) => {
        accumulator[item.id] = usesUnrestrictedQuantityInput(item.category)
          ? sanitizeNonNegativeInteger(existing[item.id] ?? String(item.currentOrderValue))
          : clampQuantity(existing[item.id] ?? String(item.currentOrderValue), item.maxAllowedQty);
        return accumulator;
      }, {});

      return {
        ...current,
        [categoryKey]: nextEntries,
      };
    });
  }, []);

  const updateCategoryQuantity = useCallback((group: CategoryOption["group"], category: string, vendorId: number, itemId: string, value: string) => {
    const categoryKey = getCategoryKey(group, category, vendorId);

    setCategoryQuantities((current) => ({
      ...current,
      [categoryKey]: {
        ...(current[categoryKey] ?? {}),
        [itemId]: value,
      },
    }));
  }, []);

  const getFilledCount = (group: CategoryOption["group"], category: string, vendorId: number) => {
    const categoryKey = getCategoryKey(group, category, vendorId);
    return Object.values(categoryQuantities[categoryKey] ?? {}).filter((value) => Number(value) > 0).length;
  };

  const handleSelectCategory = useCallback((categoryOption: CategoryOption) => {
    const categoryKey = getCategoryKey(categoryOption.group, categoryOption.category, categoryOption.vendorId);
    setVisitedCategoryKeys((current) => ({
      ...current,
      [categoryKey]: true,
    }));
    setSelectedCategory(categoryOption);
  }, []);

  const hasSelectedItems = Object.values(categoryQuantities).some((items) => (
    Object.values(items).some((value) => Number(value) > 0)
  ));

  const fetchCategoryItems = async (categoryOption: CategoryOption) => {
    const response = await api.post("/store/category/items", {
      category: categoryOption.category,
      vendor_id: categoryOption.vendorId,
      date: toApiDate(orderDate),
      delivery_date: categoryOption.deliveryDate,
    });

    return normalizeItemRows(response.data, categoryOption.category);
  };

  const fetchAllCategoryItems = async () => {
    return Promise.all(categories.map(async (categoryOption) => ({
      categoryOption,
      items: await fetchCategoryItems(categoryOption),
    })));
  };

  const buildOrderDetailsFromCategoryItems = (
    allCategoryItems: Array<{ categoryOption: CategoryOption; items: CategoryItem[] }>,
  ) => {
    return allCategoryItems.flatMap(({ categoryOption, items }) => {
      const categoryKey = getCategoryKey(categoryOption.group, categoryOption.category, categoryOption.vendorId);
      const quantities = categoryQuantities[categoryKey] ?? {};

      return items.flatMap((item) => {
        const normalizedOrderQty = usesUnrestrictedQuantityInput(item.category) || categoryOption.group === "mnr"
          ? sanitizeNonNegativeInteger(quantities[item.id] || "0")
          : clampQuantity(quantities[item.id] || "0", item.maxAllowedQty);
        const orderQty = Number(normalizedOrderQty);
        if (!Number.isFinite(orderQty) || orderQty <= 0) {
          return [];
        }

        const itemId = Number(item.raw.id ?? item.id);
        const itemVendorId = Number(item.raw.vendorid ?? item.raw.vendor_id ?? categoryOption.vendorId);

        return [{
          vendorid: categoryOption.vendorId,
          Category: categoryOption.category,
          OrderToVender: categoryOption.orderToVendor,
          Supplier: categoryOption.supplier,
          UnionOrder: categoryOption.unionOrder,
          cutofday: categoryOption.cutOfDay,
          dayofrec: categoryOption.dayOfRec,
          item_id: Number.isFinite(itemId) ? itemId : 0,
          Packno: item.packno,
          Descp: item.description,
          packunit: String(item.raw.packunit ?? "").trim(),
          slaveunit: String(item.raw.slaveunit ?? "").trim(),
          usageunit: String(item.raw.usageunit ?? "").trim(),
          SlaveUnitPack: toNumber(item.raw.SlaveUnitPack),
          UsageUnitPack: toNumber(item.raw.UsageUnitPack),
          item_vendorid: Number.isFinite(itemVendorId) ? itemVendorId : categoryOption.vendorId,
          expected_qty: item.previousAvgOrderValue,
          order_qty: orderQty,
        }];
      });
    });
  };
  //     const categoryItems = row.__categoryItems;
  //     const matchedItem = Array.isArray(categoryItems)
  //       ? (categoryItems as CategoryItem[]).find((item) => item.id === itemId && item.packno === packno)
  //       : null;

  //     if (!matchedItem) {
  //       invalidRows.push(index + 2);
  //       return;
  //     }

  //     const avgOrderQty = Number(matchedItem.previousAvgOrderValue ?? 0);

  //     if (
  //       matchedItem.category !== categoryName ||
  //       matchedItem.description !== description ||
  //       unit !== matchedItem.packunit
  //     ) {
  //       invalidRows.push(index + 2);
  //       return;
  //     }

  //     if (!Number.isFinite(orderQty) || orderQty < 0 || orderQty > avgOrderQty) {
  //       invalidRows.push(index + 2);
  //       return;
  //     }

  //     const categoryMeta = categoryLookup.get(getCategoryKey(matchedCategory.category, matchedCategory.vendorId));
  //     if (!categoryMeta) {
  //       invalidRows.push(index + 2);
  //       return;
  //     }

  //     const numericItemId = Number(matchedItem.raw.id ?? matchedItem.id);
  //     const itemVendorId = Number(matchedItem.raw.vendorid ?? matchedItem.raw.vendor_id ?? matchedCategory.vendorId);

  //     details.push({
  //       vendorid: categoryMeta.vendorId,
  //       Category: categoryMeta.category,
  //       OrderToVender: categoryMeta.orderToVendor,
  //       Supplier: categoryMeta.supplier,
  //       UnionOrder: categoryMeta.unionOrder,
  //       cutofday: categoryMeta.cutOfDay,
  //       dayofrec: categoryMeta.dayOfRec,
  //       item_id: Number.isFinite(numericItemId) ? numericItemId : 0,
  //       Packno: matchedItem.packno,
  //       Descp: matchedItem.description,
  //       packunit: String(matchedItem.raw.packunit ?? "").trim(),
  //       slaveunit: String(matchedItem.raw.slaveunit ?? "").trim(),
  //       usageunit: String(matchedItem.raw.usageunit ?? "").trim(),
  //       SlaveUnitPack: toNumber(matchedItem.raw.SlaveUnitPack),
  //       UsageUnitPack: toNumber(matchedItem.raw.UsageUnitPack),
  //       item_vendorid: Number.isFinite(itemVendorId) ? itemVendorId : 0,
  //       expected_qty: 0,
  //       order_qty: orderQty,
  //     });
  //   });

  //   return {
  //     details,
  //     invalidRows,
  //   };
  // };

  // const submitOrderSheet = async (rows: Record<string, unknown>[]) => {
  //   const allCategoryItems = await fetchAllCategoryItems();
  //   const rowsWithItems = rows.map((row) => {
  //     const categoryName = String(row.Category ?? "").trim();
  //     const matchedCategory = allCategoryItems.find(({ categoryOption }) => categoryOption.category === categoryName);

  //     return {
  //       ...row,
  //       __categoryItems: matchedCategory?.items ?? [],
  //     };
  //   });

  //   const { details, invalidRows } = buildOrderDetailsFromRows(rowsWithItems);

  //   if (invalidRows.length) {
  //     setSheetMessage(`Upload rejected. Some rows contain invalid item data or quantities above the allowed average: ${invalidRows.join(", ")}.`);
  //     return;
  //   }

  //   if (!details.length) {
  //     setSheetMessage("Enter a case quantity greater than 0 for at least one row before uploading.");
  //     return;
  //   }

  //   const [firstDetail] = details;

  //   setSheetLoading(true);
  //   setSheetMessage(null);

  //   try {
  //     await api.post("/api/v1/store/orders", {
  //       order_date: toApiDate(orderDate),
  //       delivery_date: firstDetail.dayofrec,
  //       cut_of_date: firstDetail.cutofday,
  //       expected_delivery_date: firstDetail.dayofrec,
  //       details,
  //     });

  //     openSubmissionResult("success", `Order placed successfully with ${details.length} rows from the uploaded Excel sheet.`);
  //     resetOrderForm();
  //   } catch (error) {
  //     openSubmissionResult("error", resolveSubmitError(error));
  //   } finally {
  //     setSheetLoading(false);
  //   }
  // };

  const handleSubmitAllCategories = async () => {
    if (!categories.length) {
      openSubmissionResult("error", "No categories are available for submission.");
      return;
    }

    setSubmittingOrder(true);

    try {
      const allCategoryItems = await fetchAllCategoryItems();
      const details = buildOrderDetailsFromCategoryItems(allCategoryItems);

      if (!details.length) {
        openSubmissionResult("error", "Enter a case quantity greater than 0 for at least one item.");
        return;
      }

      const [firstDetail] = details;

      await api.post("/store/orders", {
        order_date: toApiDate(orderDate),
        delivery_date: firstDetail.dayofrec,
        cut_of_date: firstDetail.cutofday,
        expected_delivery_date: firstDetail.dayofrec,
        details,
      });

      openSubmissionResult("success", `Order placed successfully with ${details.length} rows across all categories.`);
      resetOrderForm();
    } catch (error) {
      openSubmissionResult("error", resolveSubmitError(error));
    } finally {
      setSubmittingOrder(false);
    }
  };

  const handleConfirmSubmitAllCategories = async () => {
    setSubmitConfirmOpen(false);
    await handleSubmitAllCategories();
  };

  const handleDeleteOrder = async () => {
    if (!selectedOrder) {
      return;
    }

    setDeletingOrder(true);

    try {
      await api.delete(`/store/orders/${selectedOrder.id}`);
      setDeleteConfirmOpen(false);
      setSelectedOrder(null);
      openSubmissionResult("success", `Order ${selectedOrder.orderNo} deleted successfully.`, "Order deleted successfully");
      refreshSelectedDate();
    } catch (error) {
      openSubmissionResult("error", resolveSubmitError(error));
    } finally {
      setDeletingOrder(false);
    }
  };

  const handleStartEditingOrderItem = (itemId: number, orderQty: string) => {
    setEditedOrderItems((current) => {
      if (current[itemId] !== undefined) {
        return current;
      }

      return {
        ...current,
        [itemId]: orderQty,
      };
    });
  };

  const handleEditedOrderItemChange = (itemId: number, value: string, maxValue: number) => {
    setEditedOrderItems((current) => ({
      ...current,
      [itemId]: clampEditableOrderQuantity(value, maxValue),
    }));
  };

  const handleUpdateOrderItems = async () => {
    if (!selectedOrder) {
      return;
    }

    const orderNo = selectedOrder.orderNo;

    const items = selectedOrder.details
      .filter((item) => editedOrderItems[item.id] !== undefined)
      .map((item) => ({
        id: item.id,
        order_qty: Number(clampEditableOrderQuantity(editedOrderItems[item.id] ?? item.orderQty, Number(item.orderQty))),
      }));

    if (!items.length) {
      return;
    }

    setUpdatingOrderItems(true);

    try {
      await api.patch(`/store/orders/${selectedOrder.id}/qty`, { items });
      setEditedOrderItems({});
      setSelectedOrder(null);
      openSubmissionResult("success", `Order ${orderNo} updated successfully.`, "Order updated successfully");
      refreshSelectedDate();
    } catch (error) {
      openSubmissionResult("error", resolveSubmitError(error));
    } finally {
      setUpdatingOrderItems(false);
    }
  };

  const handleDownloadOrderPdf = () => {
    if (!selectedOrder) {
      return;
    }

    setDownloadingOrderPdf(true);

    try {
      const detailRows = [
        ["Order Number", selectedOrder.orderNo],
        ["Store Name", selectedOrder.storeName || displayStoreName],
        ["Store Code", selectedOrder.storeCode || displayStoreCode],
        ["Order Manager", selectedOrder.orderManagerName || selectedOrder.orderManagerId || "-"],
        ["Order Date", formatDisplayDate(selectedOrder.orderDate)],
        ["Delivery Date", formatDisplayDate(selectedOrder.deliveryDate)],
        [
          "Cut Off Date",
          formatDisplayDate(selectedOrder.cutOfDate) === "-"
            ? "-"
            : `${formatDisplayDate(selectedOrder.cutOfDate)} 10:45`,
        ],
      ];

      const document = new jsPDF();

      document.setFontSize(16);
      document.text(`Store Order ${selectedOrder.orderNo}`, 14, 18);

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
        body: selectedOrder.details.map((item) => [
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

      document.save(`${selectedOrder.orderNo || "store-order"}.pdf`);
    } finally {
      setDownloadingOrderPdf(false);
    }
  };

  useEffect(() => {
    setEditedOrderItems({});
  }, [selectedOrder?.id]);

  // const handleDownloadAllItems = async () => {
  //   if (!categories.length) {
  //     setSheetMessage("No categories are available for the selected date.");
  //     return;
  //   }

  //   setSheetLoading(true);
  //   setSheetMessage(null);

  //   try {
  //     const categoryItems = await fetchAllCategoryItems();

  //     let serialNumber = 1;
  //     const rows = categoryItems.flatMap(({ categoryOption, items }) => items.map((item) => ({
  //       "S. No": serialNumber++,
  //       ID: Number(item.raw.id ?? item.id),
  //       Packno: item.packno,
  //       Category: categoryOption.category,
  //       Description: item.description,
  //       "Avg Order Qty": item.previousAvgOrderValue,
  //       Case: item.previousAvgOrderValue,
  //       Unit: item.packunit,
  //     })));

  //     const worksheet = XLSX.utils.json_to_sheet(rows);
  //     const workbook = XLSX.utils.book_new();
  //     XLSX.utils.book_append_sheet(workbook, worksheet, "Store Orders");
  //     XLSX.writeFile(workbook, `${toApiDate(orderDate)}-store-orders.xlsx`);
  //     setSheetMessage(`Downloaded ${rows.length} rows across ${categories.length} categories.`);
  //   } catch (error) {
  //     setSheetMessage(resolveSubmitError(error));
  //   } finally {
  //     setSheetLoading(false);
  //   }
  // };

  // const handleSheetUploadClick = () => {
  //   sheetUploadRef.current?.click();
  // };

  // const handleSheetUpload = async (event: ChangeEvent<HTMLInputElement>) => {
  //   const file = event.target.files?.[0];
  //   if (!file) {
  //     return;
  //   }

  //   try {
  //     setSheetLoading(true);
  //     setSheetMessage(null);
  //     const buffer = await file.arrayBuffer();
  //     const workbook = XLSX.read(buffer, { type: "array" });
  //     const firstSheetName = workbook.SheetNames[0];
  //     const worksheet = workbook.Sheets[firstSheetName];
  //     const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, {
  //       defval: "",
  //     });

  //     await submitOrderSheet(rows);
  //   } catch (error) {
  //     setSheetMessage(resolveSubmitError(error));
  //   } finally {
  //     setSheetLoading(false);
  //     event.target.value = "";
  //   }
  // };

  useEffect(() => {
    if (!orderDate) {
      setCategories([]);
      setOrders([]);
      setVisitedCategoryKeys({});
      setCategoryQuantities({});
      setSelectedCategory(null);
      setSelectedOrder(null);
      setCategoryError(null);
      setSheetMessage(null);
      setLoadingCategories(false);
      return;
    }

    let cancelled = false;

    const loadCategories = async () => {
      setLoadingCategories(true);
      setCategoryError(null);

      try {
        const response = await api.post("/store/categories", {
          date: toApiDate(orderDate),
        });

        if (cancelled) {
          return;
        }

        const nextCategories = normalizeCategories(response.data);
        const nextOrders = normalizeOrders(response.data);
        setCategories(nextCategories);
        setOrders(nextOrders);
        setVisitedCategoryKeys((current) => {
          const allowedKeys = new Set(nextCategories.map((item) => getCategoryKey(item.group, item.category, item.vendorId)));

          return Object.fromEntries(
            Object.entries(current).filter(([key, value]) => allowedKeys.has(key) && value),
          );
        });
        setCategoryQuantities((current) => {
          const nextState = nextCategories.reduce<CategoryQuantitiesState>((accumulator, categoryOption) => {
            const categoryKey = getCategoryKey(categoryOption.group, categoryOption.category, categoryOption.vendorId);
            accumulator[categoryKey] = current[categoryKey] ?? {};
            return accumulator;
          }, {});

          return nextState;
        });
        setSelectedCategory((current) => {
          if (!current) {
            return null;
          }

          return nextCategories.find((item) => (
            item.group === current.group
            && item.category === current.category
            && item.vendorId === current.vendorId
            && item.canAddItems
          )) ?? null;
        });
        setSelectedOrder((current) => {
          if (!current) {
            return null;
          }

          return nextOrders.find((item) => item.id === current.id) ?? null;
        });

        if (!nextCategories.length && !nextOrders.length) {
          setCategoryError("No categories found for the selected date.");
        }
      } catch (requestError) {
        if (!cancelled) {
          setCategories([]);
          setOrders([]);
          setSelectedCategory(null);
          setSelectedOrder(null);
          setCategoryError(resolveCategoryError(requestError));
        }
      } finally {
        if (!cancelled) {
          setLoadingCategories(false);
        }
      }
    };

    loadCategories();

    return () => {
      cancelled = true;
    };
  }, [categoriesReloadToken, orderDate]);

  return (
    <>
      <PageMeta title="Store Home" description="Store placeholder home page" />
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
                <h1 className="text-xl font-semibold text-gray-900">{displayStoreName}</h1>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <button
                className="rounded-xl border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 transition hover:border-brand-300 hover:text-brand-700"
                onClick={() => navigate("/home/previous-orders")}
                type="button"
              >
                Previous Orders
              </button>
              <div className="text-right">
                <p className="text-sm font-semibold text-gray-900">Hello {displayName}</p>
                <p className="text-xs text-gray-500">Store Code: {displayStoreCode}</p>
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

        <section className="mx-auto max-w-7xl px-4 pb-6 pt-22 sm:px-6">
          <div className="space-y-3">
            <div className="rounded-[1.5rem] bg-white p-5 shadow-sm ring-1 ring-gray-200 sm:p-6">
              <div className="max-w-sm">
                <div>
                  <Label htmlFor="orderDate">Order Date</Label>
                  <select
                    id="orderDate"
                    className="h-11 w-full rounded-lg border border-gray-300 bg-white px-4 text-sm text-gray-800 shadow-theme-xs outline-hidden focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10"
                    value={orderDate}
                    onChange={(event) => {
                      setCategories([]);
                      setOrders([]);
                      setSelectedCategory(null);
                      setSelectedOrder(null);
                      setCategoryQuantities({});
                      setCategoryError(null);
                      setVisitedCategoryKeys({});
                      setOrderDate(event.target.value);
                    }}
                  >
                    <option value="">Select Date</option>
                    {orderDateOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {sheetMessage ? (
                <div className="mt-3 rounded-xl bg-brand-50 px-3 py-2 text-sm text-brand-800">
                  {sheetMessage}
                </div>
              ) : null}

              {orderDate ? (
                <div className="mt-5">
                  {!loadingCategories && orders.length ? (
                    <div className="mb-5">
                      <Label>Placed Orders</Label>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {orders.map((order) => {
                          const isActive = selectedOrder?.id === order.id;

                          return (
                            <button
                              key={order.id}
                              className={[
                                "inline-flex items-center rounded-lg border px-3 py-2 text-sm font-semibold transition",
                                isActive
                                  ? "border-gray-900 bg-gray-900 text-white"
                                  : "border-gray-300 bg-white text-gray-700 hover:border-gray-900 hover:text-gray-900",
                              ].join(" ")}
                              onClick={() => setSelectedOrder(order)}
                              type="button"
                            >
                              {order.orderNo}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}

                  {loadingCategories ? (
                    <p className="mt-2 text-sm text-gray-500">Loading categories...</p>
                  ) : categoryError ? (
                    <p className="mt-2 text-sm text-error-600">{categoryError}</p>
                  ) : categories.length ? (
                    <div className="mt-3 space-y-5">
                      {([
                        { title: "Normal Categories", group: "normal" as const },
                        { title: "MNR Categories", group: "mnr" as const },
                      ]).map((section) => {
                        const sectionCategories = categories.filter((category) => category.group === section.group);

                        if (!sectionCategories.length) {
                          return null;
                        }

                        return (
                          <div key={section.group} className="space-y-2 border rounded-lg border-gray-200 bg-gray-50 px-4 py-3">
                            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-gray-500">{section.title}</p>
                            <div className="flex flex-wrap gap-2">
                              {sectionCategories.map((category) => {
                                const isActive = selectedCategory?.group === category.group && selectedCategory.category === category.category && selectedCategory.vendorId === category.vendorId;
                                const categoryKey = getCategoryKey(category.group, category.category, category.vendorId);
                                const isVisited = visitedCategoryKeys[categoryKey] === true;
                                const isDisabled = !category.canAddItems;

                                return (
                                  <div key={categoryKey} className="relative group/disabled-tooltip">
                                    <button
                                      className={[
                                        "group/category relative inline-flex items-center rounded-full border px-3 py-1.5 text-sm font-semibold transition",
                                        isDisabled
                                          ? "cursor-not-allowed border-red-200 bg-red-50 text-red-600"
                                          : "",
                                        isActive
                                          ? "border-brand-500 bg-brand-500 text-white"
                                          : isVisited
                                            ? "border-amber-300 bg-amber-50 text-amber-800 hover:border-amber-400 hover:bg-amber-100"
                                            : "border-gray-200 bg-white text-gray-700 hover:border-brand-300 hover:text-brand-700",
                                      ].join(" ")}
                                      onClick={() => {
                                        if (isDisabled) {
                                          return;
                                        }

                                        handleSelectCategory(category);
                                      }}
                                      disabled={isDisabled}
                                      type="button"
                                    >
                                      {category.category}
                                      {isVisited ? (
                                        <span className={[
                                          "ml-2 inline-flex h-2.5 w-2.5 rounded-full",
                                          isActive ? "bg-white/90" : "bg-amber-500",
                                        ].join(" ")}
                                        />
                                      ) : null}
                                      {getFilledCount(category.group, category.category, category.vendorId) ? (
                                        <span className="group/badge absolute -right-1 -top-1">
                                          <span className={[
                                            "inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold",
                                            isActive ? "bg-red-500 text-white" : "bg-red-500 text-white",
                                          ].join(" ")}>
                                            {getFilledCount(category.group, category.category, category.vendorId)}
                                          </span>
                                          <span className="pointer-events-none absolute bottom-full right-0 z-20 mb-2 hidden w-56 rounded-lg bg-gray-900 px-3 py-2 text-left text-xs font-medium leading-5 text-white shadow-lg group-hover/badge:block">
                                            This denotes number of item in this category added in this order.
                                          </span>
                                        </span>
                                      ) : null}
                                      {isVisited ? (
                                        <span className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 hidden -translate-x-1/2 rounded-lg bg-gray-900 px-3 py-2 text-xs font-medium text-white shadow-lg group-hover/category:block group-hover/badge:hidden">
                                          Visited category
                                        </span>
                                      ) : null}
                                    </button>

                                    {isDisabled ? (
                                      <span className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 hidden -translate-x-1/2 whitespace-nowrap rounded-lg bg-black px-3 py-2 text-xs font-medium text-white shadow-lg group-hover/disabled-tooltip:block">
                                        Order already posted and cut-off time gone.
                                      </span>
                                    ) : null}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : null}

                  {!loadingCategories && categories.length && hasSelectedItems ? (
                    <div className="mt-4 flex justify-end">
                      <button
                        className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-60"
                        onClick={() => setSubmitConfirmOpen(true)}
                        disabled={submittingOrder}
                        type="button"
                      >
                        {submittingOrder ? "Submitting..." : "Submit Order"}
                      </button>
                    </div>
                  ) : null}

                  {/*
                  {!loadingCategories && categories.length ? (
                    <div className="mt-4 flex justify-end gap-3">
                      <button
                        className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 transition hover:border-brand-300 hover:text-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
                        onClick={handleDownloadAllItems}
                        disabled={sheetLoading || !orderDate || !categories.length}
                        type="button"
                      >
                        Download All Items Excel
                      </button>
                      <button
                        className="rounded-lg bg-gray-900 px-3 py-2 text-sm font-medium text-white transition hover:bg-black disabled:cursor-not-allowed disabled:opacity-60"
                        onClick={handleSheetUploadClick}
                        disabled={sheetLoading || !orderDate || !categories.length}
                        type="button"
                      >
                        {sheetLoading ? "Processing Excel..." : "Upload All Items Excel"}
                      </button>
                      <input
                        ref={sheetUploadRef}
                        accept=".xlsx,.xls"
                        className="hidden"
                        onChange={handleSheetUpload}
                        type="file"
                      />
                    </div>
                  ) : null}
                  */}
                </div>
              ) : null}
            </div>

            {selectedCategory ? (
              <ItemTable
                category={selectedCategory.category}
                vendorId={selectedCategory.vendorId}
                orderDate={toApiDate(orderDate)}
                deliveryDate={selectedCategory.deliveryDate}
                quantities={categoryQuantities[getCategoryKey(selectedCategory.group, selectedCategory.category, selectedCategory.vendorId)] ?? {}}
                group={selectedCategory.group}
                onItemsLoaded={syncCategoryItems}
                onQuantityChange={updateCategoryQuantity}
              />
            ) : null}
          </div>
        </section>
      </main>

      <Modal
        isOpen={Boolean(submissionResult)}
        onClose={() => setSubmissionResult(null)}
        className="mx-4 max-w-md"
      >
        {submissionResult ? (
          <div className="rounded-3xl bg-white px-6 py-8 text-center sm:px-8">
            <div className="mx-auto flex w-full max-w-[280px] flex-col items-center">
              <div className={[
                "relative flex h-24 w-24 items-center justify-center rounded-full",
                submissionResult.status === "success"
                  ? "bg-success-50 text-success-600"
                  : "bg-error-50 text-error-600",
              ].join(" ")}>
                <span
                  className={[
                    "absolute inset-0 rounded-full opacity-60 animate-ping",
                    submissionResult.status === "success" ? "bg-success-200" : "bg-error-200",
                  ].join(" ")}
                />
                <span
                  className={[
                    "relative flex h-16 w-16 items-center justify-center rounded-full shadow-sm",
                    submissionResult.status === "success" ? "bg-success-100" : "bg-error-100",
                  ].join(" ")}
                >
                  {submissionResult.status === "success" ? (
                    <svg width="34" height="34" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                      <path d="M6 12.5L10 16.5L18 8.5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  ) : (
                    <svg width="34" height="34" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                      <path d="M8 8L16 16" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                      <path d="M16 8L8 16" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                    </svg>
                  )}
                </span>
              </div>

              <h2 className="mt-6 text-2xl font-semibold text-gray-900">{submissionResult.title}</h2>
              <p className="mt-3 text-sm leading-6 text-gray-600">{submissionResult.message}</p>

              <button
                className={[
                  "mt-8 inline-flex min-w-32 items-center justify-center rounded-xl px-5 py-3 text-sm font-semibold text-white transition",
                  submissionResult.status === "success"
                    ? "bg-success-600 hover:bg-success-700"
                    : "bg-error-600 hover:bg-error-700",
                ].join(" ")}
                onClick={() => setSubmissionResult(null)}
                type="button"
              >
                Close
              </button>
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal
        isOpen={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        className="mx-4 max-w-4xl"
      >
        {selectedOrder ? (
          <div className="flex max-h-[calc(100vh-4rem)] flex-col overflow-hidden rounded-3xl bg-white">
            <div className="shrink-0 border-b border-gray-200 bg-white px-6 py-8 sm:px-8">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand-700">Placed Order</p>
                  <h2 className="mt-1 text-2xl font-semibold text-gray-900">{selectedOrder.orderNo}</h2>
                  <p className="mt-2 text-sm text-gray-600">
                    Order date: {formatDisplayDate(selectedOrder.orderDate)} | Delivery date: {formatDisplayDate(selectedOrder.deliveryDate)}
                  </p>
                  <p className="mt-2 text-sm text-gray-600">
                    You can modify this order till {formatDisplayDate(selectedOrder.cutOfDate)} 10:45am
                  </p>
                </div>
                <div className="flex flex-col gap-3 sm:items-end">
                  <div className="rounded-xl bg-gray-50 px-4 py-3 text-sm text-gray-700">
                    <p>Items: {selectedOrder.detailCount || selectedOrder.details.length}</p>
                    <p className="mt-1">Store: {selectedOrder.storeName || displayStoreName}</p>
                  </div>
                  <button
                    className="inline-flex items-center justify-center rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 transition hover:border-brand-300 hover:text-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
                    onClick={handleDownloadOrderPdf}
                    disabled={downloadingOrderPdf || deletingOrder || updatingOrderItems}
                    type="button"
                  >
                    {downloadingOrderPdf ? "Downloading PDF..." : "Download PDF"}
                  </button>
                  {Object.keys(editedOrderItems).length ? (
                    <button
                      className="inline-flex items-center justify-center rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
                      onClick={handleUpdateOrderItems}
                      disabled={updatingOrderItems || deletingOrder}
                      type="button"
                    >
                      {updatingOrderItems ? "Updating..." : "Update"}
                    </button>
                  ) : null}
                  <button
                    className="inline-flex items-center justify-center rounded-xl bg-error-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-error-700 disabled:cursor-not-allowed disabled:opacity-60"
                    onClick={() => setDeleteConfirmOpen(true)}
                    disabled={deletingOrder || updatingOrderItems}
                    type="button"
                  >
                    Delete Order
                  </button>
                </div>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-hidden px-6 pb-8 pt-5 sm:px-8">
              <div className="max-h-[calc(100vh-18rem)] overflow-auto rounded-2xl border border-gray-200">
                <table className="min-w-full bg-white">
                  <thead className="sticky top-0 z-10 bg-gray-50">
                    <tr>
                      {[
                        "Item ID",
                        "Category",
                        "Packno",
                        "Description",
                        "Order Qty",
                        "Action",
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
                    {selectedOrder.details.length ? selectedOrder.details.map((item) => {
                      const maxOrderQty = Number(item.orderQty);
                      const isEditing = editedOrderItems[item.id] !== undefined;

                      return (
                        <tr key={item.id} className="border-b border-gray-200 last:border-b-0">
                          <td className="border-r border-gray-200 px-4 py-3 text-sm text-gray-700">{item.itemId}</td>
                          <td className="border-r border-gray-200 px-4 py-3 text-sm text-gray-700">{item.category}</td>
                          <td className="border-r border-gray-200 px-4 py-3 text-sm text-gray-700">{item.packno}</td>
                          <td className="border-r border-gray-200 px-4 py-3 text-sm text-gray-700">{item.description}</td>
                          <td className="border-r border-gray-200 px-4 py-3 text-sm font-medium text-gray-700">
                            {isEditing ? (
                              <input
                                className="h-9 w-20 rounded-lg border border-gray-300 px-2.5 text-sm text-gray-800 outline-hidden focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10"
                                inputMode="numeric"
                                pattern="[0-9]*"
                                type="text"
                                value={editedOrderItems[item.id] ?? item.orderQty}
                                onChange={(event) => handleEditedOrderItemChange(item.id, event.target.value, maxOrderQty)}
                              />
                            ) : (
                              item.orderQty
                            )}
                          </td>
                          <td className="px-4 py-3 text-sm font-medium text-gray-700">
                            <button
                              className="inline-flex items-center justify-center rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-700 transition hover:border-brand-300 hover:text-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
                              onClick={() => handleStartEditingOrderItem(item.id, item.orderQty)}
                              disabled={isEditing || deletingOrder || updatingOrderItems}
                              type="button"
                            >
                              {isEditing ? "Editing" : "Edit"}
                            </button>
                          </td>
                        </tr>
                      );
                    }) : (
                      <tr>
                        <td className="px-4 py-8 text-center text-sm text-gray-500" colSpan={6}>
                          No items found for this order.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : null}
      </Modal>

      <DeleteConfirmModal
        isOpen={submitConfirmOpen}
        title="Submit Order"
        message="Are you sure that you have reviewed all categories and are ready to submit the order?"
        confirmText="Submit Order"
        cancelText="Review Again"
        loading={submittingOrder}
        onClose={() => {
          if (!submittingOrder) {
            setSubmitConfirmOpen(false);
          }
        }}
        onConfirm={handleConfirmSubmitAllCategories}
      />

      <DeleteConfirmModal
        isOpen={deleteConfirmOpen}
        title="Delete Order"
        message={selectedOrder ? `Are you sure you want to delete order ${selectedOrder.orderNo}? This action cannot be undone.` : "Are you sure you want to delete this order?"}
        confirmText="Delete Order"
        loading={deletingOrder}
        onClose={() => {
          if (!deletingOrder) {
            setDeleteConfirmOpen(false);
          }
        }}
        onConfirm={handleDeleteOrder}
      />
    </>
  );
}