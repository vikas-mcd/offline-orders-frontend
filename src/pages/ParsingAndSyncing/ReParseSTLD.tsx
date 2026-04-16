import React, { useCallback, useEffect, useMemo, useState } from "react";
import api from "../../lib/api";
import PageMeta from "../../components/common/PageMeta";
import PageBreadcrumb from "../../components/common/PageBreadCrumb";
import DeleteConfirmModal from "../../components/common/DeleteConfirmModal";
import Button from "../../components/ui/button/Button";
import DatePicker from "../../components/form/date-picker";
import Badge from "../../components/ui/badge/Badge";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "../../components/ui/table";

type ParseStldRun = {
  id: number;
  reference_date: string;
  status: string;
  start_time: string;
  end_time?: string | null;
  command_text?: string | null;
  run_message?: string | null;
  created_at: string;
  updated_at: string;
};

const formatReferenceDate = (value: string) => {
  // YYYYMMDD -> YYYY-MM-DD
  if (!value || value.length !== 8) return value || "-";
  return `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`;
};

const formatDateTime = (value?: string | null) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString();
};

const getStatusColor = (status: string) => {
  const normalized = (status || "").toUpperCase();
  if (["SUCCESS", "SUCCEEDED", "COMPLETED", "DONE"].includes(normalized)) return "success";
  if (["FAILED", "FAIL", "ERROR"].includes(normalized)) return "error";
  if (["RUNNING", "IN_PROGRESS", "PROCESSING"].includes(normalized)) return "warning";
  if (["PENDING", "QUEUED", "SCHEDULED"].includes(normalized)) return "info";
  return "light";
};

const canDeleteRun = (status: string) => {
  const normalized = (status || "").toUpperCase();
  return ["SUCCESS", "SUCCEEDED", "COMPLETED", "DONE", "FAILED", "FAIL", "ERROR"].includes(
    normalized,
  );
};

