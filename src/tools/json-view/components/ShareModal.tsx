import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  Link2,
  Loader2,
  Share2,
  X,
} from 'lucide-react';
import {
  createShareLink,
  getUtf8ByteLength,
  MAX_SHARE_BYTES,
  type CreateShareResponse,
  type SharedPaneData,
  type ShareTtlSeconds,
} from '../utils/shareApi';

interface ShareModalProps {
  open: boolean;
  onClose: () => void;
  type: 'single' | 'compare';
  left: SharedPaneData;
  right?: SharedPaneData;
}

const TTL_OPTIONS: { label: string; value: ShareTtlSeconds }[] = [
  { label: '1 day', value: 86_400 },
  { label: '7 days (Recommended)', value: 604_800 },
  { label: '30 days (Max)', value: 2_592_000 },
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const ShareModal: React.FC<ShareModalProps> = ({
  open,
  onClose,
  type,
  left,
  right,
}) => {
  const [ttlSeconds, setTtlSeconds] = useState<ShareTtlSeconds>(604_800);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CreateShareResponse | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setResult(null);
    setCopied(false);
  }, [open, type, left.text, right?.text]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const payloadBytes = useMemo(() => {
    const leftSize = getUtf8ByteLength(left.text);
    const rightSize = type === 'compare' && right ? getUtf8ByteLength(right.text) : 0;
    return leftSize + rightSize;
  }, [type, left.text, right]);

  const exceedsLimit = payloadBytes > MAX_SHARE_BYTES;

  if (!open) return null;

  const fullUrl = result ? `${window.location.origin}${result.url}` : '';

  const handleCreate = async () => {
    if (exceedsLimit) return;
    setLoading(true);
    setError(null);
    try {
      const created = await createShareLink({
        type,
        left,
        ...(type === 'compare' && right ? { right } : {}),
        ttlSeconds,
      });
      setResult(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create shortlink.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    if (!fullUrl) return;
    navigator.clipboard.writeText(fullUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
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
              id="share-modal-title"
              className="text-sm font-semibold text-slate-900 dark:text-slate-100"
            >
              {type === 'compare' ? 'Share JSON Comparison' : 'Share JSON Shortlink'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
            aria-label="Close modal"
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

          {/* Summary */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-slate-700 dark:text-slate-200 truncate">
                {type === 'compare' && right
                  ? `${left.title} ↔ ${right.title}`
                  : left.title}
              </span>
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                  exceedsLimit
                    ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                    : 'bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {formatBytes(payloadBytes)} / 1 MB
              </span>
            </div>
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              Recipients can view Text, Tree, JSONPath Query, and edit their own copy.
            </p>
          </div>

          {exceedsLimit && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
              JSON payload exceeds the 1 MB shortlink limit. Please minify or trim it first.
            </div>
          )}

          {!result ? (
            <>
              <div className="space-y-1.5">
                <label
                  htmlFor="share-ttl-select"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Link Expiration
                </label>
                <select
                  id="share-ttl-select"
                  value={String(ttlSeconds)}
                  onChange={(e) => {
                    setTtlSeconds(Number(e.target.value) as ShareTtlSeconds);
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                >
                  {TTL_OPTIONS.map((opt) => (
                    <option key={opt.label} value={String(opt.value)}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {error && (
                <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                  {error}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleCreate}
                  disabled={loading || exceedsLimit}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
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
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Your Shortlink is Ready
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    readOnly
                    value={fullUrl}
                    onFocus={(e) => e.target.select()}
                    className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  />
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-500 cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1 text-[11px] text-slate-500 dark:text-slate-400">
                <span>
                  {result.expiresAt
                    ? `Expires ${new Date(result.expiresAt).toLocaleDateString()}`
                    : 'Never expires'}
                </span>
                <a
                  href={result.url}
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
};
