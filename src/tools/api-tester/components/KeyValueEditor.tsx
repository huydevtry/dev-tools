import { Check, Plus, Trash2 } from 'lucide-react';
import type { KeyValueRow } from '../types';
import { createKeyValueRow } from '../utils/urlParams';

interface KeyValueEditorProps {
  rows: KeyValueRow[];
  onChange: (rows: KeyValueRow[]) => void;
  keyPlaceholder?: string;
  valuePlaceholder?: string;
  emptyMessage?: string;
}

export function KeyValueEditor({
  rows,
  onChange,
  keyPlaceholder = 'Key',
  valuePlaceholder = 'Value',
  emptyMessage = 'No entries yet.',
}: KeyValueEditorProps) {
  const updateRow = (id: string, patch: Partial<KeyValueRow>) => {
    onChange(rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  };

  const removeRow = (id: string) => {
    onChange(rows.filter((row) => row.id !== id));
  };

  const addRow = () => {
    onChange([...rows, createKeyValueRow()]);
  };

  return (
    <div className="flex flex-col gap-2">
      {rows.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-200 px-3 py-4 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          {emptyMessage}
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
                <th className="w-8 px-2 py-1.5" />
                <th className="px-2 py-1.5 font-medium">Key</th>
                <th className="px-2 py-1.5 font-medium">Value</th>
                <th className="w-8 px-2 py-1.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {rows.map((row) => (
                <tr key={row.id} className="bg-white dark:bg-slate-900">
                  <td className="px-2 py-1 text-center">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={row.enabled}
                      aria-label={row.enabled ? 'Disable row' : 'Enable row'}
                      onClick={() => updateRow(row.id, { enabled: !row.enabled })}
                      className={`inline-flex h-4 w-4 items-center justify-center rounded border transition-colors cursor-pointer ${
                        row.enabled
                          ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-600 hover:bg-emerald-500/25 dark:text-emerald-400'
                          : 'border-slate-300 bg-transparent text-transparent hover:border-slate-400 dark:border-slate-700 dark:hover:border-slate-500'
                      }`}
                    >
                      <Check className="h-2.5 w-2.5 stroke-[3]" />
                    </button>
                  </td>
                  <td className="px-1.5 py-1">
                    <input
                      type="text"
                      value={row.key}
                      onChange={(e) => updateRow(row.id, { key: e.target.value })}
                      placeholder={keyPlaceholder}
                      className={`w-full rounded bg-transparent px-1.5 py-1 font-mono outline-none focus:bg-slate-50 dark:focus:bg-slate-800 ${
                        row.enabled
                          ? 'text-slate-900 dark:text-slate-100'
                          : 'text-slate-400 line-through dark:text-slate-500'
                      }`}
                    />
                  </td>
                  <td className="px-1.5 py-1">
                    <input
                      type="text"
                      value={row.value}
                      onChange={(e) => updateRow(row.id, { value: e.target.value })}
                      placeholder={valuePlaceholder}
                      className={`w-full rounded bg-transparent px-1.5 py-1 font-mono outline-none focus:bg-slate-50 dark:focus:bg-slate-800 ${
                        row.enabled
                          ? 'text-slate-900 dark:text-slate-100'
                          : 'text-slate-400 line-through dark:text-slate-500'
                      }`}
                    />
                  </td>
                  <td className="px-1.5 py-1 text-center">
                    <button
                      type="button"
                      onClick={() => removeRow(row.id)}
                      aria-label="Remove row"
                      className="rounded p-1 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 cursor-pointer dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div>
        <button
          type="button"
          onClick={addRow}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <Plus className="h-3.5 w-3.5" />
          Add row
        </button>
      </div>
    </div>
  );
}
