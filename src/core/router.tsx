import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';

export type AppRoute =
  | { view: 'dashboard' }
  | { view: 'tool'; toolId: string; routeParam?: string }
  | { view: 'not-found'; path: string };

export function parseRoute(pathname: string): AppRoute {
  const normalized = pathname === '/' ? '/' : pathname.replace(/\/+$/, '');

  if (normalized === '/' || normalized === '') {
    return { view: 'dashboard' };
  }

  // Backward-compatible shortlink route: /s/:shareId -> json-view
  const shareMatch = normalized.match(/^\/s\/([A-Za-z0-9]{6,12})$/);
  if (shareMatch) {
    return { view: 'tool', toolId: 'json-view', routeParam: shareMatch[1] };
  }

  // Markdown shortlink route: /m/:shareId -> markdown-preview
  const markdownShareMatch = normalized.match(/^\/m\/([A-Za-z0-9]{6,12})$/);
  if (markdownShareMatch) {
    return { view: 'tool', toolId: 'markdown-preview', routeParam: markdownShareMatch[1] };
  }

  // API Tester shortlink route: /r/:shareId -> api-tester
  const apiShareMatch = normalized.match(/^\/r\/([A-Za-z0-9]{6,12})$/);
  if (apiShareMatch) {
    return { view: 'tool', toolId: 'api-tester', routeParam: apiShareMatch[1] };
  }

  // Standard tool route: /tools/:toolId
  const toolMatch = normalized.match(/^\/tools\/([a-z0-9-]+)$/);
  if (toolMatch) {
    return { view: 'tool', toolId: toolMatch[1] };
  }

  return { view: 'not-found', path: normalized };
}

interface RouterContextValue {
  pathname: string;
  route: AppRoute;
  navigate: (to: string, options?: { replace?: boolean }) => void;
  navigateToTool: (toolId: string, options?: { replace?: boolean }) => void;
  navigateHome: (options?: { replace?: boolean }) => void;
}

const RouterContext = createContext<RouterContextValue | null>(null);

export function RouterProvider({ children }: { children: ReactNode }) {
  const [pathname, setPathname] = useState<string>(() => window.location.pathname);

  useEffect(() => {
    const handlePopState = () => {
      setPathname(window.location.pathname);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = useCallback((to: string, options?: { replace?: boolean }) => {
    const target = to.startsWith('/') ? to : `/${to}`;
    if (options?.replace) {
      window.history.replaceState(null, '', target);
    } else if (window.location.pathname !== target) {
      window.history.pushState(null, '', target);
    }
    setPathname(target);
  }, []);

  const navigateToTool = useCallback(
    (toolId: string, options?: { replace?: boolean }) => {
      navigate(`/tools/${toolId}`, options);
    },
    [navigate],
  );

  const navigateHome = useCallback(
    (options?: { replace?: boolean }) => {
      navigate('/', options);
    },
    [navigate],
  );

  const route = parseRoute(pathname);

  return (
    <RouterContext.Provider
      value={{ pathname, route, navigate, navigateToTool, navigateHome }}
    >
      {children}
    </RouterContext.Provider>
  );
}

export function useRouter(): RouterContextValue {
  const ctx = useContext(RouterContext);
  if (!ctx) {
    throw new Error('useRouter must be used within a RouterProvider');
  }
  return ctx;
}
