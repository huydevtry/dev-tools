import { AlertCircle, Play, Terminal, X } from 'lucide-react';
import type { SqlExecutionError } from '../types';
import { quoteIdentifier } from '../utils/exporters';

interface QuickQueryBarProps {
  query: string;
  onChange: (value: string) => void;
  onRun: () => void;
  onClose: () => void;
  tableNames: string[];
  isRunning: boolean;
  error: SqlExecutionError | null;
}

export function QuickQueryBar({
  query,
  onChange,
  onRun,
  onClose,
  tableNames,
  isRunning,
  error,
}: QuickQueryBarProps) {
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      onRun();
    }
  };

  return (
    <div className="border-b border-slate-200 bg-slate-50/90 px-3 py-2 dark:border-slate-800 dark:bg-slate-900/90">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
            <Terminal className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
            Quick Query
          </span>
          {tableNames.length > 0 && (
            <div className="flex flex-wrap items-center gap-1">
              {tableNames.slice(0, 6).map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => onChange(`SELECT * FROM ${quoteIdentifier(name)} LIMIT 50;`)}
                  className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[11px] text-slate-600 transition hover:border-blue-400 hover:text-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-blue-500 dark:hover:text-blue-400"
                  title={`Insert SELECT * FROM ${name}`}
                >
                  {name}
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          title="Hide Quick Query"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex items-start gap-2">
        <textarea
          value={query}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          rows={2}
          placeholder="SELECT * FROM users WHERE tier = 'pro' ORDER BY id DESC;  (Cmd/Ctrl + Enter to run)"
          className="min-h-[44px] flex-1 resize-y rounded-md border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
        />
        <button
          type="button"
          onClick={onRun}
          disabled={isRunning || !query.trim()}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md bg-emerald-600 px-3 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
          title="Run Quick Query against current tables (Cmd/Ctrl + Enter)"
        >
          <Play className="h-3.5 w-3.5 fill-current" />
          <span>Query</span>
        </button>
      </div>

      {error && (
        <div className="mt-1.5 flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{error.message}</span>
        </div>
      )}
    </div>
  );
}
