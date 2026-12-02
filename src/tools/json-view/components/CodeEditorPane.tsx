import React, { useEffect, useMemo, useRef, useState } from 'react';
import CodeMirror, { type ReactCodeMirrorRef } from '@uiw/react-codemirror';
import { json, jsonParseLinter } from '@codemirror/lang-json';
import { ensureSyntaxTree, foldable, foldEffect, unfoldAll } from '@codemirror/language';
import { linter } from '@codemirror/lint';
import { oneDark } from '@codemirror/theme-one-dark';
import { EditorView } from '@codemirror/view';
import { UploadCloud, Wrench } from 'lucide-react';
import type { ParseResult } from '../utils/jsonHelpers';

interface CodeEditorPaneProps {
  value: string;
  onChange: (value: string) => void;
  theme: 'dark' | 'light';
  parseResult: ParseResult;
  onFileDrop: (file: File) => void;
  onRepair?: () => void;
  expandSignal?: { version: number; expanded: boolean } | null;
}

export const CodeEditorPane: React.FC<CodeEditorPaneProps> = ({
  value,
  onChange,
  theme,
  parseResult,
  onFileDrop,
  onRepair,
  expandSignal,
}) => {
  const [dragging, setDragging] = useState(false);
  const editorRef = useRef<ReactCodeMirrorRef>(null);
  const viewRef = useRef<EditorView | null>(null);
  const lastAppliedVersionRef = useRef<number>(0);

  const foldAllLevels = (view: EditorView) => {
    const { state } = view;
    ensureSyntaxTree(state, state.doc.length, 1000);
    const effects = [];
    for (let i = 1; i <= state.doc.lines; i++) {
      const line = state.doc.line(i);
      const range = foldable(state, line.from, line.to);
      if (range) {
        effects.push(foldEffect.of(range));
      }
    }
    if (effects.length > 0) {
      view.dispatch({ effects });
    }
  };

  const applyFoldSignal = (view: EditorView, signal: { version: number; expanded: boolean }) => {
    if (signal.version === lastAppliedVersionRef.current) return;
    lastAppliedVersionRef.current = signal.version;
    if (signal.expanded) {
      unfoldAll(view);
    } else {
      foldAllLevels(view);
    }
  };

  useEffect(() => {
    if (!expandSignal) return;
    const view = viewRef.current ?? editorRef.current?.view;
    if (!view) return;
    applyFoldSignal(view, expandSignal);
  }, [expandSignal]);

  const extensions = useMemo(() => {
    const baseLinter = jsonParseLinter();
    const emptyAwareLinter = linter((view) => {
      if (!view.state.doc.toString().trim()) return [];
      return baseLinter(view);
    });
    return [json(), emptyAwareLinter, EditorView.lineWrapping];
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
        <span>JSON Code Editor</span>
        <span className="text-[11px] opacity-75">Drag & drop .json file · Ctrl/Cmd+F to search</span>
      </div>

      <div className="relative flex-1 overflow-hidden">
        <CodeMirror
          ref={editorRef}
          value={value}
          height="100%"
          className="h-full"
          theme={theme === 'dark' ? oneDark : 'light'}
          extensions={extensions}
          onChange={onChange}
          onCreateEditor={(view) => {
            viewRef.current = view;
            if (expandSignal) {
              applyFoldSignal(view, expandSignal);
            }
          }}
          basicSetup={{
            lineNumbers: true,
            foldGutter: true,
            highlightActiveLine: true,
            bracketMatching: true,
            closeBrackets: true,
            autocompletion: true,
          }}
        />

        {dragging && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 border-2 border-dashed border-sky-500 bg-sky-500/10 backdrop-blur-xs">
            <UploadCloud className="h-10 w-10 text-sky-500" />
            <p className="text-sm font-medium text-sky-600 dark:text-sky-300">
              Drop JSON file to load
            </p>
          </div>
        )}
      </div>

      {!parseResult.ok && parseResult.error && (
        <div className="flex items-center justify-between gap-2 border-t border-rose-500/30 bg-rose-500/10 px-3 py-1.5 font-mono text-xs text-rose-700 dark:text-rose-300">
          <span className="truncate">{parseResult.error}</span>
          {onRepair && (
            <button
              type="button"
              onClick={onRepair}
              className="inline-flex shrink-0 items-center gap-1 rounded bg-amber-500 px-2 py-0.5 font-sans text-[11px] font-semibold text-white hover:bg-amber-400 cursor-pointer"
              title="Auto-repair malformed JSON"
            >
              <Wrench className="h-3 w-3" />
              Repair JSON
            </button>
          )}
        </div>
      )}
    </div>
  );
};
