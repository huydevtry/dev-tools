import { useState } from 'react';
import { useLocalStorage } from '../../core/hooks/useLocalStorage';
import type { ToolComponentProps } from '../../core/types/tool';
import { DatePickerToEpochCard } from './components/DatePickerToEpochCard';
import { EpochToDateCard } from './components/EpochToDateCard';
import { FreeTextToEpochCard } from './components/FreeTextToEpochCard';
import { LiveClockBar } from './components/LiveClockBar';
import type { EpochUnitMode } from './utils/epochConverter';
import { getLocalTimeZone } from './utils/timezones';

export function TimestampConverterTool(_props: ToolComponentProps) {
  const [epochInput, setEpochInput] = useState('');
  const [unitMode, setUnitMode] = useState<EpochUnitMode>('auto');
  const [displayTimeZone, setDisplayTimeZone] = useLocalStorage<string>(
    'timestamp-converter:display-tz',
    getLocalTimeZone(),
  );
  const [pickerTimeZone, setPickerTimeZone] = useLocalStorage<string>(
    'timestamp-converter:picker-tz',
    'UTC',
  );
  const [freeTextTimeZone, setFreeTextTimeZone] = useLocalStorage<string>(
    'timestamp-converter:freetext-tz',
    'UTC',
  );

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <h1 className="sr-only">Epoch &amp; Unix Timestamp Converter</h1>

      <LiveClockBar onUseTimestamp={(val) => setEpochInput(val)} />

      <div className="flex-1 overflow-y-auto bg-slate-50 p-4 dark:bg-slate-950">
        <div className="mx-auto flex max-w-6xl flex-col gap-4">
          <EpochToDateCard
            value={epochInput}
            onChange={setEpochInput}
            unitMode={unitMode}
            onUnitModeChange={setUnitMode}
            timeZone={displayTimeZone}
            onTimeZoneChange={setDisplayTimeZone}
          />

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <DatePickerToEpochCard
              timeZone={pickerTimeZone}
              onTimeZoneChange={setPickerTimeZone}
            />

            <FreeTextToEpochCard
              timeZone={freeTextTimeZone}
              onTimeZoneChange={setFreeTextTimeZone}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export default TimestampConverterTool;
