export type MasterUserOption = {
  user_id: string;
  name: string;
};

export type StoreOption = {
  store_id: string;
  store_code: string;
  location_name: string;
};

export type PlannedSalesItem = {
  id: string;
  store_code: string;
  store_name: string;
  om_name: string;
  oc_name: string;
  from_date: string;
  to_date: string;
  instore_gc: number;
  instore_sales: number;
  drivethru_gc: number;
  drivethru_sales: number;
  mccafe_gc: number;
  mccafe_sales: number;
  mds_gc: number;
  mds_sales: number;
  desert_gc: number;
  desert_sales: number;
  breakfast_gc: number;
  breakfast_sales: number;
  total_spod_gc: number;
  total_spod_sales: number;
  unit: string;
};

const toString = (value: unknown) => (value === undefined || value === null ? "" : String(value));

export const getArrayPayload = (payload: unknown): unknown[] => {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== "object") return [];

  const source = payload as Record<string, unknown>;
  const candidates = [source.data, source.items, source.list, source.result, source.rows, source.records];

  for (const candidate of candidates) {
    if (Array.isArray(candidate)) return candidate;
  }

  const nestedData = source.data as Record<string, unknown> | undefined;
  if (nestedData && Array.isArray(nestedData.data)) return nestedData.data;
  if (nestedData && Array.isArray(nestedData.items)) return nestedData.items;
  if (nestedData && Array.isArray(nestedData.result)) return nestedData.result;
  if (nestedData && Array.isArray(nestedData.rows)) return nestedData.rows;
  if (nestedData && Array.isArray(nestedData.records)) return nestedData.records;

  return [];
};

export const toMasterUserOptions = (payload: unknown, type: "om" | "oc"): MasterUserOption[] => {
  const rows = getArrayPayload(payload);

  return rows
    .map((row) => {
      if (!row || typeof row !== "object") return null;
      const data = row as Record<string, unknown>;

      const rawUserId =
        data[`${type}_user_id`] ??
        data.user_id ??
        data.userId ??
        data.id ??
        data.value;

      const rawName =
        data[`${type}_name`] ??
        data.name ??
        data.full_name ??
        data.fullName ??
        data.user_name ??
        data.userName ??
        data.username ??
        data.label ??
        data.title;

      if (rawUserId === undefined || rawUserId === null || rawName === undefined || rawName === null) {
        return null;
      }

      return {
        user_id: String(rawUserId),
        name: String(rawName),
      };
    })
    .filter((item): item is MasterUserOption => item !== null);
};

export const toStoreOptions = (payload: unknown): StoreOption[] => {
  const rows = getArrayPayload(payload);

  return rows
    .map((row) => {
      if (!row || typeof row !== "object") return null;
      const data = row as Record<string, unknown>;

      const storeIdRaw = data.store_id ?? data.storeId ?? data.id ?? data.store_code ?? data.storeCode ?? data.code;
      const storeCodeRaw = data.store_code ?? data.storeCode ?? data.code ?? storeIdRaw;
      const locationNameRaw =
        data.location_name ??
        data.locationName ??
        data.store_name ??
        data.storeName ??
        data.comp_name ??
        data.compName ??
        data.name;

      if (storeIdRaw === undefined || storeIdRaw === null || !locationNameRaw) return null;

      return {
        store_id: String(storeIdRaw),
        store_code: String(storeCodeRaw ?? storeIdRaw),
        location_name: String(locationNameRaw),
      };
    })
    .filter((item): item is StoreOption => item !== null);
};

export const toPlannedSalesRows = (payload: unknown): PlannedSalesItem[] => {
  const rows = getArrayPayload(payload);

  return rows
    .map((row) => {
      if (!row || typeof row !== "object") return null;
      const data = row as Record<string, unknown>;

      const plannedSalesId =
        data.planned_sales_id ??
        data.plannedSalesId ??
        data.id;

      const storeId = data.store_id ?? data.storeId;
      const fromDate = data.from_date ?? data.fromDate;
      const toDate = data.to_date ?? data.toDate;

      const instoreGc = Number(data.instore_gc ?? data.instoreGc ?? 0);
      const instoreSales = Number(data.instore_sales ?? data.instoreSales ?? 0);
      const drivethruGc = Number(data.drivethru_gc ?? data.drivethruGc ?? 0);
      const drivethruSales = Number(data.drivethru_sales ?? data.drivethruSales ?? 0);
      const mccafeGc = Number(data.mccafe_gc ?? data.mccafeGc ?? 0);
      const mccafeSales = Number(data.mccafe_sales ?? data.mccafeSales ?? 0);
      const mdsGc = Number(data.mds_gc ?? data.mdsGc ?? 0);
      const mdsSales = Number(data.mds_sales ?? data.mdsSales ?? 0);
      const desertGc = Number(data.desert_gc ?? data.desertGc ?? 0);
      const desertSales = Number(data.desert_sales ?? data.desertSales ?? 0);
      const breakfastGc = Number(data.breakfast_gc ?? data.breakfastGc ?? 0);
      const breakfastSales = Number(data.breakfast_sales ?? data.breakfastSales ?? 0);

      const computedTotalSpodGc = instoreGc + drivethruGc + mccafeGc + mdsGc + desertGc;
      const computedTotalSpodSales = instoreSales + drivethruSales + mccafeSales + mdsSales + desertSales;

      const totalSpodGc = Number(data.total_spod_gc ?? data.totalSpodGc ?? computedTotalSpodGc);
      const totalSpodSales = Number(data.total_spod_sales ?? data.totalSpodSales ?? computedTotalSpodSales);

      const unit = toString(data.unit ?? "PerDay");

      if (
        plannedSalesId === undefined || plannedSalesId === null ||
        storeId === undefined || storeId === null ||
        fromDate === undefined || fromDate === null ||
        toDate === undefined || toDate === null
      ) {
        return null;
      }

      return {
        id: toString(plannedSalesId),
        store_code: toString(storeId),
        store_name: toString(data.store_name ?? data.location_name ?? data.locationName ?? data.comp_name ?? "-"),
        om_name: toString(data.om_name ?? data.omName ?? "-"),
        oc_name: toString(data.oc_name ?? data.ocName ?? "-"),
        from_date: toString(fromDate),
        to_date: toString(toDate),
        instore_gc: instoreGc,
        instore_sales: instoreSales,
        drivethru_gc: drivethruGc,
        drivethru_sales: drivethruSales,
        mccafe_gc: mccafeGc,
        mccafe_sales: mccafeSales,
        mds_gc: mdsGc,
        mds_sales: mdsSales,
        desert_gc: desertGc,
        desert_sales: desertSales,
        breakfast_gc: breakfastGc,
        breakfast_sales: breakfastSales,
        total_spod_gc: totalSpodGc,
        total_spod_sales: totalSpodSales,
        unit,
      };
    })
    .filter((item): item is PlannedSalesItem => item !== null);
};

export const formatDateDDMMYYYY = (dateValue?: string) => {
  if (!dateValue) return "-";
  const parts = dateValue.split("-");
  if (parts.length !== 3) return dateValue;
  const [year, month, day] = parts;
  return `${day}-${month}-${year}`;
};
