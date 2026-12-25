import { useMemo, useState } from 'react';
import { AlertCircle, Clock, Trash2 } from 'lucide-react';
import { CopyButton } from '../../../components/ui/CopyButton';
import {
  datePartsToEpoch,
  formatEpochOutputs,
  getNowDatePickerInput,
  type ClockMode,
  type DatePickerInput,
  type Meridiem,
} from '../utils/epochConverter';
import { TimezoneSelect } from './TimezoneSelect';

interface DatePickerToEpochCardProps {
  timeZone: string;
  onTimeZoneChange: (tz: string) => void;
}

const EMPTY_INPUT: DatePickerInput = {
  year: '',
  month: '',
  day: '',
  hour: '',
  minute: '',
  second: '',
  clockMode: '24h',
  meridiem: 'AM',
};

export function DatePickerToEpochCard({
  timeZone,
  onTimeZoneChange,
}: DatePickerToEpochCardProps) {
  const [input, setInput] = useState<DatePickerInput>(EMPTY_INPUT);

  const result = useMemo(() => datePartsToEpoch(input, timeZone), [input, timeZone]);
  const formatted = useMemo(() => {
    if (!result.ok) return null;
    return formatEpochOutputs(result.data, timeZone);
  }, [result, timeZone]);

  const hasAnyValue = Boolean(
    input.year || input.month || input.day || input.hour || input.minute || input.second,
  );

  const updateField = (field: keyof DatePickerInput, val: string) => {
    setInput((prev) => ({ ...prev, [field]: val }));
  };

  const handleClockModeChange = (nextMode: ClockMode) => {
    if (nextMode === input.clockMode) return;
    setInput((prev) => {
      let nextHour = prev.hour;
      let nextMeridiem: Meridiem = prev.meridiem;

      const parsedHour = Number.parseInt(prev.hour, 10);
      if (!Number.isNaN(parsedHour)) {
        if (nextMode === '12h' && parsedHour >= 0 && parsedHour <= 23) {
          nextMeridiem = parsedHour >= 12 ? 'PM' : 'AM';
          const h12 = parsedHour % 12 === 0 ? 12 : parsedHour % 12;
          nextHour = String(h12);
        } else if (nextMode === '24h' && parsedHour >= 1 && parsedHour <= 12) {
          const h24 =
            prev.meridiem === 'AM'
              ? parsedHour === 12
                ? 0
                : parsedHour
              : parsedHour === 12
                ? 12
                : parsedHour + 12;
          nextHour = String(h24).padStart(2, '0');
        }
      }

      return {
        ...prev,
        clockMode: nextMode,
        hour: nextHour,
        meridiem: nextMeridiem,
      };
    });
  };

  const handleNow = () => {
    setInput(getNowDatePickerInput(timeZone, input.clockMode));
  };

  const handleClear = () => {
    setInput((prev) => ({
      ...EMPTY_INPUT,
      clockMode: prev.clockMode,
    }));
  };

  return (
    <section className="flex flex-col rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-2.5 dark:border-slate-800">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Human Date → Timestamp
        </h2>

        <div className="flex items-center gap-1.5">
          <div className="inline-flex rounded-md border border-slate-200 bg-slate-100 p-0.5 text-[11px] dark:border-slate-700 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => handleClockModeChange('24h')}
              className={`rounded px-1.5 py-0.5 font-medium transition-colors cursor-pointer ${
                input.clockMode === '24h'
                  ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-700 dark:text-slate-100'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              24h
            </button>
            <button
              type="button"
              onClick={() => handleClockModeChange('12h')}
              className={`rounded px-1.5 py-0.5 font-medium transition-colors cursor-pointer ${
                input.clockMode === '12h'
                  ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-700 dark:text-slate-100'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              12h
            </button>
          </div>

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
            onClick={handleClear}
            disabled={!hasAnyValue}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Trash2 className="h-3 w-3" />
            Clear
          </button>
        </div>
      </div>

      <div className="flex-1 p-4">
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          <NumberField
            label="Yr"
            placeholder="2026"
            value={input.year}
            onChange={(v) => updateField('year', v)}
            maxLength={6}
          />
          <NumberField
            label="Mon"
            placeholder="12"
            value={input.month}
            onChange={(v) => updateField('month', v)}
            maxLength={2}
          />
          <NumberField
            label="Day"
            placeholder="25"
            value={input.day}
            onChange={(v) => updateField('day', v)}
            maxLength={2}
          />
          <NumberField
            label="Hr"
            placeholder={input.clockMode === '12h' ? '7' : '07'}
            value={input.hour}
            onChange={(v) => updateField('hour', v)}
            maxLength={2}
          />
          <NumberField
            label="Min"
            placeholder="18"
            value={input.minute}
            onChange={(v) => updateField('minute', v)}
            maxLength={2}
          />
          <NumberField
            label="Sec"
            placeholder="16"
            value={input.second}
            onChange={(v) => updateField('second', v)}
            maxLength={2}
          />
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {input.clockMode === '12h' && (
            <select
              value={input.meridiem}
              onChange={(e) => updateField('meridiem', e.target.value as Meridiem)}
              aria-label="AM or PM"
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-emerald-500 focus:outline-none cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="AM">AM</option>
              <option value="PM">PM</option>
            </select>
          )}

          <TimezoneSelect
            value={timeZone}
            onChange={onTimeZoneChange}
            ariaLabel="Date picker timezone"
            className="min-w-0 flex-1"
          />
        </div>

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
            <CompactOutputRow label="ISO 8601 (UTC)" value={formatted.isoUtc} />
            <CompactOutputRow label="GMT / UTC" value={formatted.gmt} />
          </div>
        )}
      </div>
    </section>
  );
}

interface NumberFieldProps {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  maxLength?: number;
}

function NumberField({ label, placeholder, value, onChange, maxLength }: NumberFieldProps) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{label}</span>
      <input
        type="text"
        inputMode="numeric"
        value={value}
        maxLength={maxLength}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-900"
      />
    </label>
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
