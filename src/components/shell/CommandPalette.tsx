import { useEffect, useMemo, useState } from 'react';
import { Home, Moon, PanelLeft, Search, Sun, X } from 'lucide-react';
import { useTheme } from '../../core/context/ThemeContext';
import { useWorkspace } from '../../core/context/WorkspaceContext';
import { useKeyboardShortcut } from '../../core/hooks/useKeyboardShortcut';
import { useRouter } from '../../core/router';
import { searchTools } from '../../tools/registry';

interface PaletteItem {
  id: string;
  label: string;
  subtitle: string;
  group: 'Tools' | 'Actions';
  icon: typeof Home;
  onSelect: () => void;
}

export function CommandPalette() {
  const { commandPaletteOpen, setCommandPaletteOpen, toggleSidebar } = useWorkspace();
  const { theme, toggleTheme } = useTheme();
  const { navigateHome, navigateToTool } = useRouter();

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);

  useKeyboardShortcut({ key: 'k', metaOrCtrl: true }, (e) => {
    e.preventDefault();
    setCommandPaletteOpen(!commandPaletteOpen);
  });

  useEffect(() => {
    if (commandPaletteOpen) {
      setQuery('');
      setSelectedIndex(0);
    }
  }, [commandPaletteOpen]);

  const items = useMemo<PaletteItem[]>(() => {
    const matchedTools = searchTools(query).map((tool) => ({
      id: `tool:${tool.id}`,
      label: tool.name,
      subtitle: tool.description,
      group: 'Tools' as const,
      icon: tool.icon,
      onSelect: () => navigateToTool(tool.id),
    }));

    const actions: PaletteItem[] = [
      {
        id: 'action:home',
        label: 'Go to Dashboard',
        subtitle: 'View all developer tools',
        group: 'Actions',
        icon: Home,
        onSelect: () => navigateHome(),
      },
      {
        id: 'action:theme',
        label: `Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Theme`,
        subtitle: 'Toggle global color appearance',
        group: 'Actions',
        icon: theme === 'dark' ? Sun : Moon,
        onSelect: () => toggleTheme(),
      },
      {
        id: 'action:sidebar',
        label: 'Toggle Sidebar',
        subtitle: 'Expand or collapse navigation sidebar',
        group: 'Actions',
        icon: PanelLeft,
        onSelect: () => toggleSidebar(),
      },
    ];

    const q = query.trim().toLowerCase();
    const matchedActions = q
      ? actions.filter(
          (a) =>
            a.label.toLowerCase().includes(q) || a.subtitle.toLowerCase().includes(q),
        )
      : actions;

    return [...matchedTools, ...matchedActions];
  }, [query, theme, navigateHome, navigateToTool, toggleTheme, toggleSidebar]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [items.length]);

  if (!commandPaletteOpen) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      setCommandPaletteOpen(false);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) =>
        items.length ? (prev - 1 + items.length) % items.length : 0,
      );
    } else if (e.key === 'Enter' && items[selectedIndex]) {
      e.preventDefault();
      items[selectedIndex].onSelect();
      setCommandPaletteOpen(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 px-4 pt-20 backdrop-blur-xs"
      onClick={() => setCommandPaletteOpen(false)}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-2.5 border-b border-slate-200 px-3.5 py-2.5 dark:border-slate-800">
          <Search className="h-4 w-4 shrink-0 text-slate-400" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tools or actions..."
            className="flex-1 bg-transparent text-sm text-slate-900 placeholder-slate-400 outline-none dark:text-slate-100"
          />
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(false)}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
            aria-label="Close search"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {items.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
              No matching tools or actions found.
            </div>
          ) : (
            <div className="space-y-1">
              {items.map((item, idx) => {
                const Icon = item.icon;
                const active = idx === selectedIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => setSelectedIndex(idx)}
                    onClick={() => {
                      item.onSelect();
                      setCommandPaletteOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-semibold">{item.label}</div>
                      <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {item.subtitle}
                      </div>
                    </div>
                    <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                      {item.group}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-3.5 py-2 text-[11px] text-slate-500 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
          <span>↑↓ Navigate · ↵ Open · Esc Close</span>
          <span>⌘K</span>
        </div>
      </div>
    </div>
  );
}
