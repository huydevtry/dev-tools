import { describe, expect, it } from 'vitest';
import {
  handleRequest,
  MAX_MARKDOWN_SHARE_BYTES,
  MAX_PAYLOAD_BYTES,
  type Env,
} from '../index';

function createMockEnv(): { env: Env; store: Map<string, { value: string; ttl?: number }> } {
  const store = new Map<string, { value: string; ttl?: number }>();

  const kv = {
    get: async (key: string) => store.get(key)?.value ?? null,
    put: async (key: string, value: string, opts?: { expirationTtl?: number }) => {
      store.set(key, { value, ttl: opts?.expirationTtl });
    },
  } as unknown as KVNamespace;

  const assets = {
    fetch: async () => new Response('<html>SPA</html>', { status: 200 }),
  } as unknown as Fetcher;

  return { env: { SHARED_JSON: kv, ASSETS: assets }, store };
}

describe('Cloudflare Worker share API', () => {
  it('creates and retrieves a single JSON shortlink', async () => {
    const { env, store } = createMockEnv();

    const createReq = new Request('https://prodevkit.app/api/share', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'single',
        left: { title: 'Config', text: '{"ok":true}', mode: 'tree', indent: 2 },
        ttlSeconds: 604800,
      }),
    });

    const createRes = await handleRequest(createReq, env);
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as { id: string; url: string; expiresAt: string | null };
    expect(created.id).toMatch(/^[A-Za-z0-9]{7}$/);
    expect(created.url).toBe(`/s/${created.id}`);
    expect(created.expiresAt).toBeTruthy();
    expect(store.get(created.id)?.ttl).toBe(604800);

    const getReq = new Request(`https://prodevkit.app/api/share/${created.id}`);
    const getRes = await handleRequest(getReq, env);
    expect(getRes.status).toBe(200);
    const loaded = (await getRes.json()) as { type: string; left: { title: string; text: string } };
    expect(loaded.type).toBe('single');
    expect(loaded.left.title).toBe('Config');
    expect(loaded.left.text).toBe('{"ok":true}');
  });

  it('creates a compare shortlink with both panes', async () => {
    const { env } = createMockEnv();

    const createReq = new Request('https://prodevkit.app/api/share', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'compare',
        left: { title: 'Left', text: '{"a":1}' },
        right: { title: 'Right', text: '{"a":2}' },
        ttlSeconds: 2_592_000,
      }),
    });

    const createRes = await handleRequest(createReq, env);
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as { id: string; expiresAt: string | null };
    expect(created.expiresAt).toBeTruthy();

    const getRes = await handleRequest(
      new Request(`https://prodevkit.app/api/share/${created.id}`),
      env,
    );
    expect(getRes.status).toBe(200);
    const loaded = (await getRes.json()) as { type: string; right?: { text: string } };
    expect(loaded.type).toBe('compare');
    expect(loaded.right?.text).toBe('{"a":2}');
  });

  it('creates and retrieves a markdown-preview shortlink at /m/:id', async () => {
    const { env } = createMockEnv();

    const createReq = new Request('https://prodevkit.app/api/share', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tool: 'markdown-preview',
        type: 'single',
        left: { title: 'README.md', text: '# Hello World', mode: 'preview' },
        ttlSeconds: 86400,
      }),
    });

    const createRes = await handleRequest(createReq, env);
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as { id: string; url: string };
    expect(created.url).toBe(`/m/${created.id}`);

    const getRes = await handleRequest(
      new Request(`https://prodevkit.app/api/share/${created.id}`),
      env,
    );
    expect(getRes.status).toBe(200);
    const loaded = (await getRes.json()) as {
      tool?: string;
      left: { title: string; text: string; mode?: string };
    };
    expect(loaded.tool).toBe('markdown-preview');
    expect(loaded.left.title).toBe('README.md');
    expect(loaded.left.text).toBe('# Hello World');
    expect(loaded.left.mode).toBe('preview');
  });

  it('creates and retrieves an api-tester shortlink at /r/:id', async () => {
    const { env } = createMockEnv();
    const requestPayload = JSON.stringify({
      version: 1,
      method: 'GET',
      url: 'https://api.example.com/health',
      paramsRows: [],
      headerRows: [],
      bodyMode: 'none',
      bodyText: '',
      formRows: [],
    });

    const createReq = new Request('https://prodevkit.app/api/share', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tool: 'api-tester',
        type: 'single',
        left: { title: 'GET api.example.com/health', text: requestPayload },
        ttlSeconds: 86400,
      }),
    });

    const createRes = await handleRequest(createReq, env);
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as { id: string; url: string };
    expect(created.url).toBe(`/r/${created.id}`);

    const getRes = await handleRequest(
      new Request(`https://prodevkit.app/api/share/${created.id}`),
      env,
    );
    expect(getRes.status).toBe(200);
    const loaded = (await getRes.json()) as {
      tool?: string;
      left: { title: string; text: string };
    };
    expect(loaded.tool).toBe('api-tester');
    expect(loaded.left.title).toBe('GET api.example.com/health');
    expect(loaded.left.text).toBe(requestPayload);
  });

  it('rejects markdown-preview payloads exceeding 200 KB', async () => {
    const { env } = createMockEnv();
    const hugeMarkdown = 'a'.repeat(MAX_MARKDOWN_SHARE_BYTES + 100);
    const res = await handleRequest(
      new Request('https://prodevkit.app/api/share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tool: 'markdown-preview',
          type: 'single',
          left: { title: 'Big', text: hugeMarkdown, mode: 'preview' },
        }),
      }),
      env,
    );
    expect(res.status).toBe(413);
  });

  it('rejects shares without expiration (ttlSeconds: null) for both JSON and Markdown', async () => {
    const { env } = createMockEnv();
    const jsonRes = await handleRequest(
      new Request('https://prodevkit.app/api/share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'single',
          left: { title: 'Forever', text: '{"ok":true}' },
          ttlSeconds: null,
        }),
      }),
      env,
    );
    expect(jsonRes.status).toBe(400);

    const mdRes = await handleRequest(
      new Request('https://prodevkit.app/api/share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tool: 'markdown-preview',
          type: 'single',
          left: { title: 'Forever', text: '# Hi', mode: 'preview' },
          ttlSeconds: null,
        }),
      }),
      env,
    );
    expect(mdRes.status).toBe(400);
  });

  it('returns 404 for unknown share ID', async () => {
    const { env } = createMockEnv();
    const res = await handleRequest(new Request('https://prodevkit.app/api/share/Missing1'), env);
    expect(res.status).toBe(404);
  });

  it('rejects payloads exceeding 1 MB', async () => {
    const { env } = createMockEnv();
    const huge = 'x'.repeat(MAX_PAYLOAD_BYTES + 100);
    const res = await handleRequest(
      new Request('https://prodevkit.app/api/share', {
        method: 'POST',
        body: JSON.stringify({ type: 'single', left: { title: 'Big', text: huge } }),
      }),
      env,
    );
    expect(res.status).toBe(413);
  });

  it('rejects shares without expiration (ttlSeconds: null) for both JSON and Markdown', async () => {
    const { env } = createMockEnv();
    const jsonRes = await handleRequest(
      new Request('https://prodevkit.app/api/share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'single',
          left: { title: 'Forever', text: '{"ok":true}' },
          ttlSeconds: null,
        }),
      }),
      env,
    );
    expect(jsonRes.status).toBe(400);

    const mdRes = await handleRequest(
      new Request('https://prodevkit.app/api/share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tool: 'markdown-preview',
          type: 'single',
          left: { title: 'Forever', text: '# Hi', mode: 'preview' },
          ttlSeconds: null,
        }),
      }),
      env,
    );
    expect(mdRes.status).toBe(400);
  });

  it('forwards non-API routes to ASSETS', async () => {
    const { env } = createMockEnv();
    const res = await handleRequest(new Request('https://prodevkit.app/s/aB3x9Kp'), env);
    expect(res.status).toBe(200);
    expect(await res.text()).toBe('<html>SPA</html>');
  });
});
