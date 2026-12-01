import { describe, expect, it } from 'vitest';
import {
  SAMPLE_JWT_HEADER,
  SAMPLE_JWT_PAYLOAD,
  SAMPLE_JWT_SECRET,
  encodeBase64UrlString,
  generateAsymmetricKeyPair,
  inspectJwtClaims,
  parseJwtToken,
  signJwt,
  verifyJwt,
} from '../jwt';
import type { JwtKeyConfig } from '../../types';

const emptyKeys: JwtKeyConfig = {
  secret: '',
  secretBase64Encoded: false,
  publicKey: '',
  privateKey: '',
};

describe('jwt-debugger utils', () => {
  it('signs and verifies HS256/HS384/HS512 tokens cleanly', async () => {
    for (const alg of ['HS256', 'HS384', 'HS512'] as const) {
      const keys: JwtKeyConfig = { ...emptyKeys, secret: SAMPLE_JWT_SECRET };
      const token = await signJwt({ alg, typ: 'JWT' }, SAMPLE_JWT_PAYLOAD, keys);
      const parsed = parseJwtToken(token);
      expect(parsed.parseError).toBeNull();
      expect(parsed.algorithm).toBe(alg);
      expect(parsed.payloadObj).toEqual(SAMPLE_JWT_PAYLOAD);

      const verified = await verifyJwt(token, keys);
      expect(verified.status).toBe('verified');

      const wrong = await verifyJwt(token, { ...keys, secret: 'wrong-secret' });
      expect(wrong.status).toBe('invalid');
    }
  });

  it('produces the canonical jwt.io HS256 sample token', async () => {
    const keys: JwtKeyConfig = { ...emptyKeys, secret: SAMPLE_JWT_SECRET };
    const token = await signJwt({ ...SAMPLE_JWT_HEADER }, { ...SAMPLE_JWT_PAYLOAD }, keys);
    expect(token).toBe(
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.' +
        'eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiYWRtaW4iOnRydWUsImlhdCI6MTUxNjIzOTAyMn0.' +
        'reGQzG3OKdoIMWLDKOZ4TICJit3EW69cQE72E2CfzRE',
    );
  });

  it('supports base64-encoded HMAC secrets', async () => {
    const rawSecret = 'super-secret-binary-key';
    const b64Secret = btoa(rawSecret);
    const token = await signJwt(
      { alg: 'HS256', typ: 'JWT' },
      { sub: 'u1' },
      { ...emptyKeys, secret: rawSecret, secretBase64Encoded: false },
    );

    const verifiedWithB64 = await verifyJwt(token, {
      ...emptyKeys,
      secret: b64Secret,
      secretBase64Encoded: true,
    });
    expect(verifiedWithB64.status).toBe('verified');
  });

  it('generates key pairs, signs, and verifies RS256, PS256, ES256, and ES384', async () => {
    for (const alg of ['RS256', 'PS256', 'ES256', 'ES384'] as const) {
      const { publicKey, privateKey } = await generateAsymmetricKeyPair(alg);
      const keys: JwtKeyConfig = {
        ...emptyKeys,
        publicKey,
        privateKey,
      };
      const token = await signJwt({ alg, typ: 'JWT' }, { role: 'admin', n: 1 }, keys);
      const verified = await verifyJwt(token, keys);
      expect(verified.status).toBe('verified');

      // Tamper payload character -> verification must fail
      const [h, p, s] = token.split('.');
      const tamperedPayload = encodeBase64UrlString(JSON.stringify({ role: 'guest', n: 1 }));
      expect(tamperedPayload).not.toBe(p);
      const tamperedResult = await verifyJwt(`${h}.${tamperedPayload}.${s}`, keys);
      expect(tamperedResult.status).toBe('invalid');
    }
  });

  it('handles alg: none and malformed tokens gracefully', async () => {
    const unsigned = await signJwt({ alg: 'none', typ: 'JWT' }, { sub: 'anon' }, emptyKeys);
    expect(unsigned.endsWith('.')).toBe(true);
    const unsignedVerify = await verifyJwt(unsigned, emptyKeys);
    expect(unsignedVerify.status).toBe('unsigned');

    const malformed = parseJwtToken('only.two');
    expect(malformed.parseError).toContain('3 dot-separated segments');

    const malformedVerify = await verifyJwt('bad.token.here', emptyKeys);
    expect(malformedVerify.status).toBe('error');
  });

  it('inspects registered claims and detects expired or valid timestamps', () => {
    const claims = inspectJwtClaims(
      {
        iss: 'devtools',
        sub: 'user-1',
        iat: 1700000000,
        exp: 1700000300,
        nbf: 1700000500,
      },
      1700000400,
    );

    const expClaim = claims.find((c) => c.key === 'exp');
    const nbfClaim = claims.find((c) => c.key === 'nbf');
    expect(expClaim?.timeState).toBe('expired');
    expect(expClaim?.relativeNote).toContain('Expired 1m ago');
    expect(nbfClaim?.timeState).toBe('not-yet-valid');
    expect(nbfClaim?.relativeNote).toContain('Active in 1m');
  });
});
