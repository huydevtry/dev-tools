import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Copy, Download, FileCode, FileJson, FileSpreadsheet, FileText } from 'lucide-react';
import { OpenInJsonViewerButton } from '../../../components/ui/OpenInJsonViewerButton';
import { useClipboard } from '../../../core/hooks/useClipboard';
import type { SqlCellValue, TableInfo } from '../types';
import {
  exportSchemaToCsv,
  exportSchemaToJson,
  exportSchemaToMarkdown,
  exportTableToInsertSql,
  exportToCsv,
  exportToJson,
  exportToMarkdown,
} from '../utils/exporters';

interface ExportMenuProps {
  mode: 'data' | 'schema';
  name: string;
  columns: string[];
  rows: SqlCellValue[][];
  tableInfo?: TableInfo;
}

function downloadFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ExportMenu({ mode, name, columns, rows, tableInfo }: ExportMenuProps) {
  const [open, setOpen] = useState(false);
  const [copiedFormat, setCopiedFormat] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const { copy } = useClipboard();

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const safeName = name.replace(/[^a-zA-Z0-9_-]+/g, '_') || 'result';

  const getExportContent = (format: 'csv' | 'json' | 'markdown' | 'sql'): string => {
    if (mode === 'schema' && tableInfo) {
      if (format === 'csv') return exportSchemaToCsv(tableInfo);
      if (format === 'json') return exportSchemaToJson(tableInfo);
      return exportSchemaToMarkdown(tableInfo);
    }
    if (format === 'csv') return exportToCsv(columns, rows);
    if (format === 'json') return exportToJson(columns, rows);
    if (format === 'sql') return exportTableToInsertSql(name, columns, rows);
    return exportToMarkdown(columns, rows);
  };

  const handleCopy = async (format: 'csv' | 'json' | 'markdown' | 'sql') => {
    await copy(getExportContent(format));
    setCopiedFormat(format);
    setTimeout(() => setCopiedFormat(null), 1600);
  };

  const handleDownload = (format: 'csv' | 'json' | 'markdown' | 'sql') => {
    const content = getExportContent(format);
    const suffix = mode === 'schema' ? '_schema' : '';
    const extMap = {
      csv: { ext: 'csv', mime: 'text/csv;charset=utf-8' },
      json: { ext: 'json', mime: 'application/json;charset=utf-8' },
      markdown: { ext: 'md', mime: 'text/markdown;charset=utf-8' },
      sql: { ext: 'sql', mime: 'application/sql;charset=utf-8' },
    };
    const { ext, mime } = extMap[format];
    downloadFile(content, `${safeName}${suffix}.${ext}`, mime);
    setOpen(false);
  };

  const jsonPreviewValue =
    mode === 'schema' && tableInfo
      ? exportSchemaToJson(tableInfo)
      : exportToJson(columns, rows);

  const items: Array<{
    key: 'csv' | 'json' | 'markdown' | 'sql';
    label: string;
    icon: typeof FileText;
  }> = [
    { key: 'csv', label: 'CSV', icon: FileSpreadsheet },
    { key: 'json', label: 'JSON', icon: FileJson },
    { key: 'markdown', label: 'Markdown Table', icon: FileText },
    ...(mode === 'data'
      ? [{ key: 'sql' as const, label: 'INSERT SQL', icon: FileCode }]
      : []),
  ];

  return (
    <div className="flex items-center gap-1.5">
      <OpenInJsonViewerButton
        value={jsonPreviewValue}
        label="JSON View"
        className="hidden sm:inline-flex"
      />
      <div className="relative" ref={menuRef}>
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Export</span>
          <ChevronDown className="h-3 w-3 opacity-70" />
        </button>

        {open && (
          <div className="absolute right-0 z-30 mt-1 w-56 rounded-lg border border-slate-200 bg-white p-1 shadow-lg dark:border-slate-700 dark:bg-slate-900">
            <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Export {mode === 'schema' ? 'Schema' : 'Data'}
            </div>
            {items.map(({ key, label, icon: Icon }) => (
              <div
                key={key}
                className="flex items-center justify-between gap-1 rounded-md px-2 py-1.5 text-xs text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Icon className="h-3.5 w-3.5 text-slate-400" />
                  {label}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleCopy(key)}
                    className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[11px] text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-700"
                    title={`Copy ${label}`}
                  >
                    {copiedFormat === key ? (
                      <Check className="h-3 w-3 text-emerald-500" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    <span>{copiedFormat === key ? 'Copied' : 'Copy'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownload(key)}
                    className="inline-flex items-center rounded px-1.5 py-0.5 text-[11px] text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/60"
                    title={`Download ${label}`}
                  >
                    <Download className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
