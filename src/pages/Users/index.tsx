import React from "react";
import { ColumnDef } from "@tanstack/react-table";
import PageBreadcrumb from "../../components/common/PageBreadCrumb";
import ComponentCard from "../../components/common/ComponentCard";
import PageMeta from "../../components/common/PageMeta";
import Button from "../../components/ui/button/Button";
import RightDrawer from "../../components/common/RightDrawer";
import ActionButton from "../../components/common/ActionButton";
import Badge from "../../components/ui/badge/Badge";
import DataTable from "../../components/tables/DataTable";
import Input from "../../components/form/input/InputField";
import Label from "../../components/form/Label";
import { LockIcon } from "../../icons";
import api from "../../lib/api";
import { getStoredUser } from "../../lib/authSession";
import useModulePermissions from "../../hooks/useModulePermissions";
import useUsers, { User, UserPayload } from "./useUsers";
import UserForm from "./components/UserForm";

type ModuleItem = {
  id: number | string;
  module_name: string;
};

type PermissionFlags = {
  view: boolean;
  add: boolean;
  edit: boolean;
  delete: boolean;
};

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
    source.modules,
  ];

  for (const candidate of candidates) {
    if (Array.isArray(candidate)) return candidate as T[];
    if (candidate && typeof candidate === "object") {
      const nested = candidate as Record<string, unknown>;
      for (const key of ["data", "items", "list", "rows", "records", "docs", "modules"]) {
        const value = nested[key];
        if (Array.isArray(value)) return value as T[];
      }
    }
  }

  return [];
};

