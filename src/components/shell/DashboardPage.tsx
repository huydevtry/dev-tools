import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Clock, Search, Star } from 'lucide-react';
import { useWorkspace } from '../../core/context/WorkspaceContext';
import { useRouter } from '../../core/router';
import {
  TOOL_CATEGORIES,
  TOOLS,
  getToolById,
  getToolsByCategory,
  prefetchTool,
  searchTools,
} from '../../tools/registry';
import type { ToolDefinition } from '../../core/types/tool';

function ToolCard({
  tool,
  isFavorite,
  onOpen,
  onToggleFavorite,
}: {
  tool: ToolDefinition;
  isFavorite: boolean;
  onOpen: () => void;
  onToggleFavorite: () => void;
}) {
  const Icon = tool.icon;

  return (
    <article className="group relative flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 text-left transition-all hover:border-emerald-500/50 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-emerald-500/40">
      <div>
        <div className="mb-3 flex items-start justify-between gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <Icon className="h-4.5 w-4.5" />
          </div>

          <div className="relative z-10 flex items-center gap-1.5">
            {tool.badge && (
              <span className="rounded-full bg-sky-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-sky-600 dark:text-sky-400">
                {tool.badge}
              </span>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleFavorite();
              }}
              aria-label={isFavorite ? `Unfavorite ${tool.name}` : `Favorite ${tool.name}`}
              className={`rounded-md p-1 transition-colors cursor-pointer ${
                isFavorite
                  ? 'text-amber-500 hover:bg-amber-500/10'
                  : 'text-slate-400 hover:bg-slate-100 hover:text-amber-500 dark:hover:bg-slate-800'
              }`}
            >
              <Star className={`h-4 w-4 ${isFavorite ? 'fill-current' : ''}`} />
            </button>
          </div>
        </div>

        <h3 className="text-sm font-semibold text-slate-900 group-hover:text-emerald-600 dark:text-slate-100 dark:group-hover:text-emerald-400">
          <a
            href={`/tools/${tool.id}`}
            onMouseEnter={() => prefetchTool(tool.id)}
            onFocus={() => prefetchTool(tool.id)}
            onClick={(e) => {
              if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                e.preventDefault();
                onOpen();
              }
            }}
            className="outline-none after:absolute after:inset-0 focus-visible:underline"
          >
            {tool.name}
          </a>
        </h3>
        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          {tool.description}
        </p>
      </div>

      <div className="mt-4 flex items-center justify-between text-[11px] font-medium text-slate-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-400">
        <span>Open tool</span>
        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
      </div>
    </article>
  );
}

export function DashboardPage() {
  const { navigateToTool } = useRouter();
  const { favoriteIds, isFavorite, toggleFavorite, recentIds } = useWorkspace();
  const [query, setQuery] = useState(() => {
    if (typeof window === 'undefined') return '';
    return new URLSearchParams(window.location.search).get('q') ?? '';
  });

  useEffect(() => {
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof win.requestIdleCallback === 'function') {
      const id = win.requestIdleCallback(() => prefetchTool('json-view'), { timeout: 1500 });
      return () => win.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(() => prefetchTool('json-view'), 500);
    return () => window.clearTimeout(timer);
  }, []);

  const filteredTools = useMemo(() => searchTools(query), [query]);

  const favoriteTools = useMemo(
    () =>
      favoriteIds
        .map((id) => getToolById(id))
        .filter((t): t is ToolDefinition => Boolean(t)),
    [favoriteIds],
  );

  const recentTools = useMemo(
    () =>
      recentIds
        .map((id) => getToolById(id))
        .filter((t): t is ToolDefinition => Boolean(t)),
    [recentIds],
  );

  const isSearching = query.trim().length > 0;

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-6xl space-y-8">
        {/* Hero Search */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="max-w-2xl">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
              Developer Tools Hub
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Fast, privacy-first utilities running 100% in your browser. Press{' '}
              <kbd className="rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] dark:border-slate-700 dark:bg-slate-800">
                ⌘K
              </kbd>{' '}
              anywhere to jump between tools.
            </p>
          </div>

          <div className="relative mt-4 max-w-xl">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${TOOLS.length} tools (e.g., json, base64, uuid, hash)...`}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2.5 pr-4 pl-10 text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-emerald-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-emerald-500 dark:focus:bg-slate-900"
            />
          </div>
        </section>

        {isSearching ? (
          <section className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Search Results ({filteredTools.length})
            </h2>
            {filteredTools.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
                No tools match &ldquo;{query}&rdquo;.
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredTools.map((tool) => (
                  <ToolCard
                    key={tool.id}
                    tool={tool}
                    isFavorite={isFavorite(tool.id)}
                    onOpen={() => navigateToTool(tool.id)}
                    onToggleFavorite={() => toggleFavorite(tool.id)}
                  />
                ))}
              </div>
            )}
          </section>
        ) : (
          <>
            {/* Favorites */}
            {favoriteTools.length > 0 && (
              <section className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <Star className="h-3.5 w-3.5 text-amber-500" />
                  <span>Favorites</span>
                </div>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {favoriteTools.map((tool) => (
                    <ToolCard
                      key={`dash-fav-${tool.id}`}
                      tool={tool}
                      isFavorite={true}
                      onOpen={() => navigateToTool(tool.id)}
                      onToggleFavorite={() => toggleFavorite(tool.id)}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* Recently Used */}
            {recentTools.length > 0 && (
              <section className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <Clock className="h-3.5 w-3.5" />
                  <span>Recently Used</span>
                </div>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {recentTools.map((tool) => (
                    <ToolCard
                      key={`dash-recent-${tool.id}`}
                      tool={tool}
                      isFavorite={isFavorite(tool.id)}
                      onOpen={() => navigateToTool(tool.id)}
                      onToggleFavorite={() => toggleFavorite(tool.id)}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* All Tools by Category */}
            {TOOL_CATEGORIES.map((category) => {
              const tools = getToolsByCategory(category.id);
              if (tools.length === 0) return null;

              return (
                <section key={category.id} className="space-y-3">
                  <div>
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {category.label}
                    </h2>
                    <p className="text-xs text-slate-400 dark:text-slate-500">
                      {category.description}
                    </p>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {tools.map((tool) => (
                      <ToolCard
                        key={tool.id}
                        tool={tool}
                        isFavorite={isFavorite(tool.id)}
                        onOpen={() => navigateToTool(tool.id)}
                        onToggleFavorite={() => toggleFavorite(tool.id)}
                      />
                    ))}
                  </div>
                </section>
              );
            })}
          </>
        )}

        <footer className="border-t border-slate-200 pt-6 pb-2 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p>
              <strong>DevTools</strong> — Privacy-first developer utilities running locally in your browser.
            </p>
            <nav aria-label="Footer tool links" className="flex flex-wrap items-center gap-3">
              {TOOLS.map((tool) => (
                <a
                  key={`footer-${tool.id}`}
                  href={`/tools/${tool.id}`}
                  onClick={(e) => {
                    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                      e.preventDefault();
                      navigateToTool(tool.id);
                    }
                  }}
                  className="hover:text-emerald-600 dark:hover:text-emerald-400"
                >
                  {tool.shortName ?? tool.name}
                </a>
              ))}
            </nav>
          </div>
        </footer>
      </div>
    </div>
  );
}
