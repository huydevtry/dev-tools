import React, { useRef } from 'react';
import {
  AlertCircle,
  ArrowDownAZ,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileCode2,
  Minimize2,
  Moon,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  WrapText,
} from 'lucide-react';
import type { IndentOption, ParseResult } from '../utils/jsonHelpers';

interface ToolbarProps {
  parseResult: ParseResult;
  indent: IndentOption;
  onIndentChange: (indent: IndentOption) => void;
  onFormat: () => void;
  onMinify: () => void;
  onSortKeys: () => void;
  onEscape: () => void;
  onUnescape: () => void;
  onLoadSample: () => void;
  onClear: () => void;
  onCopy: () => void;
  copied: boolean;
  onUploadFile: (file: File) => void;
  onDownload: () => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  charCount: number;
  lineCount: number;
}

export const Toolbar: React.FC<ToolbarProps> = ({
  parseResult,
  indent,
  onIndentChange,
  onFormat,
  onMinify,
  onSortKeys,
  onEscape,
  onUnescape,
  onLoadSample,
  onClear,
  onCopy,
  copied,
  onUploadFile,
  onDownload,
  theme,
  onToggleTheme,
  charCount,
  lineCount,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const btnBase =
    'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';
  const btnGhost =
    'text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900';

  return (
    <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-900/95">
      {/* Brand + Status */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-500/15 font-mono text-sm font-bold text-sky-600 dark:text-sky-400">
            {'{}'}
          </div>
          <div>
            <h1 className="text-sm font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              JSON View
            </h1>
          </div>
        </div>

        {/* Validity Badge */}
        {!parseResult.empty &&
          (parseResult.ok ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Valid JSON
            </span>
          ) : (
            <span
              className="inline-flex items-center gap-1 rounded-full bg-rose-500/10 px-2.5 py-0.5 text-xs font-medium text-rose-700 dark:text-rose-400"
              title={parseResult.error}
            >
              <AlertCircle className="h-3.5 w-3.5" />
              {parseResult.line
                ? `Error Ln ${parseResult.line}, Col ${parseResult.column ?? 1}`
                : 'Invalid JSON'}
            </span>
          ))}

        <span className="hidden text-xs text-slate-500 dark:text-slate-400 sm:inline">
          {lineCount} lines · {charCount.toLocaleString()} chars
        </span>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center gap-1.5">
        <div className="flex items-center rounded-md border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={onFormat}
            disabled={!parseResult.ok}
            className="inline-flex items-center gap-1.5 rounded-l-md px-2.5 py-1.5 text-xs font-medium text-sky-700 transition-colors hover:bg-sky-50 disabled:cursor-not-allowed disabled:opacity-40 dark:text-sky-400 dark:hover:bg-sky-950/50 cursor-pointer"
            title="Format / Beautify JSON"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Format
          </button>
          <select
            aria-label="Indentation"
            value={indent === '\t' ? 'tab' : String(indent)}
            onChange={(e) => {
              const v = e.target.value;
              onIndentChange(v === 'tab' ? '\t' : (Number(v) as 2 | 4));
            }}
            className="border-l border-slate-200 bg-transparent px-1.5 py-1.5 text-xs text-slate-600 outline-none dark:border-slate-800 dark:text-slate-300 cursor-pointer"
          >
            <option value="2" className="dark:bg-slate-900">2 sp</option>
            <option value="4" className="dark:bg-slate-900">4 sp</option>
            <option value="tab" className="dark:bg-slate-900">Tab</option>
          </select>
        </div>

        <button
          type="button"
          onClick={onMinify}
          disabled={!parseResult.ok}
          className={`${btnBase} ${btnGhost}`}
          title="Minify JSON to single line"
        >
          <Minimize2 className="h-3.5 w-3.5" />
          <span className="hidden md:inline">Minify</span>
        </button>

        <button
          type="button"
          onClick={onSortKeys}
          disabled={!parseResult.ok}
          className={`${btnBase} ${btnGhost}`}
          title="Sort object keys alphabetically"
        >
          <ArrowDownAZ className="h-3.5 w-3.5" />
          <span className="hidden md:inline">Sort Keys</span>
        </button>

        <button
          type="button"
          onClick={onEscape}
          className={`${btnBase} ${btnGhost}`}
          title="Escape JSON as string"
        >
          <WrapText className="h-3.5 w-3.5" />
          <span className="hidden lg:inline">Escape</span>
        </button>

        <button
          type="button"
          onClick={onUnescape}
          className={`${btnBase} ${btnGhost}`}
          title="Unescape JSON string"
        >
          <FileCode2 className="h-3.5 w-3.5" />
          <span className="hidden lg:inline">Unescape</span>
        </button>

        <div className="mx-0.5 h-5 w-px bg-slate-200 dark:bg-slate-800" />

        <button
          type="button"
          onClick={onLoadSample}
          className={`${btnBase} ${btnGhost}`}
          title="Load sample JSON"
        >
          Sample
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json,text/plain"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onUploadFile(file);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className={`${btnBase} ${btnGhost}`}
          title="Upload .json file"
        >
          <Upload className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Import</span>
        </button>

        <button
          type="button"
          onClick={onDownload}
          disabled={!charCount}
          className={`${btnBase} ${btnGhost}`}
          title="Download .json file"
        >
          <Download className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Export</span>
        </button>

        <button
          type="button"
          onClick={onCopy}
          disabled={!charCount}
          className={`${btnBase} ${btnGhost}`}
          title="Copy to clipboard"
        >
          {copied ? (
            <Check className="h-3.5 w-3.5 text-emerald-500" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
          <span className="hidden sm:inline">{copied ? 'Copied' : 'Copy'}</span>
        </button>

        <button
          type="button"
          onClick={onClear}
          disabled={!charCount}
          className={`${btnBase} ${btnGhost} hover:text-rose-600 dark:hover:text-rose-400`}
          title="Clear editor"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          className={`${btnBase} ${btnGhost}`}
          title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          aria-label="Toggle theme"
        >
          {theme === 'dark' ? (
            <Sun className="h-3.5 w-3.5 text-amber-400" />
          ) : (
            <Moon className="h-3.5 w-3.5 text-slate-700" />
          )}
        </button>
      </div>
    </header>
  );
};
