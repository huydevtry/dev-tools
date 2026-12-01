import type {
  InspectedClaim,
  JwtAlgorithm,
  JwtKeyConfig,
  ParsedJwt,
  VerificationResult,
} from '../types';

export const JWT_ALGORITHMS: JwtAlgorithm[] = [
  'HS256',
  'HS384',
  'HS512',
  'RS256',
  'RS384',
  'RS512',
  'PS256',
  'PS384',
  'PS512',
  'ES256',
  'ES384',
  'ES512',
  'none',
];

export const SAMPLE_JWT_SECRET = 'your-256-bit-secret';
export const SAMPLE_JWT_HEADER = {
  alg: 'HS256',
  typ: 'JWT',
} as const;
export const SAMPLE_JWT_PAYLOAD = {
  sub: '1234567890',
  name: 'John Doe',
  admin: true,
  iat: 1516239022,
} as const;

const HASH_BY_ALG: Record<Exclude<JwtAlgorithm, 'none'>, 'SHA-256' | 'SHA-384' | 'SHA-512'> = {
  HS256: 'SHA-256',
  HS384: 'SHA-384',
  HS512: 'SHA-512',
  RS256: 'SHA-256',
  RS384: 'SHA-384',
  RS512: 'SHA-512',
  PS256: 'SHA-256',
  PS384: 'SHA-384',
  PS512: 'SHA-512',
  ES256: 'SHA-256',
  ES384: 'SHA-384',
  ES512: 'SHA-512',
};

const EC_CURVE_BY_ALG: Record<'ES256' | 'ES384' | 'ES512', 'P-256' | 'P-384' | 'P-521'> = {
  ES256: 'P-256',
  ES384: 'P-384',
  ES512: 'P-521',
};

const PSS_SALT_LENGTH: Record<'PS256' | 'PS384' | 'PS512', number> = {
  PS256: 32,
  PS384: 48,
  PS512: 64,
};

const CHUNK_SIZE = 0x8000;

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export function isHmacAlgorithm(alg: string | null | undefined): alg is 'HS256' | 'HS384' | 'HS512' {
  return alg === 'HS256' || alg === 'HS384' || alg === 'HS512';
}

export function isSupportedJwtAlgorithm(alg: string | null | undefined): alg is JwtAlgorithm {
  return Boolean(alg && JWT_ALGORITHMS.includes(alg as JwtAlgorithm));
}

export function encodeBase64UrlBytes(bytes: Uint8Array): string {
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += CHUNK_SIZE) {
    const chunk = bytes.subarray(i, i + CHUNK_SIZE);
    parts.push(String.fromCharCode(...chunk));
  }
  return btoa(parts.join(''))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

export function encodeBase64UrlString(text: string): string {
  return encodeBase64UrlBytes(new TextEncoder().encode(text));
}

