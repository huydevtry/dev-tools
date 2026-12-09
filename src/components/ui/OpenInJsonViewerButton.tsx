import { ArrowUpRight, Braces } from 'lucide-react';
import { useRouter } from '../../core/router';

export interface OpenInJsonViewerButtonProps {
  /** JSON string to load into JSON View */
  value: string;
  /** Document title shown in the JSON View left pane */
  title?: string;
  /** Button label (default: "JSON Viewer") */
  label?: string;
  /** Disable button when no valid JSON is available */
  disabled?: boolean;
  className?: string;
}

/**
 * Loads a JSON payload into `json-view`'s left pane and navigates to `/tools/json-view`.
 */
export function OpenInJsonViewerButton({
  value,
  title = 'Imported JSON',
  label = 'JSON Viewer',
  disabled = false,
  className = '',
}: OpenInJsonViewerButtonProps) {
  const { navigateToTool } = useRouter();

  const handleOpen = () => {
    if (disabled || !value) return;
    try {
      localStorage.setItem('json-view:left-text', value);
      localStorage.setItem('json-view:left-title', title);
    } catch {
      // Ignore storage quota errors and still navigate
    }
    window.dispatchEvent(
      new CustomEvent('json-view:load', {
        detail: { text: value, title },
      }),
    );
    navigateToTool('json-view');
  };

  return (
    <button
      type="button"
      disabled={disabled || !value}
      onClick={handleOpen}
      title="Open in JSON Viewer"
      className={`inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-xs font-medium text-emerald-700 transition-colors hover:bg-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer dark:text-emerald-300 ${className}`}
    >
      <Braces className="h-3.5 w-3.5" />
      <span>{label}</span>
      <ArrowUpRight className="h-3 w-3 opacity-75" />
    </button>
  );
}
