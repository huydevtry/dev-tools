import { describe, expect, it } from 'vitest';
import { extractShareIdFromPath, getUtf8ByteLength } from '../shareApi';

describe('shareApi helpers', () => {
  it('extracts valid share IDs from /s/:id paths', () => {
    expect(extractShareIdFromPath('/s/aB3x9Kp')).toBe('aB3x9Kp');
    expect(extractShareIdFromPath('/s/x7K9mP2/')).toBe('x7K9mP2');
    expect(extractShareIdFromPath('/s/123456')).toBe('123456');
  });

  it('returns null for non-share or invalid paths', () => {
    expect(extractShareIdFromPath('/')).toBeNull();
    expect(extractShareIdFromPath('/s/')).toBeNull();
    expect(extractShareIdFromPath('/s/abc')).toBeNull();
    expect(extractShareIdFromPath('/s/abc_123')).toBeNull();
    expect(extractShareIdFromPath('/api/share/aB3x9Kp')).toBeNull();
  });

  it('computes UTF-8 byte length accurately', () => {
    expect(getUtf8ByteLength('abc')).toBe(3);
    expect(getUtf8ByteLength('{"msg":"Xin chào"}')).toBe(19);
  });
});
