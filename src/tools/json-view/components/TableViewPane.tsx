import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  Download,
  Plus,
  Table2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { csvToJson, jsonToCsv } from '../utils/csvCodec';
import {
  getJsonValueType,
  parsePrimitiveInput,
  updateValueAtPath,
} from '../utils/jsonHelpers';

interface TableViewPaneProps {
  data: unknown;
  isValid: boolean;
  onReplaceData: (nextData: unknown) => void;
}

type SortState = { column: string; dir: 'asc' | 'desc' } | null;

function formatCellDisplay(val: unknown): string {
  if (val === undefined) return '';
  if (val === null) return 'null';
  if (typeof val === 'object') return JSON.stringify(val);
  return String(val);
}

export const TableViewPane: React.FC<TableViewPaneProps> = ({
  data,
  isValid,
  onReplaceData,
}) => {
  const csvInputRef = useRef<HTMLInputElement>(null);
  const [sort, setSort] = useState<SortState>(null);
  const [editingCell, setEditingCell] = useState<{
    row: number;
    col: string;
    draft: string;
  } | null>(null);
  const [csvError, setCsvError] = useState<string | null>(null);

  const tableModel = useMemo(() => {
    if (!isValid || data === undefined) return { kind: 'invalid' as const };

    if (Array.isArray(data)) {
      const hasObjects = data.some(
        (item) => item !== null && typeof item === 'object' && !Array.isArray(item),
      );
      if (hasObjects || data.length === 0) {
        const columns: string[] = [];
        const seen = new Set<string>();
        for (const item of data) {
          if (item !== null && typeof item === 'object' && !Array.isArray(item)) {
            for (const key of Object.keys(item as Record<string, unknown>)) {
              if (!seen.has(key)) {
                seen.add(key);
                columns.push(key);
              }
            }
          }
        }
        return { kind: 'object-array' as const, rows: data, columns };
      }
      return { kind: 'primitive-array' as const, rows: data };
    }

    if (data !== null && typeof data === 'object') {
      return {
        kind: 'object' as const,
        entries: Object.entries(data as Record<string, unknown>),
      };
    }

    return { kind: 'primitive' as const, value: data };
  }, [data, isValid]);

  const sortedIndices = useMemo(() => {
    if (tableModel.kind !== 'object-array') return [];
    const indices = tableModel.rows.map((_, idx) => idx);
    if (!sort) return indices;

    indices.sort((aIdx, bIdx) => {
      const rowA = tableModel.rows[aIdx] as Record<string, unknown> | undefined;
      const rowB = tableModel.rows[bIdx] as Record<string, unknown> | undefined;
      const va = rowA?.[sort.column];
      const vb = rowB?.[sort.column];

      let cmp = 0;
      if (va === vb) cmp = 0;
      else if (va === undefined || va === null) cmp = -1;
      else if (vb === undefined || vb === null) cmp = 1;
      else if (typeof va === 'number' && typeof vb === 'number') cmp = va - vb;
      else cmp = formatCellDisplay(va).localeCompare(formatCellDisplay(vb), undefined, { numeric: true });

      return sort.dir === 'asc' ? cmp : -cmp;
    });
    return indices;
  }, [tableModel, sort]);

  const toggleSort = (col: string) => {
    setSort((prev) => {
      if (!prev || prev.column !== col) return { column: col, dir: 'asc' };
      if (prev.dir === 'asc') return { column: col, dir: 'desc' };
      return null;
    });
  };

  const commitCellEdit = () => {
    if (!editingCell) return;
    const parsedVal = parsePrimitiveInput(editingCell.draft);
    if (tableModel.kind === 'object-array') {
      const next = updateValueAtPath(data, [editingCell.row, editingCell.col], parsedVal);
      onReplaceData(next);
    } else if (tableModel.kind === 'primitive-array') {
      const next = updateValueAtPath(data, [editingCell.row], parsedVal);
      onReplaceData(next);
    } else if (tableModel.kind === 'object') {
      const next = updateValueAtPath(data, [editingCell.col], parsedVal);
      onReplaceData(next);
    }
    setEditingCell(null);
  };

  const handleAddRow = () => {
    if (tableModel.kind === 'object-array') {
      const template: Record<string, unknown> = {};
      for (const col of tableModel.columns) template[col] = '';
      onReplaceData([...(data as unknown[]), template]);
    } else if (tableModel.kind === 'primitive-array') {
      onReplaceData([...(data as unknown[]), '']);
    }
  };

  const handleDeleteRow = (idx: number) => {
    if (!Array.isArray(data)) return;
    onReplaceData(data.filter((_, i) => i !== idx));
  };

  const handleExportCsv = () => {
    setCsvError(null);
    try {
      const csv = jsonToCsv(data);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'table-export.csv';
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setCsvError(err instanceof Error ? err.message : 'Unable to export CSV.');
    }
  };

  const handleImportCsv = (file: File) => {
    setCsvError(null);
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        if (typeof ev.target?.result === 'string') {
          const parsed = csvToJson(ev.target.result);
          onReplaceData(parsed);
        }
      } catch (err) {
        setCsvError(err instanceof Error ? err.message : 'Invalid CSV file.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="flex h-full flex-col bg-white dark:bg-slate-950">
      {/* Table Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/70 px-3 py-1.5 dark:border-slate-800 dark:bg-slate-900/60">
        <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
          <Table2 className="h-3.5 w-3.5 text-emerald-500" />
          <span>Table View</span>
          {tableModel.kind === 'object-array' && (
            <span className="text-[11px] font-normal text-slate-400">
              ({tableModel.rows.length} rows · {tableModel.columns.length} cols)
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {(tableModel.kind === 'object-array' || tableModel.kind === 'primitive-array') && (
            <button
              type="button"
              onClick={handleAddRow}
              className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-50 dark:border-slate-700 dark:bg-slate-900 dark:text-emerald-400 dark:hover:bg-emerald-950/40 cursor-pointer"
            >
              <Plus className="h-3 w-3" />
              Add Row
            </button>
          )}

          <input
            ref={csvInputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleImportCsv(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => csvInputRef.current?.click()}
            className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
            title="Import CSV as JSON array"
          >
            <Upload className="h-3 w-3" />
            Import CSV
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={!isValid || (tableModel.kind !== 'object-array' && tableModel.kind !== 'object')}
            className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-600 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
            title="Export table to CSV"
          >
            <Download className="h-3 w-3" />
            Export CSV
          </button>
        </div>
      </div>

      {csvError && (
        <div className="flex items-center justify-between border-b border-rose-500/30 bg-rose-500/10 px-3 py-1 text-xs text-rose-700 dark:text-rose-300">
          <span>{csvError}</span>
          <button type="button" onClick={() => setCsvError(null)} className="cursor-pointer">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Table Content */}
      <div className="flex-1 overflow-auto">
        {tableModel.kind === 'invalid' ? (
          <div className="flex h-full items-center justify-center p-4 text-xs text-slate-400">
            Fix JSON syntax errors to inspect data in Table mode.
          </div>
        ) : tableModel.kind === 'primitive' ? (
          <div className="flex h-full items-center justify-center p-4 text-xs text-slate-400">
            Table mode works best with arrays of objects or JSON objects.
          </div>
        ) : tableModel.kind === 'object-array' ? (
          tableModel.rows.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 p-4 text-xs text-slate-400">
              <span>Empty array.</span>
              <button
                type="button"
                onClick={() => onReplaceData([{ id: 1, name: 'Item 1' }])}
                className="rounded border border-slate-300 px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
              >
                Insert first object row
              </button>
            </div>
          ) : (
            <table className="w-full border-collapse text-left font-mono text-xs">
              <thead className="sticky top-0 z-10 bg-slate-100 text-slate-700 dark:bg-slate-900 dark:text-slate-300">
                <tr>
                  <th className="w-10 border-b border-r border-slate-200 px-2 py-1.5 text-center font-medium text-slate-400 dark:border-slate-800">
                    #
                  </th>
                  {tableModel.columns.map((col) => {
                    const isSorted = sort?.column === col;
                    return (
                      <th
                        key={col}
                        onClick={() => toggleSort(col)}
                        className="cursor-pointer select-none border-b border-r border-slate-200 px-2.5 py-1.5 font-semibold hover:bg-slate-200/60 dark:border-slate-800 dark:hover:bg-slate-800"
                        title="Click to sort column"
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="truncate">{col}</span>
                          {isSorted ? (
                            sort.dir === 'asc' ? (
                              <ArrowUp className="h-3 w-3 shrink-0 text-emerald-500" />
                            ) : (
                              <ArrowDown className="h-3 w-3 shrink-0 text-emerald-500" />
                            )
                          ) : (
                            <ArrowUpDown className="h-3 w-3 shrink-0 opacity-30" />
                          )}
                        </div>
                      </th>
                    );
                  })}
                  <th className="w-10 border-b border-slate-200 px-2 py-1.5 text-center dark:border-slate-800" />
                </tr>
              </thead>
              <tbody>
                {sortedIndices.map((origIdx) => {
                  const row = tableModel.rows[origIdx] as Record<string, unknown> | undefined;
                  return (
                    <tr
                      key={origIdx}
                      className="group border-b border-slate-100 hover:bg-slate-50 dark:border-slate-800/70 dark:hover:bg-slate-900/50"
                    >
                      <td className="border-r border-slate-200 px-2 py-1 text-center text-slate-400 dark:border-slate-800">
                        {origIdx}
                      </td>
                      {tableModel.columns.map((col) => {
                        const cellVal = row?.[col];
                        const valType = getJsonValueType(cellVal);
                        const isEditing =
                          editingCell?.row === origIdx && editingCell?.col === col;

                        return (
                          <td
                            key={col}
                            onDoubleClick={() =>
                              setEditingCell({
                                row: origIdx,
                                col,
                                draft: cellVal === undefined ? '' : formatCellDisplay(cellVal),
                              })
                            }
                            className="max-w-[260px] truncate border-r border-slate-200 px-2.5 py-1 dark:border-slate-800"
                            title="Double-click to edit cell"
                          >
                            {isEditing ? (
                              <div className="flex items-center gap-1">
                                <input
                                  autoFocus
                                  value={editingCell.draft}
                                  onChange={(e) =>
                                    setEditingCell({ ...editingCell, draft: e.target.value })
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') commitCellEdit();
                                    if (e.key === 'Escape') setEditingCell(null);
                                  }}
                                  onBlur={commitCellEdit}
                                  className="w-full rounded border border-sky-500 bg-white px-1 py-0.5 text-xs text-slate-900 outline-none dark:bg-slate-900 dark:text-slate-100"
                                />
                                <button
                                  type="button"
                                  onMouseDown={(e) => e.preventDefault()}
                                  onClick={commitCellEdit}
                                  className="text-emerald-600 cursor-pointer"
                                >
                                  <Check className="h-3 w-3" />
                                </button>
                              </div>
                            ) : cellVal === undefined ? (
                              <span className="text-slate-300 dark:text-slate-700">—</span>
                            ) : valType === 'object' || valType === 'array' ? (
                              <span className="inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-indigo-600 dark:bg-slate-800 dark:text-indigo-400">
                                {valType === 'array'
                                  ? `[${(cellVal as unknown[]).length}]`
                                  : `{${Object.keys(cellVal as object).length}}`}
                              </span>
                            ) : valType === 'boolean' ? (
                              <span className="text-purple-600 dark:text-purple-400">
                                {String(cellVal)}
                              </span>
                            ) : valType === 'number' ? (
                              <span className="text-amber-600 dark:text-amber-400">
                                {String(cellVal)}
                              </span>
                            ) : valType === 'null' ? (
                              <span className="italic text-slate-400">null</span>
                            ) : (
                              <span className="text-emerald-700 dark:text-emerald-400">
                                {String(cellVal)}
                              </span>
                            )}
                          </td>
                        );
                      })}
                      <td className="px-1.5 py-1 text-center">
                        <button
                          type="button"
                          onClick={() => handleDeleteRow(origIdx)}
                          className="rounded p-1 text-slate-400 opacity-0 hover:bg-rose-500/15 hover:text-rose-600 group-hover:opacity-100 dark:hover:text-rose-400 cursor-pointer"
                          title="Delete row"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )
        ) : tableModel.kind === 'primitive-array' ? (
          <table className="w-full border-collapse text-left font-mono text-xs">
            <thead className="sticky top-0 bg-slate-100 text-slate-700 dark:bg-slate-900 dark:text-slate-300">
              <tr>
                <th className="w-16 border-b border-r border-slate-200 px-2.5 py-1.5 dark:border-slate-800">
                  Index
                </th>
                <th className="border-b border-r border-slate-200 px-2.5 py-1.5 dark:border-slate-800">
                  Value
                </th>
                <th className="w-10 border-b border-slate-200 px-2 py-1.5 dark:border-slate-800" />
              </tr>
            </thead>
            <tbody>
              {tableModel.rows.map((val, idx) => (
                <tr
                  key={idx}
                  className="group border-b border-slate-100 hover:bg-slate-50 dark:border-slate-800/70 dark:hover:bg-slate-900/50"
                >
                  <td className="border-r border-slate-200 px-2.5 py-1 text-slate-400 dark:border-slate-800">
                    {idx}
                  </td>
                  <td
                    onDoubleClick={() =>
                      setEditingCell({ row: idx, col: '', draft: formatCellDisplay(val) })
                    }
                    className="border-r border-slate-200 px-2.5 py-1 dark:border-slate-800"
                    title="Double-click to edit"
                  >
                    {editingCell?.row === idx ? (
                      <input
                        autoFocus
                        value={editingCell.draft}
                        onChange={(e) =>
                          setEditingCell({ ...editingCell, draft: e.target.value })
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitCellEdit();
                          if (e.key === 'Escape') setEditingCell(null);
                        }}
                        onBlur={commitCellEdit}
                        className="w-full rounded border border-sky-500 bg-white px-1 py-0.5 text-xs outline-none dark:bg-slate-900"
                      />
                    ) : (
                      formatCellDisplay(val)
                    )}
                  </td>
                  <td className="px-1.5 py-1 text-center">
                    <button
                      type="button"
                      onClick={() => handleDeleteRow(idx)}
                      className="rounded p-1 text-slate-400 opacity-0 hover:text-rose-600 group-hover:opacity-100 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <table className="w-full border-collapse text-left font-mono text-xs">
            <thead className="sticky top-0 bg-slate-100 text-slate-700 dark:bg-slate-900 dark:text-slate-300">
              <tr>
                <th className="w-1/3 border-b border-r border-slate-200 px-2.5 py-1.5 dark:border-slate-800">
                  Key
                </th>
                <th className="border-b border-slate-200 px-2.5 py-1.5 dark:border-slate-800">
                  Value
                </th>
              </tr>
            </thead>
            <tbody>
              {tableModel.entries.map(([k, val], idx) => (
                <tr
                  key={k}
                  className="border-b border-slate-100 hover:bg-slate-50 dark:border-slate-800/70 dark:hover:bg-slate-900/50"
                >
                  <td className="border-r border-slate-200 px-2.5 py-1 font-medium text-sky-700 dark:border-slate-800 dark:text-sky-300">
                    {k}
                  </td>
                  <td
                    onDoubleClick={() =>
                      setEditingCell({ row: idx, col: k, draft: formatCellDisplay(val) })
                    }
                    className="px-2.5 py-1"
                    title="Double-click to edit"
                  >
                    {editingCell?.col === k ? (
                      <input
                        autoFocus
                        value={editingCell.draft}
                        onChange={(e) =>
                          setEditingCell({ ...editingCell, draft: e.target.value })
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitCellEdit();
                          if (e.key === 'Escape') setEditingCell(null);
                        }}
                        onBlur={commitCellEdit}
                        className="w-full rounded border border-sky-500 bg-white px-1 py-0.5 text-xs outline-none dark:bg-slate-900"
                      />
                    ) : (
                      formatCellDisplay(val)
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
