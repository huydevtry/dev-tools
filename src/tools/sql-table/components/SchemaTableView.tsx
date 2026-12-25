import { KeyRound, Link2, ListTree, TableProperties } from 'lucide-react';
import type { TableInfo } from '../types';
import { ExportMenu } from './ExportMenu';

interface SchemaTableViewProps {
  table: TableInfo;
}

export function SchemaTableView({ table }: SchemaTableViewProps) {
  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/60 px-3 py-2 dark:border-slate-800 dark:bg-slate-900/60">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100">
            <TableProperties className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
            {table.name}
          </span>
          <span className="rounded bg-slate-200/80 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            {table.columns.length} columns
          </span>
          {table.autoCreated && (
            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
              Auto-created from INSERT
            </span>
          )}
          {table.engine && (
            <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[11px] font-medium text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
              ENGINE={table.engine}
            </span>
          )}
          {table.comment && (
            <span className="text-slate-500 dark:text-slate-400">— {table.comment}</span>
          )}
        </div>

        <ExportMenu
          mode="schema"
          name={table.name}
          columns={[]}
          rows={[]}
          tableInfo={table}
        />
      </div>

      {/* Scrollable schema content */}
      <div className="flex-1 space-y-5 overflow-auto p-3">
        {/* Columns table */}
        <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:bg-slate-900/90 dark:text-slate-400">
              <tr>
                <th className="border-b border-slate-200 px-3 py-2 dark:border-slate-800">#</th>
                <th className="border-b border-slate-200 px-3 py-2 dark:border-slate-800">Column</th>
                <th className="border-b border-slate-200 px-3 py-2 dark:border-slate-800">Type</th>
                <th className="border-b border-slate-200 px-3 py-2 dark:border-slate-800">Nullable</th>
                <th className="border-b border-slate-200 px-3 py-2 dark:border-slate-800">Keys & Constraints</th>
                <th className="border-b border-slate-200 px-3 py-2 dark:border-slate-800">Default</th>
                <th className="border-b border-slate-200 px-3 py-2 dark:border-slate-800">Comment</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {table.columns.map((col, idx) => (
                <tr
                  key={col.name}
                  className="bg-white transition hover:bg-slate-50/80 dark:bg-slate-950/40 dark:hover:bg-slate-900/70"
                >
                  <td className="px-3 py-2 font-mono text-[11px] text-slate-400">{idx + 1}</td>
                  <td className="px-3 py-2 font-mono font-semibold text-slate-900 dark:text-slate-100">
                    {col.name}
                  </td>
                  <td className="px-3 py-2 font-mono text-blue-700 dark:text-blue-400">
                    {col.originalType || col.type || 'ANY'}
                    {col.originalType &&
                      col.type &&
                      col.originalType.toUpperCase() !== col.type.toUpperCase() && (
                        <span
                          className="ml-1.5 text-[10px] text-slate-400"
                          title="Normalized SQLite type"
                        >
                          ({col.type})
                        </span>
                      )}
                  </td>
                  <td className="px-3 py-2">
                    {col.notNull ? (
                      <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                        NOT NULL
                      </span>
                    ) : (
                      <span className="text-slate-400 dark:text-slate-500">NULL</span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex flex-wrap items-center gap-1">
                      {col.primaryKey > 0 && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                          <KeyRound className="h-2.5 w-2.5" />
                          PK
                        </span>
                      )}
                      {col.autoIncrement && (
                        <span className="rounded bg-purple-100 px-1.5 py-0.5 text-[10px] font-semibold text-purple-800 dark:bg-purple-950/70 dark:text-purple-300">
                          AI
                        </span>
                      )}
                      {col.unique && (
                        <span className="rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-semibold text-sky-800 dark:bg-sky-950/70 dark:text-sky-300">
                          UNIQUE
                        </span>
                      )}
                      {col.foreignKey && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                          <Link2 className="h-2.5 w-2.5" />
                          {col.foreignKey.toTable}.{col.foreignKey.toColumn}
                        </span>
                      )}
                      {col.primaryKey === 0 &&
                        !col.autoIncrement &&
                        !col.unique &&
                        !col.foreignKey && <span className="text-slate-300 dark:text-slate-700">—</span>}
                    </div>
                  </td>
                  <td className="px-3 py-2 font-mono text-slate-600 dark:text-slate-300">
                    {col.defaultValue !== null ? (
                      <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] dark:bg-slate-800">
                        {col.defaultValue}
                      </code>
                    ) : (
                      <span className="text-slate-300 dark:text-slate-700">—</span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-slate-600 dark:text-slate-400">
                    {col.comment || <span className="text-slate-300 dark:text-slate-700">—</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Indexes */}
        {table.indexes.length > 0 && (
          <div>
            <h3 className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              <ListTree className="h-3.5 w-3.5" />
              Indexes ({table.indexes.length})
            </h3>
            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:bg-slate-900/90 dark:text-slate-400">
                  <tr>
                    <th className="border-b border-slate-200 px-3 py-1.5 dark:border-slate-800">Index Name</th>
                    <th className="border-b border-slate-200 px-3 py-1.5 dark:border-slate-800">Type</th>
                    <th className="border-b border-slate-200 px-3 py-1.5 dark:border-slate-800">Columns</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {table.indexes.map((idx) => (
                    <tr key={idx.name} className="bg-white dark:bg-slate-950/40">
                      <td className="px-3 py-1.5 font-mono text-slate-800 dark:text-slate-200">
                        {idx.name}
                      </td>
                      <td className="px-3 py-1.5">
                        {idx.unique ? (
                          <span className="rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-semibold text-sky-800 dark:bg-sky-950/70 dark:text-sky-300">
                            UNIQUE
                          </span>
                        ) : (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            INDEX
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-1.5 font-mono text-slate-700 dark:text-slate-300">
                        {idx.columns.join(', ')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Foreign Keys */}
        {table.foreignKeys.length > 0 && (
          <div>
            <h3 className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              <Link2 className="h-3.5 w-3.5" />
              Foreign Keys ({table.foreignKeys.length})
            </h3>
            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:bg-slate-900/90 dark:text-slate-400">
                  <tr>
                    <th className="border-b border-slate-200 px-3 py-1.5 dark:border-slate-800">Column</th>
                    <th className="border-b border-slate-200 px-3 py-1.5 dark:border-slate-800">References</th>
                    <th className="border-b border-slate-200 px-3 py-1.5 dark:border-slate-800">On Update</th>
                    <th className="border-b border-slate-200 px-3 py-1.5 dark:border-slate-800">On Delete</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {table.foreignKeys.map((fk, i) => (
                    <tr key={`${fk.fromColumn}-${i}`} className="bg-white dark:bg-slate-950/40">
                      <td className="px-3 py-1.5 font-mono font-medium text-slate-800 dark:text-slate-200">
                        {fk.fromColumn}
                      </td>
                      <td className="px-3 py-1.5 font-mono text-emerald-700 dark:text-emerald-400">
                        {fk.toTable}.{fk.toColumn}
                      </td>
                      <td className="px-3 py-1.5 text-slate-500 dark:text-slate-400">{fk.onUpdate}</td>
                      <td className="px-3 py-1.5 text-slate-500 dark:text-slate-400">{fk.onDelete}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
