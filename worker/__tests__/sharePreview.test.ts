import { describe, expect, it } from 'vitest';
import { handleRequest, type Env, type SharedRecord } from '../index';
import {
  buildSharePreviewMeta,
  injectShareMetaIntoHtml,
  matchSharePageRoute,
} from '../sharePreview';

const SAMPLE_HTML = `<!doctype html>
<html lang="en">
  <head>
    <title>DevKit — Free Online Developer Toolkit</title>
    <meta name="description" content="Default description" />
    <meta name="robots" content="index, follow" />
    <link rel="canonical" href="https://prodevkit.app/" />
    <meta property="og:url" content="https://prodevkit.app/" />
    <meta property="og:title" content="DevKit" />
    <meta property="og:description" content="Default OG" />
    <meta name="twitter:title" content="DevKit" />
    <meta name="twitter:description" content="Default Twitter" />
  </head>
  <body><div id="root"></div></body>
</html>`;

function createPreviewEnv(records: Record<string, SharedRecord> = {}): Env {
  const store = new Map<string, string>(
    Object.entries(records).map(([k, v]) => [k, JSON.stringify(v)]),
  );
  return {
    SHARED_JSON: {
      get: async (key: string) => store.get(key) ?? null,
      put: async () => {},
    } as unknown as KVNamespace,
    ASSETS: {
      fetch: async () =>
        new Response(SAMPLE_HTML, {
          status: 200,
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        }),
    } as unknown as Fetcher,
  };
}

describe('sharePreview helpers', () => {
  it('matches valid /s/, /m/, and /r/ shortlink routes only', () => {
    expect(matchSharePageRoute('/s/AbC1234')).toEqual({ prefix: 's', id: 'AbC1234' });
    expect(matchSharePageRoute('/m/XyZ98765')).toEqual({ prefix: 'm', id: 'XyZ98765' });
    expect(matchSharePageRoute('/r/Req1234')).toEqual({ prefix: 'r', id: 'Req1234' });
    expect(matchSharePageRoute('/tools/json-view')).toBeNull();
    expect(matchSharePageRoute('/s/short')).toBeNull();
    expect(matchSharePageRoute('/s/bad_id!')).toBeNull();
  });

  it('escapes HTML special characters in user titles and never leaks raw payload', () => {
    const record: SharedRecord = {
      version: 1,
      type: 'single',
      left: {
        title: '<script>"Evil" & Co</script>',
        text: '{"secret":"super-sensitive-api-key-12345"}',
      },
      createdAt: '2026-12-25T00:00:00.000Z',
      expiresAt: '2027-01-01T00:00:00.000Z',
    };

    const meta = buildSharePreviewMeta(record, 's', 'https://prodevkit.app', '/s/AbC1234');
    const html = injectShareMetaIntoHtml(SAMPLE_HTML, meta);

    expect(html).not.toContain('<script>"Evil"');
    expect(html).not.toContain('super-sensitive-api-key-12345');
    expect(html).toContain('&lt;script&gt;"Evil" &amp; Co&lt;/script&gt; — Shared JSON | DevKit');
    expect(html).toContain('content="noindex, nofollow"');
    expect(html).toContain('content="https://prodevkit.app/s/AbC1234"');
    expect(html).toContain('href="https://prodevkit.app/tools/json-view"');
  });
});

describe('Worker dynamic OG preview for /s/, /m/, /r/', () => {
  it('injects dynamic compare title and safe description for /s/:id', async () => {
    const env = createPreviewEnv({
      Diff123: {
        version: 1,
        type: 'compare',
        left: { title: 'Staging', text: '{"env":"staging"}' },
        right: { title: 'Prod', text: '{"env":"prod"}' },
        createdAt: '2026-12-25T00:00:00.000Z',
        expiresAt: '2027-01-01T00:00:00.000Z',
      },
    });

    const res = await handleRequest(new Request('https://prodevkit.app/s/Diff123'), env);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('<title>Staging vs Prod — Shared JSON Diff | DevKit</title>');
    expect(html).toContain('Compare two shared JSON documents side-by-side on DevKit.');
    expect(html).toContain('Expires Jan 1, 2027.');
    expect(html).not.toContain('"env":"staging"');
  });

  it('injects dynamic title for /m/:id markdown share and /r/:id api share', async () => {
    const env = createPreviewEnv({
      Md12345: {
        version: 1,
        tool: 'markdown-preview',
        type: 'single',
        left: { title: 'Release Notes', text: '# v2.0\nPrivate note body' },
        createdAt: '2026-12-25T00:00:00.000Z',
        expiresAt: null,
      },
      Req1234: {
        version: 1,
        tool: 'api-tester',
        type: 'single',
        left: { title: 'GET /v1/users', text: '{"method":"GET","url":"https://api.example.com"}' },
        createdAt: '2026-12-25T00:00:00.000Z',
        expiresAt: null,
      },
    });

    const mdRes = await handleRequest(new Request('https://prodevkit.app/m/Md12345'), env);
    const mdHtml = await mdRes.text();
    expect(mdHtml).toContain('<title>Release Notes — Shared Markdown | DevKit</title>');
    expect(mdHtml).not.toContain('Private note body');

    const apiRes = await handleRequest(new Request('https://prodevkit.app/r/Req1234'), env);
    const apiHtml = await apiRes.text();
    expect(apiHtml).toContain('<title>GET /v1/users — Shared API Request | DevKit</title>');
    expect(apiHtml).not.toContain('https://api.example.com');
  });

  it('renders graceful not-found noindex metadata for missing/expired share IDs', async () => {
    const env = createPreviewEnv();
    const res = await handleRequest(new Request('https://prodevkit.app/s/Missing1'), env);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('<title>Shared Link Not Found — DevKit</title>');
    expect(html).toContain('content="noindex, nofollow"');
  });
});
