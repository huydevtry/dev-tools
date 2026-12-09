import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useLocalStorage } from '../../core/hooks/useLocalStorage';
import {
  calculateSplitRatioFromPointer,
  clampSplitRatio,
  DEFAULT_SPLIT_RATIO,
  MAX_SPLIT_RATIO,
  MIN_SPLIT_RATIO,
} from './splitPaneUtils';

export interface ResizableSplitPaneProps {
  /** Left (desktop) / Top (mobile) panel content */
  left: ReactNode;
  /** Right (desktop) / Bottom (mobile) panel content */
  right: ReactNode;
  /** Optional middle content (e.g. CenterCompareBar in json-view) */
  centerSlot?: ReactNode;
  /** Namespaced localStorage key (e.g. "php-serialize:split") */
  storageKey: string;
  /** Initial split percentage for the left panel (default: 50) */
  defaultRatio?: number;
  /** Minimum left panel percentage (default: 20) */
  minRatio?: number;
  /** Maximum left panel percentage (default: 80) */
  maxRatio?: number;
  /** Additional classes for the outer flex container */
  className?: string;
  /** Additional classes for the left panel wrapper */
  leftClassName?: string;
  /** Additional classes for the right panel wrapper */
  rightClassName?: string;
}

export function ResizableSplitPane({
  left,
  right,
  centerSlot,
  storageKey,
  defaultRatio = DEFAULT_SPLIT_RATIO,
  minRatio = MIN_SPLIT_RATIO,
  maxRatio = MAX_SPLIT_RATIO,
  className = '',
  leftClassName = '',
  rightClassName = '',
}: ResizableSplitPaneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [storedRatio, setStoredRatio] = useLocalStorage<number>(storageKey, defaultRatio);
  const [isDragging, setIsDragging] = useState(false);

  const ratio = clampSplitRatio(storedRatio, minRatio, maxRatio);

  const handlePointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (event.button !== 0) return;
      event.preventDefault();
      setIsDragging(true);
    },
    [],
  );

  useEffect(() => {
    if (!isDragging) return;

    const prevUserSelect = document.body.style.userSelect;
    const prevCursor = document.body.style.cursor;
    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'col-resize';

    const handlePointerMove = (event: PointerEvent) => {
      const container = containerRef.current;
      if (!container) return;
      const nextRatio = calculateSplitRatioFromPointer(
        event.clientX,
        container.getBoundingClientRect(),
        minRatio,
        maxRatio,
      );
      setStoredRatio(nextRatio);
    };

    const handlePointerUp = () => {
      setIsDragging(false);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);

    return () => {
      document.body.style.userSelect = prevUserSelect;
      document.body.style.cursor = prevCursor;
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [isDragging, maxRatio, minRatio, setStoredRatio]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 5 : 2;
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      setStoredRatio(clampSplitRatio(ratio - step, minRatio, maxRatio));
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      setStoredRatio(clampSplitRatio(ratio + step, minRatio, maxRatio));
    } else if (event.key === 'Home') {
      event.preventDefault();
      setStoredRatio(minRatio);
    } else if (event.key === 'End') {
      event.preventDefault();
      setStoredRatio(maxRatio);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      setStoredRatio(defaultRatio);
    }
  };

  const leftStyle = { '--split-left': String(ratio) } as CSSProperties;
  const rightStyle = { '--split-right': String(100 - ratio) } as CSSProperties;

  return (
    <div
      ref={containerRef}
      className={`flex flex-1 flex-col lg:flex-row ${className}`}
    >
      <div
        style={leftStyle}
        className={`flex min-h-0 min-w-0 flex-col lg:basis-0 lg:grow-[var(--split-left)] ${leftClassName}`}
      >
        {left}
      </div>

      {/* Desktop drag resizer */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize panels"
        aria-valuenow={Math.round(ratio)}
        aria-valuemin={minRatio}
        aria-valuemax={maxRatio}
        tabIndex={0}
        title="Drag to resize panels · Double-click to reset (50/50)"
        onPointerDown={handlePointerDown}
        onDoubleClick={() => setStoredRatio(defaultRatio)}
        onKeyDown={handleKeyDown}
        className="group relative hidden w-2.5 shrink-0 cursor-col-resize items-center justify-center select-none outline-none lg:flex"
      >
        <div
          className={`h-full w-px transition-colors ${
            isDragging
              ? 'bg-emerald-500'
              : 'bg-transparent group-hover:bg-emerald-400/70 group-focus-visible:bg-emerald-500'
          }`}
        />
        <div
          className={`absolute h-8 w-1 rounded-full transition-colors ${
            isDragging
              ? 'bg-emerald-500'
              : 'bg-slate-300/80 group-hover:bg-emerald-500 group-focus-visible:bg-emerald-500 dark:bg-slate-700'
          }`}
        />
      </div>

      {centerSlot}

      <div
        style={rightStyle}
        className={`flex min-h-0 min-w-0 flex-col lg:basis-0 lg:grow-[var(--split-right)] ${rightClassName}`}
      >
        {right}
      </div>
    </div>
  );
}
