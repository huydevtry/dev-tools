import { Suspense, useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useTheme } from '../../core/context/ThemeContext';
import { useWorkspace } from '../../core/context/WorkspaceContext';
import { useKeyboardShortcut } from '../../core/hooks/useKeyboardShortcut';
import { useRouter } from '../../core/router';
import { useSeoMeta } from '../../core/seo/useSeoMeta';
import { TOOLS, getToolById } from '../../tools/registry';
import { CommandPalette } from './CommandPalette';
import { DashboardPage } from './DashboardPage';
import { Header } from './Header';
import { ShortcutsModal } from './ShortcutsModal';
import { Sidebar } from './Sidebar';
import { ToolInfoDrawer } from './ToolInfoDrawer';

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  return Boolean(target.closest('.cm-editor'));
}

function ToolLoadingFallback() {
  return (
    <div className="flex h-full items-center justify-center gap-2 text-sm text-slate-500 dark:text-slate-400">
      <Loader2 className="h-4 w-4 animate-spin text-emerald-500" />
      <span>Loading tool...</span>
    </div>
  );
}

function NotFoundView({ path, onGoHome }: { path: string; onGoHome: () => void }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
      <div className="rounded-lg bg-slate-200/70 px-3 py-1 font-mono text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
        {path}
      </div>
      <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
        Tool or page not found
      </h2>
      <p className="max-w-sm text-xs text-slate-500 dark:text-slate-400">
        The requested tool does not exist or may have been moved.
      </p>
      <button
        type="button"
        onClick={onGoHome}
        className="mt-1 rounded-md bg-emerald-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-500 cursor-pointer"
      >
        Back to Dashboard
      </button>
    </div>
  );
}

export function AppShell() {
  const { route, pathname, navigateHome, navigateToTool } = useRouter();
  const { recordRecentTool, toggleSidebar } = useWorkspace();
  const { toggleTheme } = useTheme();

  const [toolInfoOpen, setToolInfoOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  const activeTool = route.view === 'tool' ? getToolById(route.toolId) : undefined;
  const [mountedToolIds, setMountedToolIds] = useState<string[]>(() =>
    activeTool ? [activeTool.id] : [],
  );
  const [routeParamsByTool, setRouteParamsByTool] = useState<Record<string, string | undefined>>(
    () =>
      route.view === 'tool' && activeTool && route.routeParam
        ? { [activeTool.id]: route.routeParam }
        : {},
  );

  useSeoMeta(route, Boolean(activeTool));

  useEffect(() => {
    setToolInfoOpen(false);
  }, [activeTool?.id]);

  // Global keyboard shortcuts
  useKeyboardShortcut(
    { key: '\\', metaOrCtrl: true },
    useCallback(
      (e) => {
        e.preventDefault();
        toggleSidebar();
      },
      [toggleSidebar],
    ),
  );

  useKeyboardShortcut(
    { key: 'd', metaOrCtrl: true, shift: true },
    useCallback(
      (e) => {
        e.preventDefault();
        toggleTheme();
      },
      [toggleTheme],
    ),
  );

  useKeyboardShortcut(
    { key: 'h', metaOrCtrl: true, shift: true },
    useCallback(
      (e) => {
        e.preventDefault();
        navigateHome();
      },
      [navigateHome],
    ),
  );

  useKeyboardShortcut(
    { key: '/', metaOrCtrl: true },
    useCallback((e) => {
      e.preventDefault();
      setShortcutsOpen((prev) => !prev);
    }, []),
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // `?` (Shift+/) outside editable inputs opens shortcuts cheatsheet
      if (e.key === '?' && !e.metaKey && !e.ctrlKey && !e.altKey && !isEditableElement(e.target)) {
        e.preventDefault();
        setShortcutsOpen((prev) => !prev);
        return;
      }

      // Alt + 1..9 quick jump to tools
      if (e.altKey && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
        const digitMatch = e.code.match(/^Digit([1-9])$/);
        if (digitMatch) {
          const index = Number(digitMatch[1]) - 1;
          const targetTool = TOOLS[index];
          if (targetTool) {
            e.preventDefault();
            navigateToTool(targetTool.id);
          }
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigateToTool]);

  useEffect(() => {
    if (!activeTool) return;
    setMountedToolIds((prev) => (prev.includes(activeTool.id) ? prev : [...prev, activeTool.id]));
    if (route.view === 'tool' && route.routeParam) {
      setRouteParamsByTool((prev) =>
        prev[activeTool.id] === route.routeParam
          ? prev
          : { ...prev, [activeTool.id]: route.routeParam },
      );
    }
    recordRecentTool(activeTool.id);
  }, [activeTool, route, recordRecentTool]);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Header
        onOpenToolInfo={() => setToolInfoOpen(true)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
      />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <Sidebar />

        <main className="min-w-0 flex-1 overflow-hidden">
          {route.view === 'dashboard' && <DashboardPage />}

          {mountedToolIds.map((toolId) => {
            const tool = getToolById(toolId);
            if (!tool) return null;
            const isActive = route.view === 'tool' && activeTool?.id === toolId;
            return (
              <div key={toolId} className={isActive ? 'h-full' : 'hidden'} aria-hidden={!isActive}>
                <Suspense fallback={<ToolLoadingFallback />}>
                  <tool.component routeParam={routeParamsByTool[toolId]} />
                </Suspense>
              </div>
            );
          })}

          {route.view === 'tool' && !activeTool && (
            <NotFoundView path={pathname} onGoHome={() => navigateHome()} />
          )}

          {route.view === 'not-found' && (
            <NotFoundView path={route.path} onGoHome={() => navigateHome()} />
          )}
        </main>
      </div>

      <CommandPalette />
      <ToolInfoDrawer
        toolId={activeTool?.id ?? null}
        open={toolInfoOpen}
        onClose={() => setToolInfoOpen(false)}
      />
      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </div>
  );
}
