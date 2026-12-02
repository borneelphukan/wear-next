import * as React from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

import { cn } from "../utils";
import { Button } from "./button";
import { Checkbox } from "./checkbox";
import { Icon } from "./icon";
import { SearchBar } from "./searchbar";
import { TableSkeleton } from "./skeleton";

export type RowType = unknown[];

export type TableData = {
  columns: string[];
  rows: RowType[];
};

export type CustomBulkAction = {
  label: string;
  onClick: (selectedRows: RowType[]) => void;
  className?: string;
};

export type TableProps = {
  onRowClick?: (row: RowType) => void;
  data: TableData;
  filteredRows?: RowType[];
  currentPage?: number;
  setCurrentPage?: (page: number) => void;
  itemsPerPage?: number;
  setItemsPerPage?: (n: number) => void;
  paginationItems?: string[];
  searchQuery?: string;
  setSearchQuery?: (q: string) => void;
  totalRecordCount?: number;
  view?: string;
  exportEnabled?: boolean;
  loading?: boolean;
  hideChecks?: boolean;
  download?: boolean;
  onDeleteRows?: (selectedRows: RowType[]) => Promise<void> | void;
  onAction?: (row: RowType, action: string) => void;
  customBulkActions?: CustomBulkAction[];
};

export function Table({
  onRowClick,
  data,
  filteredRows,
  currentPage = 1,
  setCurrentPage,
  itemsPerPage = 10,
  setItemsPerPage,
  paginationItems = [
    "10 per page",
    "25 per page",
    "50 per page",
    "100 per page",
  ],
  searchQuery = "",
  setSearchQuery,
  totalRecordCount,
  view = "Export",
  loading = false,
  hideChecks = false,
  download = true,
  onDeleteRows,
  onAction,
  customBulkActions = [],
}: TableProps) {
  const [sortOrder, setSortOrder] = React.useState<"asc" | "desc">("asc");
  const [sortColumn, setSortColumn] = React.useState<number | null>(null);
  const [selectedRows, setSelectedRows] = React.useState<boolean[]>([]);

  const effectiveRows = filteredRows ?? data.rows;

  const paginatedRows = React.useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return effectiveRows.slice(start, start + itemsPerPage);
  }, [currentPage, effectiveRows, itemsPerPage]);

  React.useEffect(() => {
    setSelectedRows(new Array(paginatedRows.length).fill(false));
  }, [paginatedRows.length]);

  const sortedRows = React.useMemo(() => {
    const rows = [...paginatedRows];
    if (sortColumn === null) return rows;
    rows.sort((a: any, b: any) => {
      const valueA = a[sortColumn];
      const valueB = b[sortColumn];
      if (typeof valueA === "string" && typeof valueB === "string") {
        return sortOrder === "asc"
          ? valueA.localeCompare(valueB)
          : valueB.localeCompare(valueA);
      }
      if (typeof valueA === "number" && typeof valueB === "number") {
        return sortOrder === "asc" ? valueA - valueB : valueB - valueA;
      }
      return 0;
    });
    return rows;
  }, [paginatedRows, sortColumn, sortOrder]);

  const selectedData = sortedRows.filter((_, index) => selectedRows[index]);
  const selectedCount = selectedData.length;
  const selectAll = sortedRows.length > 0 && selectedRows.every(Boolean);
  const total = totalRecordCount ?? effectiveRows.length;
  const pageCount = Math.max(1, Math.ceil(total / itemsPerPage));

  const toggleSort = (columnIndex: number) => {
    if (sortColumn === columnIndex) {
      setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortColumn(columnIndex);
      setSortOrder("asc");
    }
    setCurrentPage?.(1);
  };

  const toggleSelectAll = (checked: boolean) => {
    setSelectedRows(new Array(sortedRows.length).fill(checked));
  };

  const toggleRow = (rowIndex: number, checked: boolean) => {
    setSelectedRows((prev) => {
      const next = [...prev];
      next[rowIndex] = checked;
      return next;
    });
  };

  const handlePerPage = () => {
    const currentIndex = paginationItems.findIndex((item) =>
      item.startsWith(String(itemsPerPage)),
    );
    const next = paginationItems[(currentIndex + 1) % paginationItems.length];
    const value = Number(next.split(" ")[0]) || 10;
    setItemsPerPage?.(value);
    setCurrentPage?.(1);
  };

  if (loading) {
    return (
      <View className="rounded-xl bg-white p-4 shadow-sm dark:bg-gray-800">
        <TableSkeleton columns={data.columns} hideChecks={hideChecks} />
      </View>
    );
  }

  return (
    <View className="rounded-xl bg-white shadow-sm dark:bg-gray-800">
      <View className="flex-col gap-4 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
        <View className="w-full flex-1">
          {setSearchQuery ? (
            <SearchBar
              mode="table"
              placeholder="Search"
              value={searchQuery}
              onChange={setSearchQuery}
            />
          ) : null}
        </View>

        <View className="flex-row items-center gap-2">
          {download && (
            <Button
              variant="outline"
              size="sm"
              label={view ? `Export ${view}` : "Export"}
              icon={{ left: <Icon type="download" size="sm" /> }}
              onPress={() => onAction?.(effectiveRows, "export")}
            />
          )}
          {onDeleteRows && selectedCount > 0 && (
            <Button
              variant="destructive"
              size="sm"
              label={`Delete (${selectedCount})`}
              onPress={() => onDeleteRows(selectedData)}
            />
          )}
        </View>
      </View>

      {selectedCount > 0 && customBulkActions.length > 0 && (
        <View className="flex-row flex-wrap gap-2 px-4 pb-2">
          {customBulkActions.map((action) => (
            <Button
              key={action.label}
              variant="secondary"
              size="sm"
              label={action.label}
              className={action.className}
              onPress={() => action.onClick(selectedData)}
            />
          ))}
        </View>
      )}

      <ScrollView horizontal showsHorizontalScrollIndicator>
        <View className="min-w-full">
          <View className="flex-row border-b border-gray-200 bg-gray-50 px-4 py-3 dark:border-gray-700 dark:bg-gray-900/40">
            {!hideChecks && (
              <View className="w-10 justify-center">
                <Checkbox
                  checked={selectAll}
                  onCheckedChange={toggleSelectAll}
                />
              </View>
            )}
            {data.columns
              .filter((column) => column !== "#")
              .map((column, columnIndex) => {
                const originalIndex = data.columns.indexOf(column);
                const active = sortColumn === originalIndex;
                return (
                  <Pressable
                    key={`${column}-${columnIndex}`}
                    onPress={() => toggleSort(originalIndex)}
                    className="min-w-[120px] flex-1 flex-row items-center gap-1 pr-4"
                  >
                    <Text className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                      {column}
                    </Text>
                    {active && (
                      <Icon
                        type={
                          sortOrder === "asc"
                            ? "arrow-upward"
                            : "arrow-downward"
                        }
                        size="xs"
                      />
                    )}
                  </Pressable>
                );
              })}
          </View>

          {sortedRows.length === 0 ? (
            <View className="items-center justify-center px-6 py-16">
              <Text className="text-sm text-gray-500 dark:text-gray-400">
                No records found.
              </Text>
            </View>
          ) : (
            sortedRows.map((row, rowIndex) => (
              <Pressable
                key={`row-${rowIndex}`}
                onPress={() => onRowClick?.(row)}
                className="flex-row items-center border-b border-gray-100 px-4 py-3 active:bg-gray-50 dark:border-gray-700 dark:active:bg-gray-900/30"
              >
                {!hideChecks && (
                  <View className="w-10 justify-center">
                    <Checkbox
                      checked={!!selectedRows[rowIndex]}
                      onCheckedChange={(checked) =>
                        toggleRow(rowIndex, checked)
                      }
                    />
                  </View>
                )}
                {(row as any[])
                  .filter((_, index) => data.columns[index] !== "#")
                  .map((cell, cellIndex) => (
                    <View
                      key={`cell-${rowIndex}-${cellIndex}`}
                      className="min-w-[120px] flex-1 pr-4"
                    >
                      {React.isValidElement(cell) ? (
                        cell
                      ) : (
                        <Text
                          numberOfLines={2}
                          className="text-sm text-dark dark:text-light"
                        >
                          {cell === null || cell === undefined
                            ? ""
                            : String(cell)}
                        </Text>
                      )}
                    </View>
                  ))}
              </Pressable>
            ))
          )}
        </View>
      </ScrollView>

      <View className="flex-row items-center justify-between gap-3 px-4 py-4">
        <Text className="text-sm text-gray-500 dark:text-gray-400">
          {total} records
        </Text>
        <View className="flex-row items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            label={
              paginationItems.find((item) =>
                item.startsWith(String(itemsPerPage)),
              ) ?? `${itemsPerPage} per page`
            }
            onPress={handlePerPage}
          />
          <Button
            variant="outline"
            size="icon"
            disabled={currentPage <= 1}
            icon={{ left: <Icon type="chevron-left" size="sm" /> }}
            onPress={() => setCurrentPage?.(Math.max(1, currentPage - 1))}
          />
          <Text className="min-w-12 text-center text-sm text-dark dark:text-light">
            {currentPage} / {pageCount}
          </Text>
          <Button
            variant="outline"
            size="icon"
            disabled={currentPage >= pageCount}
            icon={{ left: <Icon type="chevron-right" size="sm" /> }}
            onPress={() =>
              setCurrentPage?.(Math.min(pageCount, currentPage + 1))
            }
          />
        </View>
      </View>
    </View>
  );
}
