import { usePermissions } from "../context/PermissionContext";

export default function useModulePermissions(moduleKey: string | string[]) {
  const { hasPermission, loading, ready } = usePermissions();
  const keys = Array.isArray(moduleKey) ? moduleKey : [moduleKey];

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
