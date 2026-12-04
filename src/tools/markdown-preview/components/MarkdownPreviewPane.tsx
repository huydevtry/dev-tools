interface MarkdownPreviewPaneProps {
  html: string;
}

export function MarkdownPreviewPane({ html }: MarkdownPreviewPaneProps) {
  return (
    <div className="flex h-full flex-col overflow-hidden bg-white dark:bg-slate-950">
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/70 px-3 py-1.5 text-xs font-medium text-slate-500 print:hidden dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
        <span>Live Preview</span>
        <span className="text-[11px] opacity-75">GitHub Flavored Markdown (Sanitized)</span>
      </div>

      <div className="flex-1 overflow-y-auto p-6 print:overflow-visible print:p-0">
        {html ? (
          <article
            className={[
              'mx-auto max-w-3xl text-sm leading-relaxed text-slate-800 dark:text-slate-200',
              '[&_h1]:mt-6 [&_h1]:mb-3 [&_h1]:border-b [&_h1]:border-slate-200 [&_h1]:pb-2 [&_h1]:text-2xl [&_h1]:font-bold [&_h1]:text-slate-900 dark:[&_h1]:border-slate-800 dark:[&_h1]:text-slate-100',
              '[&_h2]:mt-5 [&_h2]:mb-2.5 [&_h2]:border-b [&_h2]:border-slate-200 [&_h2]:pb-1.5 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-slate-900 dark:[&_h2]:border-slate-800 dark:[&_h2]:text-slate-100',
              '[&_h3]:mt-4 [&_h3]:mb-2 [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:text-slate-900 dark:[&_h3]:text-slate-100',
              '[&_h4]:mt-3 [&_h4]:mb-1.5 [&_h4]:text-base [&_h4]:font-semibold',
              '[&_p]:my-3',
              '[&_a]:font-medium [&_a]:text-emerald-600 [&_a]:underline [&_a]:underline-offset-2 hover:[&_a]:text-emerald-500 dark:[&_a]:text-emerald-400',
              '[&_ul]:my-3 [&_ul]:list-disc [&_ul]:pl-6',
              '[&_ol]:my-3 [&_ol]:list-decimal [&_ol]:pl-6',
              '[&_li]:my-1',
              '[&_blockquote]:my-4 [&_blockquote]:border-l-4 [&_blockquote]:border-emerald-500/60 [&_blockquote]:bg-slate-50 [&_blockquote]:px-4 [&_blockquote]:py-2 [&_blockquote]:text-slate-600 dark:[&_blockquote]:bg-slate-900/60 dark:[&_blockquote]:text-slate-300',
              '[&_code]:rounded [&_code]:bg-slate-100 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[13px] [&_code]:text-rose-600 dark:[&_code]:bg-slate-800 dark:[&_code]:text-emerald-300',
              '[&_pre]:my-4 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:border [&_pre]:border-slate-200 [&_pre]:bg-slate-900 [&_pre]:p-4 [&_pre]:text-slate-100 dark:[&_pre]:border-slate-800 dark:[&_pre]:bg-slate-900',
              '[&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_pre_code]:text-xs [&_pre_code]:text-slate-100',
              '[&_table]:my-4 [&_table]:w-full [&_table]:border-collapse [&_table]:text-left [&_table]:text-xs',
              '[&_th]:border [&_th]:border-slate-200 [&_th]:bg-slate-100 [&_th]:px-3 [&_th]:py-2 [&_th]:font-semibold [&_th]:text-slate-900 dark:[&_th]:border-slate-800 dark:[&_th]:bg-slate-900 dark:[&_th]:text-slate-100',
              '[&_td]:border [&_td]:border-slate-200 [&_td]:px-3 [&_td]:py-2 dark:[&_td]:border-slate-800',
              '[&_hr]:my-6 [&_hr]:border-slate-200 dark:[&_hr]:border-slate-800',
              '[&_img]:my-4 [&_img]:max-w-full [&_img]:rounded-lg',
              '[&_input[type="checkbox"]]:mr-2 [&_input[type="checkbox"]]:accent-emerald-500',
            ].join(' ')}
            dangerouslySetInnerHTML={{ __html: html }}
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-slate-400 dark:text-slate-500">
            Start typing Markdown on the left to see the live preview here.
          </div>
        )}
      </div>
    </div>
  );
}
