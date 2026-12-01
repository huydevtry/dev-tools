import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Link2, Loader2, Moon, Sun, X } from 'lucide-react';
import { CenterCompareBar } from './components/CenterCompareBar';
import { DocumentPane, type PaneMode } from './components/DocumentPane';
import { ShareModal } from './components/ShareModal';
import { diffJson } from './utils/jsonDiff';
import {
  parseJsonSafe,
  SAMPLE_JSON,
  SAMPLE_JSON_RIGHT,
  type IndentOption,
} from './utils/jsonHelpers';
import { extractShareIdFromPath, fetchSharedLink } from './utils/shareApi';

const STORAGE_LEFT_TEXT = 'json-view:left-text';
const STORAGE_RIGHT_TEXT = 'json-view:right-text';
const STORAGE_LEFT_TITLE = 'json-view:left-title';
const STORAGE_RIGHT_TITLE = 'json-view:right-title';
const STORAGE_THEME = 'json-view:theme';

export function App() {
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

  const [shareTarget, setShareTarget] = useState<'left' | 'right' | 'compare' | null>(null);
  const [shareLoading, setShareLoading] = useState<boolean>(() =>
    Boolean(extractShareIdFromPath(window.location.pathname)),
  );
  const [shareError, setShareError] = useState<string | null>(null);
  const [loadedShareId, setLoadedShareId] = useState<string | null>(null);

  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem(STORAGE_THEME);
    return saved === 'light' ? 'light' : 'dark';
  });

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
    localStorage.setItem(STORAGE_THEME, theme);
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  useEffect(() => {
    const shareId = extractShareIdFromPath(window.location.pathname);
    if (!shareId) return;

    let cancelled = false;
    setShareLoading(true);
    setShareError(null);

    fetchSharedLink(shareId)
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

        setLoadedShareId(shareId);
      })
      .catch((err) => {
        if (cancelled) return;
        setShareError(err instanceof Error ? err.message : 'Shared link not found or expired.');
      })
      .finally(() => {
        if (!cancelled) setShareLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const dismissShareUrl = () => {
    setLoadedShareId(null);
    setShareError(null);
    if (extractShareIdFromPath(window.location.pathname)) {
      window.history.replaceState(null, '', '/');
    }
  };

  const leftParsed = useMemo(() => parseJsonSafe(leftText), [leftText]);
  const rightParsed = useMemo(() => parseJsonSafe(rightText), [rightText]);
  const bothValid = leftParsed.ok && rightParsed.ok;

  const diffResult = useMemo(() => {
    if (!compareEnabled || !bothValid) return null;
    return diffJson(leftParsed.data, rightParsed.data);
  }, [compareEnabled, bothValid, leftParsed.data, rightParsed.data]);

  const handleToggleCompare = () => {
    const next = !compareEnabled;
    setCompareEnabled(next);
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
    <div className="flex h-screen flex-col overflow-hidden bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Global Header */}
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-2 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/15 font-mono text-sm font-bold text-emerald-600 dark:text-emerald-400">
            {'{}'}
          </div>
          <h1 className="text-sm font-semibold tracking-tight">JSON View</h1>
          <span className="hidden text-xs text-slate-500 dark:text-slate-400 sm:inline">
            Dual-Pane Editor · Tree · Query · Compare
          </span>
        </div>

        <div className="flex items-center gap-3">
          {compareEnabled && (
            <div className="hidden items-center gap-2 text-[11px] sm:flex">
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

          <button
            type="button"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200/70 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="h-3.5 w-3.5 text-amber-400" />
                <span className="hidden sm:inline">Light</span>
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5 text-slate-700" />
                <span className="hidden sm:inline">Dark</span>
              </>
            )}
          </button>
        </div>
      </header>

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
                  Viewing shared link <code className="font-mono font-semibold">/s/{loadedShareId}</code>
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
      <main className="flex flex-1 flex-col overflow-hidden p-2 gap-2 lg:flex-row lg:gap-0 lg:p-2">
        <section className="min-h-0 flex-1 overflow-hidden">
          <DocumentPane
            title={leftTitle}
            onTitleChange={setLeftTitle}
            rawText={leftText}
            onRawTextChange={setLeftText}
            mode={leftMode}
            onModeChange={setLeftMode}
            theme={theme}
            indent={leftIndent}
            onIndentChange={setLeftIndent}
            sampleData={SAMPLE_JSON}
            diffMap={diffResult?.leftMap}
            onShare={() => setShareTarget('left')}
          />
        </section>

        <CenterCompareBar
          onCopyRightToLeft={() => setLeftText(rightText)}
          onCopyLeftToRight={() => setRightText(leftText)}
          onSwap={handleSwap}
          compareEnabled={compareEnabled}
          onToggleCompare={handleToggleCompare}
          bothValid={bothValid}
          summary={diffResult?.summary ?? null}
          onShareCompare={() => setShareTarget('compare')}
          canShareCompare={Boolean(leftText && rightText)}
        />

        <section className="min-h-0 flex-1 overflow-hidden">
          <DocumentPane
            title={rightTitle}
            onTitleChange={setRightTitle}
            rawText={rightText}
            onRawTextChange={setRightText}
            mode={rightMode}
            onModeChange={setRightMode}
            theme={theme}
            indent={rightIndent}
            onIndentChange={setRightIndent}
            sampleData={SAMPLE_JSON_RIGHT}
            diffMap={diffResult?.rightMap}
            onShare={() => setShareTarget('right')}
          />
        </section>
      </main>

      <ShareModal
        open={shareTarget !== null}
        onClose={() => setShareTarget(null)}
        type={shareTarget === 'compare' ? 'compare' : 'single'}
        left={
          shareTarget === 'right'
            ? { title: rightTitle, text: rightText, mode: rightMode, indent: rightIndent }
            : { title: leftTitle, text: leftText, mode: leftMode, indent: leftIndent }
        }
        right={
          shareTarget === 'compare'
            ? { title: rightTitle, text: rightText, mode: rightMode, indent: rightIndent }
            : undefined
        }
      />
    </div>
  );
}

export default App;
