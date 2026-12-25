import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  ChevronLeft,
  ChevronRight,
  Code2,
  Copy,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useClipboard } from '../../../core/hooks/useClipboard';
import type {
  ColumnInfo,
  GeneratedSqlEntry,
  SqlCellValue,
  TableInfo,
  TableRow,
} from '../types';
import { formatCellForDisplay } from '../utils/exporters';
import { ExportMenu } from './ExportMenu';

interface DataTableViewProps {
  name: string;
  columns: string[];
  columnMeta?: ColumnInfo[];
  rows: TableRow[];
  tableInfo?: TableInfo;
  editable?: boolean;
  executionTimeMs?: number;
  onUpdateCell?: (row: TableRow, colIndex: number, newValue: SqlCellValue) => void;
  onInsertRow?: (valuesByColumn: Record<string, SqlCellValue | undefined>) => void;
  onDeleteRow?: (row: TableRow) => void;
  mutationError?: string | null;
  onClearMutationError?: () => void;
  generatedSqlLog?: GeneratedSqlEntry[];
  onAppendSqlToEditor?: (sql: string) => void;
  onClearSqlLog?: () => void;
}

type SortDirection = 'asc' | 'desc';

interface SortState {
  colIndex: number;
  direction: SortDirection;
}

function parseInputValue(raw: string, isNull: boolean, colMeta?: ColumnInfo): SqlCellValue {
  if (isNull) return null;
  if (raw === '') return '';

  const typeUpper = (colMeta?.type || colMeta?.originalType || '').toUpperCase();
  const isNumericType =
    /INT|REAL|FLOA|DOUB|NUM|DEC/.test(typeUpper) && !/CHAR|TEXT|CLOB|DATE|TIME/.test(typeUpper);

  if (isNumericType && /^-?\d+(\.\d+)?$/.test(raw.trim())) {
    const num = Number(raw.trim());
    if (Number.isFinite(num)) return num;
  }
  return raw;
}

