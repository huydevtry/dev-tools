import { Check, Copy } from 'lucide-react';
import { useClipboard } from '../../core/hooks/useClipboard';

interface CopyButtonProps {
  value: string;
  label?: string;
  copiedLabel?: string;
  className?: string;
  size?: 'sm' | 'md';
  disabled?: boolean;
  title?: string;
}

export function CopyButton({
  value,
  label = 'Copy',
  copiedLabel = 'Copied',
  className = '',
  size = 'sm',
  disabled = false,
  title,
}: CopyButtonProps) {
  const { copied, copy } = useClipboard();

  const sizeClasses =
    size === 'sm' ? 'px-2.5 py-1 text-xs gap-1.5' : 'px-3 py-1.5 text-sm gap-2';

  return (
    <button
      type="button"
      disabled={disabled || !value}
      onClick={() => void copy(value)}
      title={title}
      className={`inline-flex items-center rounded-md border font-medium transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 ${
        copied
          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
      } ${sizeClasses} ${className}`}
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5" />
          <span>{copiedLabel}</span>
        </>
      ) : (
        <>
          <Copy className="h-3.5 w-3.5" />
          <span>{label}</span>
        </>
      )}
    </button>
  );
}
