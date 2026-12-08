import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  Link2,
  Loader2,
  Share2,
  ShieldAlert,
  X,
} from 'lucide-react';
import { formatBytes } from '../utils/requestBuilder';
import {
  createApiShareLink,
  deriveRequestTitle,
  getUtf8ByteLength,
  MAX_API_SHARE_BYTES,
  serializeSharedRequest,
  type CreateApiShareResponse,
  type ShareableApiRequest,
  type ShareTtlSeconds,
} from '../utils/shareApi';

interface ApiShareModalProps {
  open: boolean;
  onClose: () => void;
  request: ShareableApiRequest;
}

const TTL_OPTIONS: { label: string; value: ShareTtlSeconds }[] = [
  { label: '1 day', value: 86_400 },
  { label: '7 days (Recommended)', value: 604_800 },
  { label: '30 days (Max)', value: 2_592_000 },
];

export function ApiShareModal({ open, onClose, request }: ApiShareModalProps) {
  const [title, setTitle] = useState('');
  const [ttlSeconds, setTtlSeconds] = useState<ShareTtlSeconds>(604_800);
  const [includeAuth, setIncludeAuth] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CreateApiShareResponse | null>(null);
  const [copied, setCopied] = useState(false);

  const hasAuth = request.auth.type !== 'none';

  useEffect(() => {
    if (!open) return;
    setTitle(deriveRequestTitle(request.method, request.url));
    setIncludeAuth(false);
    setError(null);
    setResult(null);
    setCopied(false);
  }, [open, request.method, request.url]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const serialized = useMemo(
    () => serializeSharedRequest(request, includeAuth),
    [request, includeAuth],
  );
  const payloadBytes = useMemo(() => getUtf8ByteLength(serialized), [serialized]);
  const exceedsLimit = payloadBytes > MAX_API_SHARE_BYTES;

  if (!open) return null;

  const fullUrl = result ? `${window.location.origin}${result.url}` : '';

  const handleCreate = async () => {
    if (exceedsLimit || !request.url.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const created = await createApiShareLink(
        title.trim() || 'Shared Request',
        serialized,
        ttlSeconds,
      );
      setResult(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create share link.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    if (!fullUrl) return;
    void navigator.clipboard.writeText(fullUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="api-share-modal-title"
    >
      <div
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <Share2 className="h-4 w-4" />
            </div>
            <h2
              id="api-share-modal-title"
              className="text-sm font-semibold text-slate-900 dark:text-slate-100"
            >
              Share Request Shortlink
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-300 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 p-4">
          {/* Public Data Warning */}
          <div className="flex items-start gap-2.5 rounded-lg border border-amber-300/80 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <div className="space-y-0.5 leading-relaxed">
              <div className="font-semibold">Public Link Warning</div>
              <p className="text-[11px] opacity-90">
                Shared data is stored publicly and anyone with the link can view it. Do not
                include passwords, API keys, tokens, or sensitive information.
              </p>
            </div>
          </div>

          {!result ? (
            <>
              <div>
                <label
                  htmlFor="api-share-title"
                  className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Title
                </label>
                <input
                  id="api-share-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={120}
                  placeholder="GET api.example.com/users"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="api-share-ttl"
                  className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Expiration
                </label>
                <select
                  id="api-share-ttl"
                  value={ttlSeconds}
                  onChange={(e) => setTtlSeconds(Number(e.target.value) as ShareTtlSeconds)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {TTL_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {hasAuth && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs text-amber-800 dark:text-amber-200">
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeAuth}
                      onChange={(e) => setIncludeAuth(e.target.checked)}
                      className="mt-0.5 rounded border-amber-400 text-emerald-600 focus:ring-emerald-500"
                    />
                    <span className="space-y-0.5">
                      <span className="flex items-center gap-1 font-medium">
                        <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                        Include Auth credentials
                      </span>
                      <span className="block text-[11px] opacity-85">
                        {includeAuth
                          ? 'Anyone with this link will see your token/API key/password.'
                          : 'Auth credentials are excluded by default for safety.'}
                      </span>
                    </span>
                  </label>
                </div>
              )}

              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span>Payload size: {formatBytes(payloadBytes)}</span>
                <span>Limit: {formatBytes(MAX_API_SHARE_BYTES)}</span>
              </div>

              {exceedsLimit && (
                <div className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-2.5 text-xs text-rose-700 dark:text-rose-300">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    Request exceeds the {formatBytes(MAX_API_SHARE_BYTES)} share limit.
                  </span>
                </div>
              )}

              {error && (
                <div className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-2.5 text-xs text-rose-700 dark:text-rose-300">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleCreate}
                  disabled={loading || exceedsLimit || !request.url.trim()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    <>
                      <Link2 className="h-3.5 w-3.5" />
                      Create Shortlink
                    </>
                  )}
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300">
                Shortlink created! Anyone with this link can view and run this request.
              </div>

              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  readOnly
                  value={fullUrl}
                  onFocus={(e) => e.target.select()}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-emerald-500 cursor-pointer"
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>

              <div className="flex items-center justify-between pt-1 text-[11px] text-slate-500 dark:text-slate-400">
                <span>
                  {result.expiresAt
                    ? `Expires ${new Date(result.expiresAt).toLocaleDateString()}`
                    : 'No expiration'}
                </span>
                <a
                  href={fullUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-emerald-600 hover:underline dark:text-emerald-400"
                >
                  Open link
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
