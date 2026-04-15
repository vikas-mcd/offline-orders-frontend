import { useCallback, useState } from "react";
import api from "../../lib/api";

export interface UserDetailsPayload {
  firstname?: string;
  lastname?: string;
  mobile?: string;
  image?: string;
  bio?: string;
  address1?: string;
  address2?: string;
  state_id?: number;
  city_id?: number;
  state?: {
    id?: number;
    state_name?: string;
    state_code?: string;
  };
  city?: {
    id?: number;
    city_name?: string;
    state_id?: number;
  };
}

export interface UserPayload {
  name?: string;
  email: string;
  password?: string;
  is_active?: boolean;
  created_by?: number;
  user_details?: UserDetailsPayload;
}

export interface User extends Omit<UserPayload, "password"> {
  id: number | string;
  user_details?: UserDetailsPayload;
  created_at?: string;
  updated_at?: string;
}

export interface UserListParams {
  page?: number;
  limit?: number;
  search?: string;
}

export interface UserPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

const getErrorMessage = (error: unknown) => {
  if (typeof error === "string") return error;
  if (error && typeof error === "object") {
    const err = error as { message?: string; error?: string };
    return err.message || err.error || "Something went wrong";
  }
  return "Something went wrong";
};

const toNumber = (value: unknown, fallback: number) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const toTotalNumber = (value: unknown, fallback: number) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
};

const getUsersArray = (payload: unknown): User[] => {
  if (Array.isArray(payload)) return payload as User[];
  if (!payload || typeof payload !== "object") return [];

  const source = payload as Record<string, unknown>;
  const candidates = [
    source.data,
    source.items,
    source.list,
    source.rows,
    source.records,
    source.docs,
    source.result,
    source.results,
    source.users,
  ];

  for (const candidate of candidates) {
    if (Array.isArray(candidate)) return candidate as User[];
    if (candidate && typeof candidate === "object") {
      const nested = candidate as Record<string, unknown>;
      const nestedCandidates = [
        nested.data,
        nested.items,
        nested.list,
        nested.rows,
        nested.records,
        nested.docs,
        nested.users,
      ];
      for (const nestedCandidate of nestedCandidates) {
        if (Array.isArray(nestedCandidate)) return nestedCandidate as User[];
      }
    }
  }

  return [];
};

const getPaginationData = (
  payload: unknown,
  requestedPage: number,
  requestedLimit: number,
  totalItems: number,
): UserPagination => {
  if (!payload || typeof payload !== "object") {
    const total = totalItems;
    return {
      page: requestedPage,
      limit: requestedLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / requestedLimit)),
    };
  }

  const source = payload as Record<string, unknown>;
  const data = source.data && typeof source.data === "object"
    ? (source.data as Record<string, unknown>)
    : null;
  const pagination = source.pagination && typeof source.pagination === "object"
    ? (source.pagination as Record<string, unknown>)
    : null;
  const meta = source.meta && typeof source.meta === "object"
    ? (source.meta as Record<string, unknown>)
    : null;

  const page = toNumber(
    source.page ?? source.currentPage ?? source.current_page ??
      data?.page ?? data?.currentPage ?? data?.current_page ??
      pagination?.page ?? pagination?.currentPage ?? pagination?.current_page ??
      meta?.page ?? meta?.currentPage ?? meta?.current_page,
    requestedPage,
  );

  const limit = toNumber(
    source.limit ?? source.pageSize ?? source.perPage ?? source.per_page ??
      data?.limit ?? data?.pageSize ?? data?.perPage ?? data?.per_page ??
      pagination?.limit ?? pagination?.pageSize ?? pagination?.perPage ?? pagination?.per_page ??
      meta?.limit ?? meta?.pageSize ?? meta?.perPage ?? meta?.per_page,
    requestedLimit,
  );

  const total = toTotalNumber(
    source.total ?? source.totalCount ?? source.total_count ?? source.count ??
      data?.total ?? data?.totalCount ?? data?.total_count ?? data?.count ??
      pagination?.total ?? pagination?.totalCount ?? pagination?.total_count ?? pagination?.count ??
      meta?.total ?? meta?.totalCount ?? meta?.total_count ?? meta?.count,
    totalItems,
  );

  const totalPages = toNumber(
    source.totalPages ?? source.pages ?? source.pageCount ?? source.page_count ??
      data?.totalPages ?? data?.pages ?? data?.pageCount ?? data?.page_count ??
      pagination?.totalPages ?? pagination?.pages ?? pagination?.pageCount ?? pagination?.page_count ??
      meta?.totalPages ?? meta?.pages ?? meta?.pageCount ?? meta?.page_count,
    Math.max(1, Math.ceil(total / limit)),
  );

  return { page, limit, total, totalPages };
};

export const useUsers = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [pagination, setPagination] = useState<UserPagination>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchUsers = useCallback(async (params: UserListParams = {}) => {
    const requestedPage = params.page ?? 1;
    const requestedLimit = params.limit ?? 10;
    const requestedSearch = params.search ?? "";

    setLoading(true);
    setError(null);
    try {
      const response = await api.get("/users", {
        params: {
          page: requestedPage,
          limit: requestedLimit,
          search: requestedSearch,
        },
      });

      const list = getUsersArray(response.data);
      const nextPagination = getPaginationData(response.data, requestedPage, requestedLimit, list.length);

      setUsers(list);
      setPagination(nextPagination);

      return { list, pagination: nextPagination };
    } catch (err) {
      const message = getErrorMessage(err);
      setError(message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchUserById = useCallback(async (id: number | string) => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get(`/users/${id}`);
      const payload = response.data as Record<string, unknown>;
      return (payload.data ?? payload.result ?? payload) as User;
    } catch (err) {
      const message = getErrorMessage(err);
      setError(message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const createUser = useCallback(async (payload: UserPayload) => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.post("/users", payload);
      const responseData = response.data as Record<string, unknown>;
      const created = (responseData.data ?? responseData.result ?? responseData) as User;

      if (created && typeof created === "object") {
        setUsers((prev) => [created, ...prev]);
      }

      return created;
    } catch (err) {
      const message = getErrorMessage(err);
      setError(message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const updateUser = useCallback(async (id: number | string, payload: Partial<UserPayload>) => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.put(`/users/${id}`, payload);
      const responseData = response.data as Record<string, unknown>;
      const updated = (responseData.data ?? responseData.result ?? responseData) as User;

      if (updated && typeof updated === "object") {
        setUsers((prev) => prev.map((item) => (String(item.id) === String(id) ? updated : item)));
      }

      return updated;
    } catch (err) {
      const message = getErrorMessage(err);
      setError(message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const changePassword = useCallback(async (id: number | string, newPassword: string, oldPassword: string) => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.put(`/users/change-password/${id}`, {
        new_password: newPassword,
        old_password: oldPassword,
      });

      return response.data;
    } catch (err) {
      const message = getErrorMessage(err);
      setError(message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const changePasswordWithoutOld = useCallback(async (id: number | string, newPassword: string) => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.put(`/users/change-password-without-old/${id}`, {
        new_password: newPassword,
      });

      return response.data;
    } catch (err) {
      const message = getErrorMessage(err);
      setError(message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    users,
    pagination,
    loading,
    error,
    fetchUsers,
    fetchUserById,
    createUser,
    updateUser,
    changePassword,
    changePasswordWithoutOld,
    setUsers,
    setError,
  };
};

export default useUsers;
