import { useEffect, useMemo, useState } from 'react';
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
  createMarkdownShareLink,
  deriveMarkdownTitle,
  formatBytes,
  getUtf8ByteLength,
  MAX_SHARE_BYTES,
  type CreateMarkdownShareResponse,
  type ShareTtlSeconds,
} from '../utils/shareApi';

interface MarkdownShareModalProps {
  open: boolean;
  onClose: () => void;
  markdown: string;
}

const TTL_OPTIONS: { label: string; value: ShareTtlSeconds }[] = [
  { label: '1 day', value: 86_400 },
  { label: '7 days (Recommended)', value: 604_800 },
  { label: '30 days (Max)', value: 2_592_000 },
];

export function MarkdownShareModal({ open, onClose, markdown }: MarkdownShareModalProps) {
  const [title, setTitle] = useState('');
  const [ttlSeconds, setTtlSeconds] = useState<ShareTtlSeconds>(604_800);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CreateMarkdownShareResponse | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle(deriveMarkdownTitle(markdown));
    setError(null);
    setResult(null);
    setCopied(false);
  }, [open, markdown]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const payloadBytes = useMemo(() => getUtf8ByteLength(markdown), [markdown]);
  const exceedsLimit = payloadBytes > MAX_SHARE_BYTES;

  if (!open) return null;

  const fullUrl = result ? `${window.location.origin}${result.url}` : '';

  const handleCreate = async () => {
    if (exceedsLimit || !markdown.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const created = await createMarkdownShareLink(
        {
          title: title.trim() || 'Shared Markdown',
          text: markdown,
          mode: 'preview',
        },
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
      aria-labelledby="md-share-modal-title"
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
              id="md-share-modal-title"
              className="text-sm font-semibold text-slate-900 dark:text-slate-100"
            >
              Share Markdown Shortlink
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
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

          {/* Document Title & Size */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label
                htmlFor="md-share-title"
                className="font-medium text-slate-700 dark:text-slate-300"
              >
                Document Title
              </label>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                  exceedsLimit
                    ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {formatBytes(payloadBytes)} / {formatBytes(MAX_SHARE_BYTES)}
              </span>
            </div>
            <input
              id="md-share-title"
              type="text"
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={Boolean(result)}
              placeholder="Shared Markdown"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 outline-none focus:border-emerald-500 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          {exceedsLimit && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-2.5 text-xs text-rose-600 dark:text-rose-400">
              Document exceeds the {formatBytes(MAX_SHARE_BYTES)} share limit. Please shorten the
              Markdown content first.
            </div>
          )}

          {/* Expiration selector */}
          {!result && (
            <div className="space-y-1.5">
              <label
                htmlFor="md-share-ttl"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Link Expiration
              </label>
              <select
                id="md-share-ttl"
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
          )}

          {error && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-2.5 text-xs text-rose-600 dark:text-rose-400">
              {error}
            </div>
          )}

          {/* Created Link Result */}
          {result ? (
            <div className="space-y-3 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3">
              <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                <Link2 className="h-3.5 w-3.5" />
                <span>Public share link created</span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={fullUrl}
                  onFocus={(e) => e.target.select()}
                  className="flex-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-500"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span>
                  {result.expiresAt
                    ? `Expires ${new Date(result.expiresAt).toLocaleString()}`
                    : 'Never expires'}
                </span>
                <a
                  href={fullUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-emerald-600 hover:underline dark:text-emerald-400"
                >
                  Open
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          ) : (
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="cursor-pointer rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={loading || exceedsLimit || !markdown.trim()}
                onClick={() => void handleCreate()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Creating…</span>
                  </>
                ) : (
                  <>
                    <Share2 className="h-3.5 w-3.5" />
                    <span>Create Public Link</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
