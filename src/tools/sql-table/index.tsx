import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Database,
  Sparkles,
  Table2,
  TableProperties,
  Terminal,
} from 'lucide-react';
import { useTheme } from '../../core/context/ThemeContext';
import { useLocalStorage } from '../../core/hooks/useLocalStorage';
import type { ToolComponentProps } from '../../core/types/tool';
import { DataTableView } from './components/DataTableView';
import { QuickQueryBar } from './components/QuickQueryBar';
import { SchemaTableView } from './components/SchemaTableView';
import { SqlEditorPane } from './components/SqlEditorPane';
import type {
  GeneratedSqlEntry,
  QueryResultSet,
  SqlCellValue,
  SqlExecutionError,
  TableInfo,
  TableRow,
} from './types';
import { SQL_SAMPLES } from './utils/samples';
import { SqlSession } from './utils/sqlEngine';

type TableSubView = 'data' | 'schema';

type ActiveTab =
  | { kind: 'table'; name: string }
  | { kind: 'query'; id: string };

const MAX_IMPORT_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
const DEFAULT_EDITOR_HEIGHT = 190;
const MIN_EDITOR_HEIGHT = 110;
const MAX_EDITOR_HEIGHT = 480;

export function SqlTableTool(_props: ToolComponentProps) {
  const { theme } = useTheme();
  const [sqlInput, setSqlInput] = useLocalStorage<string>('sql-table:input', '');
  const [quickQuery, setQuickQuery] = useLocalStorage<string>('sql-table:quick-query', '');
  const [editorHeight, setEditorHeight] = useLocalStorage<number>(
    'sql-table:editor-height',
    DEFAULT_EDITOR_HEIGHT,
  );
  const [editorCollapsed, setEditorCollapsed] = useState(false);
  const [isResizingEditor, setIsResizingEditor] = useState(false);

  const [tables, setTables] = useState<TableInfo[]>([]);
  const [scriptResults, setScriptResults] = useState<QueryResultSet[]>([]);
  const [quickResults, setQuickResults] = useState<QueryResultSet[]>([]);
  const [activeTab, setActiveTab] = useState<ActiveTab | null>(null);
  const [tableSubView, setTableSubView] = useState<TableSubView>('data');
  const [showQuickQuery, setShowQuickQuery] = useState(false);

  const [isRunning, setIsRunning] = useState(false);
  const [isRunningQuick, setIsRunningQuick] = useState(false);
  const [error, setError] = useState<SqlExecutionError | null>(null);
  const [quickError, setQuickError] = useState<SqlExecutionError | null>(null);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [stats, setStats] = useState<{
    tableCount: number;
    executedStatements: number;
    executionTimeMs: number;
  } | null>(null);
  const [generatedSqlLog, setGeneratedSqlLog] = useState<GeneratedSqlEntry[]>([]);

  const workspaceRef = useRef<HTMLDivElement>(null);
  const sessionRef = useRef<SqlSession | null>(null);
  const hasAutoRunInitialRef = useRef(false);

  useEffect(() => {
    if (!isResizingEditor) return;
    const prevUserSelect = document.body.style.userSelect;
    const prevCursor = document.body.style.cursor;
    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'row-resize';

    const handlePointerMove = (event: PointerEvent) => {
      const container = workspaceRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const maxAllowed = Math.min(MAX_EDITOR_HEIGHT, Math.max(MIN_EDITOR_HEIGHT, rect.height * 0.6));
      const nextHeight = Math.round(
        Math.min(maxAllowed, Math.max(MIN_EDITOR_HEIGHT, event.clientY - rect.top)),
      );
      setEditorHeight(nextHeight);
    };

    const handlePointerUp = () => {
      setIsResizingEditor(false);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);

    return () => {
      document.body.style.userSelect = prevUserSelect;
      document.body.style.cursor = prevCursor;
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [isResizingEditor, setEditorHeight]);

  if (!sessionRef.current) {
    sessionRef.current = new SqlSession();
  }

  useEffect(() => {
    const session = sessionRef.current;
    return () => {
      session?.dispose();
    };
  }, []);

  const executeSql = useCallback(async (sourceSql: string) => {
    const session = sessionRef.current;
    if (!session) return;

    setIsRunning(true);
    setError(null);
    setQuickError(null);
    setMutationError(null);
    setQuickResults([]);
    setGeneratedSqlLog([]);

    try {
      const result = await session.executeScript(sourceSql);
      setTables(result.tables);
      setScriptResults(result.queryResults);
      setWarnings(result.warnings);
      setError(result.error);
      setStats(
        sourceSql.trim()
          ? {
              tableCount: result.tables.length,
              executedStatements: result.executedStatements,
              executionTimeMs: result.executionTimeMs,
            }
          : null,
      );

      // Select a sensible default tab
      setActiveTab((prev) => {
        if (prev?.kind === 'table' && result.tables.some((t) => t.name === prev.name)) {
          return prev;
        }
        if (result.tables.length > 0) {
          return { kind: 'table', name: result.tables[0].name };
        }
        if (result.queryResults.length > 0) {
          return { kind: 'query', id: result.queryResults[0].id };
        }
        return null;
      });
    } catch (err) {
      setError({
        message: err instanceof Error ? err.message : 'Failed to execute SQL script.',
      });
    } finally {
      setIsRunning(false);
    }
  }, []);

  // Auto-run once on mount if the user already has saved SQL in localStorage
  useEffect(() => {
    if (hasAutoRunInitialRef.current) return;
    hasAutoRunInitialRef.current = true;
    if (sqlInput.trim()) {
      void executeSql(sqlInput);
    }
  }, [sqlInput, executeSql]);

  const handleRun = useCallback(() => {
    void executeSql(sqlInput);
  }, [executeSql, sqlInput]);

  const handleRunQuickQuery = useCallback(async () => {
    const session = sessionRef.current;
    if (!session || !quickQuery.trim()) return;

    setIsRunningQuick(true);
    setQuickError(null);
    try {
      const res = await session.runQuickQuery(quickQuery);
      setTables(res.tables);
      setQuickError(res.error);
      if (res.results.length > 0) {
        setQuickResults(res.results);
        setActiveTab({ kind: 'query', id: res.results[0].id });
      }
    } catch (err) {
      setQuickError({
        message: err instanceof Error ? err.message : 'Quick query failed.',
      });
    } finally {
      setIsRunningQuick(false);
    }
  }, [quickQuery]);

  const handleLoadSample = (sampleSql: string) => {
    setSqlInput(sampleSql);
    void executeSql(sampleSql);
  };

  const handleImportFile = (file: File) => {
    if (file.size > MAX_IMPORT_FILE_BYTES) {
      setError({
        message: `File "${file.name}" is too large (${(file.size / 1024 / 1024).toFixed(1)} MB). Maximum supported size is 5 MB.`,
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setSqlInput(content);
      void executeSql(content);
    };
    reader.onerror = () => {
      setError({ message: `Failed to read file "${file.name}".` });
    };
    reader.readAsText(file);
  };

  const allQueryResults = useMemo(
    () => [...quickResults, ...scriptResults],
    [quickResults, scriptResults],
  );

  const activeTable = useMemo(() => {
    if (activeTab?.kind !== 'table') return null;
    return tables.find((t) => t.name === activeTab.name) ?? null;
  }, [activeTab, tables]);

  const activeQueryResult = useMemo(() => {
    if (activeTab?.kind !== 'query') return null;
    return allQueryResults.find((q) => q.id === activeTab.id) ?? null;
  }, [activeTab, allQueryResults]);

  const handleUpdateCell = useCallback(
    (row: TableRow, colIndex: number, newValue: SqlCellValue) => {
      if (!activeTable || !sessionRef.current) return;
      setMutationError(null);
      try {
        const res = sessionRef.current.updateCell(activeTable, row, colIndex, newValue);
        setTables(res.tables);
        setGeneratedSqlLog((prev) => [
          ...prev,
          {
            id: `gen-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            type: 'UPDATE',
            tableName: activeTable.name,
            sql: res.generatedSql,
            timestamp: Date.now(),
          },
        ]);
      } catch (err) {
        setMutationError(err instanceof Error ? err.message : 'Failed to update cell.');
      }
    },
    [activeTable],
  );

  const handleInsertRow = useCallback(
    (valuesByColumn: Record<string, SqlCellValue | undefined>) => {
      if (!activeTable || !sessionRef.current) return;
      setMutationError(null);
      try {
        const res = sessionRef.current.insertRow(activeTable, valuesByColumn);
        setTables(res.tables);
        setGeneratedSqlLog((prev) => [
          ...prev,
          {
            id: `gen-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            type: 'INSERT',
            tableName: activeTable.name,
            sql: res.generatedSql,
            timestamp: Date.now(),
          },
        ]);
      } catch (err) {
        setMutationError(err instanceof Error ? err.message : 'Failed to insert row.');
      }
    },
    [activeTable],
  );

  const handleDeleteRow = useCallback(
    (row: TableRow) => {
      if (!activeTable || !sessionRef.current) return;
      setMutationError(null);
      try {
        const res = sessionRef.current.deleteRow(activeTable, row);
        setTables(res.tables);
        setGeneratedSqlLog((prev) => [
          ...prev,
          {
            id: `gen-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            type: 'DELETE',
            tableName: activeTable.name,
            sql: res.generatedSql,
            timestamp: Date.now(),
          },
        ]);
      } catch (err) {
        setMutationError(err instanceof Error ? err.message : 'Failed to delete row.');
      }
    },
    [activeTable],
  );

  const handleAppendSqlToEditor = useCallback(
    (sqlToAppend: string) => {
      setSqlInput((prev) => {
        const trimmed = prev.trimEnd();
        return trimmed ? `${trimmed}\n\n-- Inline table edits\n${sqlToAppend}` : sqlToAppend;
      });
      setGeneratedSqlLog([]);
    },
    [setSqlInput],
  );

  const editorPane = (
    <SqlEditorPane
      value={sqlInput}
      onChange={setSqlInput}
      onRun={handleRun}
      onImportFile={handleImportFile}
      theme={theme}
      isRunning={isRunning}
      error={error}
      warnings={warnings}
      stats={stats}
      collapsed={editorCollapsed}
      onToggleCollapse={() => setEditorCollapsed((prev) => !prev)}
    />
  );

  const resultsPane = (
    <div className="flex h-full flex-col overflow-hidden bg-white dark:bg-slate-950">
      {/* Table & Query Tabs Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/90 px-2 py-1.5 dark:border-slate-800 dark:bg-slate-900/90">
        <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
          {tables.map((t) => {
            const isActive = activeTab?.kind === 'table' && activeTab.name === t.name;
            return (
              <button
                key={t.name}
                type="button"
                onClick={() => setActiveTab({ kind: 'table', name: t.name })}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <Table2 className="h-3.5 w-3.5" />
                <span className="font-mono">{t.name}</span>
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[10px] font-semibold ${
                    isActive
                      ? 'bg-blue-500/80 text-white'
                      : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                  }`}
                >
                  {t.rowCount}
                </span>
              </button>
            );
          })}

          {allQueryResults.map((qr) => {
            const isActive = activeTab?.kind === 'query' && activeTab.id === qr.id;
            return (
              <button
                key={qr.id}
                type="button"
                onClick={() => setActiveTab({ kind: 'query', id: qr.id })}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  isActive
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/60'
                }`}
              >
                <Terminal className="h-3.5 w-3.5" />
                <span>{qr.label}</span>
                <span
                  className={`rounded-full px-1.5 text-[10px] font-semibold ${
                    isActive
                      ? 'bg-emerald-500/80 text-white'
                      : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                  }`}
                >
                  {qr.rows.length}
                </span>
              </button>
            );
          })}

          {tables.length === 0 && allQueryResults.length === 0 && (
            <span className="px-2 text-xs text-slate-400 dark:text-slate-500">
              Output Tables &amp; Schema
            </span>
          )}
        </div>

        {/* Sub-view switcher (Data / Schema) when viewing a table */}
        <div className="flex shrink-0 items-center gap-1.5">
          {activeTable && (
            <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setTableSubView('data')}
                className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold transition ${
                  tableSubView === 'data'
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <Table2 className="h-3 w-3" />
                <span>Data</span>
              </button>
              <button
                type="button"
                onClick={() => setTableSubView('schema')}
                className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold transition ${
                  tableSubView === 'schema'
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <TableProperties className="h-3 w-3" />
                <span>Schema</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowQuickQuery((prev) => !prev)}
            disabled={tables.length === 0 && !showQuickQuery}
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
              showQuickQuery
                ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:border-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
            title="Toggle Quick Query bar to run SELECT against created tables"
          >
            <Terminal className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Quick Query</span>
          </button>
        </div>
      </div>

      {/* Quick Query Bar */}
      {showQuickQuery && (
        <QuickQueryBar
          query={quickQuery}
          onChange={setQuickQuery}
          onRun={handleRunQuickQuery}
          onClose={() => setShowQuickQuery(false)}
          tableNames={tables.map((t) => t.name)}
          isRunning={isRunningQuick}
          error={quickError}
        />
      )}

      {/* Main Results Content */}
      <div className="min-h-0 flex-1 overflow-hidden">
        {activeTable ? (
          tableSubView === 'schema' ? (
            <SchemaTableView table={activeTable} />
          ) : (
            <DataTableView
              name={activeTable.name}
              columns={activeTable.columns.map((c) => c.name)}
              columnMeta={activeTable.columns}
              rows={activeTable.rows}
              tableInfo={activeTable}
              editable
              onUpdateCell={handleUpdateCell}
              onInsertRow={handleInsertRow}
              onDeleteRow={handleDeleteRow}
              mutationError={mutationError}
              onClearMutationError={() => setMutationError(null)}
              generatedSqlLog={generatedSqlLog}
              onAppendSqlToEditor={handleAppendSqlToEditor}
              onClearSqlLog={() => setGeneratedSqlLog([])}
            />
          )
        ) : activeQueryResult ? (
          <DataTableView
            name={activeQueryResult.label}
            columns={activeQueryResult.columns}
            rows={activeQueryResult.rows.map((values) => ({ rowid: null, values }))}
            executionTimeMs={activeQueryResult.executionTimeMs}
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-4 p-6 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
              <Database className="h-6 w-6" />
            </div>
            <div className="max-w-md space-y-1">
              <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                Paste SQL to visualize tables &amp; schema
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Enter <code className="font-mono">CREATE TABLE</code>,{' '}
                <code className="font-mono">INSERT INTO</code>, or{' '}
                <code className="font-mono">SELECT</code> statements (MySQL, PostgreSQL, or SQLite)
                and press <kbd className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[10px] dark:bg-slate-800">⌘↵</kbd> to
                run 100% locally in your browser.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {SQL_SAMPLES.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => handleLoadSample(sample.sql)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-2xs transition hover:border-blue-400 hover:text-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-blue-500 dark:hover:text-blue-400"
                >
                  <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                  <span>{sample.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <h1 className="sr-only">SQL Table Viewer &amp; Playground</h1>

      {/* Workspace Body: Compact SQL Editor on top, Table-focused view below */}
      <div ref={workspaceRef} className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div
          style={
            editorCollapsed
              ? undefined
              : {
                  height: `${Math.min(MAX_EDITOR_HEIGHT, Math.max(MIN_EDITOR_HEIGHT, editorHeight))}px`,
                }
          }
          className="shrink-0 overflow-hidden"
        >
          {editorPane}
        </div>

        {/* Vertical resize handle */}
        {!editorCollapsed ? (
          <div
            role="separator"
            aria-orientation="horizontal"
            aria-label="Resize SQL editor height"
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              e.preventDefault();
              setIsResizingEditor(true);
            }}
            onDoubleClick={() => setEditorHeight(DEFAULT_EDITOR_HEIGHT)}
            title="Drag to resize SQL editor (double-click to reset)"
            className={`group flex h-2 shrink-0 cursor-row-resize items-center justify-center border-y border-slate-200 bg-slate-50 transition hover:bg-blue-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-blue-950/50 ${
              isResizingEditor ? 'bg-blue-100 dark:bg-blue-950' : ''
            }`}
          >
            <span className="h-0.5 w-10 rounded-full bg-slate-300 transition group-hover:bg-blue-500 dark:bg-slate-700 dark:group-hover:bg-blue-400" />
          </div>
        ) : (
          <div className="h-px shrink-0 bg-slate-200 dark:bg-slate-800" />
        )}

        <div className="min-h-0 flex-1 overflow-hidden">{resultsPane}</div>
      </div>
    </div>
  );
}

export default SqlTableTool;
