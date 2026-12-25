import type { ReactNode } from 'react';
import {
  Bold,
  CheckSquare,
  Code,
  Columns2,
  Eye,
  FileCode,
  Heading2,
  Italic,
  Link,
  List,
  PenLine,
  Quote,
  Strikethrough,
  Table,
} from 'lucide-react';
import { MARKDOWN_TEMPLATES } from '../utils/templates';

export type MarkdownViewMode = 'split' | 'editor' | 'preview';

export type MarkdownFormatAction =
  | 'bold'
  | 'italic'
  | 'strike'
  | 'heading'
  | 'inline-code'
  | 'code-block'
  | 'link'
  | 'quote'
  | 'bullet-list'
  | 'task-list'
  | 'table';

interface MarkdownToolbarProps {
  viewMode: MarkdownViewMode;
  onViewModeChange: (mode: MarkdownViewMode) => void;
  onFormat: (action: MarkdownFormatAction) => void;
  onApplyTemplate: (content: string) => void;
  actions?: ReactNode;
}

const FORMAT_BUTTONS: Array<{
  action: MarkdownFormatAction;
  label: string;
  shortcut?: string;
  icon: typeof Bold;
}> = [
  { action: 'bold', label: 'Bold', shortcut: '⌘/Ctrl+B', icon: Bold },
  { action: 'italic', label: 'Italic', shortcut: '⌘/Ctrl+I', icon: Italic },
  { action: 'strike', label: 'Strikethrough', icon: Strikethrough },
  { action: 'heading', label: 'Heading', icon: Heading2 },
  { action: 'inline-code', label: 'Inline Code', icon: Code },
  { action: 'code-block', label: 'Code Block', icon: FileCode },
  { action: 'link', label: 'Link', shortcut: '⌘/Ctrl+K', icon: Link },
  { action: 'quote', label: 'Blockquote', icon: Quote },
  { action: 'bullet-list', label: 'Bullet List', icon: List },
  { action: 'task-list', label: 'Task List', icon: CheckSquare },
  { action: 'table', label: 'Table', icon: Table },
];

export function MarkdownToolbar({
  viewMode,
  onViewModeChange,
  onFormat,
  onApplyTemplate,
  actions,
}: MarkdownToolbarProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/80 px-3 py-1.5 print:hidden dark:border-slate-800 dark:bg-slate-900/70">
      {/* Formatting controls */}
      <div className="flex flex-wrap items-center gap-0.5">
        {FORMAT_BUTTONS.map(({ action, label, shortcut, icon: Icon }) => (
          <button
            key={action}
            type="button"
            disabled={viewMode === 'preview'}
            onClick={() => onFormat(action)}
            title={shortcut ? `${label} (${shortcut})` : label}
            aria-label={label}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-600 transition-colors hover:bg-slate-200/70 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <Icon className="h-3.5 w-3.5" />
          </button>
        ))}

        <div className="mx-1.5 h-4 w-px bg-slate-200 dark:bg-slate-700" />

        <select
          aria-label="Insert template"
          defaultValue=""
          onChange={(e) => {
            const tpl = MARKDOWN_TEMPLATES.find((t) => t.id === e.target.value);
            if (tpl) {
              onApplyTemplate(tpl.content);
              e.target.value = '';
            }
          }}
          className="h-7 rounded-md border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 outline-none transition-colors hover:border-slate-300 focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          <option value="" disabled>
            Templates…
          </option>
          {MARKDOWN_TEMPLATES.map((tpl) => (
            <option key={tpl.id} value={tpl.id}>
              {tpl.label}
            </option>
          ))}
        </select>
      </div>

      {/* Right side: View Mode Switcher & Actions */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-800">
          {(
            [
              { id: 'split', label: 'Split', icon: Columns2 },
              { id: 'editor', label: 'Editor', icon: PenLine },
              { id: 'preview', label: 'Preview', icon: Eye },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = viewMode === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onViewModeChange(id)}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-emerald-500/15 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
        {actions}
      </div>
    </div>
  );
}
