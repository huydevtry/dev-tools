import React, { useCallback, useEffect, useId, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  Link2,
  Loader2,
  Pencil,
  Share2,
  X,
} from 'lucide-react';
import { useClipboard } from '../../core/hooks/useClipboard';
import { useLocalStorage } from '../../core/hooks/useLocalStorage';
import {
  buildFullShareUrl,
  DEFAULT_SHARE_TTL,
  formatShareBytes,
  isValidShareTtl,
  SHARE_TTL_OPTIONS,
  SHARE_TTL_STORAGE_KEY,
  type ShareTtlSeconds,
} from './shareModalUtils';

export interface ShareLinkResult {
  id: string;
  url: string;
  expiresAt: string | null;
}

export interface ShareLinkModalProps {
  open: boolean;
  onClose: () => void;
  heading: string;
  summaryLabel?: string;
  defaultTitle?: string;
  allowCustomTitle?: boolean;
  titlePlaceholder?: string;
  payloadBytes: number;
  maxBytes: number;
  limitExceededMessage?: string;
  disabled?: boolean;
  extraOptions?: React.ReactNode;
  onCreate: (params: {
    title: string;
    ttlSeconds: ShareTtlSeconds;
  }) => Promise<ShareLinkResult>;
}

export function ShareLinkModal({
  open,
  onClose,
  heading,
  summaryLabel,
  defaultTitle = '',
  allowCustomTitle = false,
  titlePlaceholder = 'Optional title',
  payloadBytes,
  maxBytes,
  limitExceededMessage,
  disabled = false,
  extraOptions,
  onCreate,
}: ShareLinkModalProps) {
  const titleId = useId();
  const [storedTtl, setStoredTtl] = useLocalStorage<ShareTtlSeconds>(
    SHARE_TTL_STORAGE_KEY,
    DEFAULT_SHARE_TTL,
  );
  const ttlSeconds: ShareTtlSeconds = isValidShareTtl(storedTtl)
    ? storedTtl
    : DEFAULT_SHARE_TTL;

  const [title, setTitle] = useState(defaultTitle);
  const [editingTitle, setEditingTitle] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ShareLinkResult | null>(null);
  const [autoCopied, setAutoCopied] = useState(false);
  const { copied, copy } = useClipboard(1800);

  const exceedsLimit = payloadBytes > maxBytes;
  const canCreate = !loading && !exceedsLimit && !disabled;

  useEffect(() => {
    if (!open) return;
    setTitle(defaultTitle);
    setEditingTitle(false);
    setError(null);
    setResult(null);
    setAutoCopied(false);
  }, [open, defaultTitle]);

  const handleCreate = useCallback(async () => {
    if (!canCreate) return;
    setLoading(true);
    setError(null);
    try {
      const created = await onCreate({
        title: title.trim() || defaultTitle,
        ttlSeconds,
      });
      setResult(created);
      const createdFullUrl = buildFullShareUrl(window.location.origin, created.url);
      const didCopy = await copy(createdFullUrl);
      setAutoCopied(didCopy);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create share link.');
    } finally {
      setLoading(false);
    }
  }, [canCreate, copy, defaultTitle, onCreate, title, ttlSeconds]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'Enter' && !result && canCreate) {
        const target = e.target as HTMLElement | null;
        const tag = target?.tagName;
        if (tag === 'BUTTON' || tag === 'A') return;
        e.preventDefault();
        void handleCreate();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, result, canCreate, handleCreate]);

  if (!open) return null;

  const fullUrl = result ? buildFullShareUrl(window.location.origin, result.url) : '';
  const displayLabel = summaryLabel ?? (title.trim() || defaultTitle || 'Untitled');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div
        className="w-full max-w-sm rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-3.5 py-2.5 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="flex h-6 w-6 items-center justify-center rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <Share2 className="h-3.5 w-3.5" />
            </div>
            <h2
              id={titleId}
              className="text-sm font-semibold text-slate-900 dark:text-slate-100"
            >
              {heading}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="cursor-pointer rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-3 p-3.5">
          {/* Compact 1-line Public Link Warning */}
          <div className="flex items-center gap-2 rounded-lg border border-amber-300/80 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>Public link — anyone with it can view. Avoid secrets.</span>
          </div>

          {!result ? (
            <>
              {/* Summary / Optional Inline Title Edit */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  {editingTitle && allowCustomTitle ? (
                    <input
                      type="text"
                      maxLength={120}
                      autoFocus
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder={titlePlaceholder}
                      className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                  ) : (
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span
                        className="truncate font-medium text-slate-700 dark:text-slate-200"
                        title={displayLabel}
                      >
                        {displayLabel}
                      </span>
                      {allowCustomTitle && (
                        <button
                          type="button"
                          onClick={() => setEditingTitle(true)}
                          title="Edit title"
                          aria-label="Edit title"
                          className="shrink-0 cursor-pointer rounded p-0.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  )}

                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                      exceedsLimit
                        ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {formatShareBytes(payloadBytes)} / {formatShareBytes(maxBytes)}
                  </span>
                </div>
              </div>

              {/* Quick TTL Segmented Pills */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Expires in
                </span>
                <div
                  role="radiogroup"
                  aria-label="Link expiration"
                  className="inline-flex rounded-lg border border-slate-200 bg-slate-100/80 p-0.5 dark:border-slate-700 dark:bg-slate-950"
                >
                  {SHARE_TTL_OPTIONS.map((opt) => {
                    const active = ttlSeconds === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        title={opt.label}
                        onClick={() => setStoredTtl(opt.value)}
                        className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                          active
                            ? 'bg-white text-emerald-700 shadow-xs dark:bg-slate-800 dark:text-emerald-400'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                        }`}
                      >
                        {opt.shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              {extraOptions}

              {exceedsLimit && (
                <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-2 text-xs text-rose-700 dark:text-rose-300">
                  {limitExceededMessage ||
                    `Payload exceeds the ${formatShareBytes(maxBytes)} share limit.`}
                </div>
              )}

              {error && (
                <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-2 text-xs text-rose-700 dark:text-rose-300">
                  {error}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="cursor-pointer rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handleCreate()}
                  disabled={!canCreate}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Creating…
                    </>
                  ) : (
                    <>
                      <Link2 className="h-3.5 w-3.5" />
                      Create &amp; Copy Link
                    </>
                  )}
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                <Check className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {autoCopied || copied
                    ? 'Link copied to clipboard!'
                    : 'Shortlink ready — click Copy'}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  readOnly
                  value={fullUrl}
                  onFocus={(e) => e.target.select()}
                  className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => void copy(fullUrl)}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-emerald-500"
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

              <div className="flex items-center justify-between pt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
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
                  Open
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

export default ShareLinkModal;
