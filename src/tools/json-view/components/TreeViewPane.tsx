import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowDownAZ,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  CopyPlus,
  ExternalLink,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  convertValueType,
  formatPathToJsonPath,
  getJsonValueType,
  parsePrimitiveInput,
  type JsonValueType,
} from '../utils/jsonHelpers';
import type { DiffStatus } from '../utils/jsonDiff';
import { filterJsonTree } from '../utils/treeFilter';

interface TreeViewPaneProps {
  data: unknown;
  isValid: boolean;
  diffMap?: Record<string, DiffStatus>;
  activeDiffPath?: string | null;
  expandSignal?: { version: number; expanded: boolean } | null;
  onUpdateValue: (path: (string | number)[], newValue: unknown) => void;
  onRenameKey: (path: (string | number)[], newKey: string) => void;
  onDeleteNode: (path: (string | number)[]) => void;
  onAddNode: (path: (string | number)[], key: string, value: unknown) => void;
  onDuplicateNode?: (path: (string | number)[]) => void;
  onMoveNode?: (path: (string | number)[], direction: 'up' | 'down') => void;
  onSortNode?: (path: (string | number)[]) => void;
  onExtractValue?: (value: unknown) => void;
}

const TYPE_BADGE_STYLES: Record<JsonValueType, string> = {
  string: 'text-emerald-600 dark:text-emerald-400',
  number: 'text-amber-600 dark:text-amber-400',
  boolean: 'text-purple-600 dark:text-purple-400',
  null: 'text-slate-400 dark:text-slate-500 italic',
  array: 'text-sky-600 dark:text-sky-400',
  object: 'text-indigo-600 dark:text-indigo-400',
};

interface TreeNodeProps {
  nodeKey: string | number | null;
  value: unknown;
  path: (string | number)[];
  depth: number;
  defaultExpanded: boolean | null;
  manualOverrides: Record<string, boolean>;
  onToggleNode: (jsonPath: string, nextOpen: boolean) => void;
  forceExpand: boolean;
  searchTerm: string;
  diffMap?: Record<string, DiffStatus>;
  activeDiffPath?: string | null;
  isArrayItem?: boolean;
  onUpdateValue: (path: (string | number)[], newValue: unknown) => void;
  onRenameKey: (path: (string | number)[], newKey: string) => void;
  onDeleteNode: (path: (string | number)[]) => void;
  onAddNode: (path: (string | number)[], key: string, value: unknown) => void;
  onDuplicateNode?: (path: (string | number)[]) => void;
  onMoveNode?: (path: (string | number)[], direction: 'up' | 'down') => void;
  onSortNode?: (path: (string | number)[]) => void;
  onExtractValue?: (value: unknown) => void;
}

const HEX_COLOR_RE = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

function normalizeHexColor(hex: string): string {
  if (hex.length === 4) {
    return `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`;
  }
  return hex;
}

