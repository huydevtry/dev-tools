import React, { Suspense, lazy, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDownAZ,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FoldVertical,
  Loader2,
  Pencil,
  Redo2,
  Share2,
  Trash2,
  Undo2,
  UnfoldVertical,
  Upload,
  Wrench,
} from 'lucide-react';
import { useUndoRedo } from '../hooks/useUndoRedo';
import type { DiffStatus } from '../utils/jsonDiff';
import {
  addNodeAtPath,
  deleteAtPath,
  duplicateAtPath,
  extractJsonValue,
  formatJson,
  minifyJson,
  moveNodeAtPath,
  renameKeyAtPath,
  sortJsonKeys,
  sortNodeAtPath,
  updateValueAtPath,
  type IndentOption,
  type ParseResult,
} from '../utils/jsonHelpers';
import { CodeEditorPane } from './CodeEditorPane';

const TreeViewPane = lazy(() =>
  import('./TreeViewPane').then((m) => ({ default: m.TreeViewPane })),
);
const TableViewPane = lazy(() =>
  import('./TableViewPane').then((m) => ({ default: m.TableViewPane })),
);
const QueryPane = lazy(() =>
  import('./QueryPane').then((m) => ({ default: m.QueryPane })),
);

function PaneLoadingFallback() {
  return (
    <div className="flex h-full items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
      <Loader2 className="h-4 w-4 animate-spin text-emerald-500" />
      <span>Loading view...</span>
    </div>
  );
}

export type PaneMode = 'text' | 'tree' | 'table' | 'query';

interface DocumentPaneProps {
  title: string;
  onTitleChange: (title: string) => void;
  rawText: string;
  onRawTextChange: (text: string) => void;
  parseResult: ParseResult;
  mode: PaneMode;
  onModeChange: (mode: PaneMode) => void;
  theme: 'dark' | 'light';
  indent: IndentOption;
  onIndentChange: (indent: IndentOption) => void;
  diffMap?: Record<string, DiffStatus>;
  activeDiffPath?: string | null;
  onShare?: () => void;
}

