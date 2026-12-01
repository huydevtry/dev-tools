import { Suspense, useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { useWorkspace } from '../../core/context/WorkspaceContext';
import { useRouter } from '../../core/router';
import { getToolById } from '../../tools/registry';
import { CommandPalette } from './CommandPalette';
import { DashboardPage } from './DashboardPage';
import { Header } from './Header';
import { Sidebar } from './Sidebar';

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
  const { route, pathname, navigateHome } = useRouter();
  const { recordRecentTool } = useWorkspace();

  const activeTool = route.view === 'tool' ? getToolById(route.toolId) : undefined;

  useEffect(() => {
    if (activeTool) {
      document.title = `${activeTool.name} — DevTools`;
      recordRecentTool(activeTool.id);
    } else if (route.view === 'dashboard') {
      document.title = 'DevTools — All-in-One Developer Toolkit';
    } else {
      document.title = 'Not Found — DevTools';
    }
  }, [activeTool, route.view, recordRecentTool]);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Header />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <Sidebar />

        <main className="min-w-0 flex-1 overflow-hidden">
          {route.view === 'dashboard' && <DashboardPage />}

          {route.view === 'tool' && activeTool && (
            <Suspense fallback={<ToolLoadingFallback />}>
              <activeTool.component routeParam={route.routeParam} />
            </Suspense>
          )}

          {route.view === 'tool' && !activeTool && (
            <NotFoundView path={pathname} onGoHome={() => navigateHome()} />
          )}

          {route.view === 'not-found' && (
            <NotFoundView path={route.path} onGoHome={() => navigateHome()} />
          )}
        </main>
      </div>

      <CommandPalette />
    </div>
  );
}
