import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Copy,
  Download,
  FileText,
  Link2,
  Loader2,
  Printer,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import { CopyButton } from '../../components/ui/CopyButton';
import { ResizableSplitPane } from '../../components/ui/ResizableSplitPane';
import { useTheme } from '../../core/context/ThemeContext';
import { useClipboard } from '../../core/hooks/useClipboard';
import { useLocalStorage } from '../../core/hooks/useLocalStorage';
import { useRouter } from '../../core/router';
import type { ToolComponentProps } from '../../core/types/tool';
import {
  MarkdownEditorPane,
  type MarkdownEditorHandle,
} from './components/MarkdownEditorPane';
import { MarkdownPreviewPane } from './components/MarkdownPreviewPane';
const ShareLinkModal = lazy(() => import('../../components/ui/ShareLinkModal'));
import {
  MarkdownToolbar,
  type MarkdownFormatAction,
  type MarkdownViewMode,
} from './components/MarkdownToolbar';
import {
  computeMarkdownStats,
  renderMarkdownToHtml,
  wrapStandaloneHtml,
} from './utils/markdownParser';
import {
  createMarkdownShareLink,
  deriveMarkdownTitle,
  extractMarkdownShareIdFromPath,
  fetchSharedMarkdown,
  formatBytes,
  MAX_SHARE_BYTES,
} from './utils/shareApi';
import { DEFAULT_MARKDOWN_SAMPLE } from './utils/templates';

function triggerDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function MarkdownPreviewTool({ routeParam: initialShareId }: ToolComponentProps) {
  const { theme } = useTheme();
  const { navigateToTool } = useRouter();
  const [markdown, setMarkdown] = useLocalStorage<string>('markdown-preview:input', '');
  const [viewMode, setViewMode] = useState<MarkdownViewMode>(
    initialShareId ? 'preview' : 'split',
  );
  const [dropError, setDropError] = useState<string | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [shareLoading, setShareLoading] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);
  const [loadedShare, setLoadedShare] = useState<{ id: string; title: string } | null>(null);
  const editorHandleRef = useRef<MarkdownEditorHandle>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const { copied: htmlCopied, copy: copyHtml } = useClipboard();

  useEffect(() => {
    if (!initialShareId) return;

    let cancelled = false;
    setShareLoading(true);
    setShareError(null);
    setViewMode('preview');

    fetchSharedMarkdown(initialShareId)
      .then((record) => {
        if (cancelled) return;
        setMarkdown(record.left.text);
        setLoadedShare({ id: initialShareId, title: record.left.title || 'Shared Markdown' });
      })
      .catch((err) => {
        if (cancelled) return;
        setShareError(
          err instanceof Error ? err.message : 'Shared link not found or expired.',
        );
      })
      .finally(() => {
        if (!cancelled) setShareLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [initialShareId, setMarkdown]);

  const dismissShareBanner = () => {
    setLoadedShare(null);
    setShareError(null);
    if (extractMarkdownShareIdFromPath(window.location.pathname)) {
      navigateToTool('markdown-preview', { replace: true });
    }
  };

  useEffect(() => {
    if (!exportOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExportOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [exportOpen]);

  const renderedHtml = useMemo(() => renderMarkdownToHtml(markdown), [markdown]);
  const stats = useMemo(() => computeMarkdownStats(markdown), [markdown]);

  const handleFormat = (action: MarkdownFormatAction) => {
    editorHandleRef.current?.applyFormat(action);
  };

  const handleFileDrop = async (file: File) => {
    setDropError(null);
    if (file.size > 2 * 1024 * 1024) {
      setDropError('File is too large (max 2 MB).');
      return;
    }
    try {
      const text = await file.text();
      setMarkdown(text);
    } catch {
      setDropError('Could not read the dropped file as UTF-8 text.');
    }
  };

  const handleDownloadMd = () => {
    triggerDownload('document.md', markdown, 'text/markdown;charset=utf-8');
  };

  const handleDownloadHtml = () => {
    const standalone = wrapStandaloneHtml('Markdown Document', renderedHtml);
    triggerDownload('document.html', standalone, 'text/html;charset=utf-8');
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <h1 className="sr-only">Markdown Editor &amp; Preview</h1>
      <div className="print:hidden">
        <MarkdownToolbar
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          onFormat={handleFormat}
          onApplyTemplate={(content) => setMarkdown(content)}
          actions={
            <>
              <button
                type="button"
                onClick={() => setMarkdown(DEFAULT_MARKDOWN_SAMPLE)}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <FileText className="h-3.5 w-3.5" />
                Sample
              </button>
              <button
                type="button"
                onClick={() => setMarkdown('')}
                disabled={!markdown}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear
              </button>
              <CopyButton value={markdown} label="Copy MD" />

              <button
                type="button"
                onClick={() => setShareModalOpen(true)}
                disabled={!markdown.trim()}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>Share</span>
              </button>

              <div ref={exportMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setExportOpen((prev) => !prev)}
                  disabled={!markdown}
                  aria-expanded={exportOpen}
                  aria-haspopup="menu"
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Export</span>
                  <ChevronDown className="h-3 w-3 opacity-70" />
                </button>

                {exportOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 z-30 mt-1.5 w-44 rounded-lg border border-slate-200 bg-white p-1 shadow-lg dark:border-slate-700 dark:bg-slate-800"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        void copyHtml(renderedHtml);
                        setExportOpen(false);
                      }}
                      className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      {htmlCopied ? (
                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>{htmlCopied ? 'Copied HTML' : 'Copy HTML'}</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        handleDownloadMd();
                        setExportOpen(false);
                      }}
                      className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Download .md</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        handleDownloadHtml();
                        setExportOpen(false);
                      }}
                      className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Download .html</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setExportOpen(false);
                        handlePrint();
                      }}
                      className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      <span>Print / Save PDF</span>
                    </button>
                  </div>
                )}
              </div>
            </>
          }
        />
      </div>

      {shareLoading && (
        <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-4 py-1.5 text-xs text-slate-600 print:hidden dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-500" />
          <span>Loading shared Markdown…</span>
        </div>
      )}

      {shareError && (
        <div className="flex items-center justify-between gap-2 border-b border-rose-200 bg-rose-50 px-4 py-1.5 text-xs text-rose-700 print:hidden dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
          <span>{shareError}</span>
          <button
            type="button"
            onClick={dismissShareBanner}
            className="rounded p-0.5 hover:bg-rose-200/60 dark:hover:bg-rose-900/50"
            aria-label="Dismiss share error"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {loadedShare && !shareLoading && !shareError && (
        <div className="flex items-center justify-between gap-2 border-b border-emerald-200 bg-emerald-50/70 px-4 py-1.5 text-xs text-emerald-800 print:hidden dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
          <div className="flex items-center gap-1.5 truncate">
            <Link2 className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">
              Viewing shared document <strong>{loadedShare.title}</strong> ({loadedShare.id})
            </span>
          </div>
          <button
            type="button"
            onClick={dismissShareBanner}
            className="inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium hover:bg-emerald-200/60 dark:hover:bg-emerald-900/50"
          >
            <span>Exit share view</span>
            <X className="h-3 w-3" />
          </button>
        </div>
      )}

      {dropError && (
        <div className="border-b border-rose-200 bg-rose-50 px-4 py-1.5 text-xs text-rose-700 print:hidden dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
          {dropError}
        </div>
      )}

      {viewMode === 'split' ? (
        <ResizableSplitPane
          storageKey="markdown-preview:split"
          className="min-h-0 overflow-hidden"
          leftClassName="print:hidden"
          rightClassName="print:block print:overflow-visible"
          left={
            <div className="min-h-0 flex-1 overflow-hidden border-b border-slate-200 lg:border-r lg:border-b-0 dark:border-slate-800">
              <MarkdownEditorPane
                ref={editorHandleRef}
                value={markdown}
                onChange={setMarkdown}
                theme={theme}
                onFileDrop={(file) => void handleFileDrop(file)}
              />
            </div>
          }
          right={
            <div className="min-h-0 flex-1 overflow-hidden lg:border-l lg:border-slate-200 dark:lg:border-slate-800">
              <MarkdownPreviewPane html={renderedHtml} />
            </div>
          }
        />
      ) : (
        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden">
          {viewMode === 'editor' && (
            <div className="min-h-0 overflow-hidden print:hidden">
              <MarkdownEditorPane
                ref={editorHandleRef}
                value={markdown}
                onChange={setMarkdown}
                theme={theme}
                onFileDrop={(file) => void handleFileDrop(file)}
              />
            </div>
          )}

          {viewMode === 'preview' && (
            <div className="min-h-0 overflow-hidden print:block print:overflow-visible">
              <MarkdownPreviewPane html={renderedHtml} />
            </div>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-4 py-1.5 text-[11px] text-slate-500 print:hidden dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        <div className="flex flex-wrap items-center gap-4">
          <span>{stats.words.toLocaleString()} words</span>
          <span>{stats.chars.toLocaleString()} characters</span>
          <span>{stats.lines.toLocaleString()} lines</span>
          <span
            className={
              stats.bytes > MAX_SHARE_BYTES
                ? 'font-medium text-amber-600 dark:text-amber-400'
                : undefined
            }
            title={`Share limit: ${formatBytes(MAX_SHARE_BYTES)}`}
          >
            {formatBytes(stats.bytes)}
            {stats.bytes > MAX_SHARE_BYTES
              ? ` (exceeds ${formatBytes(MAX_SHARE_BYTES)} share limit)`
              : ''}
          </span>
        </div>
        <div>
          {stats.readingTimeMinutes > 0
            ? `~${stats.readingTimeMinutes} min read`
            : '0 min read'}
        </div>
      </div>

      {shareModalOpen && (
        <Suspense fallback={null}>
          <ShareLinkModal
            open
            onClose={() => setShareModalOpen(false)}
            heading="Share Markdown"
            defaultTitle={deriveMarkdownTitle(markdown)}
            allowCustomTitle
            titlePlaceholder="Shared Markdown"
            payloadBytes={stats.bytes}
            maxBytes={MAX_SHARE_BYTES}
            disabled={!markdown.trim()}
            limitExceededMessage={`Document exceeds the ${formatBytes(MAX_SHARE_BYTES)} share limit. Please shorten the Markdown content first.`}
            onCreate={({ title, ttlSeconds }) =>
              createMarkdownShareLink(
                {
                  title: title.trim() || 'Shared Markdown',
                  text: markdown,
                  mode: 'preview',
                },
                ttlSeconds,
              )
            }
          />
        </Suspense>
      )}
    </div>
  );
}

export default MarkdownPreviewTool;
