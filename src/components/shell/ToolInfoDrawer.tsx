import { useEffect } from 'react';
import { CheckCircle2, ChevronDown, Info, ShieldCheck, Sparkles, X } from 'lucide-react';
import { TOOL_SEO_ENTRIES } from '../../core/seo/metadata';

interface ToolInfoDrawerProps {
  toolId: string | null;
  open: boolean;
  onClose: () => void;
}

export function ToolInfoDrawer({ toolId, open, onClose }: ToolInfoDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || !toolId) return null;

  const entry = TOOL_SEO_ENTRIES[toolId];
  if (!entry) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tool-info-drawer-title"
    >
      <div
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
        onClick={onClose}
      />

      <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <Info className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <h2
              id="tool-info-drawer-title"
              className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100"
            >
              About {entry.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
            aria-label="Close about drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-4 py-4 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          {/* Overview */}
          <section className="space-y-2.5">
            <p className="text-[13px] leading-relaxed text-slate-700 dark:text-slate-200">
              {entry.summary}
            </p>
            <div className="flex items-start gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-[11px] text-emerald-800 dark:text-emerald-300">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{entry.privacyNote}</span>
            </div>
          </section>

          {/* Key Features */}
          <section className="space-y-2">
            <h3 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <Sparkles className="h-3.5 w-3.5 text-emerald-500" />
              <span>Key Features</span>
            </h3>
            <ul className="space-y-1.5">
              {entry.features.map((feature) => (
                <li key={feature} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Common Use Cases */}
          <section className="space-y-2">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Common Use Cases
            </h3>
            <ul className="list-disc space-y-1.5 pl-4 text-slate-600 dark:text-slate-300">
              {entry.useCases.map((useCase) => (
                <li key={useCase}>{useCase}</li>
              ))}
            </ul>
          </section>

          {/* FAQ */}
          <section className="space-y-2">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Frequently Asked Questions
            </h3>
            <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {entry.faqs.map((faq) => (
                <details key={faq.question} className="group px-3 py-2.5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-medium text-slate-800 dark:text-slate-100">
                    <span>{faq.question}</span>
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform group-open:rotate-180" />
                  </summary>
                  <p className="mt-2 text-slate-600 dark:text-slate-400">{faq.answer}</p>
                </details>
              ))}
            </div>
          </section>
        </div>
      </aside>
    </div>
  );
}
