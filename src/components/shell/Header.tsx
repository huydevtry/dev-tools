import {
  ChevronRight,
  Download,
  Info,
  Keyboard,
  Menu,
  Moon,
  Search,
  Sun,
  Terminal,
} from 'lucide-react';
import { useTheme } from '../../core/context/ThemeContext';
import { useWorkspace } from '../../core/context/WorkspaceContext';
import { usePwaInstall } from '../../core/hooks/usePwaInstall';
import { useRouter } from '../../core/router';
import { getToolById } from '../../tools/registry';

interface HeaderProps {
  onOpenToolInfo: () => void;
  onOpenShortcuts: () => void;
}

export function Header({ onOpenToolInfo, onOpenShortcuts }: HeaderProps) {
  const { theme, toggleTheme } = useTheme();
  const { setMobileMenuOpen, setCommandPaletteOpen } = useWorkspace();
  const { route, navigateHome } = useRouter();
  const { canInstall, promptInstall } = usePwaInstall();

  const activeTool = route.view === 'tool' ? getToolById(route.toolId) : undefined;

  return (
    <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-3 dark:border-slate-800 dark:bg-slate-900 sm:px-4">
      <div className="flex items-center gap-2 min-w-0">
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden cursor-pointer"
          aria-label="Open navigation menu"
        >
          <Menu className="h-4 w-4" />
        </button>

        <a
          href="/"
          onClick={(e) => {
            if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
              e.preventDefault();
              navigateHome();
            }
          }}
          className="flex items-center gap-2 rounded-md px-1 py-0.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800/70"
        >
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
            <Terminal className="h-4 w-4" />
          </div>
          <span className="text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100">
            DevKit
          </span>
        </a>

        {activeTool ? (
          <div className="hidden items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 sm:flex min-w-0">
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="truncate font-medium text-slate-800 dark:text-slate-200">
              {activeTool.name}
            </span>
          </div>
        ) : (
          <span className="hidden text-xs text-slate-500 dark:text-slate-400 sm:inline">
            All-in-One Developer Toolkit
          </span>
        )}
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-500 hover:border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-400 dark:hover:border-slate-600 dark:hover:bg-slate-800 cursor-pointer"
          aria-label="Search tools"
        >
          <Search className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Search tools...</span>
          <kbd className="hidden rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-500 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-400 md:inline">
            ⌘K
          </kbd>
        </button>

        {activeTool && (
          <button
            type="button"
            onClick={onOpenToolInfo}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-200/70 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 cursor-pointer"
            aria-label={`About ${activeTool.name} and FAQ`}
            title="About & FAQ"
          >
            <Info className="h-3.5 w-3.5" />
            <span className="hidden md:inline">About</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenShortcuts}
          className="hidden items-center justify-center rounded-md border border-slate-200 bg-slate-50 p-1.5 text-slate-600 hover:bg-slate-200/70 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 sm:inline-flex cursor-pointer"
          aria-label="Keyboard shortcuts"
          title="Keyboard shortcuts (⌘/)"
        >
          <Keyboard className="h-3.5 w-3.5" />
        </button>

        {canInstall && (
          <button
            type="button"
            onClick={() => void promptInstall()}
            className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-500 cursor-pointer"
            aria-label="Install DevKit app"
            title="Install DevKit for offline use"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Install</span>
          </button>
        )}

        <button
          type="button"
          onClick={toggleTheme}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200/70 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
          aria-label="Toggle theme"
          title="Toggle theme (⌘⇧D)"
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
  );
}