const ReParseSTLD: React.FC = () => {
  const [rows, setRows] = useState<ParseStldRun[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [referenceDate, setReferenceDate] = useState<string>(""); // YYYYMMDD
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<ParseStldRun | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchRuns = useCallback(() => {
    setLoading(true);
    setError(null);

    api
      .get("/schedulers/parse_stld")
      .then((res) => {
        const payload = res?.data;
        const list = Array.isArray(payload) ? payload : payload?.data;
        setRows(Array.isArray(list) ? list : []);
      })
      .catch((err) => {
        const message =
          typeof err === "string" ? err : (err?.message ?? "Failed to load parse STLD runs");
        setError(message);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetchRuns();
  }, [fetchRuns]);

  const sortedRows = useMemo(() => {
    // Newest first (prefer created_at, fallback to id)
    return [...rows].sort((a, b) => {
      const aTime = new Date(a.created_at).getTime();
      const bTime = new Date(b.created_at).getTime();
      if (!Number.isNaN(aTime) && !Number.isNaN(bTime) && aTime !== bTime) return bTime - aTime;
      return (b.id ?? 0) - (a.id ?? 0);
    });
  }, [rows]);

  const canSubmit = Boolean(referenceDate);

  const openModal = () => {
    setReferenceDate("");
    setIsModalOpen(true);
  };

  const closeModal = () => {
    if (submitting) return;
    setIsModalOpen(false);
  };

  const submitParse = async () => {
    if (!referenceDate) return;

    setSubmitting(true);
    setError(null);

    try {
      // Backend might expect either a raw JSON string ("YYYYMMDD") or an object.
      try {
        await api.post("/schedulers/parse_stld", referenceDate);
      } catch {
        await api.post("/schedulers/parse_stld", { reference_date: referenceDate });
      }

      setIsModalOpen(false);
      setReferenceDate("");
      fetchRuns();
    } catch (err) {
      const message =
        typeof err === "string"
          ? err
          : ((err as { message?: string } | null | undefined)?.message ??
              "Failed to trigger parse STLD");
      setError(message);
    } finally {
      setSubmitting(false);
    }
  };

  const closeDeleteModal = () => {
    if (deleting) return;
    setDeleteTarget(null);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;

    setDeleting(true);
    setError(null);

    try {
      await api.delete(`/schedulers/parse_stld/${deleteTarget.id}`);
      setDeleteTarget(null);
      fetchRuns();
    } catch (err) {
      const message =
        typeof err === "string"
          ? err
          : ((err as { message?: string } | null | undefined)?.message ??
              "Failed to delete parse STLD run");
      setError(message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <PageMeta title="Re-Parse STLD" description="Trigger STLD parsing and view run history" />
      <PageBreadcrumb pageTitle="Re-Parse STLD" />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-gray-800 dark:text-white/90">Re-Parse STLD</h2>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            View parse history and trigger a new parse for a selected date.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={fetchRuns} disabled={loading || submitting}>
            Refresh
          </Button>
          <Button onClick={openModal} disabled={submitting}>
            Parse STLD
          </Button>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/40 dark:bg-red-900/20 dark:text-red-200">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-white/[0.05] dark:bg-white/[0.03]">
        <div className="max-w-full overflow-x-auto">
          <Table>
            <TableHeader className="border-b border-gray-100 dark:border-white/[0.05]">
              <TableRow>
                <TableCell
                  isHeader
                  className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400"
                >
                  ID
                </TableCell>
                <TableCell
                  isHeader
                  className="px-4 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400"
                >
                  Reference Date
                </TableCell>
                <TableCell
                  isHeader
                  className="px-4 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400"
                >
                  Status
                </TableCell>
                <TableCell
                  isHeader
                  className="px-4 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400"
                >
                  Start Time
                </TableCell>
                <TableCell
                  isHeader
                  className="px-4 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400"
                >
                  End Time
                </TableCell>
                <TableCell
                  isHeader
                  className="px-4 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400"
                >
                  Command
                </TableCell>
                <TableCell
                  isHeader
                  className="px-4 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400"
                >
                  Message
                </TableCell>
                <TableCell
                  isHeader
                  className="px-4 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400"
                >
                  Created
                </TableCell>
                <TableCell
                  isHeader
                  className="px-4 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400"
                >
                  Actions
                </TableCell>
              </TableRow>
            </TableHeader>

            <TableBody className="divide-y divide-gray-100 dark:divide-white/[0.05]">
              {loading ? (
                <TableRow>
                  <TableCell
                    className="px-5 py-4 text-gray-500 text-start text-theme-sm dark:text-gray-400"
                    colSpan={9}
                  >
                    Loading...
                  </TableCell>
                </TableRow>
              ) : sortedRows.length === 0 ? (
                <TableRow>
                  <TableCell
                    className="px-5 py-4 text-gray-500 text-start text-theme-sm dark:text-gray-400"
                    colSpan={9}
                  >
                    No runs found.
                  </TableCell>
                </TableRow>
              ) : (
                sortedRows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="px-5 py-4 text-gray-800 text-start text-theme-sm dark:text-white/90">
                      {row.id}
                    </TableCell>
                    <TableCell className="px-4 py-3 text-gray-700 text-start text-theme-sm dark:text-gray-300">
                      {formatReferenceDate(row.reference_date)}
                    </TableCell>
                    <TableCell className="px-4 py-3 text-start">
                      <Badge size="sm" color={getStatusColor(row.status)}>
                        {row.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="px-4 py-3 text-gray-500 text-start text-theme-sm dark:text-gray-400">
                      {formatDateTime(row.start_time)}
                    </TableCell>
                    <TableCell className="px-4 py-3 text-gray-500 text-start text-theme-sm dark:text-gray-400">
                      {formatDateTime(row.end_time)}
                    </TableCell>
                    <TableCell
                      className="px-4 py-3 text-gray-500 text-start text-theme-sm dark:text-gray-400 max-w-[260px] truncate"
                      title={row.command_text || ""}
                    >
                      {row.command_text || "-"}
                    </TableCell>
                    <TableCell
                      className="px-4 py-3 text-gray-500 text-start text-theme-sm dark:text-gray-400 max-w-[320px] truncate"
                      title={row.run_message || ""}
                    >
                      {row.run_message || "-"}
                    </TableCell>
                    <TableCell className="px-4 py-3 text-gray-500 text-start text-theme-sm dark:text-gray-400">
                      {formatDateTime(row.created_at)}
                    </TableCell>
                    <TableCell className="px-4 py-3 text-start">
                      {canDeleteRun(row.status) ? (
                        <button
                          type="button"
                          className="inline-flex items-center justify-center rounded-lg px-3 py-2 text-xs font-medium text-error-600 ring-1 ring-inset ring-error-200 transition hover:bg-error-50 dark:text-error-500 dark:ring-error-500/30 dark:hover:bg-error-500/10"
                          onClick={() => setDeleteTarget(row)}
                          disabled={deleting}
                          title="Delete run"
                        >
                          Delete
                        </button>
                      ) : (
                        <span className="text-xs text-gray-400">-</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-[100000] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-gray-900/40" onClick={closeModal} />

          <div className="relative z-10 w-full max-w-md rounded-2xl bg-white p-6 shadow-theme-lg dark:bg-gray-900">
            <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">Parse STLD</h3>
            <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
              Select a date to parse STLD. Future dates are disabled.
            </p>

            <div className="mt-4">
              <DatePicker
                id="parse-stld-reference-date"
                label="Reference date"
                placeholder="Select date"
                dateFormat="Ymd"
                displayFormat="d-m-Y"
                maxDate={new Date()}
                onChange={(_, dateStr) => {
                  setReferenceDate(dateStr || "");
                }}
              />
            </div>

            <div className="mt-6 flex items-center justify-end gap-3">
              <Button variant="outline" onClick={closeModal} disabled={submitting}>
                Cancel
              </Button>
              <Button onClick={submitParse} disabled={!canSubmit || submitting}>
                {submitting ? "Parsing..." : "Parse"}
              </Button>
            </div>
          </div>
        </div>
      )}

      <DeleteConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Delete run"
        message={
          deleteTarget
            ? `Delete parse run #${deleteTarget.id} (${deleteTarget.status})? This action cannot be undone.`
            : "Delete this run?"
        }
        confirmText="Delete"
        cancelText="Cancel"
        loading={deleting}
        onClose={closeDeleteModal}
        onConfirm={confirmDelete}
      />
    </>
  );
};

export default ReParseSTLD;