export default function Users() {
  const { canAdd, canEdit } = useModulePermissions("users");
  const currentUserId = String(getStoredUser()?.id ?? "");
  const [isDrawerOpen, setIsDrawerOpen] = React.useState(false);
  const [editTarget, setEditTarget] = React.useState<User | null>(null);
  const [page, setPage] = React.useState(1);
  const [limit] = React.useState(10);
  const [search, setSearch] = React.useState("");
  const [debouncedSearch, setDebouncedSearch] = React.useState("");
  const [passwordTarget, setPasswordTarget] = React.useState<User | null>(null);
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [passwordError, setPasswordError] = React.useState<string | null>(null);
  const [passwordLoading, setPasswordLoading] = React.useState(false);
  const [permissionTarget, setPermissionTarget] = React.useState<User | null>(null);
  const [modules, setModules] = React.useState<ModuleItem[]>([]);
  const [permissionsLoading, setPermissionsLoading] = React.useState(false);
  const [permissionsSaving, setPermissionsSaving] = React.useState(false);
  const [permissionsError, setPermissionsError] = React.useState<string | null>(null);
  const [permissionsMap, setPermissionsMap] = React.useState<Record<string, PermissionFlags>>({});
  const [successToast, setSuccessToast] = React.useState<string | null>(null);

  const {
    users,
    pagination,
    loading,
    error,
    fetchUsers,
    fetchUserById,
    createUser,
    updateUser,
    changePasswordWithoutOld,
  } = useUsers();

  const [editLoading, setEditLoading] = React.useState(false);

  React.useEffect(() => {
    const timeoutId = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 350);

    return () => clearTimeout(timeoutId);
  }, [search]);

  React.useEffect(() => {
    fetchUsers({ page, limit, search: debouncedSearch }).catch(() => {
      return;
    });
  }, [fetchUsers, page, limit, debouncedSearch]);

  const handleCreateUser = async (payload: UserPayload | Partial<UserPayload>) => {
    await createUser(payload as UserPayload);
    setIsDrawerOpen(false);
    await fetchUsers({ page, limit, search: debouncedSearch });
  };

  const handleUpdateUser = async (payload: UserPayload | Partial<UserPayload>) => {
    if (!editTarget) return;
    const isSelfEdit = currentUserId && String(editTarget.id) === currentUserId;
    const safePayload = isSelfEdit && payload && typeof payload === "object"
      ? (() => {
          const { is_active, ...rest } = payload as UserPayload | Partial<UserPayload>;
          return rest;
        })()
      : payload;

    await updateUser(editTarget.id, safePayload);
    setEditTarget(null);
    setIsDrawerOpen(false);
    await fetchUsers({ page, limit, search: debouncedSearch });
  };

  const isEditingSelf = Boolean(editTarget && currentUserId && String(editTarget.id) === currentUserId);

  const handleChangePassword = async () => {
    if (!passwordTarget) return;

    if (!newPassword.trim() || !confirmPassword.trim()) {
      setPasswordError("Both password fields are required.");
      return;
    }

    const passwordRegex = /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
    if (!passwordRegex.test(newPassword.trim())) {
      setPasswordError("Password must be at least 8 characters and include one uppercase letter, one number, and one special character.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError("Password and Confirm Password must match.");
      return;
    }

    setPasswordError(null);
    setPasswordLoading(true);
    try {
      await changePasswordWithoutOld(passwordTarget.id, newPassword.trim());
      setPasswordTarget(null);
      setNewPassword("");
      setConfirmPassword("");
    } finally {
      setPasswordLoading(false);
    }
  };

  const handleOpenPermissionsDrawer = React.useCallback((user: User) => {
    void (async () => {
      setPermissionTarget(user);
      setPermissionsLoading(true);
      setPermissionsError(null);
      try {
        const response = await api.get(`/permissions/user/${user.id}`);
        const permissionSource = getArray<Record<string, unknown>>(response.data);

        let moduleRows = permissionSource.map((item, index) => {
          const moduleId = item.module_id ?? item.id ?? `module-${index}`;
          const moduleObj = item.module && typeof item.module === "object"
            ? (item.module as Record<string, unknown>)
            : null;
          const moduleName =
            item.module_name ??
            moduleObj?.module_name ??
            moduleObj?.name ??
            `Module ${moduleId}`;

          return {
            id: moduleId as number | string,
            module_name: String(moduleName),
          };
        });

        if (!moduleRows.length) {
          const modulesResponse = await api.get("/module/list", { params: { page: 1, limit: 1000 } });
          moduleRows = getArray<ModuleItem>(modulesResponse.data)
            .map((item) => ({
              id: item.id,
              module_name: item.module_name || `Module ${item.id}`,
            }));
        }

        const nextMap: Record<string, PermissionFlags> = {};
        moduleRows.forEach((module) => {
          nextMap[String(module.id)] = {
            view: false,
            add: false,
            edit: false,
            delete: false,
          };
        });

        permissionSource.forEach((item) => {
          if (!item || typeof item !== "object") return;
          const row = item as Record<string, unknown>;
          const moduleId = row.module_id ?? row.id;
          if (moduleId == null) return;

          const key = String(moduleId);
          if (!nextMap[key]) {
            nextMap[key] = { view: false, add: false, edit: false, delete: false };
          }

          nextMap[key] = {
            view: Boolean(row.view ?? row.can_view ?? row.is_view),
            add: Boolean(row.add ?? row.can_add ?? row.is_add),
            edit: Boolean(row.edit ?? row.can_edit ?? row.is_edit),
            delete: Boolean(row.delete ?? row.can_delete ?? row.is_delete),
          };
        });

        setModules(moduleRows);
        setPermissionsMap(nextMap);
      } catch {
        setModules([]);
        setPermissionsMap({});
        setPermissionsError("Failed to load permissions.");
      } finally {
        setPermissionsLoading(false);
      }
    })();
  }, []);

  const handleSavePermissions = React.useCallback(async () => {
    if (!permissionTarget) return;

    setPermissionsSaving(true);
    setPermissionsError(null);
    try {
      const payload = {
        replace: true,
        permissions: modules.map((module) => {
          const key = String(module.id);
          const current = permissionsMap[key] || { view: false, add: false, edit: false, delete: false };
          return {
            module_id: module.id,
            can_view: current.view,
            can_add: current.add,
            can_edit: current.edit,
            can_delete: current.delete,
          };
        }),
      };

      await api.put(`/permissions/user/${permissionTarget.id}`, payload);
      setPermissionTarget(null);
      setSuccessToast("Permissions saved successfully.");
      window.setTimeout(() => {
        setSuccessToast(null);
      }, 2500);
    } catch {
      setPermissionsError("Failed to save permissions.");
    } finally {
      setPermissionsSaving(false);
    }
  }, [modules, permissionTarget, permissionsMap]);

  const columns = React.useMemo<ColumnDef<User>[]>(
    () => [
      {
        id: "name",
        header: "Name",
        cell: ({ row }) => {
          const fullName = row.original.name || `${row.original.user_details?.firstname || ""} ${row.original.user_details?.lastname || ""}`.trim() || "-";
          return (
            <div className="space-y-0.5">
              <p className="font-medium text-gray-800 dark:text-white/90">{fullName}</p>
              <p className="text-sm text-gray-500 dark:text-gray-400">{row.original.email || "-"}</p>
            </div>
          );
        },
      },
      {
        id: "mobile",
        header: "Mobile",
        cell: ({ row }) => row.original.user_details?.mobile || "-",
      },
      {
        id: "location",
        header: "Location",
        cell: ({ row }) => {
          const stateName = row.original.user_details?.state?.state_name;
          const cityName = row.original.user_details?.city?.city_name;
          const stateId = row.original.user_details?.state_id;
          const cityId = row.original.user_details?.city_id;

          const stateValue = stateName || (stateId ? `State #${stateId}` : "");
          const cityValue = cityName || (cityId ? `City #${cityId}` : "");

          if (!stateValue && !cityValue) return "-";
          return `${cityValue}${cityValue && stateValue ? ", " : ""}${stateValue}`;
        },
      },
      {
        id: "status",
        header: "Status",
        cell: ({ row }) => (
          <Badge color={row.original.is_active ? "success" : "error"} size="sm">
            {row.original.is_active ? "ACTIVE" : "INACTIVE"}
          </Badge>
        ),
      },
      {
        id: "actions",
        header: "Actions",
        cell: ({ row }) => (
          <div className="flex items-center justify-center gap-2">
            {canEdit ? (
              <>
                <button
                  type="button"
                  title="Permissions"
                  onClick={() => {
                    handleOpenPermissionsDrawer(row.original);
                  }}
                  className="inline-flex items-center justify-center rounded-lg bg-success-50 px-2.5 py-2 text-xs font-medium text-success-700 transition hover:bg-success-100 dark:bg-success-500/15 dark:text-success-400 dark:hover:bg-success-500/25"
                >
                  Permissions
                </button>
                <button
                  type="button"
                  title="Change Password"
                  onClick={() => {
                    setPasswordTarget(row.original);
                    setNewPassword("");
                    setConfirmPassword("");
                    setPasswordError(null);
                  }}
                  className="inline-flex items-center justify-center rounded-lg bg-warning-50 p-2 text-warning-700 transition hover:bg-warning-100 dark:bg-warning-500/15 dark:text-warning-400 dark:hover:bg-warning-500/25"
                >
                  <LockIcon className="h-4 w-4" />
                </button>
                <ActionButton
                  action="edit"
                  onClick={() => {
                    void (async () => {
                      setEditLoading(true);
                      try {
                        const fullUser = await fetchUserById(row.original.id);
                        setEditTarget(fullUser || row.original);
                      } catch {
                        setEditTarget(row.original);
                      } finally {
                        setEditLoading(false);
                        setIsDrawerOpen(true);
                      }
                    })();
                  }}
                />
              </>
            ) : null}
          </div>
        ),
      },
    ],
    [canEdit],
  );

  return (
    <>
      <PageMeta title="Users" description="Users listing page" />
      <PageBreadcrumb pageTitle="Users" />

      <div className="space-y-6">
        <ComponentCard
          title="Users"
          headerAction={canAdd ? <Button onClick={() => {
            setEditTarget(null);
            setIsDrawerOpen(true);
          }}>Add User</Button> : undefined}
        >
          {error ? <p className="mb-3 text-red-600">{error}</p> : null}
          {/* {loading ? <p className="mb-3">Loading users...</p> : null} */}

          <DataTable
            columns={columns}
            data={users}
            searchValue={search}
            onSearchChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            currentPage={pagination.page}
            pageSize={pagination.limit}
            totalRecords={pagination.total}
            onPageChange={setPage}
          />
        </ComponentCard>
      </div>

      <RightDrawer
        isOpen={isDrawerOpen}
        onClose={() => {
          setIsDrawerOpen(false);
          setEditTarget(null);
        }}
        title={editTarget ? "Edit User" : "Add User"}
      >
        <UserForm
          mode={editTarget ? "edit" : "add"}
          initialValues={editTarget}
          loading={loading || editLoading}
          canEditIsActive={!isEditingSelf}
          onSubmit={editTarget ? handleUpdateUser : handleCreateUser}
        />
      </RightDrawer>

      <RightDrawer
        isOpen={Boolean(passwordTarget)}
        onClose={() => {
          setPasswordTarget(null);
          setNewPassword("");
          setConfirmPassword("");
          setPasswordError(null);
        }}
        title={passwordTarget ? `Change Password - ${passwordTarget.name || passwordTarget.email || "User"}` : "Change Password"}
      >
        <div className="space-y-5">
          <div>
            <Label htmlFor="newPassword">New Password <span className="text-error-500">*</span></Label>
            <Input
              id="newPassword"
              name="newPassword"
              type="password"
              value={newPassword}
              onChange={(event) => {
                setNewPassword(event.target.value);
                setPasswordError(null);
              }}
              placeholder="NewStrongPass@123"
            />
          </div>

          <div>
            <Label htmlFor="confirmPassword">Confirm Password <span className="text-error-500">*</span></Label>
            <Input
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              value={confirmPassword}
              onChange={(event) => {
                setConfirmPassword(event.target.value);
                setPasswordError(null);
              }}
              placeholder="NewStrongPass@123"
            />
          </div>

          {passwordError ? <p className="text-sm text-error-500">{passwordError}</p> : null}

          <Button onClick={() => { void handleChangePassword(); }} disabled={passwordLoading || loading}>
            {passwordLoading ? "Updating..." : "Update Password"}
          </Button>
        </div>
      </RightDrawer>

      <RightDrawer
        isOpen={Boolean(permissionTarget)}
        onClose={() => {
          setPermissionTarget(null);
          setModules([]);
          setPermissionsMap({});
          setPermissionsError(null);
        }}
        title={permissionTarget ? `Permissions - ${permissionTarget.name || permissionTarget.email || "User"}` : "Permissions"}
      >
        {permissionsLoading ? (
          <p className="text-sm text-gray-500 dark:text-gray-400">Loading modules...</p>
        ) : !modules.length ? (
          <p className="text-sm text-gray-500 dark:text-gray-400">No modules available.</p>
        ) : (
          <div className="space-y-4">
            <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-700">
              <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                <thead className="bg-gray-50 dark:bg-gray-800/50">
                  <tr>
                    <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-300">Module</th>
                    <th className="px-3 py-2.5 text-center text-xs font-semibold uppercase text-gray-500 dark:text-gray-300">View</th>
                    <th className="px-3 py-2.5 text-center text-xs font-semibold uppercase text-gray-500 dark:text-gray-300">Add</th>
                    <th className="px-3 py-2.5 text-center text-xs font-semibold uppercase text-gray-500 dark:text-gray-300">Edit</th>
                    <th className="px-3 py-2.5 text-center text-xs font-semibold uppercase text-gray-500 dark:text-gray-300">Delete</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {modules.map((module) => {
                    const key = String(module.id);
                    const current = permissionsMap[key] || { view: false, add: false, edit: false, delete: false };

                    const togglePermission = (type: keyof PermissionFlags, checked: boolean) => {
                      setPermissionsMap((prev) => ({
                        ...prev,
                        [key]: {
                          ...(prev[key] || { view: false, add: false, edit: false, delete: false }),
                          [type]: checked,
                        },
                      }));
                    };

                    return (
                      <tr key={key}>
                        <td className="px-4 py-3 text-sm font-medium text-gray-800 dark:text-white/90">{module.module_name}</td>
                        <td className="px-3 py-3 text-center">
                          <input type="checkbox" checked={current.view} onChange={(event) => togglePermission("view", event.target.checked)} className="h-4 w-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500" />
                        </td>
                        <td className="px-3 py-3 text-center">
                          <input type="checkbox" checked={current.add} onChange={(event) => togglePermission("add", event.target.checked)} className="h-4 w-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500" />
                        </td>
                        <td className="px-3 py-3 text-center">
                          <input type="checkbox" checked={current.edit} onChange={(event) => togglePermission("edit", event.target.checked)} className="h-4 w-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500" />
                        </td>
                        <td className="px-3 py-3 text-center">
                          <input type="checkbox" checked={current.delete} onChange={(event) => togglePermission("delete", event.target.checked)} className="h-4 w-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500" />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {permissionsError ? <p className="text-sm text-error-500">{permissionsError}</p> : null}

            <Button onClick={() => { void handleSavePermissions(); }} disabled={permissionsSaving}>
              {permissionsSaving ? "Saving..." : "Save Permissions"}
            </Button>
          </div>
        )}
      </RightDrawer>

      {successToast ? (
        <div className="pointer-events-none fixed right-6 top-6 z-[9999]">
          <div className="rounded-lg bg-success-500 px-4 py-2 text-sm font-medium text-white shadow-theme-md">
            {successToast}
          </div>
        </div>
      ) : null}
    </>
  );
}
