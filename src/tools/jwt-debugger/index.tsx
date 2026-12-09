import { useCallback, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  KeyRound,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { CopyButton } from '../../components/ui/CopyButton';
import { OpenInJsonViewerButton } from '../../components/ui/OpenInJsonViewerButton';
import { ResizableSplitPane } from '../../components/ui/ResizableSplitPane';
import { ToolHeader } from '../../components/ui/ToolHeader';
import type { ToolComponentProps } from '../../core/types/tool';
import type { JwtAlgorithm, JwtKeyConfig, VerificationResult } from './types';
import {
  JWT_ALGORITHMS,
  SAMPLE_JWT_HEADER,
  SAMPLE_JWT_PAYLOAD,
  SAMPLE_JWT_SECRET,
  generateAsymmetricKeyPair,
  inspectJwtClaims,
  isHmacAlgorithm,
  isSupportedJwtAlgorithm,
  parseJwtToken,
  signJwt,
  verifyJwt,
} from './utils/jwt';

const EMPTY_KEYS: JwtKeyConfig = {
  secret: '',
  secretBase64Encoded: false,
  publicKey: '',
  privateKey: '',
};

const EMPTY_VERIFICATION: VerificationResult = {
  status: 'empty',
  message: 'Paste a JWT token or edit Header & Payload to encode one.',
};

function tryParseJsonObject(text: string): {
  value: Record<string, unknown> | null;
  error: string | null;
} {
  if (!text.trim()) {
    return { value: null, error: null };
  }
  try {
    const parsed = JSON.parse(text) as unknown;
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return { value: null, error: 'Value must be a JSON object ({ ... }).' };
    }
    return { value: parsed as Record<string, unknown>, error: null };
  } catch (err) {
    return {
      value: null,
      error: err instanceof Error ? err.message : 'Invalid JSON syntax.',
    };
  }
}

