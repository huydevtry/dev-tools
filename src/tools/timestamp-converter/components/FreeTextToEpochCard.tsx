import { useMemo, useState } from 'react';
import { AlertCircle, Clock, Trash2 } from 'lucide-react';
import { CopyButton } from '../../../components/ui/CopyButton';
import { parseDateString } from '../utils/dateStringParser';
import { formatEpochOutputs } from '../utils/epochConverter';
import { TimezoneSelect } from './TimezoneSelect';

interface FreeTextToEpochCardProps {
  timeZone: string;
  onTimeZoneChange: (tz: string) => void;
}

const EXAMPLES = [
  { label: 'ISO 8601', value: '2026-12-25T07:18:16Z' },
  { label: 'RFC 9557', value: '2026-12-25T14:18:16+07:00[Asia/Ho_Chi_Minh]' },
  { label: 'HTTP-date', value: 'Fri, 25 Dec 2026 07:18:16 GMT' },
  { label: 'D-M-Y', value: '25-12-2026 14:18:16' },
  { label: 'Relative', value: '+2 hours' },
];

export function FreeTextToEpochCard({
  timeZone,
  onTimeZoneChange,
}: FreeTextToEpochCardProps) {
  const [text, setText] = useState('');

  const result = useMemo(() => parseDateString(text, timeZone), [text, timeZone]);
  const formatted = useMemo(() => {
    if (!result.ok) return null;
    return formatEpochOutputs(result.data, timeZone);
  }, [result, timeZone]);

  const handleNow = () => {
    setText(new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'));
  };

  return (
    <section className="flex flex-col rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-2.5 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Date String → Timestamp
          </h2>
          {result.ok && (
            <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
              {result.format}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleNow}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Clock className="h-3 w-3 text-emerald-500" />
            Now
          </button>
          <button
            type="button"
            onClick={() => setText('')}
            disabled={!text}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Trash2 className="h-3 w-3" />
            Clear
          </button>
        </div>
      </div>

      <div className="flex-1 p-4">
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="e.g. 2026-12-25T07:18:16Z, 25-12-2026, Fri, 25 Dec 2026 07:18:16 GMT, yesterday..."
          spellCheck={false}
          aria-label="Date string input"
          className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-900"
        />

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1">
            {EXAMPLES.map((ex) => (
              <button
                key={ex.label}
                type="button"
                onClick={() => setText(ex.value)}
                className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {ex.label}
              </button>
            ))}
          </div>

          <TimezoneSelect
            value={timeZone}
            onChange={onTimeZoneChange}
            ariaLabel="Default timezone for date strings without offset"
            className="w-48"
          />
        </div>

        <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
          Input: ISO 8601/RFC 3339, D-M-Y, M/D/Y, Y-M-D, relative dates, RFC 5322, HTTP-date, RFC 9557.
        </p>

        {!result.ok && !result.empty && result.error && (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{result.error}</span>
          </div>
        )}

        {result.ok && formatted && (
          <div className="mt-4 overflow-hidden rounded-lg border border-slate-200 divide-y divide-slate-200 dark:border-slate-800 dark:divide-slate-800">
            <CompactOutputRow label="Epoch (s)" value={result.data.seconds} highlight />
            <CompactOutputRow label="Milliseconds (ms)" value={result.data.milliseconds} />
            <CompactOutputRow label="Microseconds (µs)" value={result.data.microseconds} />
            <CompactOutputRow label="Nanoseconds (ns)" value={result.data.nanoseconds} />
            <CompactOutputRow label="GMT / UTC" value={formatted.gmt} />
            <CompactOutputRow
              label={`${timeZone} (${formatted.selectedTzOffset})`}
              value={formatted.selectedTz}
            />
          </div>
        )}
      </div>
    </section>
  );
}

interface CompactOutputRowProps {
  label: string;
  value: string;
  highlight?: boolean;
}

function CompactOutputRow({ label, value, highlight = false }: CompactOutputRowProps) {
  return (
    <div
      className={`flex items-center justify-between gap-2 px-3 py-2 ${
        highlight ? 'bg-emerald-500/5 dark:bg-emerald-500/10' : 'bg-white dark:bg-slate-900'
      }`}
    >
      <div className="min-w-0 flex-1">
        <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{label}</div>
        <div className="mt-0.5 truncate font-mono text-xs text-slate-900 dark:text-slate-100" title={value}>
          {value}
        </div>
      </div>
      <CopyButton value={value} className="shrink-0" />
    </div>
  );
}
