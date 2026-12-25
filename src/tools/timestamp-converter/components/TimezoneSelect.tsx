import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Globe, Search } from 'lucide-react';
import {
  formatOffsetLabel,
  getAvailableTimeZones,
  getLocalTimeZone,
  getPopularTimeZones,
  getTimeZoneOffsetMs,
} from '../utils/timezones';

interface TimezoneSelectProps {
  value: string;
  onChange: (timeZone: string) => void;
  ariaLabel?: string;
  className?: string;
}

export function TimezoneSelect({
  value,
  onChange,
  ariaLabel = 'Select timezone',
  className = '',
}: TimezoneSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const localTz = useMemo(() => getLocalTimeZone(), []);
  const allZones = useMemo(() => getAvailableTimeZones(), []);
  const popularZones = useMemo(() => getPopularTimeZones(localTz), [localTz]);

  const now = useMemo(() => new Date(), [open]);

  const filteredZones = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allZones;
    return allZones.filter((tz) => tz.toLowerCase().includes(q));
  }, [allZones, query]);

  useEffect(() => {
    if (!open) return;
    searchInputRef.current?.focus();

    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const currentOffset = useMemo(() => {
    try {
      return formatOffsetLabel(getTimeZoneOffsetMs(now, value), 'UTC');
    } catch {
      return 'UTC+00:00';
    }
  }, [now, value]);

  const formatZoneDisplay = (tz: string) => {
    if (tz === 'UTC') return 'UTC';
    if (tz === localTz) return `Local (${tz})`;
    return tz;
  };

  const handleSelect = (tz: string) => {
    onChange(tz);
    setOpen(false);
    setQuery('');
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex w-full items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
      >
        <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
          <Globe className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          <span className="truncate">{formatZoneDisplay(value)}</span>
          <span className="shrink-0 font-mono text-[10px] text-slate-400 dark:text-slate-500">
            {currentOffset}
          </span>
        </span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
      </button>

      {open && (
        <div className="absolute right-0 z-30 mt-1.5 w-72 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-900">
          <div className="flex items-center gap-2 border-b border-slate-200 px-2.5 py-2 dark:border-slate-800">
            <Search className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search IANA timezone..."
              className="w-full bg-transparent text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>

          <div className="max-h-64 overflow-y-auto p-1">
            {!query.trim() && (
              <>
                <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  Quick Select
                </div>
                {popularZones.map((tz) => {
                  const selected = tz === value;
                  const offset = formatOffsetLabel(getTimeZoneOffsetMs(now, tz), 'UTC');
                  return (
                    <button
                      key={`pop-${tz}`}
                      type="button"
                      onClick={() => handleSelect(tz)}
                      className={`flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                        selected
                          ? 'bg-emerald-500/10 font-medium text-emerald-700 dark:text-emerald-300'
                          : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span className="truncate">{formatZoneDisplay(tz)}</span>
                      <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-[10px] text-slate-400">
                        {offset}
                        {selected && <Check className="h-3 w-3 text-emerald-500" />}
                      </span>
                    </button>
                  );
                })}
                <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  All Timezones ({allZones.length})
                </div>
              </>
            )}

            {filteredZones.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs text-slate-400">
                No matching timezone
              </div>
            ) : (
              filteredZones.map((tz) => {
                const selected = tz === value;
                return (
                  <button
                    key={tz}
                    type="button"
                    onClick={() => handleSelect(tz)}
                    className={`flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                      selected
                        ? 'bg-emerald-500/10 font-medium text-emerald-700 dark:text-emerald-300'
                        : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="truncate">{tz}</span>
                    {selected && <Check className="h-3 w-3 shrink-0 text-emerald-500" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
