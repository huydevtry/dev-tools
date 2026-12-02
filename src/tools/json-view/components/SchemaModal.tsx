import React, { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, ShieldCheck, X } from 'lucide-react';
import { SAMPLE_JSON_SCHEMA, validateJsonWithSchema } from '../utils/jsonSchema';

interface SchemaModalProps {
  open: boolean;
  onClose: () => void;
  data: unknown;
  isValidJson: boolean;
}

export const SchemaModal: React.FC<SchemaModalProps> = ({
  open,
  onClose,
  data,
  isValidJson,
}) => {
  const [schemaText, setSchemaText] = useState(() =>
    JSON.stringify(SAMPLE_JSON_SCHEMA, null, 2),
  );

  const validation = useMemo(() => {
    if (!open || !isValidJson) return null;
    return validateJsonWithSchema(data, schemaText);
  }, [open, isValidJson, data, schemaText]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-500" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              JSON Schema Validation
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
              JSON Schema (Draft-07 / 2020-12)
            </label>
            <button
              type="button"
              onClick={() => setSchemaText(JSON.stringify(SAMPLE_JSON_SCHEMA, null, 2))}
              className="text-xs font-medium text-sky-600 hover:underline dark:text-sky-400 cursor-pointer"
            >
              Reset Sample Schema
            </button>
          </div>

          <textarea
            value={schemaText}
            onChange={(e) => setSchemaText(e.target.value)}
            rows={10}
            spellCheck={false}
            className="w-full rounded-md border border-slate-300 bg-slate-50 p-2.5 font-mono text-xs text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />

          {!isValidJson ? (
            <div className="rounded-md bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300">
              Document contains JSON syntax errors. Fix or repair the JSON first.
            </div>
          ) : validation?.schemaError ? (
            <div className="flex items-start gap-2 rounded-md bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{validation.schemaError}</span>
            </div>
          ) : validation?.ok ? (
            <div className="flex items-center gap-2 rounded-md bg-emerald-500/10 p-3 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Document matches the JSON Schema!</span>
            </div>
          ) : validation ? (
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                {validation.errors.length} validation error
                {validation.errors.length === 1 ? '' : 's'} found:
              </div>
              <ul className="max-h-40 space-y-1 overflow-y-auto rounded-md border border-rose-500/20 bg-rose-500/5 p-2 font-mono text-xs">
                {validation.errors.map((err, i) => (
                  <li key={i} className="text-rose-700 dark:text-rose-300">
                    <span className="font-semibold">{err.path}</span>: {err.message}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
