import React from 'react';
import { ArrowLeft, ArrowLeftRight, ArrowRight, ChevronDown, ChevronUp, GitCompare, Share2 } from 'lucide-react';
import type { DiffSummary } from '../utils/jsonDiff';

interface CenterCompareBarProps {
  onCopyRightToLeft: () => void;
  onCopyLeftToRight: () => void;
  onSwap: () => void;
  compareEnabled: boolean;
  onToggleCompare: () => void;
  bothValid: boolean;
  summary: DiffSummary | null;
  activeDiffIndex?: number;
  onPrevDiff?: () => void;
  onNextDiff?: () => void;
  onShareCompare?: () => void;
  canShareCompare?: boolean;
}

export const CenterCompareBar: React.FC<CenterCompareBarProps> = ({
  onCopyRightToLeft,
  onCopyLeftToRight,
  onSwap,
  compareEnabled,
  onToggleCompare,
  bothValid,
  summary,
  activeDiffIndex = 0,
  onPrevDiff,
  onNextDiff,
  onShareCompare,
  canShareCompare,
}) => {
  const actionBtn =
    'flex h-8 w-9 items-center justify-center rounded border border-slate-300 bg-white text-slate-700 shadow-xs transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer';

  return (
    <aside className="flex shrink-0 flex-row items-center justify-center gap-3 border-y border-slate-200 bg-slate-100 px-3 py-2 dark:border-slate-800 dark:bg-slate-900/70 lg:w-28 lg:flex-col lg:border-x lg:border-y-0 lg:px-2 lg:py-4">
      {/* Copy Section */}
      <div className="flex flex-row items-center gap-1.5 lg:flex-col">
        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Copy</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onCopyRightToLeft}
            className={actionBtn}
            title="Copy Right to Left"
            aria-label="Copy Right to Left"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onCopyLeftToRight}
            className={actionBtn}
            title="Copy Left to Right"
            aria-label="Copy Left to Right"
          >
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Swap Section */}
      <div className="flex flex-row items-center gap-1.5 lg:flex-col">
        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Swap</span>
        <button
          type="button"
          onClick={onSwap}
          className={`${actionBtn} lg:w-19`}
          title="Swap Left and Right documents"
          aria-label="Swap documents"
        >
          <ArrowLeftRight className="h-4 w-4" />
        </button>
      </div>

      {/* Differences / Compare Section */}
      <div className="flex flex-row items-center gap-1.5 lg:flex-col">
        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
          Differences
        </span>
        <button
          type="button"
          onClick={onToggleCompare}
          className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1.5 text-xs font-medium shadow-xs transition-colors cursor-pointer ${
            compareEnabled
              ? 'border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-500'
              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
          }`}
          title="Toggle side-by-side JSON comparison"
        >
          <GitCompare className="h-3.5 w-3.5" />
          <span>Compare</span>
        </button>

        {compareEnabled && (
          <div className="flex flex-row flex-wrap items-center justify-center gap-1 text-center text-[11px] lg:mt-1 lg:flex-col">
            {!bothValid ? (
              <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-rose-600 dark:text-rose-400">
                Fix JSON errors
              </span>
            ) : summary && summary.total === 0 ? (
              <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-medium text-emerald-700 dark:text-emerald-400">
                Identical
              </span>
            ) : summary ? (
              <>
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {summary.total} diff{summary.total === 1 ? '' : 's'}
                </span>
                <div className="flex flex-wrap justify-center gap-1 text-[10px]">
                  {summary.added > 0 && (
                    <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-emerald-700 dark:text-emerald-400">
                      +{summary.added}
                    </span>
                  )}
                  {summary.removed > 0 && (
                    <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-rose-700 dark:text-rose-400">
                      -{summary.removed}
                    </span>
                  )}
                  {summary.modified > 0 && (
                    <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-amber-700 dark:text-amber-400">
                      ~{summary.modified}
                    </span>
                  )}
                </div>
                {summary.total > 0 && onPrevDiff && onNextDiff && (
                  <div className="mt-1 flex items-center gap-1">
                    <button
                      type="button"
                      onClick={onPrevDiff}
                      className="rounded border border-slate-300 bg-white p-1 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                      title="Previous difference"
                    >
                      <ChevronUp className="h-3 w-3" />
                    </button>
                    <span className="min-w-[34px] text-[10px] font-medium text-slate-500 dark:text-slate-400">
                      {activeDiffIndex + 1}/{summary.total}
                    </span>
                    <button
                      type="button"
                      onClick={onNextDiff}
                      className="rounded border border-slate-300 bg-white p-1 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                      title="Next difference"
                    >
                      <ChevronDown className="h-3 w-3" />
                    </button>
                  </div>
                )}
              </>
            ) : null}

            {onShareCompare && (
              <button
                type="button"
                onClick={onShareCompare}
                disabled={!canShareCompare}
                className="mt-1 inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/10 px-2 py-1 text-[11px] font-medium text-emerald-700 transition-colors hover:bg-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-40 dark:text-emerald-300 cursor-pointer"
                title="Share both documents as a shortlink"
              >
                <Share2 className="h-3 w-3" />
                <span>Share</span>
              </button>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
