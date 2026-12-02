import React, { useMemo, useState } from 'react';
import { ArrowRightCircle, Check, Copy, Play, Terminal } from 'lucide-react';
import { evaluateJsonPath, SAMPLE_QUERIES } from '../utils/jsonQuery';
import {
  applyStructuredTransform,
  evaluateJmesPath,
  SAMPLE_JMESPATH_QUERIES,
  type TransformOperator,
} from '../utils/jsonTransform';

export type QueryMode = 'jsonpath' | 'jmespath' | 'transform';

interface QueryPaneProps {
  data: unknown;
  isValid: boolean;
  onApplyTransform?: (nextData: unknown) => void;
}

export const QueryPane: React.FC<QueryPaneProps> = ({
  data,
  isValid,
  onApplyTransform,
}) => {
  const [queryMode, setQueryMode] = useState<QueryMode>('jmespath');
  const [jsonPathExpr, setJsonPathExpr] = useState('$.store.books[*].title');
  const [jmesPathExpr, setJmesPathExpr] = useState('store.books[?inStock].{title: title, price: price}');

  // Structured transform state
  const [targetPath, setTargetPath] = useState('store.books');
  const [filterField, setFilterField] = useState('');
  const [filterOp, setFilterOp] = useState<TransformOperator>('contains');
  const [filterValue, setFilterValue] = useState('');
  const [sortField, setSortField] = useState('');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc' | 'none'>('none');
  const [pickFields, setPickFields] = useState('');

  const [copied, setCopied] = useState(false);

  const computed = useMemo(() => {
    if (!isValid) {
      return { ok: false, output: undefined as unknown, error: 'Waiting for valid JSON...', count: 0 };
    }

    if (queryMode === 'jsonpath') {
      const res = evaluateJsonPath(data, jsonPathExpr);
      return {
        ok: res.ok,
        output: res.values,
        error: res.error,
        count: res.values.length,
      };
    }

    if (queryMode === 'jmespath') {
      const res = evaluateJmesPath(data, jmesPathExpr);
      return {
        ok: res.ok,
        output: res.result,
        error: res.error,
        count: Array.isArray(res.result) ? res.result.length : res.result !== undefined ? 1 : 0,
      };
    }

    const res = applyStructuredTransform(data, {
      targetPath,
      filterField,
      filterOp,
      filterValue,
      sortField,
      sortOrder,
      pickFields,
    });
    return {
      ok: res.ok,
      output: res.result,
      error: res.error,
      count: Array.isArray(res.result) ? res.result.length : 0,
    };
  }, [
    isValid,
    queryMode,
    data,
    jsonPathExpr,
    jmesPathExpr,
    targetPath,
    filterField,
    filterOp,
    filterValue,
    sortField,
    sortOrder,
    pickFields,
  ]);

  const formattedResult = useMemo(() => {
    if (!computed.ok || computed.output === undefined) return '';
    return JSON.stringify(computed.output, null, 2);
  }, [computed]);

  const handleCopy = () => {
    if (!formattedResult) return;
    navigator.clipboard.writeText(formattedResult);
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };

  return (
    <div className="flex h-full flex-col border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
      {/* Top Bar: Mode Switcher + Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/70 px-3 py-1.5 dark:border-slate-800 dark:bg-slate-900/60">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
            <Terminal className="h-3.5 w-3.5 text-sky-500" />
            <span>Query & Transform</span>
          </div>

          <div className="inline-flex rounded border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-950">
            {(
              [
                { id: 'jmespath', label: 'JMESPath' },
                { id: 'jsonpath', label: 'JSONPath' },
                { id: 'transform', label: 'Filter / Sort' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setQueryMode(tab.id)}
                className={`rounded px-2 py-0.5 text-[11px] font-medium cursor-pointer ${
                  queryMode === tab.id
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {computed.ok && (
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {computed.count} item{computed.count === 1 ? '' : 's'}
            </span>
          )}

          <button
            type="button"
            onClick={handleCopy}
            disabled={!computed.ok || !formattedResult}
            className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-600 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
          >
            {copied ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
            {copied ? 'Copied' : 'Copy'}
          </button>

          {onApplyTransform && (
            <button
              type="button"
              onClick={() => computed.ok && computed.output !== undefined && onApplyTransform(computed.output)}
              disabled={!computed.ok || computed.output === undefined}
              className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-emerald-500 disabled:opacity-40 cursor-pointer"
              title="Replace current document with this result (Undoable)"
            >
              <ArrowRightCircle className="h-3 w-3" />
              Apply to Document
            </button>
          )}
        </div>
      </div>

      {/* Query / Transform Controls */}
      {queryMode !== 'transform' ? (
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-white px-3 py-1.5 dark:border-slate-800 dark:bg-slate-950">
          <div className="relative flex flex-1 min-w-[200px] items-center">
            <Play className="pointer-events-none absolute left-2.5 h-3 w-3 text-emerald-500" />
            <input
              type="text"
              value={queryMode === 'jmespath' ? jmesPathExpr : jsonPathExpr}
              onChange={(e) =>
                queryMode === 'jmespath'
                  ? setJmesPathExpr(e.target.value)
                  : setJsonPathExpr(e.target.value)
              }
              placeholder={
                queryMode === 'jmespath'
                  ? 'e.g. store.books[?price < `35`].title'
                  : 'e.g. $.store.books[?(@.price < 35)].title'
              }
              className="w-full rounded-md border border-slate-200 bg-white py-1 pl-7 pr-2 font-mono text-xs text-slate-800 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <select
            aria-label="Sample queries"
            value=""
            onChange={(e) => {
              if (!e.target.value) return;
              if (queryMode === 'jmespath') setJmesPathExpr(e.target.value);
              else setJsonPathExpr(e.target.value);
            }}
            className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-600 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 cursor-pointer"
          >
            <option value="" disabled>
              Examples...
            </option>
            {(queryMode === 'jmespath' ? SAMPLE_JMESPATH_QUERIES : SAMPLE_QUERIES).map((q) => (
              <option key={q.expression} value={q.expression}>
                {q.label}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2 border-b border-slate-200 bg-white p-2.5 text-xs dark:border-slate-800 dark:bg-slate-950 sm:grid-cols-2">
          <div className="flex items-center gap-1.5">
            <span className="w-20 shrink-0 text-[11px] font-medium text-slate-500">Array Path</span>
            <input
              value={targetPath}
              onChange={(e) => setTargetPath(e.target.value)}
              placeholder="(root) or store.books"
              className="w-full rounded border border-slate-200 bg-white px-2 py-1 font-mono text-xs outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <span className="w-20 shrink-0 text-[11px] font-medium text-slate-500">Pick Fields</span>
            <input
              value={pickFields}
              onChange={(e) => setPickFields(e.target.value)}
              placeholder="e.g. title, price"
              className="w-full rounded border border-slate-200 bg-white px-2 py-1 font-mono text-xs outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <span className="w-20 shrink-0 text-[11px] font-medium text-slate-500">Filter</span>
            <input
              value={filterField}
              onChange={(e) => setFilterField(e.target.value)}
              placeholder="field"
              className="w-24 rounded border border-slate-200 bg-white px-2 py-1 font-mono text-xs outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900"
            />
            <select
              value={filterOp}
              onChange={(e) => setFilterOp(e.target.value as TransformOperator)}
              className="rounded border border-slate-200 bg-white px-1.5 py-1 text-xs outline-none dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="contains">contains</option>
              <option value="equals">=</option>
              <option value="not_equals">!=</option>
              <option value="gt">&gt;</option>
              <option value="lt">&lt;</option>
              <option value="exists">exists</option>
            </select>
            {filterOp !== 'exists' && (
              <input
                value={filterValue}
                onChange={(e) => setFilterValue(e.target.value)}
                placeholder="value"
                className="min-w-0 flex-1 rounded border border-slate-200 bg-white px-2 py-1 font-mono text-xs outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900"
              />
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <span className="w-20 shrink-0 text-[11px] font-medium text-slate-500">Sort By</span>
            <input
              value={sortField}
              onChange={(e) => setSortField(e.target.value)}
              placeholder="field"
              className="min-w-0 flex-1 rounded border border-slate-200 bg-white px-2 py-1 font-mono text-xs outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900"
            />
            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as 'asc' | 'desc' | 'none')}
              className="rounded border border-slate-200 bg-white px-2 py-1 text-xs outline-none dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="none">No sort</option>
              <option value="asc">Asc</option>
              <option value="desc">Desc</option>
            </select>
          </div>
        </div>
      )}

      {/* Preview Output */}
      <div className="flex-1 overflow-auto p-3 font-mono text-xs">
        {!computed.ok ? (
          <p className="text-rose-600 dark:text-rose-400">{computed.error}</p>
        ) : formattedResult === '' ? (
          <p className="text-slate-400">No result (undefined).</p>
        ) : (
          <pre className="whitespace-pre-wrap break-words text-slate-800 dark:text-slate-200">
            {formattedResult}
          </pre>
        )}
      </div>
    </div>
  );
};
