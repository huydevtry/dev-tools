import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { AlertCircle, Link2, Loader2, X } from 'lucide-react';
import { ResizableSplitPane } from '../../components/ui/ResizableSplitPane';
import { useTheme } from '../../core/context/ThemeContext';
import { useRouter } from '../../core/router';
import type { ToolComponentProps } from '../../core/types/tool';
import { CenterCompareBar } from './components/CenterCompareBar';
import { DocumentPane, type PaneMode } from './components/DocumentPane';
import { diffJson } from './utils/jsonDiff';

const ShareLinkModal = lazy(() => import('../../components/ui/ShareLinkModal'));
import {
  parseJsonSafe,
  type IndentOption,
} from './utils/jsonHelpers';
import {
  createShareLink,
  extractShareIdFromPath,
  fetchSharedLink,
  getUtf8ByteLength,
  MAX_SHARE_BYTES,
} from './utils/shareApi';

const STORAGE_LEFT_TEXT = 'json-view:left-text';
const STORAGE_RIGHT_TEXT = 'json-view:right-text';
const STORAGE_LEFT_TITLE = 'json-view:left-title';
const STORAGE_RIGHT_TITLE = 'json-view:right-title';

export function JsonViewTool({ routeParam }: ToolComponentProps) {
  const { theme } = useTheme();
  const { navigateToTool } = useRouter();

  const initialShareId = routeParam ?? extractShareIdFromPath(window.location.pathname);

  const [leftText, setLeftText] = useState<string>(() => {
    const saved = localStorage.getItem(STORAGE_LEFT_TEXT);
    return saved !== null ? saved : '';
  });

  const [rightText, setRightText] = useState<string>(() => {
    const saved = localStorage.getItem(STORAGE_RIGHT_TEXT);
    return saved !== null ? saved : '';
  });

  const [leftTitle, setLeftTitle] = useState<string>(
    () => localStorage.getItem(STORAGE_LEFT_TITLE) || 'New document 1',
  );
  const [rightTitle, setRightTitle] = useState<string>(
    () => localStorage.getItem(STORAGE_RIGHT_TITLE) || 'New document 2',
  );

  const [leftMode, setLeftMode] = useState<PaneMode>('text');
  const [rightMode, setRightMode] = useState<PaneMode>('text');
  const [leftIndent, setLeftIndent] = useState<IndentOption>(2);
  const [rightIndent, setRightIndent] = useState<IndentOption>(2);

  const [compareEnabled, setCompareEnabled] = useState(false);
  const [activeDiffIndex, setActiveDiffIndex] = useState(0);

  const [shareTarget, setShareTarget] = useState<'left' | 'right' | 'compare' | null>(null);
  const [shareLoading, setShareLoading] = useState<boolean>(() => Boolean(initialShareId));
  const [shareError, setShareError] = useState<string | null>(null);
  const [loadedShareId, setLoadedShareId] = useState<string | null>(null);

  useEffect(() => {
    localStorage.setItem(STORAGE_LEFT_TEXT, leftText);
  }, [leftText]);

  useEffect(() => {
    localStorage.setItem(STORAGE_RIGHT_TEXT, rightText);
  }, [rightText]);

  useEffect(() => {
    localStorage.setItem(STORAGE_LEFT_TITLE, leftTitle);
  }, [leftTitle]);

  useEffect(() => {
    localStorage.setItem(STORAGE_RIGHT_TITLE, rightTitle);
  }, [rightTitle]);

  useEffect(() => {
    const onLoadJson = (event: Event) => {
      const detail = (event as CustomEvent<{ text?: string; title?: string }>).detail;
      if (typeof detail?.text === 'string') {
        setLeftText(detail.text);
        setLeftMode('text');
        if (typeof detail.title === 'string' && detail.title.trim()) {
          setLeftTitle(detail.title.trim());
        }
        setLoadedShareId(null);
        setShareError(null);
      }
    };
    window.addEventListener('json-view:load', onLoadJson);
    return () => window.removeEventListener('json-view:load', onLoadJson);
  }, []);

  useEffect(() => {
    if (!initialShareId) return;

    let cancelled = false;
    setShareLoading(true);
    setShareError(null);

    fetchSharedLink(initialShareId)
      .then((record) => {
        if (cancelled) return;
        setLeftText(record.left.text);
        setLeftTitle(record.left.title);
        setLeftMode(record.left.mode ?? 'text');
        setLeftIndent(record.left.indent ?? 2);

        if (record.type === 'compare' && record.right) {
          setRightText(record.right.text);
          setRightTitle(record.right.title);
          setRightMode(record.right.mode ?? 'tree');
          setRightIndent(record.right.indent ?? 2);
          setCompareEnabled(true);
        } else {
          setCompareEnabled(false);
        }

        setLoadedShareId(initialShareId);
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
  }, [initialShareId]);

  const dismissShareUrl = () => {
    setLoadedShareId(null);
    setShareError(null);
    if (extractShareIdFromPath(window.location.pathname)) {
      navigateToTool('json-view', { replace: true });
    }
  };

  const leftParsed = useMemo(() => parseJsonSafe(leftText), [leftText]);
  const rightParsed = useMemo(() => parseJsonSafe(rightText), [rightText]);
  const bothValid = leftParsed.ok && rightParsed.ok;

  const diffResult = useMemo(() => {
    if (!compareEnabled || !bothValid) return null;
    return diffJson(leftParsed.data, rightParsed.data);
  }, [compareEnabled, bothValid, leftParsed.data, rightParsed.data]);

  const diffTotal = diffResult?.entries.length ?? 0;
  const clampedDiffIndex = diffTotal > 0 ? Math.min(activeDiffIndex, diffTotal - 1) : 0;
  const activeDiffPath =
    compareEnabled && diffTotal > 0 ? diffResult?.entries[clampedDiffIndex]?.pathKey ?? null : null;

  const handlePrevDiff = () => {
    if (diffTotal === 0) return;
    setActiveDiffIndex((prev) => (prev - 1 + diffTotal) % diffTotal);
  };

  const handleNextDiff = () => {
    if (diffTotal === 0) return;
    setActiveDiffIndex((prev) => (prev + 1) % diffTotal);
  };

  const handleToggleCompare = () => {
    const next = !compareEnabled;
    setCompareEnabled(next);
    setActiveDiffIndex(0);
    if (next) {
      setLeftMode('tree');
      setRightMode('tree');
    }
  };

  const handleSwap = () => {
    setLeftText(rightText);
    setRightText(leftText);
    setLeftTitle(rightTitle);
    setRightTitle(leftTitle);
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Sub-toolbar for Compare Legend */}
      {compareEnabled && (
        <div className="flex items-center justify-end gap-3 border-b border-slate-200 bg-white/80 px-4 py-1 text-[11px] dark:border-slate-800 dark:bg-slate-900/80">
          <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
            <span className="h-2 w-2 rounded-full bg-emerald-500" /> Added
          </span>
          <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400">
            <span className="h-2 w-2 rounded-full bg-rose-500" /> Removed
          </span>
          <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
            <span className="h-2 w-2 rounded-full bg-amber-500" /> Modified
          </span>
        </div>
      )}

      {/* Share Loading / Status Banner */}
      {(shareLoading || shareError || loadedShareId) && (
        <div
          className={`flex items-center justify-between gap-2 border-b px-4 py-1.5 text-xs ${
            shareError
              ? 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
              : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
          }`}
        >
          <div className="flex items-center gap-2">
            {shareLoading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Loading shared JSON...</span>
              </>
            ) : shareError ? (
              <>
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{shareError}</span>
              </>
            ) : (
              <>
                <Link2 className="h-3.5 w-3.5 shrink-0" />
                <span>
                  Viewing shared link{' '}
                  <code className="font-mono font-semibold">/s/{loadedShareId}</code>
                </span>
              </>
            )}
          </div>
          {!shareLoading && (
            <button
              type="button"
              onClick={dismissShareUrl}
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
              aria-label="Dismiss share banner"
            >
              <span>{shareError ? 'Go to workspace' : 'Dismiss'}</span>
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      )}

      {/* Dual-Pane Workspace + Center Compare Bar */}
      <ResizableSplitPane
        storageKey="json-view:split"
        className="gap-2 overflow-hidden p-2 lg:gap-0 lg:p-2"
        left={
          <section className="min-h-0 flex-1 overflow-hidden">
            <DocumentPane
              title={leftTitle}
              onTitleChange={setLeftTitle}
              rawText={leftText}
              onRawTextChange={setLeftText}
              parseResult={leftParsed}
              mode={leftMode}
              onModeChange={setLeftMode}
              theme={theme}
              indent={leftIndent}
              onIndentChange={setLeftIndent}
              diffMap={diffResult?.leftMap}
              activeDiffPath={activeDiffPath}
              onShare={() => setShareTarget('left')}
            />
          </section>
        }
        centerSlot={
          <CenterCompareBar
            onCopyRightToLeft={() => setLeftText(rightText)}
            onCopyLeftToRight={() => setRightText(leftText)}
            onSwap={handleSwap}
            compareEnabled={compareEnabled}
            onToggleCompare={handleToggleCompare}
            bothValid={bothValid}
            summary={diffResult?.summary ?? null}
            activeDiffIndex={clampedDiffIndex}
            onPrevDiff={handlePrevDiff}
            onNextDiff={handleNextDiff}
            onShareCompare={() => setShareTarget('compare')}
            canShareCompare={Boolean(leftText && rightText)}
          />
        }
        right={
          <section className="min-h-0 flex-1 overflow-hidden">
            <DocumentPane
              title={rightTitle}
              onTitleChange={setRightTitle}
              rawText={rightText}
              onRawTextChange={setRightText}
              parseResult={rightParsed}
              mode={rightMode}
              onModeChange={setRightMode}
              theme={theme}
              indent={rightIndent}
              onIndentChange={setRightIndent}
              diffMap={diffResult?.rightMap}
              activeDiffPath={activeDiffPath}
              onShare={() => setShareTarget('right')}
            />
          </section>
        }
      />

      {shareTarget !== null && (
        <Suspense fallback={null}>
          <ShareLinkModal
            open
            onClose={() => setShareTarget(null)}
            heading={shareTarget === 'compare' ? 'Share JSON Comparison' : 'Share JSON'}
            summaryLabel={
              shareTarget === 'compare'
                ? `${leftTitle} ↔ ${rightTitle}`
                : shareTarget === 'right'
                  ? rightTitle
                  : leftTitle
            }
            payloadBytes={
              shareTarget === 'compare'
                ? getUtf8ByteLength(leftText) + getUtf8ByteLength(rightText)
                : getUtf8ByteLength(shareTarget === 'right' ? rightText : leftText)
            }
            maxBytes={MAX_SHARE_BYTES}
            limitExceededMessage="JSON payload exceeds the 1 MB shortlink limit. Please minify or trim it first."
            onCreate={({ ttlSeconds }) =>
              createShareLink({
                type: shareTarget === 'compare' ? 'compare' : 'single',
                left:
                  shareTarget === 'right'
                    ? { title: rightTitle, text: rightText, mode: rightMode, indent: rightIndent }
                    : { title: leftTitle, text: leftText, mode: leftMode, indent: leftIndent },
                ...(shareTarget === 'compare'
                  ? {
                      right: {
                        title: rightTitle,
                        text: rightText,
                        mode: rightMode,
                        indent: rightIndent,
                      },
                    }
                  : {}),
                ttlSeconds,
              })
            }
          />
        </Suspense>
      )}
    </div>
  );
}

export default JsonViewTool;
