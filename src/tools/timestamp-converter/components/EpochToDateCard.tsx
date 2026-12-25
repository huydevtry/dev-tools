import { useMemo } from 'react';
import { AlertCircle, Clock, Trash2 } from 'lucide-react';
import { CopyButton } from '../../../components/ui/CopyButton';
import {
  EPOCH_UNIT_LABELS,
  formatEpochOutputs,
  parseEpochInput,
  type EpochUnitMode,
} from '../utils/epochConverter';
import { TimezoneSelect } from './TimezoneSelect';

interface EpochToDateCardProps {
  value: string;
  onChange: (value: string) => void;
  unitMode: EpochUnitMode;
  onUnitModeChange: (mode: EpochUnitMode) => void;
  timeZone: string;
  onTimeZoneChange: (tz: string) => void;
}

const UNIT_OPTIONS: Array<{ value: EpochUnitMode; label: string }> = [
  { value: 'auto', label: 'Auto' },
  { value: 's', label: 'Seconds (s)' },
  { value: 'ms', label: 'Milliseconds (ms)' },
  { value: 'us', label: 'Microseconds (µs)' },
  { value: 'ns', label: 'Nanoseconds (ns)' },
];

export function EpochToDateCard({
  value,
  onChange,
  unitMode,
  onUnitModeChange,
  timeZone,
  onTimeZoneChange,
}: EpochToDateCardProps) {
  const parsed = useMemo(() => parseEpochInput(value, unitMode), [value, unitMode]);

  const formatted = useMemo(() => {
    if (!parsed.ok) return null;
    return formatEpochOutputs(parsed.data, timeZone);
  }, [parsed, timeZone]);

  const handleNow = () => {
    const nowMs = Date.now();
    if (unitMode === 'ms') {
      onChange(String(nowMs));
    } else if (unitMode === 'us') {
      onChange(String(BigInt(nowMs) * 1_000n));
    } else if (unitMode === 'ns') {
      onChange(String(BigInt(nowMs) * 1_000_000n));
    } else {
      onChange(String(Math.floor(nowMs / 1000)));
    }
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-2.5 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Epoch Timestamp → Human-Readable Date
          </h2>
          {parsed.ok && (
            <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
              {unitMode === 'auto'
                ? `Detected: ${EPOCH_UNIT_LABELS[parsed.data.detectedUnit]}`
                : EPOCH_UNIT_LABELS[parsed.data.effectiveUnit]}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <TimezoneSelect
            value={timeZone}
            onChange={onTimeZoneChange}
            ariaLabel="Display timezone"
            className="w-56"
          />
          <button
            type="button"
            onClick={handleNow}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Clock className="h-3.5 w-3.5 text-emerald-500" />
            Now
          </button>
          <button
            type="button"
            onClick={() => onChange('')}
            disabled={!value}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear
          </button>
        </div>
      </div>

      <div className="p-4">
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            inputMode="decimal"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Enter Unix timestamp (e.g. 1798183096, 1798183096000, -86400)..."
            spellCheck={false}
            aria-label="Unix epoch timestamp"
            className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-900"
          />

          <select
            value={unitMode}
            onChange={(e) => onUnitModeChange(e.target.value as EpochUnitMode)}
            aria-label="Timestamp unit"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-emerald-500 focus:outline-none cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            {UNIT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
          Supports Unix timestamps in seconds, milliseconds, microseconds, and nanoseconds (including negative pre-1970 values).
        </p>

        {!parsed.ok && !parsed.empty && parsed.error && (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{parsed.error}</span>
          </div>
        )}

        {parsed.ok && formatted && (
          <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-2">
            <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800">
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                <OutputRow label="GMT / UTC" value={formatted.gmt} />
                <OutputRow
                  label={`${timeZone} (${formatted.selectedTzOffset})`}
                  value={formatted.selectedTz}
                  highlight
                />
                <OutputRow label="ISO 8601 (UTC)" value={formatted.isoUtc} mono />
                <OutputRow label={`ISO 8601 (${timeZone})`} value={formatted.isoSelectedTz} mono />
                <OutputRow label="RFC 2822" value={formatted.rfc2822} mono />
                <OutputRow label="Relative" value={formatted.relative} />
              </div>
            </div>

            <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800">
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                <OutputRow label="Seconds (s)" value={parsed.data.seconds} mono />
                <OutputRow label="Milliseconds (ms)" value={parsed.data.milliseconds} mono />
                <OutputRow label="Microseconds (µs)" value={parsed.data.microseconds} mono />
                <OutputRow label="Nanoseconds (ns)" value={parsed.data.nanoseconds} mono />
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

interface OutputRowProps {
  label: string;
  value: string;
  mono?: boolean;
  highlight?: boolean;
}

function OutputRow({ label, value, mono = false, highlight = false }: OutputRowProps) {
  return (
    <div
      className={`flex items-center justify-between gap-3 px-3 py-2 ${
        highlight ? 'bg-emerald-500/5 dark:bg-emerald-500/10' : 'bg-white dark:bg-slate-900'
      }`}
    >
      <div className="min-w-0 flex-1">
        <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{label}</div>
        <div
          className={`mt-0.5 truncate text-xs text-slate-900 dark:text-slate-100 ${
            mono ? 'font-mono' : 'font-medium'
          }`}
          title={value}
        >
          {value}
        </div>
      </div>
      <CopyButton value={value} className="shrink-0" />
    </div>
  );
}