export function DataTableView({
  name,
  columns,
  columnMeta,
  rows,
  tableInfo,
  editable = false,
  executionTimeMs,
  onUpdateCell,
  onInsertRow,
  onDeleteRow,
  mutationError,
  onClearMutationError,
  generatedSqlLog = [],
  onAppendSqlToEditor,
  onClearSqlLog,
}: DataTableViewProps) {
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<SortState | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  // Inline cell editing
  const [editingCell, setEditingCell] = useState<{
    rowKey: string;
    row: TableRow;
    colIndex: number;
    draft: string;
    isNull: boolean;
  } | null>(null);

  // Inline add row
  const [addingRow, setAddingRow] = useState(false);
  const [newRowDraft, setNewRowDraft] = useState<Record<string, { value: string; isNull: boolean; touched: boolean }>>({});

  // Cell copy feedback
  const [copiedCellKey, setCopiedCellKey] = useState<string | null>(null);
  const [showSqlDrawer, setShowSqlDrawer] = useState(true);
  const { copy, copied: sqlLogCopied } = useClipboard();

  // Reset pagination & edit state when switching tables
  useEffect(() => {
    setPage(1);
    setSort(null);
    setSearch('');
    setEditingCell(null);
    setAddingRow(false);
    setNewRowDraft({});
  }, [name]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) =>
      row.values.some((cell) => {
        if (cell === null) return 'null'.includes(q);
        return formatCellForDisplay(cell).toLowerCase().includes(q);
      }),
    );
  }, [rows, search]);

  const sortedRows = useMemo(() => {
    if (!sort) return filteredRows;
    const { colIndex, direction } = sort;
    const factor = direction === 'asc' ? 1 : -1;

    return [...filteredRows].sort((a, b) => {
      const av = a.values[colIndex] ?? null;
      const bv = b.values[colIndex] ?? null;
      if (av === null && bv === null) return 0;
      if (av === null) return 1;
      if (bv === null) return -1;
      if (typeof av === 'number' && typeof bv === 'number') {
        return (av - bv) * factor;
      }
      return formatCellForDisplay(av).localeCompare(formatCellForDisplay(bv), undefined, {
        numeric: true,
        sensitivity: 'base',
      }) * factor;
    });
  }, [filteredRows, sort]);

  const totalPages = Math.max(1, Math.ceil(sortedRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedRows = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return sortedRows.slice(start, start + pageSize);
  }, [sortedRows, safePage, pageSize]);

  const handleToggleSort = (colIndex: number) => {
    setSort((prev) => {
      if (!prev || prev.colIndex !== colIndex) return { colIndex, direction: 'asc' };
      if (prev.direction === 'asc') return { colIndex, direction: 'desc' };
      return null;
    });
    setPage(1);
  };

  const handleStartEdit = (rowKey: string, row: TableRow, colIndex: number) => {
    if (!editable) return;
    onClearMutationError?.();
    const currentVal = row.values[colIndex] ?? null;
    setEditingCell({
      rowKey,
      row,
      colIndex,
      draft: currentVal === null ? '' : formatCellForDisplay(currentVal),
      isNull: currentVal === null,
    });
  };

  const handleCommitEdit = () => {
    if (!editingCell || !onUpdateCell) return;
    const parsed = parseInputValue(
      editingCell.draft,
      editingCell.isNull,
      columnMeta?.[editingCell.colIndex],
    );
    onUpdateCell(editingCell.row, editingCell.colIndex, parsed);
    setEditingCell(null);
  };

  const handleOpenAddRow = () => {
    onClearMutationError?.();
    const initial: Record<string, { value: string; isNull: boolean; touched: boolean }> = {};
    columns.forEach((col) => {
      initial[col] = { value: '', isNull: false, touched: false };
    });
    setNewRowDraft(initial);
    setAddingRow(true);
  };

  const handleSaveNewRow = () => {
    if (!onInsertRow) return;
    const valuesByCol: Record<string, SqlCellValue | undefined> = {};
    columns.forEach((colName, idx) => {
      const meta = columnMeta?.[idx];
      const entry = newRowDraft[colName];
      if (!entry) return;
      // Leave untouched auto-increment or default columns undefined so SQLite fills them automatically
      if (!entry.touched && !entry.isNull && entry.value === '' && (meta?.autoIncrement || meta?.defaultValue !== null)) {
        valuesByCol[colName] = undefined;
        return;
      }
      if (!entry.touched && !entry.isNull && entry.value === '' && !meta?.notNull) {
        valuesByCol[colName] = null;
        return;
      }
      valuesByCol[colName] = parseInputValue(entry.value, entry.isNull, meta);
    });
    onInsertRow(valuesByCol);
    setAddingRow(false);
    setNewRowDraft({});
  };

  const handleCopyCell = async (cellKey: string, val: SqlCellValue) => {
    await copy(val === null ? 'NULL' : formatCellForDisplay(val));
    setCopiedCellKey(cellKey);
    setTimeout(() => setCopiedCellKey(null), 1200);
  };

  const exportRows = useMemo(() => sortedRows.map((r) => r.values), [sortedRows]);
  const combinedGeneratedSql = useMemo(
    () => generatedSqlLog.map((e) => e.sql).join('\n'),
    [generatedSqlLog],
  );

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/60 px-3 py-2 dark:border-slate-800 dark:bg-slate-900/60">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Filter rows..."
              className="w-40 rounded-md border border-slate-200 bg-white py-1 pl-7 pr-6 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none sm:w-52 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            {sortedRows.length.toLocaleString()}
            {sortedRows.length !== rows.length ? ` / ${rows.length.toLocaleString()}` : ''}{' '}
            row{rows.length === 1 ? '' : 's'}
            {typeof executionTimeMs === 'number' ? ` · ${executionTimeMs} ms` : ''}
          </span>
          {tableInfo?.autoCreated && (
            <span
              className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
              title="Table was automatically created from INSERT statement (no CREATE TABLE found)"
            >
              Auto-created
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {editable && (
            <button
              type="button"
              onClick={addingRow ? () => setAddingRow(false) : handleOpenAddRow}
              className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700 transition hover:bg-emerald-100 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-950"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Row</span>
            </button>
          )}

          <ExportMenu
            mode="data"
            name={name}
            columns={columns}
            rows={exportRows}
            tableInfo={tableInfo}
          />
        </div>
      </div>

      {/* Inline mutation error */}
      {mutationError && (
        <div className="flex items-center justify-between gap-2 border-b border-rose-200 bg-rose-50 px-3 py-1.5 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300">
          <span className="inline-flex items-center gap-1.5">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            {mutationError}
          </span>
          <button
            type="button"
            onClick={onClearMutationError}
            className="rounded p-0.5 hover:bg-rose-100 dark:hover:bg-rose-900"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Table body */}
      <div className="min-h-0 flex-1 overflow-auto">
        {columns.length === 0 ? (
          <div className="flex h-full items-center justify-center p-6 text-xs text-slate-400">
            No columns returned.
          </div>
        ) : (
          <table className="w-full border-collapse text-left text-xs">
            <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] font-semibold text-slate-600 shadow-[0_1px_0_0_rgba(148,163,184,0.25)] dark:bg-slate-900 dark:text-slate-300">
              <tr>
                <th className="w-10 border-r border-slate-200/80 px-2 py-2 text-center font-mono text-[10px] text-slate-400 dark:border-slate-800">
                  #
                </th>
                {columns.map((col, idx) => {
                  const isSorted = sort?.colIndex === idx;
                  const meta = columnMeta?.[idx];
                  const hideColumnName = Boolean(tableInfo?.inferredColumns);
                  return (
                    <th
                      key={`${col}-${idx}`}
                      className="border-r border-slate-200/80 px-2.5 py-2 whitespace-nowrap dark:border-slate-800"
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleSort(idx)}
                        className="group inline-flex min-h-[16px] w-full items-center gap-1 hover:text-blue-600 dark:hover:text-blue-400"
                        title={
                          hideColumnName
                            ? `Column ${idx + 1} — Click to sort`
                            : meta
                              ? `${col} (${meta.originalType || meta.type || 'ANY'}) — Click to sort`
                              : `Click to sort by ${col}`
                        }
                      >
                        {!hideColumnName && <span className="font-mono">{col}</span>}
                        {meta?.primaryKey ? (
                          <span className="rounded bg-amber-100 px-1 text-[9px] font-bold text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                            PK
                          </span>
                        ) : null}
                        {isSorted ? (
                          sort.direction === 'asc' ? (
                            <ArrowUp className="h-3 w-3 text-blue-600 dark:text-blue-400" />
                          ) : (
                            <ArrowDown className="h-3 w-3 text-blue-600 dark:text-blue-400" />
                          )
                        ) : (
                          <ArrowUpDown
                            className={`h-3 w-3 transition group-hover:opacity-60 ${
                              hideColumnName ? 'opacity-25' : 'opacity-0'
                            }`}
                          />
                        )}
                      </button>
                    </th>
                  );
                })}
                {editable && (
                  <th className="w-14 px-2 py-2 text-center text-[10px] uppercase text-slate-400">
                    Act
                  </th>
                )}
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {/* Inline Add Row form */}
              {editable && addingRow && (
                <tr className="bg-emerald-50/70 dark:bg-emerald-950/30">
                  <td className="border-r border-slate-200/70 px-2 py-1.5 text-center font-mono text-[10px] font-semibold text-emerald-600 dark:border-slate-800 dark:text-emerald-400">
                    NEW
                  </td>
                  {columns.map((colName, idx) => {
                    const meta = columnMeta?.[idx];
                    const draft = newRowDraft[colName] ?? { value: '', isNull: false, touched: false };
                    const placeholder = meta?.autoIncrement
                      ? 'auto'
                      : meta?.defaultValue !== null && meta?.defaultValue !== undefined
                        ? `default: ${meta.defaultValue}`
                        : meta?.notNull
                          ? 'required'
                          : 'NULL';

                    return (
                      <td
                        key={colName}
                        className="border-r border-slate-200/70 px-1.5 py-1 dark:border-slate-800"
                      >
                        <div className="flex items-center gap-1">
                          <input
                            type="text"
                            value={draft.isNull ? '' : draft.value}
                            disabled={draft.isNull}
                            placeholder={draft.isNull ? 'NULL' : placeholder}
                            onChange={(e) =>
                              setNewRowDraft((prev) => ({
                                ...prev,
                                [colName]: {
                                  value: e.target.value,
                                  isNull: false,
                                  touched: true,
                                },
                              }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSaveNewRow();
                              if (e.key === 'Escape') setAddingRow(false);
                            }}
                            className="w-full min-w-[72px] rounded border border-emerald-300 bg-white px-1.5 py-0.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none disabled:bg-slate-100 dark:border-emerald-800 dark:bg-slate-950 dark:text-slate-100 dark:disabled:bg-slate-900"
                          />
                          {!meta?.notNull && (
                            <button
                              type="button"
                              onClick={() =>
                                setNewRowDraft((prev) => ({
                                  ...prev,
                                  [colName]: {
                                    value: '',
                                    isNull: !draft.isNull,
                                    touched: true,
                                  },
                                }))
                              }
                              className={`rounded px-1 py-0.5 text-[9px] font-semibold ${
                                draft.isNull
                                  ? 'bg-amber-200 text-amber-900 dark:bg-amber-900 dark:text-amber-200'
                                  : 'bg-slate-200/70 text-slate-500 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-400'
                              }`}
                              title="Toggle NULL"
                            >
                              NULL
                            </button>
                          )}
                        </div>
                      </td>
                    );
                  })}
                  <td className="px-1.5 py-1 text-center">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={handleSaveNewRow}
                        className="rounded bg-emerald-600 p-1 text-white hover:bg-emerald-700"
                        title="Save new row (Enter)"
                      >
                        <Check className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setAddingRow(false)}
                        className="rounded bg-slate-200 p-1 text-slate-600 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-300"
                        title="Cancel (Esc)"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  </td>
                </tr>
              )}

              {pagedRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={columns.length + (editable ? 2 : 1)}
                    className="px-4 py-8 text-center text-xs text-slate-400"
                  >
                    {rows.length === 0
                      ? 'Table has 0 rows. Insert data via SQL or click "Add Row".'
                      : 'No rows match the current filter.'}
                  </td>
                </tr>
              ) : (
                pagedRows.map((row, rowIdx) => {
                  const absoluteIdx = (safePage - 1) * pageSize + rowIdx;
                  const rowKey = row.rowid !== null ? `r-${row.rowid}` : `i-${absoluteIdx}`;

                  return (
                    <tr
                      key={rowKey}
                      className="group bg-white transition hover:bg-blue-50/40 dark:bg-slate-950/30 dark:hover:bg-slate-900/70"
                    >
                      <td className="border-r border-slate-100 px-2 py-1.5 text-center font-mono text-[10px] text-slate-400 dark:border-slate-800/80">
                        {absoluteIdx + 1}
                      </td>

                      {columns.map((_, colIdx) => {
                        const cellVal = row.values[colIdx] ?? null;
                        const cellKey = `${rowKey}-c-${colIdx}`;
                        const isEditing =
                          editingCell?.rowKey === rowKey && editingCell.colIndex === colIdx;

                        if (isEditing) {
                          return (
                            <td
                              key={cellKey}
                              className="border-r border-slate-100 bg-blue-50/70 px-1.5 py-1 dark:border-slate-800/80 dark:bg-blue-950/30"
                            >
                              <div className="flex items-center gap-1">
                                <input
                                  type="text"
                                  autoFocus
                                  value={editingCell.isNull ? '' : editingCell.draft}
                                  disabled={editingCell.isNull}
                                  placeholder={editingCell.isNull ? 'NULL' : ''}
                                  onChange={(e) =>
                                    setEditingCell((prev) =>
                                      prev ? { ...prev, draft: e.target.value, isNull: false } : null,
                                    )
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') handleCommitEdit();
                                    if (e.key === 'Escape') setEditingCell(null);
                                  }}
                                  className="w-full min-w-[80px] rounded border border-blue-400 bg-white px-1.5 py-0.5 font-mono text-xs text-slate-900 focus:outline-none disabled:bg-slate-100 dark:border-blue-600 dark:bg-slate-950 dark:text-slate-100 dark:disabled:bg-slate-900"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditingCell((prev) =>
                                      prev ? { ...prev, isNull: !prev.isNull } : null,
                                    )
                                  }
                                  className={`rounded px-1 py-0.5 text-[9px] font-semibold ${
                                    editingCell.isNull
                                      ? 'bg-amber-200 text-amber-900 dark:bg-amber-900 dark:text-amber-200'
                                      : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                                  }`}
                                  title="Set NULL"
                                >
                                  NULL
                                </button>
                                <button
                                  type="button"
                                  onClick={handleCommitEdit}
                                  className="rounded bg-blue-600 p-0.5 text-white hover:bg-blue-700"
                                  title="Save (Enter)"
                                >
                                  <Check className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingCell(null)}
                                  className="rounded bg-slate-200 p-0.5 text-slate-600 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-300"
                                  title="Cancel (Esc)"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </div>
                            </td>
                          );
                        }

                        return (
                          <td
                            key={cellKey}
                            onDoubleClick={() => handleStartEdit(rowKey, row, colIdx)}
                            className="group/cell relative max-w-[320px] border-r border-slate-100 px-2.5 py-1.5 font-mono text-slate-800 dark:border-slate-800/80 dark:text-slate-200"
                            title={
                              editable
                                ? 'Double-click to edit cell'
                                : cellVal === null
                                  ? 'NULL'
                                  : formatCellForDisplay(cellVal)
                            }
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate">
                                {cellVal === null ? (
                                  <span className="rounded bg-slate-100 px-1 py-0.5 text-[10px] italic text-slate-400 dark:bg-slate-800 dark:text-slate-500">
                                    NULL
                                  </span>
                                ) : typeof cellVal === 'number' ? (
                                  <span className="text-blue-700 dark:text-blue-400">{cellVal}</span>
                                ) : (
                                  formatCellForDisplay(cellVal)
                                )}
                              </span>

                              <span className="inline-flex shrink-0 items-center gap-0.5 opacity-0 transition group-hover/cell:opacity-100">
                                <button
                                  type="button"
                                  onClick={() => handleCopyCell(cellKey, cellVal)}
                                  className="rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                                  title="Copy cell value"
                                >
                                  {copiedCellKey === cellKey ? (
                                    <Check className="h-3 w-3 text-emerald-500" />
                                  ) : (
                                    <Copy className="h-3 w-3" />
                                  )}
                                </button>
                                {editable && (
                                  <button
                                    type="button"
                                    onClick={() => handleStartEdit(rowKey, row, colIdx)}
                                    className="rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-blue-600 dark:hover:bg-slate-700 dark:hover:text-blue-400"
                                    title="Edit cell"
                                  >
                                    <Pencil className="h-3 w-3" />
                                  </button>
                                )}
                              </span>
                            </div>
                          </td>
                        );
                      })}

                      {editable && (
                        <td className="px-2 py-1.5 text-center">
                          <button
                            type="button"
                            onClick={() => onDeleteRow?.(row)}
                            className="rounded p-1 text-slate-400 opacity-60 transition hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
                            title="Delete row"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* Generated SQL from Inline Edits */}
      {generatedSqlLog.length > 0 && (
        <div className="border-t border-indigo-200 bg-indigo-50/60 dark:border-indigo-900/60 dark:bg-indigo-950/30">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5">
            <button
              type="button"
              onClick={() => setShowSqlDrawer((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-800 dark:text-indigo-300"
            >
              <Code2 className="h-3.5 w-3.5" />
              <span>
                Generated SQL ({generatedSqlLog.length} change
                {generatedSqlLog.length > 1 ? 's' : ''})
              </span>
            </button>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => copy(combinedGeneratedSql)}
                className="inline-flex items-center gap-1 rounded border border-indigo-200 bg-white px-2 py-0.5 text-[11px] font-medium text-indigo-700 hover:bg-indigo-50 dark:border-indigo-800 dark:bg-slate-900 dark:text-indigo-300"
              >
                {sqlLogCopied ? (
                  <Check className="h-3 w-3 text-emerald-500" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                <span>{sqlLogCopied ? 'Copied' : 'Copy SQL'}</span>
              </button>
              {onAppendSqlToEditor && (
                <button
                  type="button"
                  onClick={() => onAppendSqlToEditor(combinedGeneratedSql)}
                  className="inline-flex items-center gap-1 rounded bg-indigo-600 px-2 py-0.5 text-[11px] font-medium text-white hover:bg-indigo-700"
                >
                  Append to Editor
                </button>
              )}
              {onClearSqlLog && (
                <button
                  type="button"
                  onClick={onClearSqlLog}
                  className="rounded p-0.5 text-indigo-500 hover:bg-indigo-100 dark:hover:bg-indigo-900/50"
                  title="Clear generated SQL log"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
          {showSqlDrawer && (
            <pre className="max-h-28 overflow-auto border-t border-indigo-200/70 bg-white/80 px-3 py-1.5 font-mono text-[11px] text-slate-800 dark:border-indigo-900/50 dark:bg-slate-950/70 dark:text-slate-200">
              {combinedGeneratedSql}
            </pre>
          )}
        </div>
      )}

      {/* Pagination Footer */}
      {sortedRows.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] text-slate-600 dark:border-slate-800 dark:bg-slate-900/90 dark:text-slate-400">
          <div className="flex items-center gap-2">
            <span>Rows per page:</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[11px] text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
            {editable && (
              <span className="hidden text-slate-400 md:inline">
                · Double-click any cell to edit inline
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span>
              {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, sortedRows.length)} of{' '}
              {sortedRows.length}
            </span>
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded border border-slate-200 bg-white p-1 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700"
                title="Previous page"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded border border-slate-200 bg-white p-1 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700"
                title="Next page"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
