export type SalesMetricType =
  | "total_cash_collection"
  | "allnetsupply"
  | "productsupply"
  | "nonproductsupply"
  | "producttaxes"
  | "nonproducttaxes"
  | "arearental"
  | "t_c";

export type GraphRow = {
  label: string;
  value: number;
};

export const typeOptions: { label: string; value: SalesMetricType }[] = [
  { label: "Overall", value: "total_cash_collection" },
  { label: "All Net Supply", value: "allnetsupply" },
  { label: "Product Supply", value: "productsupply" },
  { label: "Non-Product Supply", value: "nonproductsupply" },
  { label: "Product Taxes", value: "producttaxes" },
  { label: "Non-Product Taxes", value: "nonproducttaxes" },
  { label: "Area Rental", value: "arearental" },
  { label: "T&C", value: "t_c" },
];

const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export const getToday = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export const getMonthStart = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}-01`;
};

export const formatMetricValue = (value: number, type: SalesMetricType) => {
  if (type === "t_c") {
    return `${Math.round(value).toLocaleString("en-IN")} nos.`;
  }
  return inrFormatter.format(value);
};

const normalizeKey = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");

const metricAliasesByType: Record<SalesMetricType, string[]> = {
  total_cash_collection: ["total_cash_collection", "cash_collection", "overall"],
  allnetsupply: ["allnetsupply", "all_net_supply", "allnetsupplyamount"],
  productsupply: ["productsupply", "product_supply", "productsupplyamount"],
  nonproductsupply: ["nonproductsupply", "non_product_supply", "nonproductsupplyamount"],
  producttaxes: ["producttaxes", "product_taxes", "producttax"],
  nonproducttaxes: ["nonproducttaxes", "non_product_taxes", "nonproducttax"],
  arearental: ["arearental", "area_rental", "rental"],
  t_c: ["t_c", "tc", "tandc"],
};

const resolveMetricKeys = (type: SalesMetricType) => {
  const aliases = metricAliasesByType[type] ?? [type];
  return [type, ...aliases].map((key) => normalizeKey(key));
};

const getRowsArray = (payload: unknown) => {
  if (Array.isArray(payload)) {
    return payload;
  }

  if (payload && typeof payload === "object") {
    const data = payload as {
      data?: unknown;
      items?: unknown;
      result?: unknown;
      top_10?: unknown;
      chart_data?: unknown;
      stores?: unknown;
      states?: unknown;
      rows?: unknown;
    };

    return (
      (Array.isArray(data.data) && data.data) ||
      (Array.isArray(data.items) && data.items) ||
      (Array.isArray(data.result) && data.result) ||
      (Array.isArray(data.top_10) && data.top_10) ||
      (Array.isArray(data.chart_data) && data.chart_data) ||
      (Array.isArray(data.stores) && data.stores) ||
      (Array.isArray(data.states) && data.states) ||
      (Array.isArray(data.rows) && data.rows) ||
      []
    );
  }

  return [];
};

export const parseGraphRows = (
  payload: unknown,
  type: SalesMetricType,
  labelKeys: string[],
): GraphRow[] => {
  const rows = getRowsArray(payload);
  const normalizedMetricKeys = resolveMetricKeys(type);
  const excludedFallbackKeys = new Set([
    "store_code",
    "store_name",
    "storename",
    "location_name",
    "locationname",
    "state_name",
    "statename",
    "label",
    "name",
    "x",
    "state_id",
    "stateid",
  ]);

  return rows
    .map((item) => {
      if (!item || typeof item !== "object") return null;

      const row = item as Record<string, unknown>;

      const labelRaw =
        labelKeys.map((key) => row[key]).find((value) => value !== undefined && value !== null) ??
        row.label ??
        row.name ??
        row.x;

      const directMetricValue = Object.entries(row).find(([key, value]) => {
        const normalized = normalizeKey(key);
        if (!normalizedMetricKeys.includes(normalized)) return false;
        const numeric = Number(value);
        return Number.isFinite(numeric);
      })?.[1];

      const genericMetricValue = row.value ?? row.amount ?? row.total ?? row.sales ?? row.y;

      const numericFallbackValue = Object.entries(row).find(([key, value]) => {
        const normalized = normalizeKey(key);
        if (excludedFallbackKeys.has(normalized)) return false;
        const numeric = Number(value);
        return Number.isFinite(numeric);
      })?.[1];

      const valueRaw = directMetricValue ?? genericMetricValue ?? numericFallbackValue;

      if (labelRaw === undefined || valueRaw === undefined) return null;

      const value = Number(valueRaw);
      if (!Number.isFinite(value)) return null;

      return {
        label: String(labelRaw),
        value,
      };
    })
    .filter((row): row is GraphRow => row !== null);
};

export const wrapLabelLines = (value: string, maxCharsPerLine = 10) => {
  const words = value.split(" ");
  const lines: string[] = [];
  let currentLine = "";

  words.forEach((word) => {
    const nextLine = currentLine ? `${currentLine} ${word}` : word;
    if (nextLine.length <= maxCharsPerLine) {
      currentLine = nextLine;
      return;
    }

    if (currentLine) {
      lines.push(currentLine);
    }
    currentLine = word;
  });

  if (currentLine) {
    lines.push(currentLine);
  }

  return lines;
};