const TreeNode: React.FC<TreeNodeProps> = ({
  nodeKey,
  value,
  path,
  depth,
  defaultExpanded,
  manualOverrides,
  onToggleNode,
  forceExpand,
  searchTerm,
  diffMap,
  activeDiffPath,
  isArrayItem,
  onUpdateValue,
  onRenameKey,
  onDeleteNode,
  onAddNode,
  onDuplicateNode,
  onMoveNode,
  onSortNode,
  onExtractValue,
}) => {
  const rowRef = useRef<HTMLDivElement>(null);
  const valueType = getJsonValueType(value);
  const isContainer = valueType === 'object' || valueType === 'array';

  const [editingValue, setEditingValue] = useState(false);
  const [draftValue, setDraftValue] = useState('');
  const [editingKey, setEditingKey] = useState(false);
  const [draftKey, setDraftKey] = useState('');
  const [addingChild, setAddingChild] = useState(false);
  const [newChildKey, setNewChildKey] = useState('');
  const [newChildVal, setNewChildVal] = useState('');
  const [copiedValue, setCopiedValue] = useState(false);

  const jsonPath = useMemo(() => formatPathToJsonPath(path), [path]);
  const diffStatus = diffMap?.[jsonPath];
  const isActiveDiff = Boolean(activeDiffPath && activeDiffPath === jsonPath);
  const isActiveDiffAncestor = Boolean(
    activeDiffPath &&
      activeDiffPath !== jsonPath &&
      (jsonPath === '$' || activeDiffPath.startsWith(jsonPath + '.') || activeDiffPath.startsWith(jsonPath + '[')),
  );

  const baseExpanded = defaultExpanded !== null ? defaultExpanded : depth < 2;
  const isManuallySet = Object.prototype.hasOwnProperty.call(manualOverrides, jsonPath);
  const isOpen = forceExpand || (isManuallySet ? manualOverrides[jsonPath] : baseExpanded);
  const isNodeOpen =
    isOpen ||
    (defaultExpanded !== false && diffStatus === 'ancestor') ||
    isActiveDiffAncestor;

  useEffect(() => {
    if (isActiveDiff && rowRef.current) {
      rowRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [isActiveDiff]);

  const diffRowClass = isActiveDiff
    ? 'ring-2 ring-sky-500 bg-sky-500/15'
    : diffStatus === 'added'
      ? 'bg-emerald-500/15 border-l-2 border-emerald-500'
      : diffStatus === 'removed'
        ? 'bg-rose-500/15 border-l-2 border-rose-500'
        : diffStatus === 'modified'
          ? 'bg-amber-500/15 border-l-2 border-amber-500'
          : '';

  const childEntries = useMemo(() => {
    if (valueType === 'array') {
      return (value as unknown[]).map((v, idx) => [idx, v] as [number, unknown]);
    }
    if (valueType === 'object' && value !== null) {
      return Object.entries(value as Record<string, unknown>);
    }
    return [];
  }, [value, valueType]);

  const highlightText = (text: string) => {
    const term = searchTerm.trim();
    if (!term) return text;
    const idx = text.toLowerCase().indexOf(term.toLowerCase());
    if (idx === -1) return text;
    return (
      <>
        {text.slice(0, idx)}
        <mark className="rounded bg-amber-300/60 px-0.5 text-slate-900 dark:bg-amber-400/30 dark:text-amber-200">
          {text.slice(idx, idx + term.length)}
        </mark>
        {text.slice(idx + term.length)}
      </>
    );
  };

  const handleCopyValue = () => {
    const textToCopy =
      typeof value === 'string'
        ? value
        : value === null || typeof value !== 'object'
          ? String(value)
          : JSON.stringify(value, null, 2);
    navigator.clipboard.writeText(textToCopy);
    setCopiedValue(true);
    setTimeout(() => setCopiedValue(false), 1200);
  };

  const commitValueEdit = () => {
    onUpdateValue(path, parsePrimitiveInput(draftValue));
    setEditingValue(false);
  };

  const commitKeyEdit = () => {
    const trimmed = draftKey.trim();
    if (trimmed && trimmed !== String(nodeKey)) {
      onRenameKey(path, trimmed);
    }
    setEditingKey(false);
  };

  const commitAddChild = () => {
    if (valueType === 'object' && !newChildKey.trim()) return;
    onAddNode(path, newChildKey.trim(), parsePrimitiveInput(newChildVal));
    setNewChildKey('');
    setNewChildVal('');
    setAddingChild(false);
    onToggleNode(jsonPath, true);
  };

  const renderPrimitivePreview = () => {
    if (valueType === 'string') {
      return <span className={TYPE_BADGE_STYLES.string}>"{highlightText(String(value))}"</span>;
    }
    if (valueType === 'null') {
      return <span className={TYPE_BADGE_STYLES.null}>{highlightText('null')}</span>;
    }
    return <span className={TYPE_BADGE_STYLES[valueType]}>{highlightText(String(value))}</span>;
  };

  return (
    <div className="font-mono text-[13px] leading-6">
      <div
        ref={rowRef}
        className={`group flex items-center gap-1.5 rounded px-1.5 py-0.5 hover:bg-slate-100 dark:hover:bg-slate-800/60 ${diffRowClass}`}
        style={{ paddingLeft: `${depth * 16 + 6}px` }}
      >
        {/* Expand/Collapse toggle */}
        {isContainer ? (
          <button
            type="button"
            onClick={() => onToggleNode(jsonPath, !isNodeOpen)}
            className="flex h-4 w-4 shrink-0 items-center justify-center rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            aria-label={isNodeOpen ? 'Collapse' : 'Expand'}
          >
            {isNodeOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          </button>
        ) : (
          <span className="h-4 w-4 shrink-0" />
        )}

        {/* Key */}
        {nodeKey !== null && (
          <>
            {editingKey ? (
              <input
                autoFocus
                value={draftKey}
                onChange={(e) => setDraftKey(e.target.value)}
                onBlur={commitKeyEdit}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitKeyEdit();
                  if (e.key === 'Escape') setEditingKey(false);
                }}
                className="rounded border border-sky-500 bg-white px-1 py-0 text-xs text-slate-900 outline-none dark:bg-slate-900 dark:text-slate-100"
              />
            ) : (
              <span
                className={`shrink-0 ${
                  isArrayItem
                    ? 'text-slate-400 dark:text-slate-500'
                    : 'font-medium text-sky-700 dark:text-sky-300'
                }`}
                onDoubleClick={() => {
                  if (!isArrayItem && path.length > 0) {
                    setDraftKey(String(nodeKey));
                    setEditingKey(true);
                  }
                }}
                title={!isArrayItem ? 'Double-click to rename key' : undefined}
              >
                {isArrayItem ? `[${nodeKey}]` : highlightText(String(nodeKey))}
              </span>
            )}
            <span className="text-slate-400">:</span>
          </>
        )}

        {/* Value or Container summary */}
        {isContainer ? (
          <button
            type="button"
            onClick={() => onToggleNode(jsonPath, !isNodeOpen)}
            className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
          >
            <span className={TYPE_BADGE_STYLES[valueType]}>
              {valueType === 'array' ? `Array[${childEntries.length}]` : `Object{${childEntries.length}}`}
            </span>
          </button>
        ) : editingValue ? (
          <div className="flex items-center gap-1">
            <input
              autoFocus
              value={draftValue}
              onChange={(e) => setDraftValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitValueEdit();
                if (e.key === 'Escape') setEditingValue(false);
              }}
              className="w-48 rounded border border-sky-500 bg-white px-1.5 py-0 text-xs text-slate-900 outline-none dark:bg-slate-900 dark:text-slate-100"
            />
            <button
              type="button"
              onClick={commitValueEdit}
              className="rounded p-0.5 text-emerald-600 hover:bg-emerald-500/10 cursor-pointer"
              title="Save"
            >
              <Check className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setEditingValue(false)}
              className="rounded p-0.5 text-slate-400 hover:bg-slate-500/10 cursor-pointer"
              title="Cancel"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <span className="inline-flex items-center gap-1.5 truncate">
            {valueType === 'string' && HEX_COLOR_RE.test(String(value).trim()) && (
              <input
                type="color"
                aria-label="Pick color"
                value={normalizeHexColor(String(value).trim())}
                onChange={(e) => onUpdateValue(path, e.target.value)}
                className="h-3.5 w-3.5 shrink-0 cursor-pointer rounded border border-slate-300 bg-transparent p-0 dark:border-slate-600"
                title="Click to pick color"
              />
            )}
            <span
              className="truncate cursor-pointer hover:underline decoration-dotted"
              onDoubleClick={() => {
                setDraftValue(value === null ? 'null' : String(value));
                setEditingValue(true);
              }}
              title="Double-click to edit value"
            >
              {renderPrimitivePreview()}
            </span>
          </span>
        )}

        {/* Row Actions (on hover) */}
        <div className="ml-auto flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
          <select
            aria-label="Change node type"
            value={valueType}
            onChange={(e) =>
              onUpdateValue(path, convertValueType(value, e.target.value as JsonValueType))
            }
            className="rounded border border-slate-200 bg-white px-1 py-0 text-[10px] text-slate-600 outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 cursor-pointer"
            title="Change value type"
          >
            <option value="string">str</option>
            <option value="number">num</option>
            <option value="boolean">bool</option>
            <option value="null">null</option>
            <option value="object">obj</option>
            <option value="array">arr</option>
          </select>

          <button
            type="button"
            onClick={handleCopyValue}
            className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200 cursor-pointer"
            title="Copy value"
          >
            {copiedValue ? (
              <Check className="h-3 w-3 text-emerald-500" />
            ) : (
              <Copy className="h-3 w-3" />
            )}
          </button>

          {!isContainer && (
            <button
              type="button"
              onClick={() => {
                setDraftValue(value === null ? 'null' : String(value));
                setEditingValue(true);
              }}
              className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-sky-600 dark:hover:bg-slate-700 dark:hover:text-sky-400 cursor-pointer"
              title="Edit value"
            >
              <Pencil className="h-3 w-3" />
            </button>
          )}

          {isContainer && (
            <>
              <button
                type="button"
                onClick={() => setAddingChild((v) => !v)}
                className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-emerald-600 dark:hover:bg-slate-700 dark:hover:text-emerald-400 cursor-pointer"
                title={valueType === 'array' ? 'Append item' : 'Add property'}
              >
                <Plus className="h-3 w-3" />
              </button>
              {onSortNode && (
                <button
                  type="button"
                  onClick={() => onSortNode(path)}
                  className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-sky-600 dark:hover:bg-slate-700 dark:hover:text-sky-400 cursor-pointer"
                  title={valueType === 'array' ? 'Sort array items' : 'Sort object keys'}
                >
                  <ArrowDownAZ className="h-3 w-3" />
                </button>
              )}
            </>
          )}

          {path.length > 0 && onDuplicateNode && (
            <button
              type="button"
              onClick={() => onDuplicateNode(path)}
              className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-indigo-600 dark:hover:bg-slate-700 dark:hover:text-indigo-400 cursor-pointer"
              title="Duplicate node"
            >
              <CopyPlus className="h-3 w-3" />
            </button>
          )}

          {path.length > 0 && onMoveNode && (
            <>
              <button
                type="button"
                onClick={() => onMoveNode(path, 'up')}
                className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200 cursor-pointer"
                title="Move up"
              >
                <ArrowUp className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => onMoveNode(path, 'down')}
                className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200 cursor-pointer"
                title="Move down"
              >
                <ArrowDown className="h-3 w-3" />
              </button>
            </>
          )}

          {path.length > 0 && onExtractValue && (
            <button
              type="button"
              onClick={() => onExtractValue(value)}
              className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-emerald-600 dark:hover:bg-slate-700 dark:hover:text-emerald-400 cursor-pointer"
              title="Extract value (replace current JSON)"
            >
              <ExternalLink className="h-3 w-3" />
            </button>
          )}

          {path.length > 0 && (
            <button
              type="button"
              onClick={() => onDeleteNode(path)}
              className="rounded p-1 text-slate-400 hover:bg-rose-500/15 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
              title="Delete node"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {/* Add child inline form */}
      {addingChild && (
        <div
          className="my-1 flex flex-wrap items-center gap-1.5 rounded bg-slate-100/80 py-1 pr-2 dark:bg-slate-800/70"
          style={{ paddingLeft: `${(depth + 1) * 16 + 10}px` }}
        >
          {valueType === 'object' && (
            <input
              placeholder="key"
              value={newChildKey}
              onChange={(e) => setNewChildKey(e.target.value)}
              className="w-28 rounded border border-slate-300 bg-white px-1.5 py-0.5 text-xs outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900"
            />
          )}
          <input
            placeholder="value (e.g. text, 42, true, {})"
            value={newChildVal}
            onChange={(e) => setNewChildVal(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitAddChild();
              if (e.key === 'Escape') setAddingChild(false);
            }}
            className="w-44 rounded border border-slate-300 bg-white px-1.5 py-0.5 text-xs outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900"
          />
          <button
            type="button"
            onClick={commitAddChild}
            className="rounded bg-sky-600 px-2 py-0.5 text-xs font-medium text-white hover:bg-sky-500 cursor-pointer"
          >
            Add
          </button>
          <button
            type="button"
            onClick={() => setAddingChild(false)}
            className="rounded px-1.5 py-0.5 text-xs text-slate-500 hover:text-slate-700 dark:text-slate-400 cursor-pointer"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Children */}
      {isContainer && isNodeOpen && (
        <div>
          {childEntries.map(([k, v]) => (
            <TreeNode
              key={String(k)}
              nodeKey={k}
              value={v}
              path={[...path, k]}
              depth={depth + 1}
              defaultExpanded={defaultExpanded}
              manualOverrides={manualOverrides}
              onToggleNode={onToggleNode}
              forceExpand={forceExpand}
              searchTerm={searchTerm}
              diffMap={diffMap}
              activeDiffPath={activeDiffPath}
              isArrayItem={valueType === 'array'}
              onUpdateValue={onUpdateValue}
              onRenameKey={onRenameKey}
              onDeleteNode={onDeleteNode}
              onAddNode={onAddNode}
              onDuplicateNode={onDuplicateNode}
              onMoveNode={onMoveNode}
              onSortNode={onSortNode}
              onExtractValue={onExtractValue}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export const TreeViewPane: React.FC<TreeViewPaneProps> = ({
  data,
  isValid,
  diffMap,
  activeDiffPath,
  expandSignal = null,
  onUpdateValue,
  onRenameKey,
  onDeleteNode,
  onAddNode,
  onDuplicateNode,
  onMoveNode,
  onSortNode,
  onExtractValue,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<JsonValueType | 'all'>('all');
  const [manualOverrides, setManualOverrides] = useState<Record<string, boolean>>({});
  const lastSignalVersionRef = useRef<number>(0);

  const signalVersion = expandSignal?.version ?? 0;
  useEffect(() => {
    if (signalVersion !== lastSignalVersionRef.current) {
      lastSignalVersionRef.current = signalVersion;
      setManualOverrides({});
    }
  }, [signalVersion]);

  const handleToggleNode = (jsonPath: string, nextOpen: boolean) => {
    setManualOverrides((prev) => ({ ...prev, [jsonPath]: nextOpen }));
  };

  const defaultExpanded = expandSignal ? expandSignal.expanded : null;

  const isFiltering = searchTerm.trim() !== '' || typeFilter !== 'all';

  const filteredResult = useMemo(() => {
    if (!isValid || data === undefined) return { matched: false, data: undefined };
    if (!isFiltering) return { matched: true, data };
    return filterJsonTree(data, searchTerm, typeFilter);
  }, [data, isValid, isFiltering, searchTerm, typeFilter]);

  return (
    <div className="flex h-full flex-col bg-white dark:bg-slate-950">
      {/* Tree Controls */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-50/70 px-3 py-1.5 dark:border-slate-800 dark:bg-slate-900/60">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Tree View</span>

        <div className="relative flex-1 min-w-[140px]">
          <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Filter keys or values..."
            className="w-full rounded-md border border-slate-200 bg-white py-1 pl-7 pr-6 text-xs text-slate-800 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>

        <select
          aria-label="Filter by type"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as JsonValueType | 'all')}
          className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
        >
          <option value="all">All Types</option>
          <option value="object">Object</option>
          <option value="array">Array</option>
          <option value="string">String</option>
          <option value="number">Number</option>
          <option value="boolean">Boolean</option>
          <option value="null">Null</option>
        </select>
      </div>

      {/* Tree Content */}
      <div className="flex-1 overflow-auto p-2">
        {!isValid ? (
          <div className="flex h-full items-center justify-center text-xs text-slate-400">
            Fix JSON syntax errors to inspect and edit the tree.
          </div>
        ) : !filteredResult.matched ? (
          <div className="flex h-full items-center justify-center text-xs text-slate-400">
            No matching nodes found for current filter.
          </div>
        ) : (
          <TreeNode
            nodeKey={null}
            value={filteredResult.data}
            path={[]}
            depth={0}
            defaultExpanded={defaultExpanded}
            manualOverrides={manualOverrides}
            onToggleNode={handleToggleNode}
            forceExpand={isFiltering}
            searchTerm={searchTerm}
            diffMap={diffMap}
            activeDiffPath={activeDiffPath}
            onUpdateValue={onUpdateValue}
            onRenameKey={onRenameKey}
            onDeleteNode={onDeleteNode}
            onAddNode={onAddNode}
            onDuplicateNode={onDuplicateNode}
            onMoveNode={onMoveNode}
            onSortNode={onSortNode}
            onExtractValue={onExtractValue}
          />
        )}
      </div>
    </div>
  );
};
