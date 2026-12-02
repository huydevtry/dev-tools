import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDownAZ,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileCode2,
  Globe,
  Minimize2,
  Pencil,
  Redo2,
  Share2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
  WrapText,
  Wrench,
} from 'lucide-react';
import { useUndoRedo } from '../hooks/useUndoRedo';
import type { DiffStatus } from '../utils/jsonDiff';
import {
  addNodeAtPath,
  deleteAtPath,
  duplicateAtPath,
  escapeJsonString,
  formatJson,
  minifyJson,
  moveNodeAtPath,
  parseJsonSafe,
  renameKeyAtPath,
  sortJsonKeys,
  sortNodeAtPath,
  unescapeJsonString,
  updateValueAtPath,
  type IndentOption,
} from '../utils/jsonHelpers';
import { repairJsonSafe } from '../utils/jsonRepair';
import { CodeEditorPane } from './CodeEditorPane';
import { OpenUrlModal } from './OpenUrlModal';
import { QueryPane } from './QueryPane';
import { SchemaModal } from './SchemaModal';
import { TableViewPane } from './TableViewPane';
import { TreeViewPane } from './TreeViewPane';

export type PaneMode = 'text' | 'tree' | 'table' | 'query';

interface DocumentPaneProps {
  title: string;
  onTitleChange: (title: string) => void;
  rawText: string;
  onRawTextChange: (text: string) => void;
  mode: PaneMode;
  onModeChange: (mode: PaneMode) => void;
  theme: 'dark' | 'light';
  indent: IndentOption;
  onIndentChange: (indent: IndentOption) => void;
  sampleData: unknown;
  diffMap?: Record<string, DiffStatus>;
  activeDiffPath?: string | null;
  onShare?: () => void;
}

export const DocumentPane: React.FC<DocumentPaneProps> = ({
  title,
  onTitleChange,
  rawText,
  onRawTextChange,
  mode,
  onModeChange,
  theme,
  indent,
  onIndentChange,
  sampleData,
  diffMap,
  activeDiffPath,
  onShare,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [editingTitle, setEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState(title);
  const [copied, setCopied] = useState(false);
  const [openUrlModal, setOpenUrlModal] = useState(false);
  const [schemaModalOpen, setSchemaModalOpen] = useState(false);
  const [repairError, setRepairError] = useState<string | null>(null);

  const { canUndo, canRedo, pushState, undo, redo } = useUndoRedo(rawText, onRawTextChange);

  const parseResult = useMemo(() => parseJsonSafe(rawText), [rawText]);

  const applyNewData = (nextData: unknown) => {
    setRepairError(null);
    pushState(JSON.stringify(nextData, null, indent));
  };

  const handleRepair = () => {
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

          <div className="flex items-center rounded border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-950">
            <button
              type="button"
              onClick={() => parseResult.ok && pushState(formatJson(rawText, indent))}
              disabled={!parseResult.ok}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-medium text-sky-700 hover:bg-sky-50 disabled:opacity-40 dark:text-sky-400 dark:hover:bg-sky-950/50 cursor-pointer"
              title="Format JSON"
            >
              <Sparkles className="h-3 w-3" />
              Format
            </button>
            <select
              aria-label="Indentation"
              value={indent === '\t' ? 'tab' : String(indent)}
              onChange={(e) => {
                const v = e.target.value;
                onIndentChange(v === 'tab' ? '\t' : (Number(v) as 2 | 4));
              }}
              className="border-l border-slate-200 bg-transparent px-1 py-0.5 text-[10px] text-slate-600 outline-none dark:border-slate-700 dark:text-slate-300 cursor-pointer"
            >
              <option value="2" className="dark:bg-slate-900">2</option>
              <option value="4" className="dark:bg-slate-900">4</option>
              <option value="tab" className="dark:bg-slate-900">Tab</option>
            </select>
          </div>

          <button
            type="button"
            onClick={() => parseResult.ok && pushState(minifyJson(rawText))}
            disabled={!parseResult.ok}
            className={iconBtn}
            title="Minify JSON"
          >
            <Minimize2 className="h-3 w-3" />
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

          <button
            type="button"
            onClick={() => pushState(escapeJsonString(rawText))}
            className={iconBtn}
            title="Escape JSON string"
          >
            <WrapText className="h-3 w-3" />
          </button>

          <button
            type="button"
            onClick={() => {
              try {
                pushState(unescapeJsonString(rawText));
              } catch {
                // ignore invalid escape
              }
            }}
            className={iconBtn}
            title="Unescape JSON string"
          >
            <FileCode2 className="h-3 w-3" />
          </button>

          <button
            type="button"
            onClick={() => setSchemaModalOpen(true)}
            className={iconBtn}
            title="Validate against JSON Schema"
          >
            <ShieldCheck className="h-3 w-3" />
          </button>

          <button
            type="button"
            onClick={() => applyNewData(sampleData)}
            className={iconBtn}
            title="Load sample JSON"
          >
            Sample
          </button>

          <button
            type="button"
            onClick={() => setOpenUrlModal(true)}
            className={iconBtn}
            title="Open JSON from URL"
          >
            <Globe className="h-3 w-3" />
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
          />
        )}
        {mode === 'tree' && (
          <TreeViewPane
            data={parseResult.data}
            isValid={parseResult.ok}
            diffMap={diffMap}
            activeDiffPath={activeDiffPath}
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
          />
        )}
        {mode === 'table' && (
          <TableViewPane
            data={parseResult.data}
            isValid={parseResult.ok}
            onReplaceData={applyNewData}
          />
        )}
        {mode === 'query' && (
          <QueryPane
            data={parseResult.data}
            isValid={parseResult.ok}
            onApplyTransform={applyNewData}
          />
        )}
      </div>

      <OpenUrlModal
        open={openUrlModal}
        onClose={() => setOpenUrlModal(false)}
        onLoaded={(text, loadedTitle) => {
          pushState(text);
          if (loadedTitle) onTitleChange(loadedTitle);
        }}
      />

      <SchemaModal
        open={schemaModalOpen}
        onClose={() => setSchemaModalOpen(false)}
        data={parseResult.data}
        isValidJson={parseResult.ok}
      />
    </div>
  );
};
