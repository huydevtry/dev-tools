import { useEffect } from 'react';
import { Keyboard, X } from 'lucide-react';
import { TOOLS } from '../../tools/registry';

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

interface ShortcutRow {
  label: string;
  keys: string[];
}

const GENERAL_SHORTCUTS: ShortcutRow[] = [
  { label: 'Open Command Palette / Search Tools', keys: ['⌘ / Ctrl', 'K'] },
  { label: 'Toggle Sidebar', keys: ['⌘ / Ctrl', '\\'] },
  { label: 'Toggle Dark / Light Theme', keys: ['⌘ / Ctrl', 'Shift', 'D'] },
  { label: 'Go to Dashboard (All Tools)', keys: ['⌘ / Ctrl', 'Shift', 'H'] },
  { label: 'Show Keyboard Shortcuts', keys: ['⌘ / Ctrl', '/'] },
  { label: 'Close Modal / Drawer', keys: ['Esc'] },
];

export function ShortcutsModal({ open, onClose }: ShortcutsModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const quickTools = TOOLS.slice(0, 9);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-modal-title"
    >
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
        onClick={onClose}
      />

      <div className="relative z-10 flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Keyboard className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <h2
              id="shortcuts-modal-title"
              className="text-sm font-semibold text-slate-900 dark:text-slate-100"
            >
              Keyboard Shortcuts
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
            aria-label="Close keyboard shortcuts"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-4 text-xs">
          <section className="space-y-2">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Workspace &amp; Navigation
            </h3>
            <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {GENERAL_SHORTCUTS.map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between gap-3 px-3 py-2"
                >
                  <span className="text-slate-700 dark:text-slate-200">{item.label}</span>
                  <div className="flex items-center gap-1">
                    {item.keys.map((key) => (
                      <kbd
                        key={key}
                        className="rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                      >
                        {key}
                      </kbd>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-2">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Quick Jump to Tools
            </h3>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {quickTools.map((tool, index) => (
                <div
                  key={tool.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-2.5 py-1.5 dark:border-slate-800"
                >
                  <span className="truncate text-slate-700 dark:text-slate-200">
                    {tool.shortName ?? tool.name}
                  </span>
                  <kbd className="shrink-0 rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    Alt + {index + 1}
                  </kbd>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
