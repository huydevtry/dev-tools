import React, { useMemo, useState } from 'react';
import { Check, Copy, Play, Terminal } from 'lucide-react';
import { evaluateJsonPath, SAMPLE_QUERIES } from '../utils/jsonQuery';

interface QueryPaneProps {
  data: unknown;
  isValid: boolean;
}

export const QueryPane: React.FC<QueryPaneProps> = ({ data, isValid }) => {
  const [expression, setExpression] = useState('$.store.books[*].title');
  const [copied, setCopied] = useState(false);

  const result = useMemo(() => {
    if (!isValid) {
      return { ok: false, values: [], paths: [], error: 'Waiting for valid JSON...' };
    }
    return evaluateJsonPath(data, expression);
  }, [data, isValid, expression]);

  const formattedResult = useMemo(() => {
    if (!result.ok) return '';
    return JSON.stringify(result.values, null, 2);
  }, [result]);

  const handleCopy = () => {
    if (!formattedResult) return;
    navigator.clipboard.writeText(formattedResult);
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };

  return (
    <div className="flex h-full flex-col border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-50/70 px-3 py-1.5 dark:border-slate-800 dark:bg-slate-900/60">
        <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
          <Terminal className="h-3.5 w-3.5 text-sky-500" />
          <span>JSONPath Query</span>
        </div>

        <div className="relative flex flex-1 min-w-[200px] items-center">
          <Play className="pointer-events-none absolute left-2.5 h-3 w-3 text-emerald-500" />
          <input
            type="text"
            value={expression}
            onChange={(e) => setExpression(e.target.value)}
            placeholder="e.g. $.store.books[?(@.price < 35)].title"
            className="w-full rounded-md border border-slate-200 bg-white py-1 pl-7 pr-2 font-mono text-xs text-slate-800 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>

        <select
          aria-label="Sample JSONPath queries"
          value=""
          onChange={(e) => {
            if (e.target.value) setExpression(e.target.value);
          }}
          className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-600 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 cursor-pointer"
        >
          <option value="" disabled>
            Examples...
          </option>
          {SAMPLE_QUERIES.map((q) => (
            <option key={q.expression} value={q.expression}>
              {q.label}
            </option>
          ))}
        </select>

        {result.ok && (
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            {result.values.length} match{result.values.length === 1 ? '' : 'es'}
          </span>
        )}

        <button
          type="button"
          onClick={handleCopy}
          disabled={!result.ok || result.values.length === 0}
          className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-600 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
        >
          {copied ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>

      <div className="flex-1 overflow-auto p-3 font-mono text-xs">
        {!result.ok ? (
          <p className="text-rose-600 dark:text-rose-400">{result.error}</p>
        ) : result.values.length === 0 ? (
          <p className="text-slate-400">No matches found for expression.</p>
        ) : (
          <pre className="whitespace-pre-wrap break-words text-slate-800 dark:text-slate-200">
            {formattedResult}
          </pre>
        )}
      </div>
    </div>
  );
};