export function JwtDebuggerTool(_props: ToolComponentProps) {
  const [algorithm, setAlgorithm] = useState<JwtAlgorithm>('HS256');
  const [token, setToken] = useState('');
  const [headerText, setHeaderText] = useState('');
  const [payloadText, setPayloadText] = useState('');
  const [keyConfig, setKeyConfig] = useState<JwtKeyConfig>(EMPTY_KEYS);
  const [verification, setVerification] = useState<VerificationResult>(EMPTY_VERIFICATION);
  const [signError, setSignError] = useState<string | null>(null);
  const [generatingKeys, setGeneratingKeys] = useState(false);

  const opCounterRef = useRef(0);

  const parsedPreview = useMemo(() => parseJwtToken(token), [token]);
  const headerParse = useMemo(() => tryParseJsonObject(headerText), [headerText]);
  const payloadParse = useMemo(() => tryParseJsonObject(payloadText), [payloadText]);
  const inspectedClaims = useMemo(
    () => inspectJwtClaims(payloadParse.value ?? parsedPreview.payloadObj),
    [payloadParse.value, parsedPreview.payloadObj],
  );

  const runVerify = useCallback(async (nextToken: string, nextKeys: JwtKeyConfig) => {
    const opId = ++opCounterRef.current;
    const result = await verifyJwt(nextToken, nextKeys);
    if (opCounterRef.current === opId) {
      setVerification(result);
    }
  }, []);

  const runSignFromDecoded = useCallback(
    async (nextHeaderText: string, nextPayloadText: string, nextKeys: JwtKeyConfig) => {
      const h = tryParseJsonObject(nextHeaderText);
      const p = tryParseJsonObject(nextPayloadText);

      if (!h.value || !p.value) {
        setSignError(null);
        return;
      }

      const opId = ++opCounterRef.current;
      try {
        const signedToken = await signJwt(h.value, p.value, nextKeys);
        if (opCounterRef.current !== opId) return;
        setToken(signedToken);
        setSignError(null);
        const result = await verifyJwt(signedToken, nextKeys);
        if (opCounterRef.current === opId) {
          setVerification(result);
        }
      } catch (err) {
        if (opCounterRef.current !== opId) return;
        setSignError(err instanceof Error ? err.message : 'Failed to sign JWT.');
      }
    },
    [],
  );

  const handleEncodedChange = (nextToken: string) => {
    setToken(nextToken);
    setSignError(null);

    if (!nextToken.trim()) {
      ++opCounterRef.current;
      setHeaderText('');
      setPayloadText('');
      setVerification(EMPTY_VERIFICATION);
      return;
    }

    const parsed = parseJwtToken(nextToken);
    if (parsed.headerJson) {
      setHeaderText(parsed.headerJson);
    }
    if (parsed.payloadJson) {
      setPayloadText(parsed.payloadJson);
    }
    if (isSupportedJwtAlgorithm(parsed.algorithm)) {
      setAlgorithm(parsed.algorithm);
    }

    void runVerify(nextToken, keyConfig);
  };

  const handleHeaderChange = (nextHeaderText: string) => {
    setHeaderText(nextHeaderText);
    const parsed = tryParseJsonObject(nextHeaderText);
    if (parsed.value && typeof parsed.value.alg === 'string' && isSupportedJwtAlgorithm(parsed.value.alg)) {
      setAlgorithm(parsed.value.alg);
    }
    void runSignFromDecoded(nextHeaderText, payloadText, keyConfig);
  };

  const handlePayloadChange = (nextPayloadText: string) => {
    setPayloadText(nextPayloadText);
    void runSignFromDecoded(headerText, nextPayloadText, keyConfig);
  };

  const handleAlgorithmSelect = (nextAlg: JwtAlgorithm) => {
    setAlgorithm(nextAlg);
    const currentHeader = headerParse.value ?? { typ: 'JWT' };
    const nextHeaderObj = { ...currentHeader, alg: nextAlg };
    const nextHeaderText = JSON.stringify(nextHeaderObj, null, 2);
    const nextPayloadText = payloadText.trim()
      ? payloadText
      : JSON.stringify({ sub: '1234567890', iat: Math.floor(Date.now() / 1000) }, null, 2);

    setHeaderText(nextHeaderText);
    if (!payloadText.trim()) {
      setPayloadText(nextPayloadText);
    }
    void runSignFromDecoded(nextHeaderText, nextPayloadText, keyConfig);
  };

  const handleKeyConfigChange = (patch: Partial<JwtKeyConfig>, mode: 'verify-or-sign' | 'verify-only') => {
    const nextKeys = { ...keyConfig, ...patch };
    setKeyConfig(nextKeys);

    if (mode === 'verify-only') {
      void runVerify(token, nextKeys);
      return;
    }

    if (headerParse.value && payloadParse.value) {
      void runSignFromDecoded(headerText, payloadText, nextKeys);
    } else {
      void runVerify(token, nextKeys);
    }
  };

  const handleGenerateKeyPair = async () => {
    if (algorithm === 'none' || isHmacAlgorithm(algorithm)) return;
    setGeneratingKeys(true);
    setSignError(null);
    try {
      const pair = await generateAsymmetricKeyPair(algorithm);
      const nextKeys: JwtKeyConfig = {
        ...keyConfig,
        publicKey: pair.publicKey,
        privateKey: pair.privateKey,
      };
      setKeyConfig(nextKeys);

      const nextHeaderText = headerText.trim()
        ? JSON.stringify({ ...(headerParse.value ?? { typ: 'JWT' }), alg: algorithm }, null, 2)
        : JSON.stringify({ alg: algorithm, typ: 'JWT' }, null, 2);
      const nextPayloadText = payloadText.trim()
        ? payloadText
        : JSON.stringify(
            {
              sub: '1234567890',
              name: 'DevTools User',
              iat: Math.floor(Date.now() / 1000),
            },
            null,
            2,
          );
      setHeaderText(nextHeaderText);
      setPayloadText(nextPayloadText);
      await runSignFromDecoded(nextHeaderText, nextPayloadText, nextKeys);
    } catch (err) {
      setSignError(err instanceof Error ? err.message : 'Failed to generate key pair.');
    } finally {
      setGeneratingKeys(false);
    }
  };

  const handleLoadSample = async () => {
    const sampleKeys: JwtKeyConfig = {
      ...EMPTY_KEYS,
      secret: SAMPLE_JWT_SECRET,
      secretBase64Encoded: false,
    };
    const hText = JSON.stringify(SAMPLE_JWT_HEADER, null, 2);
    const pText = JSON.stringify(SAMPLE_JWT_PAYLOAD, null, 2);
    setAlgorithm('HS256');
    setKeyConfig(sampleKeys);
    setHeaderText(hText);
    setPayloadText(pText);
    await runSignFromDecoded(hText, pText, sampleKeys);
  };

  const handleAddTimestamps = () => {
    const now = Math.floor(Date.now() / 1000);
    const base = payloadParse.value ?? {};
    const nextPayloadText = JSON.stringify(
      {
        ...base,
        iat: now,
        exp: now + 3600,
      },
      null,
      2,
    );
    setPayloadText(nextPayloadText);
    const nextHeaderText = headerText.trim()
      ? headerText
      : JSON.stringify({ alg: algorithm, typ: 'JWT' }, null, 2);
    if (!headerText.trim()) setHeaderText(nextHeaderText);
    void runSignFromDecoded(nextHeaderText, nextPayloadText, keyConfig);
  };

  const handleFormatJson = (target: 'header' | 'payload') => {
    if (target === 'header' && headerParse.value) {
      setHeaderText(JSON.stringify(headerParse.value, null, 2));
    } else if (target === 'payload' && payloadParse.value) {
      setPayloadText(JSON.stringify(payloadParse.value, null, 2));
    }
  };

  const handleClear = () => {
    ++opCounterRef.current;
    setToken('');
    setHeaderText('');
    setPayloadText('');
    setKeyConfig(EMPTY_KEYS);
    setVerification(EMPTY_VERIFICATION);
    setSignError(null);
  };

  const isHmac = isHmacAlgorithm(algorithm);
  const isNone = algorithm === 'none';

  const statusStyles = {
    verified:
      'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300',
    invalid:
      'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-300',
    error:
      'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-300',
    unverified:
      'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300',
    unsigned:
      'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300',
    empty:
      'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400',
  }[verification.status];

  const StatusIcon =
    verification.status === 'verified'
      ? CheckCircle2
      : verification.status === 'invalid' || verification.status === 'error'
        ? ShieldAlert
        : AlertTriangle;

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <ToolHeader
        icon={KeyRound}
        title="JWT Encoder & Decoder"
        description="Decode, verify, and sign JSON Web Tokens locally via Web Crypto (HS256-512, RS256-512, PS256-512, ES256-512)."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
              <span>Algorithm:</span>
              <select
                value={algorithm}
                onChange={(e) => handleAlgorithmSelect(e.target.value as JwtAlgorithm)}
                className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                {JWT_ALGORITHMS.map((alg) => (
                  <option key={alg} value={alg}>
                    {alg}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={() => void handleLoadSample()}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5 text-emerald-500" />
              <span>Load Sample</span>
            </button>

            <button
              type="button"
              onClick={handleClear}
              disabled={!token && !headerText && !payloadText && !keyConfig.secret && !keyConfig.publicKey && !keyConfig.privateKey}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear</span>
            </button>

            <CopyButton value={token} label="Copy JWT" />
          </div>
        }
      />

      <ResizableSplitPane
        storageKey="jwt-debugger:split"
        className="gap-3 overflow-y-auto p-4 lg:gap-0 lg:overflow-hidden"
        left={
        <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2 dark:border-slate-800">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Encoded Token
            </span>
            <div className="flex items-center gap-2 text-[11px] font-medium">
              <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400">
                <span className="h-2 w-2 rounded-full bg-rose-500" />
                Header
              </span>
              <span className="inline-flex items-center gap-1 text-violet-600 dark:text-violet-400">
                <span className="h-2 w-2 rounded-full bg-violet-500" />
                Payload
              </span>
              <span className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400">
                <span className="h-2 w-2 rounded-full bg-sky-500" />
                Signature
              </span>
            </div>
          </div>

          <div className="flex flex-1 flex-col gap-3 p-3 overflow-y-auto">
            <textarea
              value={token}
              onChange={(e) => handleEncodedChange(e.target.value)}
              placeholder="Paste a JWT (eyJhbGciOi...) or edit Header / Payload JSON on the right..."
              spellCheck={false}
              rows={7}
              className="w-full resize-y rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs leading-relaxed text-slate-900 outline-none focus:border-emerald-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:bg-slate-900"
            />

            {token.trim() && (
              <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-950/70">
                <div className="mb-1.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="font-semibold uppercase tracking-wide">Colorized Segments</span>
                  <span>
                    {parsedPreview.rawHeader.length} + {parsedPreview.rawPayload.length} +{' '}
                    {parsedPreview.rawSignature.length} chars
                  </span>
                </div>
                <div className="break-all font-mono text-xs leading-relaxed">
                  <span className="text-rose-600 dark:text-rose-400">{parsedPreview.rawHeader}</span>
                  {token.includes('.') && (
                    <span className="text-slate-400 dark:text-slate-500">.</span>
                  )}
                  <span className="text-violet-600 dark:text-violet-400">
                    {parsedPreview.rawPayload}
                  </span>
                  {parsedPreview.rawSignature !== undefined && token.split('.').length >= 3 && (
                    <>
                      <span className="text-slate-400 dark:text-slate-500">.</span>
                      <span className="text-sky-600 dark:text-sky-400">
                        {parsedPreview.rawSignature}
                      </span>
                    </>
                  )}
                </div>
              </div>
            )}

            {signError && (
              <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-300">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>Signing paused: {signError}</span>
              </div>
            )}

            <div className={`mt-auto flex items-start gap-2 rounded-lg border p-3 text-xs font-medium ${statusStyles}`}>
              <StatusIcon className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="min-w-0 flex-1 break-words">{verification.message}</div>
            </div>
          </div>
        </section>
        }
        right={
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pr-0.5">
          {/* Header Card */}
          <section className="flex flex-col rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Header: Algorithm &amp; Token Type
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                {headerParse.value && (
                  <OpenInJsonViewerButton value={headerText} title="JWT Header" />
                )}
                <button
                  type="button"
                  onClick={() => handleFormatJson('header')}
                  disabled={!headerParse.value}
                  className="rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Format
                </button>
                <CopyButton value={headerText} />
              </div>
            </div>
            <div className="p-3">
              <textarea
                value={headerText}
                onChange={(e) => handleHeaderChange(e.target.value)}
                placeholder={'{\n  "alg": "HS256",\n  "typ": "JWT"\n}'}
                spellCheck={false}
                rows={4}
                className="w-full resize-y rounded-lg border border-slate-200 bg-slate-50 p-2.5 font-mono text-xs leading-relaxed text-slate-900 outline-none focus:border-rose-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:bg-slate-900"
              />
              {headerParse.error && (
                <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">
                  {headerParse.error}
                </p>
              )}
            </div>
          </section>

          {/* Payload Card */}
          <section className="flex flex-col rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-violet-500" />
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Payload: Data &amp; Claims
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleAddTimestamps}
                  title="Set iat (now) and exp (+1 hour)"
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Clock className="h-3 w-3" />
                  <span>+ iat/exp</span>
                </button>
                {payloadParse.value && (
                  <OpenInJsonViewerButton value={payloadText} title="JWT Payload" />
                )}
                <button
                  type="button"
                  onClick={() => handleFormatJson('payload')}
                  disabled={!payloadParse.value}
                  className="rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Format
                </button>
                <CopyButton value={payloadText} />
              </div>
            </div>
            <div className="space-y-2.5 p-3">
              <textarea
                value={payloadText}
                onChange={(e) => handlePayloadChange(e.target.value)}
                placeholder={'{\n  "sub": "1234567890",\n  "name": "John Doe"\n}'}
                spellCheck={false}
                rows={6}
                className="w-full resize-y rounded-lg border border-slate-200 bg-slate-50 p-2.5 font-mono text-xs leading-relaxed text-slate-900 outline-none focus:border-violet-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:bg-slate-900"
              />
              {payloadParse.error && (
                <p className="text-xs text-rose-600 dark:text-rose-400">{payloadParse.error}</p>
              )}

              {inspectedClaims.length > 0 && (
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-slate-950/60">
                  <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Registered Claims
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {inspectedClaims.map((claim) => (
                      <div
                        key={claim.key}
                        title={
                          claim.formattedDate
                            ? `${claim.label}: ${claim.formattedDate}`
                            : `${claim.label}: ${claim.rawValue}`
                        }
                        className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] dark:border-slate-700 dark:bg-slate-900"
                      >
                        <span className="font-mono font-semibold text-violet-600 dark:text-violet-400">
                          {claim.key}
                        </span>
                        <span className="max-w-[180px] truncate text-slate-700 dark:text-slate-200">
                          {claim.formattedDate ?? claim.rawValue}
                        </span>
                        {claim.relativeNote && (
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                              claim.timeState === 'expired'
                                ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                                : claim.timeState === 'not-yet-valid'
                                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                  : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            }`}
                          >
                            {claim.relativeNote}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Verify / Sign Signature Card */}
          <section className="flex flex-col rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-3 py-2 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-sky-500" />
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Verify / Sign Signature ({algorithm})
                </span>
              </div>

              {!isHmac && !isNone && (
                <button
                  type="button"
                  disabled={generatingKeys}
                  onClick={() => void handleGenerateKeyPair()}
                  className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-500 disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className={`h-3 w-3 ${generatingKeys ? 'animate-spin' : ''}`} />
                  <span>{generatingKeys ? 'Generating...' : 'Generate Key Pair'}</span>
                </button>
              )}
            </div>

            <div className="space-y-3 p-3">
              {isNone ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Tokens with <code className="font-mono">alg: &quot;none&quot;</code> are unsigned and carry an empty signature segment.
                </p>
              ) : isHmac ? (
                <>
                  <div className="rounded-md bg-slate-50 px-2.5 py-1.5 font-mono text-[11px] text-slate-500 dark:bg-slate-950 dark:text-slate-400">
                    HMAC{algorithm.replace('HS', 'SHA')}(base64UrlEncode(header) + &quot;.&quot; + base64UrlEncode(payload), secret)
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={keyConfig.secret}
                      onChange={(e) =>
                        handleKeyConfigChange({ secret: e.target.value }, 'verify-or-sign')
                      }
                      placeholder="Enter HMAC secret (e.g. your-256-bit-secret)"
                      spellCheck={false}
                      className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-sky-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:bg-slate-900"
                    />
                    <CopyButton value={keyConfig.secret} />
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={keyConfig.secretBase64Encoded}
                      onChange={(e) =>
                        handleKeyConfigChange(
                          { secretBase64Encoded: e.target.checked },
                          'verify-or-sign',
                        )
                      }
                      className="accent-emerald-600"
                    />
                    <span>Secret is Base64 / Base64URL encoded</span>
                  </label>
                </>
              ) : (
                <>
                  <div className="rounded-md bg-slate-50 px-2.5 py-1.5 font-mono text-[11px] text-slate-500 dark:bg-slate-950 dark:text-slate-400">
                    Verify with Public Key (SPKI PEM or JWK) · Sign edits with Private Key (PKCS#8 PEM or JWK)
                  </div>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    <div>
                      <div className="mb-1 flex items-center justify-between">
                        <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                          Public Key (Verify)
                        </label>
                        <CopyButton value={keyConfig.publicKey} />
                      </div>
                      <textarea
                        value={keyConfig.publicKey}
                        onChange={(e) =>
                          handleKeyConfigChange({ publicKey: e.target.value }, 'verify-only')
                        }
                        placeholder="-----BEGIN PUBLIC KEY-----&#10;...&#10;-----END PUBLIC KEY-----"
                        spellCheck={false}
                        rows={5}
                        className="w-full resize-y rounded-lg border border-slate-200 bg-slate-50 p-2 font-mono text-[11px] leading-relaxed text-slate-900 outline-none focus:border-sky-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:bg-slate-900"
                      />
                    </div>
                    <div>
                      <div className="mb-1 flex items-center justify-between">
                        <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                          Private Key (Sign)
                        </label>
                        <CopyButton value={keyConfig.privateKey} />
                      </div>
                      <textarea
                        value={keyConfig.privateKey}
                        onChange={(e) =>
                          handleKeyConfigChange({ privateKey: e.target.value }, 'verify-or-sign')
                        }
                        placeholder="-----BEGIN PRIVATE KEY-----&#10;...&#10;-----END PRIVATE KEY-----"
                        spellCheck={false}
                        rows={5}
                        className="w-full resize-y rounded-lg border border-slate-200 bg-slate-50 p-2 font-mono text-[11px] leading-relaxed text-slate-900 outline-none focus:border-sky-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:bg-slate-900"
                      />
                    </div>
                  </div>
                </>
              )}
            </div>
          </section>
        </div>
        }
      />
    </div>
  );
}

export default JwtDebuggerTool;
