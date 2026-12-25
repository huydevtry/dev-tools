import { useMemo, useRef, useState } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { sql as sqlLang } from '@codemirror/lang-sql';
import { oneDark } from '@codemirror/theme-one-dark';
import { EditorView, keymap } from '@codemirror/view';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileUp,
  Play,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import type { SqlExecutionError } from '../types';

interface SqlEditorPaneProps {
  value: string;
  onChange: (value: string) => void;
  onRun: () => void;
  onImportFile: (file: File) => void;
  theme: 'dark' | 'light';
  isRunning: boolean;
  error: SqlExecutionError | null;
  warnings: string[];
  stats: {
    tableCount: number;
    executedStatements: number;
    executionTimeMs: number;
  } | null;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}

export function SqlEditorPane({
  value,
  onChange,
  onRun,
  onImportFile,
  theme,
  isRunning,
  error,
  warnings,
  stats,
  collapsed = false,
  onToggleCollapse,
}: SqlEditorPaneProps) {
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [showWarnings, setShowWarnings] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const onRunRef = useRef(onRun);
  onRunRef.current = onRun;

  const extensions = useMemo(
    () => [
      sqlLang(),
      EditorView.lineWrapping,
      keymap.of([
        {
          key: 'Mod-Enter',
          run: () => {
            onRunRef.current();
            return true;
          },
        },
      ]),
      EditorView.theme({
        '&': {
          height: '100%',
          fontSize: '13px',
        },
        '.cm-scroller': {
          overflow: 'auto',
          fontFamily:
            'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
        },
      }),
    ],
    [],
  );

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!isDraggingFile) setIsDraggingFile(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setIsDraggingFile(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onImportFile(file);
    }
  };

  return (
    <div
      className="relative flex h-full flex-col overflow-hidden bg-white dark:bg-slate-900"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Compact single-row Editor toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/80 px-2.5 py-1 dark:border-slate-800 dark:bg-slate-900/80">
        <div className="flex items-center gap-2">
          {onToggleCollapse ? (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="inline-flex items-center gap-1 rounded px-1 py-0.5 text-slate-600 transition hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              title={collapsed ? 'Expand SQL Editor' : 'Collapse SQL Editor'}
            >
              {collapsed ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronUp className="h-3.5 w-3.5" />
              )}
              <span className="text-xs font-semibold tracking-wide">SQL</span>
            </button>
          ) : (
            <span className="text-xs font-semibold tracking-wide text-slate-600 dark:text-slate-300">
              SQL
            </span>
          )}

          {stats && !error && (
            <span className="hidden items-center gap-1 text-[11px] text-emerald-700 sm:inline-flex dark:text-emerald-400">
              <CheckCircle2 className="h-3 w-3" />
              {stats.tableCount} {stats.tableCount === 1 ? 'table' : 'tables'} ·{' '}
              {stats.executionTimeMs} ms
            </span>
          )}

          {warnings.length > 0 && (
            <button
              type="button"
              onClick={() => setShowWarnings((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-amber-700 hover:bg-amber-100 dark:text-amber-400 dark:hover:bg-amber-950"
            >
              <AlertTriangle className="h-3 w-3" />
              <span>
                {warnings.length} note{warnings.length > 1 ? 's' : ''}
              </span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept=".sql,.txt,text/plain,application/sql"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onImportFile(file);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            title="Import .sql file"
          >
            <FileUp className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Import</span>
          </button>

          {value && (
            <button
              type="button"
              onClick={() => onChange('')}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-600 transition hover:border-rose-300 hover:text-rose-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-rose-800 dark:hover:text-rose-400"
              title="Clear SQL editor"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={onRun}
            disabled={isRunning || !value.trim()}
            className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            title="Run SQL (Cmd/Ctrl + Enter)"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            <span>{isRunning ? 'Running...' : 'Run'}</span>
            <kbd className="hidden rounded bg-blue-700/80 px-1 py-0.5 text-[10px] font-medium text-blue-100 sm:inline">
              ⌘↵
            </kbd>
          </button>
        </div>
      </div>

      {/* CodeMirror Editor */}
      {!collapsed && (
        <div className="min-h-0 flex-1 overflow-hidden">
          <CodeMirror
            value={value}
            onChange={onChange}
            theme={theme === 'dark' ? oneDark : 'light'}
            extensions={extensions}
            height="100%"
            className="h-full"
            placeholder={`-- Paste CREATE TABLE, INSERT INTO, or SELECT statements here...\n-- Supports MySQL, PostgreSQL, and SQLite syntax.\n-- Press Cmd/Ctrl + Enter to run, or drop a .sql file here.`}
            basicSetup={{
              lineNumbers: true,
              foldGutter: true,
              highlightActiveLine: true,
              autocompletion: true,
            }}
          />
        </div>
      )}

      {/* Error banner */}
      {error && (
        <div className="border-t border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200">
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
            <div className="min-w-0 flex-1">
              <div className="font-semibold">
                SQL Error{error.line ? ` (line ${error.line})` : ''}: {error.message}
              </div>
              {error.statement && (
                <pre className="mt-1 max-h-16 overflow-auto rounded bg-rose-100/80 px-2 py-1 font-mono text-[11px] text-rose-900 dark:bg-rose-950 dark:text-rose-300">
                  {error.statement}
                </pre>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Compatibility warnings collapsible */}
      {warnings.length > 0 && showWarnings && (
        <div className="border-t border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          <ul className="list-disc space-y-0.5 pl-4">
            {warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Drag-and-drop overlay */}
      {isDraggingFile && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-blue-500/15 backdrop-blur-[1px]">
          <div className="flex flex-col items-center gap-1.5 rounded-xl border-2 border-dashed border-blue-500 bg-white/95 px-6 py-5 text-blue-700 shadow-lg dark:bg-slate-900/95 dark:text-blue-300">
            <UploadCloud className="h-8 w-8" />
            <span className="text-sm font-semibold">Drop .sql file to load</span>
          </div>
        </div>
      )}
    </div>
  );
}
