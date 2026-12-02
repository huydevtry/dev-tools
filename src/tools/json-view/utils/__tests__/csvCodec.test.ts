import { describe, expect, it } from 'vitest';
import { csvToJson, jsonToCsv } from '../csvCodec';

describe('csvCodec', () => {
  it('converts array of objects to CSV with RFC 4180 escaping', () => {
    const data = [
      { id: 1, name: 'Alice, Jr.', active: true },
      { id: 2, name: 'Bob "The Builder"', active: false, note: 'hi' },
    ];
    const csv = jsonToCsv(data);
    expect(csv).toBe(
      'id,name,active,note\n1,"Alice, Jr.",true,\n2,"Bob ""The Builder""",false,hi',
    );
  });

  it('parses CSV back into typed JSON objects', () => {
    const csv = 'id,name,active\n1,"Alice, Jr.",true\n2,Bob,false';
    const json = csvToJson(csv);
    expect(json).toEqual([
      { id: 1, name: 'Alice, Jr.', active: true },
      { id: 2, name: 'Bob', active: false },
    ]);
  });

  it('throws on non-object array for CSV export', () => {
    expect(() => jsonToCsv([1, 2, 3])).toThrow();
  });
});
