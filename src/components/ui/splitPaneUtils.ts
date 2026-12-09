export const DEFAULT_SPLIT_RATIO = 50;
export const MIN_SPLIT_RATIO = 20;
export const MAX_SPLIT_RATIO = 80;

/**
 * Clamps a split percentage within `[min, max]`, falling back to `DEFAULT_SPLIT_RATIO`
 * when the input is not a finite number.
 */
export function clampSplitRatio(
  ratio: number,
  min = MIN_SPLIT_RATIO,
  max = MAX_SPLIT_RATIO,
): number {
  if (!Number.isFinite(ratio)) {
    return DEFAULT_SPLIT_RATIO;
  }
  return Math.min(max, Math.max(min, ratio));
}

/**
 * Converts a pointer `clientX` coordinate inside a container bounding box
 * into a clamped left-panel percentage.
 */
export function calculateSplitRatioFromPointer(
  clientX: number,
  containerRect: { left: number; width: number },
  min = MIN_SPLIT_RATIO,
  max = MAX_SPLIT_RATIO,
): number {
  if (!Number.isFinite(containerRect.width) || containerRect.width <= 0) {
    return DEFAULT_SPLIT_RATIO;
  }
  const rawPercent = ((clientX - containerRect.left) / containerRect.width) * 100;
  return clampSplitRatio(Math.round(rawPercent * 10) / 10, min, max);
}
