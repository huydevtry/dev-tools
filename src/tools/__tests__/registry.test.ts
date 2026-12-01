import { describe, expect, it } from 'vitest';
import { TOOLS, getToolById, getToolsByCategory, searchTools } from '../registry';

describe('tool registry', () => {
  it('contains unique tool IDs', () => {
    const ids = TOOLS.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('finds tools by id', () => {
    expect(getToolById('json-view')?.name).toBe('JSON View & Compare');
    expect(getToolById('base64-url')?.category).toBe('encoding');
    expect(getToolById('uuid-hash')?.category).toBe('generators');
    expect(getToolById('jwt-debugger')?.category).toBe('web');
    expect(getToolById('non-existent')).toBeUndefined();
  });

  it('filters tools by category', () => {
    const dataTools = getToolsByCategory('data');
    expect(dataTools.some((t) => t.id === 'json-view')).toBe(true);
  });

  it('searches tools by name, keyword, and description', () => {
    expect(searchTools('').length).toBe(TOOLS.length);
    expect(searchTools('sha256').map((t) => t.id)).toContain('uuid-hash');
    expect(searchTools('md5').map((t) => t.id)).toContain('uuid-hash');
    expect(searchTools('jsonpath').map((t) => t.id)).toContain('json-view');
    expect(searchTools('base64').map((t) => t.id)).toContain('base64-url');
    expect(searchTools('jwt').map((t) => t.id)).toContain('jwt-debugger');
  });
});
