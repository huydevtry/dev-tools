import { useMemo } from 'react';
import { FileText, Trash2, Type } from 'lucide-react';
import { CopyButton } from '../../components/ui/CopyButton';
import { ToolHeader } from '../../components/ui/ToolHeader';
import { useLocalStorage } from '../../core/hooks/useLocalStorage';
import type { ToolComponentProps } from '../../core/types/tool';
import { analyzeText, formatBytes } from './utils/textStats';

const SAMPLE_TEXT =
  'Hello DevTools! 🚀\nCount characters, words, lines, and UTF-8 bytes in real time.\n\nSupports Unicode & Vietnamese: Xin chào Việt Nam 🇻🇳';

interface StatCardProps {
  label: string;
  value: string | number;
  sublabel?: string;
  highlight?: boolean;
}

function StatCard({ label, value, sublabel, highlight = false }: StatCardProps) {
  return (
    <div
      className={
        highlight
          ? 'rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3.5 dark:border-emerald-500/30 dark:bg-emerald-500/10'
          : 'rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900'
      }
    >
      <div
        className={
          highlight
            ? 'text-xs font-medium text-emerald-700 dark:text-emerald-300'
            : 'text-xs font-medium text-slate-500 dark:text-slate-400'
        }
      >
        {label}
      </div>
      <div
        className={
          highlight
            ? 'mt-1 font-mono text-2xl font-bold tracking-tight text-emerald-700 dark:text-emerald-300'
            : 'mt-1 font-mono text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100'
        }
      >
        {typeof value === 'number' ? value.toLocaleString() : value}
      </div>
      {sublabel && (
        <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{sublabel}</div>
      )}
    </div>
  );
}

export function CharacterCounterTool(_props: ToolComponentProps) {
  const [text, setText] = useLocalStorage<string>('character-counter:input', '');

  const stats = useMemo(() => analyzeText(text), [text]);

  const utf16Differs = stats.utf16Length !== stats.characters;

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <ToolHeader
        icon={Type}
        title="Character Counter"
        description="Count characters, words, lines, paragraphs, and UTF-8 bytes in real time."
        actions={
          <>
            <button
              type="button"
              onClick={() => setText(SAMPLE_TEXT)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <FileText className="h-3.5 w-3.5" />
              Sample
            </button>
            <button
              type="button"
              onClick={() => setText('')}
              disabled={!text}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear
            </button>
            <CopyButton value={text} />
          </>
        }
      />

      <div className="flex flex-1 flex-col gap-4 overflow-y-auto bg-slate-50 p-4 dark:bg-slate-950">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <StatCard
            label="Characters"
            value={stats.characters}
            sublabel={
              utf16Differs ? `UTF-16 length: ${stats.utf16Length.toLocaleString()}` : 'Total count'
            }
            highlight
          />
          <StatCard
            label="Without Spaces"
            value={stats.charactersNoSpaces}
            sublabel="Non-whitespace"
          />
          <StatCard label="Words" value={stats.words} sublabel="Space-separated" />
          <StatCard label="Lines" value={stats.lines} sublabel="Newline-separated" />
          <StatCard label="Paragraphs" value={stats.paragraphs} sublabel="Non-empty blocks" />
          <StatCard
            label="UTF-8 Size"
            value={formatBytes(stats.bytes)}
            sublabel={`${stats.bytes.toLocaleString()} bytes`}
          />
        </div>

        <div className="flex flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-200 px-3.5 py-2 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <label htmlFor="character-counter-input" className="font-medium">
              Input Text
            </label>
            <span className="font-mono">
              {stats.characters.toLocaleString()} {stats.characters === 1 ? 'character' : 'characters'}
            </span>
          </div>
          <textarea
            id="character-counter-input"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Type or paste your text here to count characters..."
            spellCheck={false}
            className="min-h-[260px] flex-1 resize-none bg-transparent p-4 font-mono text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-500"
          />
        </div>
      </div>
    </div>
  );
}

export default CharacterCounterTool;
