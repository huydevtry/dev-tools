export type HmacAlgorithm = 'HS256' | 'HS384' | 'HS512';
export type RsaPkcs1Algorithm = 'RS256' | 'RS384' | 'RS512';
export type RsaPssAlgorithm = 'PS256' | 'PS384' | 'PS512';
export type EcdsaAlgorithm = 'ES256' | 'ES384' | 'ES512';
export type JwtAlgorithm =
  | HmacAlgorithm
  | RsaPkcs1Algorithm
  | RsaPssAlgorithm
  | EcdsaAlgorithm
  | 'none';

export type VerificationStatus =
  | 'empty'
  | 'verified'
  | 'invalid'
  | 'unverified'
  | 'unsigned'
  | 'error';

export interface JwtKeyConfig {
  secret: string;
  secretBase64Encoded: boolean;
  publicKey: string;
  privateKey: string;
}

export interface ParsedJwt {
  rawHeader: string;
  rawPayload: string;
  rawSignature: string;
  headerJson: string;
  payloadJson: string;
  headerObj: Record<string, unknown> | null;
  payloadObj: Record<string, unknown> | null;
  algorithm: string | null;
  parseError: string | null;
}

export interface VerificationResult {
  status: VerificationStatus;
  message: string;
}

export type ClaimTimeState = 'valid' | 'expired' | 'not-yet-valid' | null;

export interface InspectedClaim {
  key: string;
  label: string;
  rawValue: string;
  formattedDate?: string;
  relativeNote?: string;
  timeState?: ClaimTimeState;
}
