import { useCallback, useRef, useState } from 'react';

interface UndoRedoState<T> {
  past: T[];
  present: T;
  future: T[];
}

const MAX_HISTORY = 50;

export function useUndoRedo<T>(
  value: T,
  onChange: (next: T) => void,
) {
  const [history, setHistory] = useState<UndoRedoState<T>>(() => ({
    past: [],
    present: value,
    future: [],
  }));

  const lastPushRef = useRef<number>(0);

  // Sync external changes (e.g. initial share load or swap)
  if (history.present !== value) {
    setHistory((prev) => ({
      past: prev.past,
      present: value,
      future: [],
    }));
  }

  const pushState = useCallback(
    (next: T, options?: { debounceMs?: number }) => {
      if (next === value) return;
      const now = Date.now();
      const debounceMs = options?.debounceMs ?? 0;

      setHistory((prev) => {
        const shouldCoalesce =
          debounceMs > 0 && now - lastPushRef.current < debounceMs && prev.past.length > 0;
        lastPushRef.current = now;

        const nextPast = shouldCoalesce
          ? prev.past
          : [...prev.past.slice(-(MAX_HISTORY - 1)), prev.present];

        return {
          past: nextPast,
          present: next,
          future: [],
        };
      });
      onChange(next);
    },
    [value, onChange],
  );

  const undo = useCallback(() => {
    setHistory((prev) => {
      if (prev.past.length === 0) return prev;
      const previous = prev.past[prev.past.length - 1];
      const nextPast = prev.past.slice(0, -1);
      onChange(previous);
      return {
        past: nextPast,
        present: previous,
        future: [prev.present, ...prev.future.slice(0, MAX_HISTORY - 1)],
      };
    });
  }, [onChange]);

  const redo = useCallback(() => {
    setHistory((prev) => {
      if (prev.future.length === 0) return prev;
      const next = prev.future[0];
      const nextFuture = prev.future.slice(1);
      onChange(next);
      return {
        past: [...prev.past.slice(-(MAX_HISTORY - 1)), prev.present],
        present: next,
        future: nextFuture,
      };
    });
  }, [onChange]);

  return {
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    pushState,
    undo,
    redo,
  };
}
