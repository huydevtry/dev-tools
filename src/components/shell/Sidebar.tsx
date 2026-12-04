import {
  Clock,
  Home,
  PanelLeftClose,
  PanelLeftOpen,
  Star,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../core/context/WorkspaceContext';
import { useRouter } from '../../core/router';
import {
  TOOL_CATEGORIES,
  TOOLS,
  getToolById,
  getToolsByCategory,
  prefetchTool,
} from '../../tools/registry';
import type { ToolDefinition } from '../../core/types/tool';

function SidebarToolItem({
  tool,
  active,
  collapsed,
  isFavorite,
  onSelect,
  onToggleFavorite,
}: {
  tool: ToolDefinition;
  active: boolean;
  collapsed: boolean;
  isFavorite: boolean;
  onSelect: () => void;
  onToggleFavorite: () => void;
}) {
  const Icon = tool.icon;

  return (
    <div
      className={`group flex items-center rounded-md transition-colors ${
        active
          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-slate-100'
      }`}
    >
      <a
        href={`/tools/${tool.id}`}
        onMouseEnter={() => prefetchTool(tool.id)}
        onFocus={() => prefetchTool(tool.id)}
        onClick={(e) => {
          if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
            e.preventDefault();
            onSelect();
          }
        }}
        title={collapsed ? tool.name : undefined}
        className={`flex flex-1 items-center gap-2.5 px-2.5 py-1.5 text-left text-xs font-medium min-w-0 ${
          collapsed ? 'justify-center px-0' : ''
        }`}
      >
        <Icon className="h-4 w-4 shrink-0" />
        {!collapsed && <span className="truncate">{tool.shortName ?? tool.name}</span>}
      </a>

      {!collapsed && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite();
          }}
          title={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
          aria-label={isFavorite ? `Unfavorite ${tool.name}` : `Favorite ${tool.name}`}
          className={`mr-1 rounded p-1 transition-opacity cursor-pointer ${
            isFavorite
              ? 'text-amber-500 opacity-100'
              : 'text-slate-400 opacity-0 group-hover:opacity-100 hover:text-amber-500'
          }`}
        >
          <Star className={`h-3 w-3 ${isFavorite ? 'fill-current' : ''}`} />
        </button>
      )}
    </div>
  );
}

function SidebarContent({
  collapsed,
  onNavigate,
}: {
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const { route, navigateHome, navigateToTool } = useRouter();
  const {
    favoriteIds,
    isFavorite,
    toggleFavorite,
    recentIds,
    sidebarCollapsed,
    toggleSidebar,
  } = useWorkspace();

  const activeToolId = route.view === 'tool' ? route.toolId : null;
  const isHome = route.view === 'dashboard';

  const favoriteTools = favoriteIds
    .map((id) => getToolById(id))
    .filter((t): t is ToolDefinition => Boolean(t));

  const recentTools = recentIds
    .map((id) => getToolById(id))
    .filter((t): t is ToolDefinition => Boolean(t));

  const handleSelectTool = (toolId: string) => {
    navigateToTool(toolId);
    onNavigate?.();
  };

  const handleSelectHome = () => {
    navigateHome();
    onNavigate?.();
  };

  return (
    <div className="flex h-full flex-col justify-between">
      <div className="flex-1 overflow-y-auto px-2 py-3 space-y-4">
        {/* Dashboard Link */}
        <div>
          <a
            href="/"
            onClick={(e) => {
              if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                e.preventDefault();
                handleSelectHome();
              }
            }}
            title={collapsed ? 'All Tools' : undefined}
            className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
              collapsed ? 'justify-center px-0' : ''
            } ${
              isHome
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800/80'
            }`}
          >
            <Home className="h-4 w-4 shrink-0" />
            {!collapsed && <span>All Tools ({TOOLS.length})</span>}
          </a>
        </div>

        {/* Favorites */}
        {!collapsed && favoriteTools.length > 0 && (
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              <Star className="h-3 w-3 text-amber-500" />
              <span>Favorites</span>
            </div>
            <div className="space-y-0.5">
              {favoriteTools.map((tool) => (
                <SidebarToolItem
                  key={`fav-${tool.id}`}
                  tool={tool}
                  active={activeToolId === tool.id}
                  collapsed={false}
                  isFavorite={true}
                  onSelect={() => handleSelectTool(tool.id)}
                  onToggleFavorite={() => toggleFavorite(tool.id)}
                />
              ))}
            </div>
          </div>
        )}

        {/* Recent */}
        {!collapsed && recentTools.length > 0 && (
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              <Clock className="h-3 w-3" />
              <span>Recent</span>
            </div>
            <div className="space-y-0.5">
              {recentTools.slice(0, 4).map((tool) => (
                <SidebarToolItem
                  key={`recent-${tool.id}`}
                  tool={tool}
                  active={activeToolId === tool.id}
                  collapsed={false}
                  isFavorite={isFavorite(tool.id)}
                  onSelect={() => handleSelectTool(tool.id)}
                  onToggleFavorite={() => toggleFavorite(tool.id)}
                />
              ))}
            </div>
          </div>
        )}

        {/* Categorized Tools */}
        {TOOL_CATEGORIES.map((category) => {
          const tools = getToolsByCategory(category.id);
          if (tools.length === 0) return null;

          return (
            <div key={category.id} className="space-y-1">
              {!collapsed ? (
                <div className="px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  {category.label}
                </div>
              ) : (
                <div className="mx-2 border-t border-slate-200 dark:border-slate-800" />
              )}
              <div className="space-y-0.5">
                {tools.map((tool) => (
                  <SidebarToolItem
                    key={tool.id}
                    tool={tool}
                    active={activeToolId === tool.id}
                    collapsed={collapsed}
                    isFavorite={isFavorite(tool.id)}
                    onSelect={() => handleSelectTool(tool.id)}
                    onToggleFavorite={() => toggleFavorite(tool.id)}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop Collapse Toggle */}
      <div className="hidden border-t border-slate-200 p-2 dark:border-slate-800 lg:block">
        <button
          type="button"
          onClick={toggleSidebar}
          className={`flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer ${
            sidebarCollapsed ? 'justify-center px-0' : ''
          }`}
          aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {sidebarCollapsed ? (
            <PanelLeftOpen className="h-4 w-4" />
          ) : (
            <>
              <PanelLeftClose className="h-4 w-4" />
              <span>Collapse</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}

export function Sidebar() {
  const { sidebarCollapsed, mobileMenuOpen, setMobileMenuOpen } = useWorkspace();

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden shrink-0 border-r border-slate-200 bg-white transition-[width] duration-150 dark:border-slate-800 dark:bg-slate-900 lg:block ${
          sidebarCollapsed ? 'w-14' : 'w-56'
        }`}
      >
        <SidebarContent collapsed={sidebarCollapsed} />
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-64 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex h-12 items-center justify-between border-b border-slate-200 px-3 dark:border-slate-800">
              <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                DevTools
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-md p-1 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Close navigation menu"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="min-h-0 flex-1">
              <SidebarContent
                collapsed={false}
                onNavigate={() => setMobileMenuOpen(false)}
              />
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
