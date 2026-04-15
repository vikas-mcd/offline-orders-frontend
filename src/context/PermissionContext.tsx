import React from "react";
import api from "../lib/api";
import { getStoredUser } from "../lib/authSession";

export type PermissionAction = "view" | "add" | "edit" | "delete";

type PermissionFlags = {
  view: boolean;
  add: boolean;
  edit: boolean;
  delete: boolean;
};

type PermissionContextValue = {
  loading: boolean;
  ready: boolean;
  hasPermission: (moduleKey: string, action: PermissionAction) => boolean;
  refreshPermissions: () => Promise<void>;
};

const defaultContext: PermissionContextValue = {
  loading: false,
  ready: false,
  hasPermission: () => true,
  refreshPermissions: async () => undefined,
};

const PermissionContext = React.createContext<PermissionContextValue>(defaultContext);

const normalizeKey = (value?: string | null) =>
  String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .trim();

const getArray = <T,>(payload: unknown): T[] => {
  if (Array.isArray(payload)) return payload as T[];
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
    source.permissions,
  ];

  for (const candidate of candidates) {
    if (Array.isArray(candidate)) return candidate as T[];
    if (candidate && typeof candidate === "object") {
      const nested = candidate as Record<string, unknown>;
      const nestedCandidates = [
        nested.data,
        nested.items,
        nested.list,
        nested.rows,
        nested.records,
        nested.docs,
        nested.permissions,
      ];
      for (const nestedCandidate of nestedCandidates) {
        if (Array.isArray(nestedCandidate)) return nestedCandidate as T[];
      }
    }
  }

  return [];
};

const isPrivileged = (user: Record<string, unknown> | null) => {
  if (!user) return false;

  const role = String(user.role || user.user_role || user.user_type || "").toLowerCase();
  const roleName = String(user.role_name || "").toLowerCase();

  return (
    user.is_super_admin === true ||
    user.super_admin === true ||
    role.includes("super") ||
    role.includes("admin") ||
    roleName.includes("super") ||
    roleName.includes("admin")
  );
};

export const PermissionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [loading, setLoading] = React.useState(false);
  const [ready, setReady] = React.useState(false);
  const [privileged, setPrivileged] = React.useState(false);
  const [permissions, setPermissions] = React.useState<Record<string, PermissionFlags>>({});

  const refreshPermissions = React.useCallback(async () => {
    const currentUser = getStoredUser() as Record<string, unknown> | null;
    const userId = currentUser?.id as number | string | undefined;

    if (!userId) {
      setPermissions({});
      setPrivileged(false);
      setReady(true);
      return;
    }

    const privilegedUser = isPrivileged(currentUser);
    setPrivileged(privilegedUser);

    if (privilegedUser) {
      setPermissions({});
      setReady(true);
      return;
    }

    setLoading(true);
    try {
      const response = await api.get(`/permissions/user/${userId}`);
      const rows = getArray<Record<string, unknown>>(response.data);
      const next: Record<string, PermissionFlags> = {};

      rows.forEach((item) => {
        const moduleObj = item.module && typeof item.module === "object"
          ? (item.module as Record<string, unknown>)
          : null;

        const moduleName = String(item.module_name ?? moduleObj?.module_name ?? moduleObj?.name ?? "");
        const moduleId = item.module_id ?? item.id;
        const nameKey = normalizeKey(moduleName);
        const idKey = normalizeKey(moduleId != null ? String(moduleId) : "");

        const flags: PermissionFlags = {
          view: Boolean(item.view ?? item.can_view ?? item.is_view),
          add: Boolean(item.add ?? item.can_add ?? item.is_add),
          edit: Boolean(item.edit ?? item.can_edit ?? item.is_edit),
          delete: Boolean(item.delete ?? item.can_delete ?? item.is_delete),
        };

        const merge = (key: string) => {
          if (!key) return;
          const current = next[key] || { view: false, add: false, edit: false, delete: false };
          next[key] = {
            view: current.view || flags.view,
            add: current.add || flags.add,
            edit: current.edit || flags.edit,
            delete: current.delete || flags.delete,
          };
        };

        merge(nameKey);
        merge(idKey);
      });

      setPermissions(next);
    } catch {
      setPermissions({});
    } finally {
      setLoading(false);
      setReady(true);
    }
  }, []);

  React.useEffect(() => {
    void refreshPermissions();
  }, [refreshPermissions]);

  const hasPermission = React.useCallback((moduleKey: string, action: PermissionAction) => {
    if (privileged) {
      return true;
    }

    if (!ready || loading) {
      return true;
    }

    const key = normalizeKey(moduleKey);
    if (!key) {
      return true;
    }

    const current = permissions[key];
    if (!current) {
      return false;
    }

    return Boolean(current[action]);
  }, [loading, permissions, privileged, ready]);

  const value = React.useMemo<PermissionContextValue>(() => ({
    loading,
    ready,
    hasPermission,
    refreshPermissions,
  }), [hasPermission, loading, ready, refreshPermissions]);

  return <PermissionContext.Provider value={value}>{children}</PermissionContext.Provider>;
};

export const usePermissions = () => React.useContext(PermissionContext);
