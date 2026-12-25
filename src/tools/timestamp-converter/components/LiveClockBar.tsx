import { useEffect, useState } from 'react';
import { ArrowDownToLine, Clock, Pause, Play } from 'lucide-react';
import { CopyButton } from '../../../components/ui/CopyButton';

type LiveUnit = 's' | 'ms';

interface LiveClockBarProps {
  onUseTimestamp: (value: string) => void;
}

export function LiveClockBar({ onUseTimestamp }: LiveClockBarProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [paused, setPaused] = useState(false);
  const [unit, setUnit] = useState<LiveUnit>('s');

  useEffect(() => {
    if (paused) return;
    const intervalMs = unit === 'ms' ? 100 : 1000;
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [paused, unit]);

  const currentValue = unit === 's' ? String(Math.floor(nowMs / 1000)) : String(nowMs);
  const utcLabel = new Date(nowMs).toISOString().replace(/\.\d{3}Z$/, 'Z');

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
          <Clock className="h-3.5 w-3.5 text-emerald-500" />
          <span>Current Unix Epoch</span>
        </span>

        <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-mono text-sm font-semibold tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100">
          {currentValue}
        </span>

        <div className="inline-flex rounded-md border border-slate-200 bg-slate-100 p-0.5 text-[11px] dark:border-slate-700 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setUnit('s')}
            className={`rounded px-1.5 py-0.5 font-medium transition-colors cursor-pointer ${
              unit === 's'
                ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-700 dark:text-slate-100'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            sec
          </button>
          <button
            type="button"
            onClick={() => setUnit('ms')}
            className={`rounded px-1.5 py-0.5 font-medium transition-colors cursor-pointer ${
              unit === 'ms'
                ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-700 dark:text-slate-100'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            ms
          </button>
        </div>

        <span className="hidden font-mono text-xs text-slate-400 md:inline dark:text-slate-500">
          {utcLabel}
        </span>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          title={paused ? 'Resume live clock' : 'Pause live clock'}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          {paused ? <Play className="h-3 w-3 text-emerald-500" /> : <Pause className="h-3 w-3" />}
          <span>{paused ? 'Resume' : 'Pause'}</span>
        </button>

        <CopyButton value={currentValue} />

        <button
          type="button"
          onClick={() => onUseTimestamp(currentValue)}
          title="Copy current epoch into Epoch → Date input"
          className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-700 transition-colors hover:bg-emerald-500/20 cursor-pointer dark:text-emerald-300"
        >
          <ArrowDownToLine className="h-3 w-3" />
          <span>Use</span>
        </button>
      </div>
    </div>
  );
}
