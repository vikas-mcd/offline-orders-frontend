import { usePermissions } from "../context/PermissionContext";

// TEMP: Permission mapping is being redesigned (component-permission mapping).
// For now, show everything by returning full access.
// TODO: Remove this bypass once the new mapping is implemented.
const BYPASS_PERMISSIONS = true;

export default function useModulePermissions(moduleKey: string | string[]) {
  const { hasPermission, loading, ready } = usePermissions();
  const keys = Array.isArray(moduleKey) ? moduleKey : [moduleKey];

  if (BYPASS_PERMISSIONS) {
    return {
      loading: false,
      ready: true,
      canView: true,
      canAdd: true,
      canEdit: true,
      canDelete: true,
    };
  }

  const hasAnyPermission = (action: "view" | "add" | "edit" | "delete") =>
    keys.some((key) => hasPermission(key, action));

  return {
    loading,
    ready,
    canView: hasAnyPermission("view"),
    canAdd: hasAnyPermission("add"),
    canEdit: hasAnyPermission("edit"),
    canDelete: hasAnyPermission("delete"),
  };
}
