import { describe, expect, it } from 'vitest';
import { parseRoute } from '../router';

describe('parseRoute', () => {
  it('routes root path to dashboard', () => {
    expect(parseRoute('/')).toEqual({ view: 'dashboard' });
    expect(parseRoute('')).toEqual({ view: 'dashboard' });
  });

  it('routes /tools/:toolId to the matching tool', () => {
    expect(parseRoute('/tools/json-view')).toEqual({
      view: 'tool',
      toolId: 'json-view',
    });
    expect(parseRoute('/tools/base64-url/')).toEqual({
      view: 'tool',
      toolId: 'base64-url',
    });
  });

  it('preserves /s/:id shortlink routing to json-view', () => {
    expect(parseRoute('/s/AbC1234')).toEqual({
      view: 'tool',
      toolId: 'json-view',
      routeParam: 'AbC1234',
    });
  });

  it('returns not-found for unknown paths', () => {
    expect(parseRoute('/unknown/page')).toEqual({
      view: 'not-found',
      path: '/unknown/page',
    });
  });
});
