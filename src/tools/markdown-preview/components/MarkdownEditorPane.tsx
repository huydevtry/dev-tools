import { forwardRef, useImperativeHandle, useMemo, useRef, useState } from 'react';
import CodeMirror, { type ReactCodeMirrorRef } from '@uiw/react-codemirror';
import { markdown } from '@codemirror/lang-markdown';
import { oneDark } from '@codemirror/theme-one-dark';
import { EditorView, keymap } from '@codemirror/view';
import { UploadCloud } from 'lucide-react';
import type { MarkdownFormatAction } from './MarkdownToolbar';

export interface MarkdownEditorHandle {
  applyFormat: (action: MarkdownFormatAction) => void;
}

interface MarkdownEditorPaneProps {
  value: string;
  onChange: (value: string) => void;
  theme: 'dark' | 'light';
  onFileDrop: (file: File) => void;
}

function applyMarkdownActionToView(view: EditorView, action: MarkdownFormatAction): boolean {
  const { from, to } = view.state.selection.main;
  const selected = view.state.sliceDoc(from, to);

  const wrap = (prefix: string, suffix: string, placeholder: string) => {
    const text = selected || placeholder;
    const insert = `${prefix}${text}${suffix}`;
    view.dispatch({
      changes: { from, to, insert },
      selection: {
        anchor: from + prefix.length,
        head: from + prefix.length + text.length,
      },
    });
    view.focus();
  };

  const prefixLine = (prefix: string, placeholder: string) => {
    const line = view.state.doc.lineAt(from);
    if (selected) {
      const insert = selected
        .split('\n')
        .map((l) => `${prefix}${l}`)
        .join('\n');
      view.dispatch({
        changes: { from, to, insert },
        selection: { anchor: from, head: from + insert.length },
      });
    } else if (line.text.length === 0) {
      const insert = `${prefix}${placeholder}`;
      view.dispatch({
        changes: { from: line.from, to: line.to, insert },
        selection: { anchor: line.from + prefix.length, head: line.from + insert.length },
      });
    } else {
      view.dispatch({
        changes: { from: line.from, to: line.from, insert: prefix },
        selection: { anchor: from + prefix.length },
      });
    }
    view.focus();
  };

  switch (action) {
    case 'bold':
      wrap('**', '**', 'bold text');
      return true;
    case 'italic':
      wrap('*', '*', 'italic text');
      return true;
    case 'strike':
      wrap('~~', '~~', 'strikethrough');
      return true;
    case 'inline-code':
      wrap('`', '`', 'code');
      return true;
    case 'code-block':
      wrap('\n```ts\n', '\n```\n', '// code here');
      return true;
    case 'link': {
      const text = selected || 'link text';
      const insert = `[${text}](https://example.com)`;
      view.dispatch({
        changes: { from, to, insert },
        selection: {
          anchor: from + text.length + 3,
          head: from + insert.length - 1,
        },
      });
      view.focus();
      return true;
    }
    case 'heading':
      prefixLine('## ', 'Heading');
      return true;
    case 'quote':
      prefixLine('> ', 'Quote');
      return true;
    case 'bullet-list':
      prefixLine('- ', 'List item');
      return true;
    case 'task-list':
      prefixLine('- [ ] ', 'Task item');
      return true;
    case 'table': {
      const tableSnippet =
        '\n| Column 1 | Column 2 |\n| :--- | :--- |\n| Value 1 | Value 2 |\n';
      view.dispatch({
        changes: { from, to, insert: tableSnippet },
        selection: { anchor: from + tableSnippet.length },
      });
      view.focus();
      return true;
    }
  }
}

export const MarkdownEditorPane = forwardRef<MarkdownEditorHandle, MarkdownEditorPaneProps>(
  function MarkdownEditorPane({ value, onChange, theme, onFileDrop }, ref) {
    const [dragging, setDragging] = useState(false);
    const editorRef = useRef<ReactCodeMirrorRef>(null);
    const viewRef = useRef<EditorView | null>(null);

    useImperativeHandle(ref, () => ({
      applyFormat(action: MarkdownFormatAction) {
        const view = viewRef.current ?? editorRef.current?.view;
        if (!view) return;
        applyMarkdownActionToView(view, action);
      },
    }));

    const extensions = useMemo(() => {
      const shortcuts = keymap.of([
        {
          key: 'Mod-b',
          run: (view) => applyMarkdownActionToView(view, 'bold'),
        },
        {
          key: 'Mod-i',
          run: (view) => applyMarkdownActionToView(view, 'italic'),
        },
        {
          key: 'Mod-k',
          run: (view) => applyMarkdownActionToView(view, 'link'),
        },
      ]);
      return [markdown(), shortcuts, EditorView.lineWrapping];
    }, []);

    return (
      <div
        className="relative flex h-full flex-col overflow-hidden bg-white dark:bg-slate-950"
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const file = e.dataTransfer.files?.[0];
          if (file) onFileDrop(file);
        }}
      >
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/70 px-3 py-1.5 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
          <span>Markdown Editor</span>
          <span className="text-[11px] opacity-75">Drag &amp; drop .md file · ⌘/Ctrl+F to search</span>
        </div>

        <div className="relative flex-1 overflow-hidden">
          <CodeMirror
            ref={editorRef}
            value={value}
            height="100%"
            className="h-full"
            theme={theme === 'dark' ? oneDark : 'light'}
            extensions={extensions}
            onCreateEditor={(view) => {
              viewRef.current = view;
            }}
            onChange={(val) => onChange(val)}
            basicSetup={{
              lineNumbers: true,
              foldGutter: true,
              highlightActiveLineGutter: true,
              bracketMatching: true,
              autocompletion: false,
            }}
          />

          {dragging && (
            <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 border-2 border-dashed border-emerald-500 bg-emerald-500/10 backdrop-blur-[1px]">
              <UploadCloud className="h-8 w-8 text-emerald-600 dark:text-emerald-400" />
              <span className="text-sm font-medium text-emerald-700 dark:text-emerald-300">
                Drop Markdown file to load
              </span>
            </div>
          )}
        </div>
      </div>
    );
  },
);