export const DocumentPane: React.FC<DocumentPaneProps> = ({
  title,
  onTitleChange,
  rawText,
  onRawTextChange,
  parseResult,
  mode,
  onModeChange,
  theme,
  indent,
  onIndentChange: _onIndentChange,
  diffMap,
  activeDiffPath,
  onShare,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [editingTitle, setEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState(title);
  const [copied, setCopied] = useState(false);
  const [repairError, setRepairError] = useState<string | null>(null);
  const [expandSignal, setExpandSignal] = useState<{ version: number; expanded: boolean } | null>(
    null,
  );

  const { canUndo, canRedo, pushState, undo, redo } = useUndoRedo(rawText, onRawTextChange);

  const applyNewData = (nextData: unknown) => {
    setRepairError(null);
    pushState(JSON.stringify(nextData, null, indent));
  };

  const handleRepair = async () => {
    const { repairJsonSafe } = await import('../utils/jsonRepair');
    const res = repairJsonSafe(rawText, indent);
    if (res.ok) {
      setRepairError(null);
      pushState(res.repaired);
    } else {
      setRepairError(res.error);
    }
  };

  const handleFileLoad = (file: File) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (typeof ev.target?.result === 'string') {
        setRepairError(null);
        pushState(ev.target.result);
      }
    };
    reader.readAsText(file);
  };

  const handleDownload = () => {
    const blob = new Blob([rawText], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.trim().replace(/\s+/g, '-').toLowerCase() || 'document'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(rawText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };

  const iconBtn =
    'inline-flex items-center gap-1 rounded px-1.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-200/70 disabled:opacity-40 disabled:cursor-not-allowed dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer';

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-950">
      {/* Document Title Header */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-emerald-600/90 px-3 py-1.5 text-white dark:border-slate-800 dark:bg-emerald-800/80">
        <div className="flex min-w-0 items-center gap-2">
          {editingTitle ? (
            <input
              autoFocus
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              onBlur={() => {
                onTitleChange(draftTitle.trim() || title);
                setEditingTitle(false);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  onTitleChange(draftTitle.trim() || title);
                  setEditingTitle(false);
                }
                if (e.key === 'Escape') setEditingTitle(false);
              }}
              className="rounded bg-white/20 px-1.5 py-0.5 text-xs font-medium text-white placeholder-white/70 outline-none"
            />
          ) : (
            <button
              type="button"
              onClick={() => {
                setDraftTitle(title);
                setEditingTitle(true);
              }}
              className="inline-flex items-center gap-1.5 truncate text-xs font-semibold hover:underline cursor-pointer"
              title="Click to rename document"
            >
              <span className="truncate">{title}</span>
              <Pencil className="h-3 w-3 shrink-0 opacity-80" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {!parseResult.empty &&
            (parseResult.ok ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-medium text-white">
                <CheckCircle2 className="h-3 w-3" />
                Valid
              </span>
            ) : (
              <span
                className="inline-flex items-center gap-1 rounded-full bg-rose-500/90 px-2 py-0.5 text-[11px] font-medium text-white"
                title={parseResult.error}
              >
                <AlertCircle className="h-3 w-3" />
                {parseResult.line ? `Ln ${parseResult.line}:${parseResult.column ?? 1}` : 'Invalid'}
              </span>
            ))}
        </div>
      </div>

      {/* Mode Switcher + Pane Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-slate-200 bg-slate-50 px-2 py-1.5 dark:border-slate-800 dark:bg-slate-900">
        {/* Mode Tabs: text | tree | table | query */}
        <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-950">
          {(['text', 'tree', 'table', 'query'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => onModeChange(m)}
              className={`rounded px-2 py-0.5 text-[11px] font-medium capitalize transition-colors cursor-pointer ${
                mode === m
                  ? 'bg-emerald-600 text-white dark:bg-emerald-700'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        {/* Pane Actions */}
        <div className="flex flex-wrap items-center gap-0.5">
          <button
            type="button"
            onClick={undo}
            disabled={!canUndo}
            className={iconBtn}
            title="Undo"
          >
            <Undo2 className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={!canRedo}
            className={iconBtn}
            title="Redo"
          >
            <Redo2 className="h-3 w-3" />
          </button>

          <div className="mx-0.5 h-4 w-px bg-slate-200 dark:bg-slate-700" />

          <button
            type="button"
            onClick={() => parseResult.ok && pushState(formatJson(rawText, 2))}
            disabled={!parseResult.ok}
            className={iconBtn}
            title="Format JSON (2 spaces)"
            aria-label="Format JSON (2 spaces)"
          >
            <svg
              viewBox="0 0 16 16"
              fill="currentColor"
              className="h-3 w-3"
              aria-hidden="true"
            >
              <rect x="1" y="1.5" width="9" height="2" rx="0.6" />
              <rect x="4" y="5" width="8.5" height="2" rx="0.6" />
              <rect x="4" y="8.5" width="7" height="2" rx="0.6" />
              <rect x="1" y="12" width="7" height="2" rx="0.6" />
            </svg>
          </button>

          <button
            type="button"
            onClick={() => parseResult.ok && pushState(minifyJson(rawText))}
            disabled={!parseResult.ok}
            className={iconBtn}
            title="Compact JSON (remove whitespace)"
            aria-label="Compact JSON (remove whitespace)"
          >
            <svg
              viewBox="0 0 16 16"
              fill="currentColor"
              className="h-3 w-3"
              aria-hidden="true"
            >
              <rect x="1" y="1.5" width="14" height="2" rx="0.6" />
              <rect x="1" y="5" width="14" height="2" rx="0.6" />
              <rect x="1" y="8.5" width="14" height="2" rx="0.6" />
              <rect x="1" y="12" width="10" height="2" rx="0.6" />
            </svg>
          </button>

          <button
            type="button"
            onClick={() =>
              setExpandSignal((s) => ({ version: (s?.version ?? 0) + 1, expanded: true }))
            }
            disabled={(mode !== 'text' && mode !== 'tree') || !rawText}
            className={iconBtn}
            title="Expand all"
            aria-label="Expand all"
          >
            <UnfoldVertical className="h-3 w-3" />
          </button>

          <button
            type="button"
            onClick={() =>
              setExpandSignal((s) => ({ version: (s?.version ?? 0) + 1, expanded: false }))
            }
            disabled={(mode !== 'text' && mode !== 'tree') || !rawText}
            className={iconBtn}
            title="Collapse all"
            aria-label="Collapse all"
          >
            <FoldVertical className="h-3 w-3" />
          </button>

          <button
            type="button"
            onClick={handleRepair}
            disabled={parseResult.empty || parseResult.ok}
            className={`${iconBtn} text-amber-600 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-950/40`}
            title="Repair malformed JSON"
          >
            <Wrench className="h-3 w-3" />
          </button>

          <button
            type="button"
            onClick={() => parseResult.ok && applyNewData(sortJsonKeys(parseResult.data, 'asc'))}
            disabled={!parseResult.ok}
            className={iconBtn}
            title="Sort keys alphabetically"
          >
            <ArrowDownAZ className="h-3 w-3" />
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json,text/plain"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFileLoad(file);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className={iconBtn}
            title="Import .json file"
          >
            <Upload className="h-3 w-3" />
          </button>

          <button
            type="button"
            onClick={handleDownload}
            disabled={!rawText}
            className={iconBtn}
            title="Export .json file"
          >
            <Download className="h-3 w-3" />
          </button>

          <button
            type="button"
            onClick={handleCopy}
            disabled={!rawText}
            className={iconBtn}
            title="Copy JSON"
          >
            {copied ? (
              <Check className="h-3 w-3 text-emerald-500" />
            ) : (
              <Copy className="h-3 w-3" />
            )}
          </button>

          {onShare && (
            <button
              type="button"
              onClick={onShare}
              disabled={!rawText}
              className={`${iconBtn} text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/50`}
              title="Share JSON shortlink"
            >
              <Share2 className="h-3 w-3" />
            </button>
          )}

          <button
            type="button"
            onClick={() => pushState('')}
            disabled={!rawText}
            className={`${iconBtn} hover:text-rose-600 dark:hover:text-rose-400`}
            title="Clear document"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      </div>

      {repairError && (
        <div className="border-b border-rose-500/30 bg-rose-500/10 px-3 py-1 text-xs text-rose-700 dark:text-rose-300">
          Repair failed: {repairError}
        </div>
      )}

      {/* Active Mode Content */}
      <div className="flex-1 overflow-hidden">
        {mode === 'text' && (
          <CodeEditorPane
            value={rawText}
            onChange={(val) => {
              setRepairError(null);
              pushState(val, { debounceMs: 600 });
            }}
            theme={theme}
            parseResult={parseResult}
            onFileDrop={handleFileLoad}
            onRepair={handleRepair}
            expandSignal={expandSignal}
          />
        )}
        {mode === 'tree' && (
          <Suspense fallback={<PaneLoadingFallback />}>
            <TreeViewPane
              data={parseResult.data}
              isValid={parseResult.ok}
              diffMap={diffMap}
              activeDiffPath={activeDiffPath}
              expandSignal={expandSignal}
              onUpdateValue={(path, val) =>
                applyNewData(updateValueAtPath(parseResult.data, path, val))
              }
              onRenameKey={(path, newKey) =>
                applyNewData(renameKeyAtPath(parseResult.data, path, newKey))
              }
              onDeleteNode={(path) => applyNewData(deleteAtPath(parseResult.data, path))}
              onAddNode={(path, key, val) =>
                applyNewData(addNodeAtPath(parseResult.data, path, key, val))
              }
              onDuplicateNode={(path) => applyNewData(duplicateAtPath(parseResult.data, path))}
              onMoveNode={(path, dir) => applyNewData(moveNodeAtPath(parseResult.data, path, dir))}
              onSortNode={(path) => applyNewData(sortNodeAtPath(parseResult.data, path, 'asc'))}
              onExtractValue={(val) => applyNewData(extractJsonValue(val))}
            />
          </Suspense>
        )}
        {mode === 'table' && (
          <Suspense fallback={<PaneLoadingFallback />}>
            <TableViewPane
              data={parseResult.data}
              isValid={parseResult.ok}
              onReplaceData={applyNewData}
            />
          </Suspense>
        )}
        {mode === 'query' && (
          <Suspense fallback={<PaneLoadingFallback />}>
            <QueryPane
              data={parseResult.data}
              isValid={parseResult.ok}
              onApplyTransform={applyNewData}
            />
          </Suspense>
        )}
      </div>
    </div>
  );
};
