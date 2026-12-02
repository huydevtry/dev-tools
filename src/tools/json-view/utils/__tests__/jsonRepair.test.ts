import { describe, expect, it } from 'vitest';
import { repairJsonSafe } from '../jsonRepair';

describe('repairJsonSafe', () => {
  it('repairs unquoted keys, single quotes, and trailing commas', () => {
    const broken = "{name: 'Alice', tags: ['dev', 'ts',],}";
    const res = repairJsonSafe(broken, 2);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(JSON.parse(res.repaired)).toEqual({
        name: 'Alice',
        tags: ['dev', 'ts'],
      });
    }
  });

  it('strips comments and repairs missing closing braces', () => {
    const broken = `{\n  // comment\n  "a": 1,\n  "b": [1, 2`;
    const res = repairJsonSafe(broken, 2);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(JSON.parse(res.repaired)).toEqual({ a: 1, b: [1, 2] });
    }
  });

  it('returns error on empty input', () => {
    const res = repairJsonSafe('   ');
    expect(res.ok).toBe(false);
  });
});
