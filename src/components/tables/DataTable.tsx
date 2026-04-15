"use client";

import {
  ColumnDef,
  SortingState,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { ChevronDownIcon, ChevronUpIcon } from "../../icons";

import { useEffect, useMemo, useState } from "react";

interface DataTableProps<T> {
  columns: ColumnDef<T>[];
  data: T[];
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  currentPage?: number;
  pageSize?: number;
  totalRecords?: number;
  onPageChange?: (page: number) => void;
}

export default function DataTable<T>({
  columns,
  data,
  searchValue,
  onSearchChange,
  currentPage,
  pageSize,
  totalRecords,
  onPageChange,
}: DataTableProps<T>) {

  const [sorting, setSorting] = useState<SortingState>([]);
  const [globalFilter, setGlobalFilter] = useState("");
  const [jumpPageInput, setJumpPageInput] = useState("1");

  const isServerPaginationEnabled =
    typeof onPageChange === "function" &&
    typeof currentPage === "number" &&
    typeof pageSize === "number" &&
    typeof totalRecords === "number";

  const isServerSearchEnabled =
    typeof onSearchChange === "function" &&
    typeof searchValue === "string";

  const table = useReactTable({
    data,
    columns,
    state: {
      sorting,
      ...(isServerSearchEnabled ? {} : { globalFilter }),
    },
    onSortingChange: setSorting,
    ...(isServerSearchEnabled ? {} : { onGlobalFilterChange: setGlobalFilter }),
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    ...(isServerSearchEnabled ? {} : { getFilteredRowModel: getFilteredRowModel() }),
    ...(isServerPaginationEnabled ? {} : { getPaginationRowModel: getPaginationRowModel() }),
  });

  const totalPages = isServerPaginationEnabled
    ? Math.max(1, Math.ceil((totalRecords ?? 0) / (pageSize ?? 1)))
    : table.getPageCount();

  const pageNumber = isServerPaginationEnabled
    ? currentPage ?? 1
    : table.getState().pagination.pageIndex + 1;

  const canGoPrevious = isServerPaginationEnabled
    ? (currentPage ?? 1) > 1
    : table.getCanPreviousPage();

  const canGoNext = isServerPaginationEnabled
    ? (currentPage ?? 1) < totalPages
    : table.getCanNextPage();

  const clampPage = (page: number) => Math.min(totalPages, Math.max(1, page));

  const goToPage = (nextPage: number) => {
    const safePage = clampPage(nextPage);

    if (isServerPaginationEnabled) {
      if (safePage !== (currentPage ?? 1)) {
        onPageChange?.(safePage);
      }
      return;
    }

    table.setPageIndex(safePage - 1);
  };

  const pageTokens = useMemo<Array<{ type: "page"; page: number } | { type: "ellipsis"; key: string }>>(() => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, index) => ({
        type: "page",
        page: index + 1,
      }));
    }

    const pageSet = new Set<number>([
      1,
      2,
      totalPages - 1,
      totalPages,
      pageNumber - 1,
      pageNumber,
      pageNumber + 1,
    ]);

    const sortedPages = Array.from(pageSet)
      .filter((page) => page >= 1 && page <= totalPages)
      .sort((a, b) => a - b);

    const tokens: Array<{ type: "page"; page: number } | { type: "ellipsis"; key: string }> = [];

    sortedPages.forEach((page, index) => {
      const previous = sortedPages[index - 1];

      if (typeof previous === "number") {
        const gap = page - previous;
        if (gap === 2) {
          tokens.push({ type: "page", page: previous + 1 });
        } else if (gap > 2) {
          tokens.push({ type: "ellipsis", key: `ellipsis-${previous}-${page}` });
        }
      }

      tokens.push({ type: "page", page });
    });

    return tokens;
  }, [pageNumber, totalPages]);

  useEffect(() => {
    setJumpPageInput(String(pageNumber));
  }, [pageNumber]);

  return (
    <div className="w-full">

      {/* Search */}
      <div className="flex justify-between mb-4">
        <input
          placeholder="Search..."
          value={isServerSearchEnabled ? searchValue : globalFilter}
          onChange={(e) => {
            const value = e.target.value;
            if (isServerSearchEnabled) {
              onSearchChange(value);
              return;
            }
            setGlobalFilter(value);
          }}
          className="h-11 rounded-lg border border-gray-300 bg-transparent px-3 py-2 text-sm text-gray-800 placeholder:text-gray-400 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 dark:placeholder:text-white/30 dark:focus:border-brand-800"
        />
      </div>

      <div className="rounded-xl border border-gray-200 dark:border-gray-800">
      {/* Table */}
        <table className="w-full overflow-hidden rounded-xl">
          <thead className="bg-gray-100 dark:bg-gray-800/60">
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header, index) => {
                  const isLastColumn = index === headerGroup.headers.length - 1;
                  const headerTitle = header.column.columnDef.header;
                  const isTextHeader = typeof headerTitle === "string";
                  const canSort = header.column.getCanSort();
                  const isLastActionsColumn =
                    isLastColumn &&
                    isTextHeader &&
                    headerTitle.toLowerCase() === "actions";
                  const sortState = header.column.getIsSorted();
                  const showSortIcon = isTextHeader && !isLastActionsColumn && canSort;

                  return (
                    <th
                      key={header.id}
                      className={`${canSort ? "cursor-pointer" : "cursor-default"} border-b border-r border-gray-200 p-3 text-gray-700 dark:border-gray-700 dark:text-gray-300 last:border-r-0 ${
                        isLastActionsColumn ? "text-center" : "text-left"
                      }`}
                      onClick={canSort ? header.column.getToggleSortingHandler() : undefined}
                    >
                      <div className={`inline-flex items-center gap-1.5 ${isLastActionsColumn ? "justify-center" : ""}`}>
                        {flexRender(
                          header.column.columnDef.header,
                          header.getContext()
                        )}

                        {showSortIcon ? (
                          <span className="inline-flex flex-col leading-none">
                            <ChevronUpIcon
                              className={`h-3 w-3 ${sortState === "asc" ? "text-brand-600 dark:text-brand-400" : "text-gray-400 dark:text-gray-500"}`}
                            />
                            <ChevronDownIcon
                              className={`-mt-0.5 h-3 w-3 ${sortState === "desc" ? "text-brand-600 dark:text-brand-400" : "text-gray-400 dark:text-gray-500"}`}
                            />
                          </span>
                        ) : null}
                      </div>
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>

          <tbody>
            {table.getRowModel().rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="p-6 text-center text-gray-500 dark:text-gray-400">
                  No record exists
                </td>
              </tr>
            ) : (
              table.getRowModel().rows.map((row) => (
                <tr key={row.id} className="border-b border-gray-200 dark:border-gray-800 last:border-b-0">
                  {row.getVisibleCells().map((cell, index) => {
                    const visibleCells = row.getVisibleCells();
                    const isLastColumn = index === visibleCells.length - 1;
                    const headerTitle = cell.column.columnDef.header;
                    const isLastActionsColumn =
                      isLastColumn &&
                      typeof headerTitle === "string" &&
                      headerTitle.toLowerCase() === "actions";

                    return (
                      <td
                        key={cell.id}
                        className={`border-r border-gray-200 p-3 text-gray-700 dark:border-gray-800 dark:text-gray-300 last:border-r-0 ${
                          isLastActionsColumn ? "text-center" : ""
                        }`}
                      >
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext()
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>    
      {/* Pagination */}
      <div className="flex items-center justify-between mt-4">

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              goToPage(pageNumber - 1);
            }}
            disabled={!canGoPrevious}
            className="rounded-lg border border-gray-300 px-3 py-1 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
          >
            Previous
          </button>

          {pageTokens.map((token) => {
            if (token.type === "ellipsis") {
              return (
                <span key={token.key} className="px-2 text-sm text-gray-500 dark:text-gray-400">
                  ...
                </span>
              );
            }

            const isActive = token.page === pageNumber;
            return (
              <button
                key={`page-${token.page}`}
                onClick={() => goToPage(token.page)}
                className={`rounded-lg border px-3 py-1 text-sm ${
                  isActive
                    ? "border-brand-500 bg-brand-50 text-brand-700 dark:border-brand-400 dark:bg-brand-500/10 dark:text-brand-300"
                    : "border-gray-300 text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
                }`}
              >
                {token.page}
              </button>
            );
          })}

          <button
            onClick={() => {
              goToPage(pageNumber + 1);
            }}
            disabled={!canGoNext}
            className="rounded-lg border border-gray-300 px-3 py-1 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
          >
            Next
          </button>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-gray-700 dark:text-gray-300">
            Page{" "}
            <strong>
              {pageNumber} of {totalPages}
            </strong>
          </span>

          <form
            className="flex items-center gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              const parsed = Number(jumpPageInput);
              if (!Number.isFinite(parsed)) {
                setJumpPageInput(String(pageNumber));
                return;
              }

              goToPage(parsed);
            }}
          >
            <input
              type="number"
              min={1}
              max={totalPages}
              value={jumpPageInput}
              onChange={(event) => setJumpPageInput(event.target.value)}
              className="h-9 w-20 rounded-lg border border-gray-300 bg-transparent px-2 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
            />
            <button
              type="submit"
              className="rounded-lg border border-gray-300 px-3 py-1 text-sm text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
            >
              Go
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}