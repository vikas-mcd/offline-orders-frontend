import api from "../lib/api";

export interface MasterOption {
  id: number;
  name: string;
}

const getArrayPayload = (payload: unknown): unknown[] => {
  if (Array.isArray(payload)) {
    return payload;
  }

  if (payload && typeof payload === "object") {
    const data = payload as { data?: unknown; result?: unknown; items?: unknown };
    if (Array.isArray(data.data)) {
      return data.data;
    }
    if (Array.isArray(data.result)) {
      return data.result;
    }
    if (Array.isArray(data.items)) {
      return data.items;
    }
  }

  return [];
};

const toMasterOptions = (payload: unknown): MasterOption[] => {
  const rows = getArrayPayload(payload);

  return rows
    .map((row) => {
      if (!row || typeof row !== "object") {
        return null;
      }

      const data = row as Record<string, unknown>;

      const rawId =
        data.id ?? data.state_id ?? data.city_id ?? data.value ?? data.stateId ?? data.cityId;
      const rawName =
        data.name ??
        data.state_name ??
        data.city_name ??
        data.label ??
        data.title ??
        data.stateName ??
        data.cityName;

      if (rawId === undefined || rawName === undefined || rawName === null) {
        return null;
      }

      const id = Number(rawId);
      if (Number.isNaN(id)) {
        return null;
      }

      return {
        id,
        name: String(rawName),
      };
    })
    .filter((item): item is MasterOption => item !== null);
};

export const getStates = async () => {
  const response = await api.get("/master/states");
  return toMasterOptions(response.data);
};

export const getCitiesByState = async (stateId: number | string) => {
  const response = await api.get(`/master/cities/${stateId}`);
  return toMasterOptions(response.data);
};