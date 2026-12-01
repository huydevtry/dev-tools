import { describe, expect, it } from 'vitest';
import { computeAllDigests, computeMd5Hex, matchExpectedHash } from '../hashUtils';

describe('uuid-hash hashUtils', () => {
  it('computes RFC 1321 MD5 test vectors accurately', () => {
    const enc = new TextEncoder();
    expect(computeMd5Hex(enc.encode(''))).toBe('d41d8cd98f00b204e9800998ecf8427e');
    expect(computeMd5Hex(enc.encode('a'))).toBe('0cc175b9c0f1b6a831c399e269772661');
    expect(computeMd5Hex(enc.encode('abc'))).toBe('900150983cd24fb0d6963f7d28e17f72');
    expect(computeMd5Hex(enc.encode('message digest'))).toBe(
      'f96b697d7cb7938d525a2f31aaf161d0',
    );
    expect(computeMd5Hex(enc.encode('abcdefghijklmnopqrstuvwxyz'))).toBe(
      'c3fcd3d76192e4007dfb496cca67e13b',
    );
    expect(
      computeMd5Hex(
        enc.encode('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'),
      ),
    ).toBe('d174ab98d277d9f5a5611c2c9f419d9f');
  });

  it('computes all digests (MD5 + SHA-1/256/384/512) with optional uppercase', async () => {
    const bytes = new TextEncoder().encode('hello world');
    const lower = await computeAllDigests(bytes, false);
    expect(lower.digests.MD5).toBe('5eb63bbbe01eeed093cb22bb8f5acdc3');
    expect(lower.digests['SHA-1']).toBe('2aae6c35c94fcfb415dbe95f408b9ce91ee846ed');
    expect(lower.digests['SHA-256']).toBe(
      'b94d27b9934d3e08a52e52d7da7dabfac484efe37a5380ee9088f7ace2efcde9',
    );
    expect(lower.digests['SHA-384'].length).toBe(96);
    expect(lower.digests['SHA-512'].length).toBe(128);

    const upper = await computeAllDigests(bytes, true);
    expect(upper.digests['SHA-256']).toBe(lower.digests['SHA-256'].toUpperCase());
    expect(upper.digests.MD5).toBe(lower.digests.MD5.toUpperCase());
  });

  it('matches expected checksums case-insensitively and strips prefixes', async () => {
    const { digests } = await computeAllDigests(new TextEncoder().encode('hello world'));

    expect(
      matchExpectedHash(
        'SHA256: B94D27B9934D3E08A52E52D7DA7DABFAC484EFE37A5380EE9088F7ACE2EFCDE9',
        digests,
      ).matchedAlg,
    ).toBe('SHA-256');

    expect(matchExpectedHash('5eb63bbbe01eeed093cb22bb8f5acdc3', digests).matchedAlg).toBe('MD5');
    expect(matchExpectedHash('deadbeef', digests).matchedAlg).toBeNull();
  });
});