export function decodeBase64UrlToBytes(input: string): Uint8Array {
  const trimmed = input.trim();
  if (!trimmed) return new Uint8Array(0);
  if (!/^[A-Za-z0-9\-_]+={0,2}$/.test(trimmed)) {
    throw new Error('Invalid Base64URL characters.');
  }
  let base64 = trimmed.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4 !== 0) {
    base64 += '=';
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function decodeBase64UrlToString(input: string): string {
  const bytes = decodeBase64UrlToBytes(input);
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

function decodeBase64OrUrlSecret(secret: string): Uint8Array {
  const clean = secret.trim().replace(/\s+/g, '');
  if (!clean) return new Uint8Array(0);
  let normalized = clean.replace(/-/g, '+').replace(/_/g, '/');
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(normalized)) {
    throw new Error('Secret is not valid Base64 / Base64URL.');
  }
  while (normalized.length % 4 !== 0) {
    normalized += '=';
  }
  const binary = atob(normalized);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseJwtToken(token: string): ParsedJwt {
  const trimmed = token.trim();
  if (!trimmed) {
    return {
      rawHeader: '',
      rawPayload: '',
      rawSignature: '',
      headerJson: '',
      payloadJson: '',
      headerObj: null,
      payloadObj: null,
      algorithm: null,
      parseError: null,
    };
  }

  const segments = trimmed.split('.');
  if (segments.length !== 3) {
    return {
      rawHeader: segments[0] ?? '',
      rawPayload: segments[1] ?? '',
      rawSignature: segments.slice(2).join('.'),
      headerJson: '',
      payloadJson: '',
      headerObj: null,
      payloadObj: null,
      algorithm: null,
      parseError: `JWT must have 3 dot-separated segments (found ${segments.length}).`,
    };
  }

  const [rawHeader, rawPayload, rawSignature] = segments;
  const errors: string[] = [];
  let headerObj: Record<string, unknown> | null = null;
  let payloadObj: Record<string, unknown> | null = null;
  let headerJson = '';
  let payloadJson = '';

  try {
    const headerText = decodeBase64UrlToString(rawHeader);
    const parsed = JSON.parse(headerText) as unknown;
    if (!isPlainObject(parsed)) {
      errors.push('Header must decode to a JSON object.');
    } else {
      headerObj = parsed;
      headerJson = JSON.stringify(parsed, null, 2);
    }
  } catch (err) {
    errors.push(
      `Invalid Header: ${err instanceof Error ? err.message : 'Unable to decode JSON.'}`,
    );
  }

  try {
    const payloadText = decodeBase64UrlToString(rawPayload);
    const parsed = JSON.parse(payloadText) as unknown;
    if (!isPlainObject(parsed)) {
      errors.push('Payload must decode to a JSON object.');
    } else {
      payloadObj = parsed;
      payloadJson = JSON.stringify(parsed, null, 2);
    }
  } catch (err) {
    errors.push(
      `Invalid Payload: ${err instanceof Error ? err.message : 'Unable to decode JSON.'}`,
    );
  }

  const algorithm = typeof headerObj?.alg === 'string' ? headerObj.alg : null;

  return {
    rawHeader,
    rawPayload,
    rawSignature,
    headerJson,
    payloadJson,
    headerObj,
    payloadObj,
    algorithm,
    parseError: errors.length > 0 ? errors.join(' ') : null,
  };
}

function getKeyImportParams(alg: Exclude<JwtAlgorithm, 'none'>): AlgorithmIdentifier | EcKeyImportParams | RsaHashedImportParams | HmacImportParams {
  const hash = HASH_BY_ALG[alg];
  if (alg.startsWith('HS')) {
    return { name: 'HMAC', hash };
  }
  if (alg.startsWith('RS')) {
    return { name: 'RSASSA-PKCS1-v1_5', hash };
  }
  if (alg.startsWith('PS')) {
    return { name: 'RSA-PSS', hash };
  }
  return {
    name: 'ECDSA',
    namedCurve: EC_CURVE_BY_ALG[alg as 'ES256' | 'ES384' | 'ES512'],
  };
}

function getSignVerifyParams(alg: Exclude<JwtAlgorithm, 'none'>): AlgorithmIdentifier | RsaPssParams | EcdsaParams {
  const hash = HASH_BY_ALG[alg];
  if (alg.startsWith('HS')) return 'HMAC';
  if (alg.startsWith('RS')) return 'RSASSA-PKCS1-v1_5';
  if (alg.startsWith('PS')) {
    return { name: 'RSA-PSS', saltLength: PSS_SALT_LENGTH[alg as 'PS256' | 'PS384' | 'PS512'] };
  }
  return { name: 'ECDSA', hash };
}

function parsePemBytes(pem: string, expectedKind: 'public' | 'private'): Uint8Array {
  const trimmed = pem.trim();
  if (/BEGIN RSA PUBLIC KEY|BEGIN RSA PRIVATE KEY|BEGIN EC PRIVATE KEY/.test(trimmed)) {
    throw new Error(
      'Legacy PKCS#1 / SEC1 PEM format is not supported by Web Crypto. Use SPKI ("BEGIN PUBLIC KEY"), PKCS#8 ("BEGIN PRIVATE KEY"), or JWK JSON.',
    );
  }

  const expectedHeader = expectedKind === 'public' ? 'PUBLIC KEY' : 'PRIVATE KEY';
  const match = trimmed.match(/-----BEGIN ([A-Z0-9 ]+)-----([\s\S]*?)-----END \1-----/);
  if (!match) {
    throw new Error(
      `Invalid ${expectedKind} key format. Paste a PEM block (-----BEGIN ${expectedHeader}-----) or JWK JSON.`,
    );
  }

  const label = match[1].trim();
  if (label !== expectedHeader) {
    throw new Error(
      `Expected "BEGIN ${expectedHeader}" PEM block, got "BEGIN ${label}".`,
    );
  }

  const base64Body = match[2].replace(/\s+/g, '');
  if (!base64Body) {
    throw new Error('PEM key body is empty.');
  }

  const binary = atob(base64Body);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function importAsymmetricKey(
  keyText: string,
  alg: Exclude<JwtAlgorithm, 'none'>,
  usage: 'sign' | 'verify',
): Promise<CryptoKey> {
  const trimmed = keyText.trim();
  const importParams = getKeyImportParams(alg);
  const expectedKind = usage === 'verify' ? 'public' : 'private';

  if (trimmed.startsWith('{')) {
    let jwk: JsonWebKey;
    try {
      jwk = JSON.parse(trimmed) as JsonWebKey;
    } catch {
      throw new Error(`Invalid JWK JSON for ${expectedKind} key.`);
    }
    return crypto.subtle.importKey('jwk', jwk, importParams, false, [usage]);
  }

  const derBytes = parsePemBytes(trimmed, expectedKind);
  const format = usage === 'verify' ? 'spki' : 'pkcs8';
  return crypto.subtle.importKey(format, toArrayBuffer(derBytes), importParams, false, [usage]);
}

async function importHmacKey(
  secret: string,
  secretBase64Encoded: boolean,
  alg: 'HS256' | 'HS384' | 'HS512',
  usages: ('sign' | 'verify')[],
): Promise<CryptoKey> {
  const keyBytes = secretBase64Encoded
    ? decodeBase64OrUrlSecret(secret)
    : new TextEncoder().encode(secret);

  if (keyBytes.length === 0) {
    throw new Error('HMAC secret cannot be empty.');
  }

  return crypto.subtle.importKey(
    'raw',
    toArrayBuffer(keyBytes),
    getKeyImportParams(alg),
    false,
    usages,
  );
}

export async function signJwt(
  headerObj: Record<string, unknown>,
  payloadObj: Record<string, unknown>,
  keyConfig: JwtKeyConfig,
): Promise<string> {
  const algRaw = typeof headerObj.alg === 'string' ? headerObj.alg : 'HS256';
  if (!isSupportedJwtAlgorithm(algRaw)) {
    throw new Error(`Unsupported JWT algorithm "${algRaw}".`);
  }

  const encodedHeader = encodeBase64UrlString(JSON.stringify(headerObj));
  const encodedPayload = encodeBase64UrlString(JSON.stringify(payloadObj));
  const signingInput = `${encodedHeader}.${encodedPayload}`;

  if (algRaw === 'none') {
    return `${signingInput}.`;
  }

  const signingBytes = new TextEncoder().encode(signingInput);
  let key: CryptoKey;

  if (isHmacAlgorithm(algRaw)) {
    key = await importHmacKey(
      keyConfig.secret,
      keyConfig.secretBase64Encoded,
      algRaw,
      ['sign'],
    );
  } else {
    if (!keyConfig.privateKey.trim()) {
      throw new Error(`Private key is required to sign with ${algRaw}.`);
    }
    key = await importAsymmetricKey(keyConfig.privateKey, algRaw, 'sign');
  }

  const signatureBuffer = await crypto.subtle.sign(
    getSignVerifyParams(algRaw),
    key,
    toArrayBuffer(signingBytes),
  );
  const signatureB64Url = encodeBase64UrlBytes(new Uint8Array(signatureBuffer));
  return `${signingInput}.${signatureB64Url}`;
}

export async function verifyJwt(
  token: string,
  keyConfig: JwtKeyConfig,
): Promise<VerificationResult> {
  const parsed = parseJwtToken(token);
  if (!token.trim()) {
    return { status: 'empty', message: 'Paste a JWT token or edit Header & Payload to begin.' };
  }
  if (parsed.parseError || !parsed.headerObj || !parsed.payloadObj) {
    return {
      status: 'error',
      message: parsed.parseError ?? 'Unable to parse JWT structure.',
    };
  }

  const alg = parsed.algorithm;
  if (!alg) {
    return { status: 'error', message: 'JWT header is missing the "alg" property.' };
  }

  if (alg === 'none') {
    return {
      status: 'unsigned',
      message: 'Unsecured JWT (alg: "none") — no cryptographic signature.',
    };
  }

  if (!isSupportedJwtAlgorithm(alg)) {
    return {
      status: 'unverified',
      message: `Algorithm "${alg}" is not supported for client-side verification.`,
    };
  }

  const signedAlg = alg as Exclude<JwtAlgorithm, 'none'>;

  if (!parsed.rawSignature) {
    return {
      status: 'invalid',
      message: `Invalid Signature — missing signature segment for ${alg}.`,
    };
  }

  let signatureBytes: Uint8Array;
  try {
    signatureBytes = decodeBase64UrlToBytes(parsed.rawSignature);
  } catch {
    return {
      status: 'invalid',
      message: 'Invalid Signature — signature segment is not valid Base64URL.',
    };
  }

  if (isHmacAlgorithm(alg)) {
    if (!keyConfig.secret) {
      return {
        status: 'unverified',
        message: `Enter your ${alg} secret to verify the signature.`,
      };
    }
    try {
      const key = await importHmacKey(
        keyConfig.secret,
        keyConfig.secretBase64Encoded,
        alg,
        ['verify'],
      );
      const data = new TextEncoder().encode(`${parsed.rawHeader}.${parsed.rawPayload}`);
      const ok = await crypto.subtle.verify(
        getSignVerifyParams(alg),
        key,
        toArrayBuffer(signatureBytes),
        toArrayBuffer(data),
      );
      return ok
        ? { status: 'verified', message: `Signature Verified (${alg})` }
        : { status: 'invalid', message: `Invalid Signature (${alg} mismatch)` };
    } catch (err) {
      return {
        status: 'error',
        message: err instanceof Error ? err.message : 'HMAC verification failed.',
      };
    }
  }

  if (!keyConfig.publicKey.trim()) {
    return {
      status: 'unverified',
      message: `Paste a Public Key (SPKI PEM or JWK) to verify this ${alg} signature.`,
    };
  }

  try {
    const key = await importAsymmetricKey(keyConfig.publicKey, signedAlg, 'verify');
    const data = new TextEncoder().encode(`${parsed.rawHeader}.${parsed.rawPayload}`);
    const ok = await crypto.subtle.verify(
      getSignVerifyParams(signedAlg),
      key,
      toArrayBuffer(signatureBytes),
      toArrayBuffer(data),
    );
    return ok
      ? { status: 'verified', message: `Signature Verified (${signedAlg})` }
      : { status: 'invalid', message: `Invalid Signature (${signedAlg} verification failed)` };
  } catch (err) {
    return {
      status: 'error',
      message: err instanceof Error ? err.message : 'Public key verification error.',
    };
  }
}

function derToPem(buffer: ArrayBuffer, label: 'PUBLIC KEY' | 'PRIVATE KEY'): string {
  const bytes = new Uint8Array(buffer);
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += CHUNK_SIZE) {
    parts.push(String.fromCharCode(...bytes.subarray(i, i + CHUNK_SIZE)));
  }
  const b64 = btoa(parts.join(''));
  const lines = b64.match(/.{1,64}/g) ?? [];
  return `-----BEGIN ${label}-----\n${lines.join('\n')}\n-----END ${label}-----`;
}

export async function generateAsymmetricKeyPair(
  alg: Exclude<JwtAlgorithm, 'HS256' | 'HS384' | 'HS512' | 'none'>,
): Promise<{ publicKey: string; privateKey: string }> {
  const hash = HASH_BY_ALG[alg];
  let genParams: RsaHashedKeyGenParams | EcKeyGenParams;

  if (alg.startsWith('RS')) {
    genParams = {
      name: 'RSASSA-PKCS1-v1_5',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash,
    };
  } else if (alg.startsWith('PS')) {
    genParams = {
      name: 'RSA-PSS',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash,
    };
  } else {
    genParams = {
      name: 'ECDSA',
      namedCurve: EC_CURVE_BY_ALG[alg as 'ES256' | 'ES384' | 'ES512'],
    };
  }

  const pair = await crypto.subtle.generateKey(genParams, true, ['sign', 'verify']);
  const [spki, pkcs8] = await Promise.all([
    crypto.subtle.exportKey('spki', pair.publicKey),
    crypto.subtle.exportKey('pkcs8', pair.privateKey),
  ]);

  return {
    publicKey: derToPem(spki, 'PUBLIC KEY'),
    privateKey: derToPem(pkcs8, 'PRIVATE KEY'),
  };
}

const CLAIM_LABELS: Record<string, string> = {
  iss: 'Issuer',
  sub: 'Subject',
  aud: 'Audience',
  exp: 'Expiration Time',
  nbf: 'Not Before',
  iat: 'Issued At',
  jti: 'JWT ID',
};

function formatDurationSeconds(diffSeconds: number): string {
  const abs = Math.abs(Math.round(diffSeconds));
  if (abs < 60) return `${abs}s`;
  if (abs < 3600) return `${Math.floor(abs / 60)}m`;
  if (abs < 86400) return `${Math.floor(abs / 3600)}h`;
  return `${Math.floor(abs / 86400)}d`;
}

export function inspectJwtClaims(
  payloadObj: Record<string, unknown> | null,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): InspectedClaim[] {
  if (!payloadObj) return [];

  const results: InspectedClaim[] = [];
  for (const [key, label] of Object.entries(CLAIM_LABELS)) {
    if (!(key in payloadObj)) continue;
    const value = payloadObj[key];
    const rawValue = typeof value === 'string' ? value : JSON.stringify(value);

    if ((key === 'exp' || key === 'nbf' || key === 'iat') && typeof value === 'number' && Number.isFinite(value)) {
      const date = new Date(value * 1000);
      const formattedDate = Number.isNaN(date.getTime()) ? 'Invalid date' : date.toISOString();
      let timeState: InspectedClaim['timeState'] = null;
      let relativeNote: string | undefined;

      if (key === 'exp') {
        if (value <= nowSeconds) {
          timeState = 'expired';
          relativeNote = `Expired ${formatDurationSeconds(nowSeconds - value)} ago`;
        } else {
          timeState = 'valid';
          relativeNote = `Expires in ${formatDurationSeconds(value - nowSeconds)}`;
        }
      } else if (key === 'nbf') {
        if (value > nowSeconds) {
          timeState = 'not-yet-valid';
          relativeNote = `Active in ${formatDurationSeconds(value - nowSeconds)}`;
        } else {
          timeState = 'valid';
          relativeNote = 'Active';
        }
      }

      results.push({
        key,
        label,
        rawValue,
        formattedDate,
        relativeNote,
        timeState,
      });
    } else {
      results.push({
        key,
        label,
        rawValue,
      });
    }
  }

  return results;
}
