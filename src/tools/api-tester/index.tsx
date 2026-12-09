import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { json } from '@codemirror/lang-json';
import { oneDark } from '@codemirror/theme-one-dark';
import {
  AlertCircle,
  ArrowUpRight,
  Braces,
  Clock,
  FileCode2,
  History,
  Link2,
  Loader2,
  Send,
  Share2,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { CopyButton } from '../../components/ui/CopyButton';
import { ResizableSplitPane } from '../../components/ui/ResizableSplitPane';
import { ToolHeader } from '../../components/ui/ToolHeader';
import { useTheme } from '../../core/context/ThemeContext';
import { useKeyboardShortcut } from '../../core/hooks/useKeyboardShortcut';
import { useLocalStorage } from '../../core/hooks/useLocalStorage';
import { useRouter } from '../../core/router';
import type { ToolComponentProps } from '../../core/types/tool';
import { KeyValueEditor } from './components/KeyValueEditor';
import {
  deriveRequestTitle,
  extractApiShareIdFromPath,
  fetchSharedApiRequest,
  parseSharedRequest,
} from './utils/shareApi';

const ApiShareModal = lazy(() =>
  import('./components/ApiShareModal').then((m) => ({ default: m.ApiShareModal })),
);
import type {
  ApiResponseState,
  AuthConfig,
  AuthType,
  BodyMode,
  HistoryEntry,
  HttpMethod,
  KeyValueRow,
} from './types';
import {
  executeProxyRequest,
  getConfiguredSelfHostedProxyUrl,
} from './utils/proxyClient';
import {
  buildCurlCommand,
  buildRequestBody,
  buildRequestHeaders,
  formatBytes,
  tryFormatJson,
} from './utils/requestBuilder';
import { isCurlCommand, parseCurlCommand } from './utils/curlParser';
import {
  applyQueryParamsToUrl,
  normalizeUrl,
  parseQueryParamsFromUrl,
} from './utils/urlParams';

const HTTP_METHODS: HttpMethod[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'];

const METHOD_COLORS: Record<HttpMethod, string> = {
  GET: 'text-emerald-600 dark:text-emerald-400',
  POST: 'text-sky-600 dark:text-sky-400',
  PUT: 'text-amber-600 dark:text-amber-400',
  PATCH: 'text-violet-600 dark:text-violet-400',
  DELETE: 'text-rose-600 dark:text-rose-400',
  HEAD: 'text-slate-600 dark:text-slate-400',
  OPTIONS: 'text-slate-600 dark:text-slate-400',
};

const DEFAULT_AUTH: AuthConfig = {
  type: 'none',
  bearerToken: '',
  basicUsername: '',
  basicPassword: '',
  apiKeyName: 'X-API-Key',
  apiKeyValue: '',
};

const MAX_HISTORY_ITEMS = 15;

type RequestTab = 'params' | 'headers' | 'body' | 'auth';
type ResponseTab = 'body' | 'headers' | 'raw';

function statusBadgeClass(status: number): string {
  if (status >= 200 && status < 300) {
    return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
  }
  if (status >= 300 && status < 400) {
    return 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300';
  }
  if (status >= 400 && status < 500) {
    return 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300';
  }
  return 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300';
}

export function ApiTesterTool({ routeParam: initialShareId }: ToolComponentProps) {
  const { theme } = useTheme();
  const { route, navigateToTool } = useRouter();

  const [method, setMethod] = useState<HttpMethod>('GET');
  const [url, setUrl] = useState('');

  const [paramsRows, setParamsRows] = useState<KeyValueRow[]>([]);
  const [headerRows, setHeaderRows] = useState<KeyValueRow[]>([]);
  const [bodyMode, setBodyMode] = useState<BodyMode>('none');
  const [bodyText, setBodyText] = useState('');
  const [formRows, setFormRows] = useState<KeyValueRow[]>([]);
  const [auth, setAuth] = useState<AuthConfig>(DEFAULT_AUTH);

  const [requestTab, setRequestTab] = useState<RequestTab>('params');
  const [responseTab, setResponseTab] = useState<ResponseTab>('body');
  const [prettyJson, setPrettyJson] = useState(true);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [curlNotice, setCurlNotice] = useState<string | null>(null);
  const [response, setResponse] = useState<ApiResponseState | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  const [history, setHistory] = useLocalStorage<HistoryEntry[]>('api-tester:history', []);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [shareLoading, setShareLoading] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);
  const [loadedShare, setLoadedShare] = useState<{ id: string; title: string } | null>(null);
  const hasSelfHostedProxy = Boolean(getConfiguredSelfHostedProxyUrl());
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!initialShareId) return;

    let cancelled = false;
    setShareLoading(true);
    setShareError(null);

    fetchSharedApiRequest(initialShareId)
      .then((record) => {
        if (cancelled) return;
        const parsed = parseSharedRequest(record.left.text);
        setMethod(parsed.method);
        setUrl(parsed.url);
        setParamsRows(parsed.paramsRows);
        setHeaderRows(parsed.headerRows);
        setBodyMode(parsed.bodyMode);
        setBodyText(parsed.bodyText);
        setFormRows(parsed.formRows);
        setAuth(parsed.auth ?? DEFAULT_AUTH);
        setResponse(null);
        setError(null);
        setLoadedShare({ id: initialShareId, title: record.left.title || 'Shared Request' });
      })
      .catch((err) => {
        if (cancelled) return;
        setShareError(err instanceof Error ? err.message : 'Shared link not found or expired.');
      })
      .finally(() => {
        if (!cancelled) setShareLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [initialShareId]);

  const dismissShareBanner = () => {
    setLoadedShare(null);
    setShareError(null);
    if (extractApiShareIdFromPath(window.location.pathname)) {
      navigateToTool('api-tester', { replace: true });
    }
  };

  const applyCurlIfValid = (rawText: string): boolean => {
    if (!isCurlCommand(rawText)) return false;
    const parsed = parseCurlCommand(rawText);
    if (!parsed) return false;

    setMethod(parsed.method);
    setUrl(parsed.url);
    setParamsRows(parseQueryParamsFromUrl(parsed.url));
    setHeaderRows(parsed.headers);
    setBodyMode(parsed.bodyMode);
    if (parsed.bodyMode === 'json' || parsed.bodyMode === 'text') {
      setBodyText(parsed.bodyText);
    }
    if (parsed.bodyMode === 'form') {
      setFormRows(parsed.formRows);
    }
    setAuth(parsed.auth ? { ...DEFAULT_AUTH, ...parsed.auth } : DEFAULT_AUTH);
    setError(null);

    const parts = [parsed.method, `${parsed.headers.length} header(s)`];
    if (parsed.bodyMode !== 'none') parts.push(`${parsed.bodyMode} body`);
    setCurlNotice(`Imported cURL (${parts.join(' • ')})`);
    return true;
  };

  const handleUrlChange = (nextUrl: string) => {
    setCurlNotice(null);
    if (applyCurlIfValid(nextUrl)) return;
    setUrl(nextUrl);
    setParamsRows(parseQueryParamsFromUrl(nextUrl));
  };

  const handleUrlPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text');
    if (pasted && applyCurlIfValid(pasted)) {
      e.preventDefault();
    }
  };

  const handleParamsChange = (nextRows: KeyValueRow[]) => {
    setParamsRows(nextRows);
    setUrl((prev) => applyQueryParamsToUrl(prev, nextRows));
  };

  const handleCancel = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setLoading(false);
  };

  const handleSend = async () => {
    const targetUrl = normalizeUrl(url);
    if (!targetUrl) {
      setError('Please enter a target URL.');
      return;
    }

    if (targetUrl !== url) {
      setUrl(targetUrl);
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);

    const compiledHeaders = buildRequestHeaders(headerRows, auth, bodyMode, method);
    const compiledBody = buildRequestBody(method, bodyMode, bodyText, formRows);

    try {
      const { response: nextResponse } = await executeProxyRequest(
        {
          url: targetUrl,
          method,
          headers: compiledHeaders,
          body: compiledBody,
        },
        {
          mode: 'auto',
          signal: controller.signal,
        },
      );

      setResponse(nextResponse);

      const entry: HistoryEntry = {
        id: crypto.randomUUID(),
        method,
        url: targetUrl,
        headers: headerRows,
        bodyMode,
        bodyText,
        formRows,
        auth,
        status: nextResponse.status,
        elapsedMs: nextResponse.elapsedMs,
        timestamp: new Date().toISOString(),
      };

      setHistory((prev) => [entry, ...prev].slice(0, MAX_HISTORY_ITEMS));
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        setError('Request cancelled.');
      } else {
        setError(err instanceof Error ? err.message : 'Request failed.');
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setLoading(false);
    }
  };

  useKeyboardShortcut(
    {
      key: 'Enter',
      metaOrCtrl: true,
      enabled: route.view === 'tool' && route.toolId === 'api-tester',
    },
    () => {
      if (!loading) {
        void handleSend();
      }
    },
  );

  const loadHistoryEntry = (entry: HistoryEntry) => {
    setMethod(entry.method);
    setUrl(entry.url);
    setParamsRows(parseQueryParamsFromUrl(entry.url));
    setHeaderRows(entry.headers);
    setBodyMode(entry.bodyMode);
    setBodyText(entry.bodyText);
    setFormRows(entry.formRows);
    setAuth(entry.auth);
    setShowHistory(false);
    setError(null);
  };

  const formattedResponse = useMemo(() => {
    if (!response) return { formatted: '', isJson: false };
    return tryFormatJson(response.body);
  }, [response]);

  const handleOpenInJsonViewer = () => {
    if (!formattedResponse.isJson) return;
    const title = deriveRequestTitle(method, url);
    try {
      localStorage.setItem('json-view:left-text', formattedResponse.formatted);
      localStorage.setItem('json-view:left-title', title);
    } catch {
      // Ignore storage quota errors and still navigate
    }
    window.dispatchEvent(
      new CustomEvent('json-view:load', {
        detail: { text: formattedResponse.formatted, title },
      }),
    );
    navigateToTool('json-view');
  };

  const rawResponseText = useMemo(() => {
    if (!response) return '';
    const statusLine = `HTTP ${response.status} ${response.statusText}`.trim();
    const headerLines = response.headers.map(([k, v]) => `${k}: ${v}`).join('\n');
    return `${statusLine}\n${headerLines}\n\n${response.body}`;
  }, [response]);

  const displayedBody =
    prettyJson && formattedResponse.isJson ? formattedResponse.formatted : (response?.body ?? '');

  const curlCommand = useMemo(
    () =>
      buildCurlCommand({
        method,
        url,
        headerRows,
        auth,
        bodyMode,
        bodyText,
        formRows,
      }),
    [method, url, headerRows, auth, bodyMode, bodyText, formRows],
  );

  const cmExtensions = useMemo(() => [json()], []);

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <ToolHeader
        icon={Send}
        title="API Tester"
        description="Send HTTP requests via serverless proxy and inspect responses."
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShareModalOpen(true)}
              disabled={!url.trim()}
              title={url.trim() ? 'Share this request via shortlink' : 'Enter a URL to share'}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>Share</span>
            </button>
            <button
              type="button"
              onClick={() => setShowHistory((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                showHistory
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <History className="h-3.5 w-3.5" />
              <span>History ({history.length})</span>
            </button>
            {curlCommand && <CopyButton value={curlCommand} label="Copy cURL" />}
          </div>
        }
      />

      {/* Share Loading / Banner */}
      {(shareLoading || shareError || loadedShare) && (
        <div
          className={`flex items-center justify-between gap-2 border-b px-4 py-2 text-xs ${
            shareError
              ? 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
              : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {shareLoading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                <span>Loading shared request...</span>
              </>
            ) : shareError ? (
              <>
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{shareError}</span>
              </>
            ) : (
              loadedShare && (
                <>
                  <Link2 className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    Loaded shared request <code className="font-mono font-semibold">/r/{loadedShare.id}</code>
                    {loadedShare.title ? ` — ${loadedShare.title}` : ''}
                  </span>
                </>
              )
            )}
          </div>
          {!shareLoading && (
            <button
              type="button"
              onClick={dismissShareBanner}
              aria-label="Dismiss shared request banner"
              className="rounded p-0.5 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}

      {/* URL & Send Bar */}
      <div className="border-b border-slate-200 bg-slate-50/70 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900/50">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={method}
            onChange={(e) => setMethod(e.target.value as HttpMethod)}
            aria-label="HTTP Method"
            className={`h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-bold outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-900 ${METHOD_COLORS[method]}`}
          >
            {HTTP_METHODS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={url}
            onChange={(e) => handleUrlChange(e.target.value)}
            onPaste={handleUrlPaste}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !loading) {
                void handleSend();
              }
            }}
            placeholder="https://api.example.com/v1/resource or paste cURL..."
            className="h-9 min-w-[220px] flex-1 rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />

          {loading ? (
            <button
              type="button"
              onClick={handleCancel}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-rose-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-rose-700 cursor-pointer"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              Cancel
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleSend()}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 cursor-pointer"
              title="Send request (⌘/Ctrl + Enter)"
            >
              <Send className="h-3.5 w-3.5" />
              Send
            </button>
          )}
        </div>
        {curlNotice && (
          <p className="mt-1.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
            {curlNotice}
          </p>
        )}
      </div>

      {/* Collapsible History Drawer */}
      {showHistory && (
        <div className="max-h-56 overflow-y-auto border-b border-slate-200 bg-slate-50 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-950">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Recent Requests (saved locally)
            </span>
            {history.length > 0 && (
              <button
                type="button"
                onClick={() => setHistory([])}
                className="inline-flex items-center gap-1 text-xs text-rose-600 hover:underline cursor-pointer dark:text-rose-400"
              >
                <Trash2 className="h-3 w-3" />
                Clear
              </button>
            )}
          </div>
          {history.length === 0 ? (
            <p className="py-2 text-xs text-slate-500 dark:text-slate-400">
              No saved requests yet. Send a request to record it here.
            </p>
          ) : (
            <div className="space-y-1">
              {history.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => loadHistoryEntry(item)}
                  className="flex w-full items-center justify-between gap-3 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-left text-xs transition-colors hover:border-emerald-500/50 hover:bg-emerald-50/40 cursor-pointer dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className={`w-14 shrink-0 font-mono font-bold ${METHOD_COLORS[item.method]}`}>
                      {item.method}
                    </span>
                    <span className="truncate font-mono text-slate-800 dark:text-slate-200">
                      {item.url}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    {typeof item.status === 'number' && (
                      <span className={`rounded border px-1.5 py-0.5 font-mono ${statusBadgeClass(item.status)}`}>
                        {item.status}
                      </span>
                    )}
                    {typeof item.elapsedMs === 'number' && <span>{item.elapsedMs} ms</span>}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Main Split Workspace */}
      <ResizableSplitPane
        storageKey="api-tester:split"
        className="overflow-hidden"
        left={
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden border-b border-slate-200 lg:border-r lg:border-b-0 dark:border-slate-800">
          <div className="flex items-center gap-1 border-b border-slate-200 bg-white px-3 pt-2 dark:border-slate-800 dark:bg-slate-900">
            {(
              [
                ['params', `Params${paramsRows.length ? ` (${paramsRows.length})` : ''}`],
                ['headers', `Headers${headerRows.length ? ` (${headerRows.length})` : ''}`],
                ['body', 'Body'],
                ['auth', `Auth${auth.type !== 'none' ? ' •' : ''}`],
              ] as const
            ).map(([tabId, label]) => (
              <button
                key={tabId}
                type="button"
                onClick={() => setRequestTab(tabId)}
                className={`border-b-2 px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                  requestTab === tabId
                    ? 'border-emerald-500 text-emerald-600 dark:text-emerald-400'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-3">
            {requestTab === 'params' && (
              <KeyValueEditor
                rows={paramsRows}
                onChange={handleParamsChange}
                keyPlaceholder="param"
                valuePlaceholder="value"
                emptyMessage="No query parameters. Add a row or append ?key=value to the URL."
              />
            )}

            {requestTab === 'headers' && (
              <KeyValueEditor
                rows={headerRows}
                onChange={setHeaderRows}
                keyPlaceholder="Header-Name"
                valuePlaceholder="Header value"
                emptyMessage="No custom headers."
              />
            )}

            {requestTab === 'body' && (
              <div className="flex h-full flex-col gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {(
                    [
                      ['none', 'None'],
                      ['json', 'JSON'],
                      ['text', 'Text'],
                      ['form', 'Form URL-Encoded'],
                    ] as const
                  ).map(([modeId, label]) => (
                    <button
                      key={modeId}
                      type="button"
                      onClick={() => setBodyMode(modeId)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                        bodyMode === modeId
                          ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {(method === 'GET' || method === 'HEAD') && bodyMode !== 'none' && (
                  <p className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
                    {method} requests do not send a request body. Switch to POST, PUT, PATCH, or DELETE to include this body.
                  </p>
                )}

                {bodyMode === 'none' && (
                  <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    This request does not have a body.
                  </div>
                )}

                {bodyMode === 'json' && (
                  <div className="min-h-[220px] flex-1 overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800">
                    <CodeMirror
                      value={bodyText}
                      onChange={setBodyText}
                      extensions={cmExtensions}
                      theme={theme === 'dark' ? oneDark : 'light'}
                      height="260px"
                      basicSetup={{ lineNumbers: true, foldGutter: true }}
                    />
                  </div>
                )}

                {bodyMode === 'text' && (
                  <textarea
                    value={bodyText}
                    onChange={(e) => setBodyText(e.target.value)}
                    placeholder="Raw text body..."
                    className="min-h-[220px] w-full flex-1 rounded-lg border border-slate-200 bg-white p-3 font-mono text-xs text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
                  />
                )}

                {bodyMode === 'form' && (
                  <KeyValueEditor
                    rows={formRows}
                    onChange={setFormRows}
                    keyPlaceholder="field"
                    valuePlaceholder="value"
                    emptyMessage="No form fields."
                  />
                )}
              </div>
            )}

            {requestTab === 'auth' && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      ['none', 'No Auth'],
                      ['bearer', 'Bearer Token'],
                      ['basic', 'Basic Auth'],
                      ['apikey', 'API Key Header'],
                    ] as const
                  ).map(([typeId, label]) => (
                    <button
                      key={typeId}
                      type="button"
                      onClick={() => setAuth((prev) => ({ ...prev, type: typeId as AuthType }))}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                        auth.type === typeId
                          ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {auth.type === 'bearer' && (
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                      Token (sent as <code>Authorization: Bearer &lt;token&gt;</code>)
                    </label>
                    <input
                      type="text"
                      value={auth.bearerToken}
                      onChange={(e) => setAuth((prev) => ({ ...prev, bearerToken: e.target.value }))}
                      placeholder="eyJhbGciOi..."
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-900"
                    />
                  </div>
                )}

                {auth.type === 'basic' && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                        Username
                      </label>
                      <input
                        type="text"
                        value={auth.basicUsername}
                        onChange={(e) =>
                          setAuth((prev) => ({ ...prev, basicUsername: e.target.value }))
                        }
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-900"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                        Password
                      </label>
                      <input
                        type="password"
                        value={auth.basicPassword}
                        onChange={(e) =>
                          setAuth((prev) => ({ ...prev, basicPassword: e.target.value }))
                        }
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-900"
                      />
                    </div>
                  </div>
                )}

                {auth.type === 'apikey' && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                        Header Name
                      </label>
                      <input
                        type="text"
                        value={auth.apiKeyName}
                        onChange={(e) =>
                          setAuth((prev) => ({ ...prev, apiKeyName: e.target.value }))
                        }
                        placeholder="X-API-Key"
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-900"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                        API Key Value
                      </label>
                      <input
                        type="text"
                        value={auth.apiKeyValue}
                        onChange={(e) =>
                          setAuth((prev) => ({ ...prev, apiKeyValue: e.target.value }))
                        }
                        placeholder="your-api-key"
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-900"
                      />
                    </div>
                  </div>
                )}

                {auth.type === 'none' && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No authentication header will be added automatically.
                  </p>
                )}
              </div>
            )}
          </div>
          </div>
        }
        right={
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-white lg:border-l lg:border-slate-200 dark:bg-slate-900 dark:lg:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-3 pt-2 dark:border-slate-800">
            <div className="flex items-center gap-1">
              {(
                [
                  ['body', 'Body'],
                  ['headers', `Headers${response ? ` (${response.headers.length})` : ''}`],
                  ['raw', 'Raw'],
                ] as const
              ).map(([tabId, label]) => (
                <button
                  key={tabId}
                  type="button"
                  onClick={() => setResponseTab(tabId)}
                  className={`border-b-2 px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                    responseTab === tabId
                      ? 'border-emerald-500 text-emerald-600 dark:text-emerald-400'
                      : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {response && (
              <div className="flex items-center gap-2 pb-1.5 text-xs">
                <span
                  className={`rounded border px-2 py-0.5 font-mono font-semibold ${statusBadgeClass(response.status)}`}
                >
                  {response.status} {response.statusText}
                </span>
                <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                  <Clock
                    className={`h-3 w-3 ${
                      hasSelfHostedProxy && response.via === 'self-hosted'
                        ? 'text-emerald-500'
                        : hasSelfHostedProxy && response.via === 'worker-fallback'
                          ? 'text-amber-500'
                          : ''
                    }`}
                  />
                  {response.elapsedMs} ms
                </span>
                <span className="text-slate-500 dark:text-slate-400">
                  {formatBytes(response.sizeBytes)}
                </span>
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-3">
            {loading && (
              <div className="flex h-full items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
                <span>Sending {method} request...</span>
              </div>
            )}

            {!loading && error && (
              <div className="flex items-start gap-2.5 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="space-y-1">
                  <p className="font-semibold">Request Error</p>
                  <p>{error}</p>
                </div>
              </div>
            )}

            {!loading && !error && !response && (
              <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-xs text-slate-500 dark:text-slate-400">
                <Send className="h-6 w-6 text-slate-300 dark:text-slate-700" />
                <p>Enter a URL and click Send (or press ⌘/Ctrl + Enter) to inspect the response.</p>
              </div>
            )}

            {!loading && !error && response && (
              <>
                {responseTab === 'body' && (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-end gap-1.5">
                      {formattedResponse.isJson && (
                        <>
                          <button
                            type="button"
                            onClick={handleOpenInJsonViewer}
                            title="Open response in JSON Viewer"
                            className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-700 transition-colors hover:bg-emerald-500/20 cursor-pointer dark:text-emerald-300"
                          >
                            <Braces className="h-3.5 w-3.5" />
                            <span>JSON Viewer</span>
                            <ArrowUpRight className="h-3 w-3 opacity-75" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPrettyJson((prev) => !prev)}
                            title={prettyJson ? 'Show raw response body' : 'Pretty-print JSON response'}
                            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                          >
                            <FileCode2 className="h-3.5 w-3.5" />
                            <span>{prettyJson ? 'Pretty' : 'Raw'}</span>
                          </button>
                        </>
                      )}
                      <CopyButton
                        value={displayedBody}
                        label="Copy"
                        title="Copy response body"
                      />
                    </div>

                    {formattedResponse.isJson && prettyJson ? (
                      <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800">
                        <CodeMirror
                          value={formattedResponse.formatted}
                          extensions={cmExtensions}
                          theme={theme === 'dark' ? oneDark : 'light'}
                          editable={false}
                          basicSetup={{ lineNumbers: true, foldGutter: true }}
                        />
                      </div>
                    ) : (
                      <pre className="overflow-x-auto whitespace-pre-wrap break-words rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
                        {response.body || '(Empty body)'}
                      </pre>
                    )}
                  </div>
                )}

                {responseTab === 'headers' && (
                  <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800">
                    <table className="w-full border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-left text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
                          <th className="px-3 py-1.5 font-medium">Header</th>
                          <th className="px-3 py-1.5 font-medium">Value</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                        {response.headers.map(([key, value], idx) => (
                          <tr key={`${key}-${idx}`}>
                            <td className="px-3 py-1.5 font-mono font-medium text-slate-700 dark:text-slate-300">
                              {key}
                            </td>
                            <td className="break-all px-3 py-1.5 font-mono text-slate-600 dark:text-slate-400">
                              {value}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {responseTab === 'raw' && (
                  <pre className="overflow-x-auto whitespace-pre-wrap break-words rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
                    {rawResponseText}
                  </pre>
                )}
              </>
            )}
          </div>
          </div>
        }
      />

      {shareModalOpen && (
        <Suspense fallback={null}>
          <ApiShareModal
            open={shareModalOpen}
            onClose={() => setShareModalOpen(false)}
            request={{
              method,
              url,
              paramsRows,
              headerRows,
              bodyMode,
              bodyText,
              formRows,
              auth,
            }}
          />
        </Suspense>
      )}
    </div>
  );
}

export default ApiTesterTool;
