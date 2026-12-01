export type HashAlgorithm = 'MD5' | 'SHA-1' | 'SHA-256' | 'SHA-384' | 'SHA-512';

export const HASH_ALGORITHMS: HashAlgorithm[] = [
  'MD5',
  'SHA-1',
  'SHA-256',
  'SHA-384',
  'SHA-512',
];

export const MAX_HASH_FILE_BYTES = 100 * 1024 * 1024; // 100 MB
export const LARGE_HASH_WARNING_BYTES = 25 * 1024 * 1024; // 25 MB

const WEB_CRYPTO_ALGORITHMS = ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'] as const;

const MD5_SHIFTS = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
  5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
  6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
] as const;

const MD5_K = Array.from({ length: 64 }, (_, i) =>
  Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000) >>> 0,
);

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

function toLeHex32(value: number): string {
  let out = '';
  for (let i = 0; i < 4; i++) {
    out += ((value >>> (i * 8)) & 0xff).toString(16).padStart(2, '0');
  }
  return out;
}

/**
 * Pure TypeScript RFC 1321 MD5 implementation (Web Crypto omits MD5).
 */
export function computeMd5Hex(data: Uint8Array): string {
  const origLen = data.length;
  const paddedLen = ((origLen + 8) >> 6) * 64 + 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(data);
  padded[origLen] = 0x80;

  const bitLen = origLen * 8;
  const lowBits = bitLen >>> 0;
  const highBits = Math.floor(bitLen / 0x100000000) >>> 0;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, lowBits, true);
  view.setUint32(paddedLen - 4, highBits, true);

  let a0 = 0x67452301;
  let b0 = 0xefcdab89;
  let c0 = 0x98badcfe;
  let d0 = 0x10325476;

  const m = new Uint32Array(16);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let j = 0; j < 16; j++) {
      m[j] = view.getUint32(offset + j * 4, true);
    }

    let a = a0;
    let b = b0;
    let c = c0;
    let d = d0;

    for (let i = 0; i < 64; i++) {
      let f = 0;
      let g = 0;
      if (i < 16) {
        f = (b & c) | (~b & d);
        g = i;
      } else if (i < 32) {
        f = (d & b) | (~d & c);
        g = (5 * i + 1) % 16;
      } else if (i < 48) {
        f = b ^ c ^ d;
        g = (3 * i + 5) % 16;
      } else {
        f = c ^ (b | ~d);
        g = (7 * i) % 16;
      }

      const temp = d;
      d = c;
      c = b;
      const sum = (a + f + MD5_K[i] + m[g]) | 0;
      const shift = MD5_SHIFTS[i];
      b = (b + ((sum << shift) | (sum >>> (32 - shift)))) | 0;
      a = temp;
    }

    a0 = (a0 + a) | 0;
    b0 = (b0 + b) | 0;
    c0 = (c0 + c) | 0;
    d0 = (d0 + d) | 0;
  }

  return toLeHex32(a0) + toLeHex32(b0) + toLeHex32(c0) + toLeHex32(d0);
}

export async function computeAllDigests(
  data: Uint8Array,
  uppercase = false,
): Promise<{ digests: Record<HashAlgorithm, string>; durationMs: number }> {
  const start = performance.now();
  const buffer = toArrayBuffer(data);

  const shaEntries = await Promise.all(
    WEB_CRYPTO_ALGORITHMS.map(async (alg) => {
      const digest = await crypto.subtle.digest(alg, buffer);
      const hex = Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      return [alg, uppercase ? hex.toUpperCase() : hex] as const;
    }),
  );

  const md5Raw = computeMd5Hex(data);
  const md5 = uppercase ? md5Raw.toUpperCase() : md5Raw;

  const digests: Record<HashAlgorithm, string> = {
    MD5: md5,
    ...(Object.fromEntries(shaEntries) as Record<(typeof WEB_CRYPTO_ALGORITHMS)[number], string>),
  };

  return {
    digests,
    durationMs: Math.max(0, Math.round(performance.now() - start)),
  };
}

export function matchExpectedHash(
  expected: string,
  digests: Record<HashAlgorithm, string>,
): { matchedAlg: HashAlgorithm | null; normalizedInput: string } {
  const normalized = expected
    .trim()
    .replace(/^(md5|sha-?1|sha-?256|sha-?384|sha-?512)\s*[:=]\s*/i, '')
    .replace(/\s+/g, '')
    .toLowerCase();

  if (!normalized) {
    return { matchedAlg: null, normalizedInput: '' };
  }

  for (const alg of HASH_ALGORITHMS) {
    if (digests[alg] && digests[alg].toLowerCase() === normalized) {
      return { matchedAlg: alg, normalizedInput: normalized };
    }
  }

  return { matchedAlg: null, normalizedInput: normalized };
}

export function formatHashFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
