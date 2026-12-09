import { describe, expect, it } from 'vitest';
import {
  calculateSplitRatioFromPointer,
  clampSplitRatio,
  DEFAULT_SPLIT_RATIO,
} from '../splitPaneUtils';

describe('splitPaneUtils', () => {
  describe('clampSplitRatio', () => {
    it('clamps ratios within [min, max]', () => {
      expect(clampSplitRatio(50)).toBe(50);
      expect(clampSplitRatio(10)).toBe(20);
      expect(clampSplitRatio(95)).toBe(80);
      expect(clampSplitRatio(5, 15, 85)).toBe(15);
    });

    it('falls back to DEFAULT_SPLIT_RATIO on non-finite values', () => {
      expect(clampSplitRatio(Number.NaN)).toBe(DEFAULT_SPLIT_RATIO);
      expect(clampSplitRatio(Number.POSITIVE_INFINITY)).toBe(DEFAULT_SPLIT_RATIO);
    });
  });

  describe('calculateSplitRatioFromPointer', () => {
    it('converts clientX into clamped percentage relative to container', () => {
      const rect = { left: 100, width: 1000 };
      expect(calculateSplitRatioFromPointer(600, rect)).toBe(50);
      expect(calculateSplitRatioFromPointer(400, rect)).toBe(30);
      expect(calculateSplitRatioFromPointer(100, rect)).toBe(20);
      expect(calculateSplitRatioFromPointer(1050, rect)).toBe(80);
    });

    it('falls back to DEFAULT_SPLIT_RATIO when container width is invalid', () => {
      expect(calculateSplitRatioFromPointer(200, { left: 0, width: 0 })).toBe(
        DEFAULT_SPLIT_RATIO,
      );
    });
  });
});
