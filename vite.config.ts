import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import {
  SITE_NAME,
  SITE_URL,
  TOOL_SEO_ENTRIES,
  getSeoMetaForTool,
} from './src/core/seo/metadata';
import { handleProxyRequest } from './worker/proxy';

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeHtmlText(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function analyticsAndVerificationPlugin(mode: string): Plugin {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const gscCode = (env.VITE_GSC_VERIFICATION ?? process.env.VITE_GSC_VERIFICATION ?? '').trim();
  const cfToken = (env.VITE_CF_ANALYTICS_TOKEN ?? process.env.VITE_CF_ANALYTICS_TOKEN ?? '').trim();

  return {
    name: 'devkit-analytics-and-verification',
    transformIndexHtml(html) {
      const gscTag = gscCode
        ? `<meta name="google-site-verification" content="${escapeHtmlAttr(gscCode)}" />`
        : '';
      const cfTag = cfToken
        ? `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='${escapeHtmlAttr(JSON.stringify({ token: cfToken }))}'></script>`
        : '';

      return html
        .replace('<!--GSC_VERIFICATION-->', gscTag)
        .replace('<!--CF_WEB_ANALYTICS-->', cfTag);
    },
  };
}

function seoPrerenderPlugin(): Plugin {
  return {
    name: 'devkit-seo-prerender',
    apply: 'build',
    closeBundle() {
      const distDir = path.resolve(process.cwd(), 'dist');
      const templatePath = path.join(distDir, 'index.html');
      if (!fs.existsSync(templatePath)) return;

      const templateHtml = fs.readFileSync(templatePath, 'utf-8');
      const toolsDir = path.join(distDir, 'tools');
      fs.mkdirSync(toolsDir, { recursive: true });

      const today = new Date().toISOString().slice(0, 10);
      const sitemapUrls: string[] = [
        `  <url>\n    <loc>${SITE_URL}/</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>1.0</priority>\n  </url>`,
      ];

      const allEntries = Object.values(TOOL_SEO_ENTRIES);

      for (const entry of allEntries) {
        const meta = getSeoMetaForTool(entry.id);
        if (!meta) continue;

        let html = templateHtml;
        html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtmlText(meta.title)}</title>`);
        html = html.replace(
          /<meta\s+name="description"[\s\S]*?\/>/,
          `<meta name="description" content="${escapeHtmlAttr(meta.description)}" />`,
        );
        html = html.replace(
          /<meta\s+name="keywords"[\s\S]*?\/>/,
          `<meta name="keywords" content="${escapeHtmlAttr(meta.keywords.join(', '))}" />`,
        );
        html = html.replace(
          /<link\s+rel="canonical"[^>]*\/>/,
          `<link rel="canonical" href="${escapeHtmlAttr(meta.canonicalUrl)}" />`,
        );
        html = html.replace(
          /<meta\s+property="og:url"[^>]*\/>/,
          `<meta property="og:url" content="${escapeHtmlAttr(meta.canonicalUrl)}" />`,
        );
        html = html.replace(
          /<meta\s+property="og:title"[\s\S]*?\/>/,
          `<meta property="og:title" content="${escapeHtmlAttr(meta.title)}" />`,
        );
        html = html.replace(
          /<meta\s+property="og:description"[\s\S]*?\/>/,
          `<meta property="og:description" content="${escapeHtmlAttr(meta.description)}" />`,
        );
        html = html.replace(
          /<meta\s+name="twitter:title"[\s\S]*?\/>/,
          `<meta name="twitter:title" content="${escapeHtmlAttr(meta.title)}" />`,
        );
        html = html.replace(
          /<meta\s+name="twitter:description"[\s\S]*?\/>/,
          `<meta name="twitter:description" content="${escapeHtmlAttr(meta.description)}" />`,
        );
        html = html.replace(
          /<script\s+type="application\/ld\+json">[\s\S]*?<\/script>/,
          `<script type="application/ld+json">${JSON.stringify(meta.jsonLd)}</script>`,
        );

        const relatedTools = allEntries.filter((other) => other.id !== entry.id).slice(0, 4);
        const noscriptBlock = `<noscript>
      <main style="max-width:760px;margin:48px auto;padding:0 16px;font-family:system-ui,sans-serif;line-height:1.6">
        <h1>${escapeHtmlText(entry.name)}</h1>
        <p>${escapeHtmlText(entry.summary)}</p>
        <p><strong>Privacy:</strong> ${escapeHtmlText(entry.privacyNote)}</p>
        <h2>Key Features</h2>
        <ul>${entry.features.map((f) => `<li>${escapeHtmlText(f)}</li>`).join('')}</ul>
        <h2>Common Use Cases</h2>
        <ul>${entry.useCases.map((u) => `<li>${escapeHtmlText(u)}</li>`).join('')}</ul>
        <h2>Frequently Asked Questions</h2>
        <dl>${entry.faqs.map((faq) => `<dt><strong>${escapeHtmlText(faq.question)}</strong></dt><dd>${escapeHtmlText(faq.answer)}</dd>`).join('')}</dl>
        <nav aria-label="Related tools">
          <p><a href="/">All ${escapeHtmlText(SITE_NAME)} utilities</a> · ${relatedTools.map((t) => `<a href="/tools/${t.id}">${escapeHtmlText(t.name)}</a>`).join(' · ')}</p>
        </nav>
      </main>
    </noscript>`;
        html = html.replace(/<noscript>[\s\S]*?<\/noscript>/, noscriptBlock);

        fs.writeFileSync(path.join(toolsDir, `${entry.id}.html`), html, 'utf-8');
        sitemapUrls.push(
          `  <url>\n    <loc>${meta.canonicalUrl}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.9</priority>\n  </url>`,
        );
      }

      const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapUrls.join('\n')}\n</urlset>\n`;
      fs.writeFileSync(path.join(distDir, 'sitemap.xml'), sitemapXml, 'utf-8');
    },
  };
}

function collectPrecacheFiles(rootDir: string, currentDir = rootDir): string[] {
  const results: string[] = [];
  const entries = fs.readdirSync(currentDir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'brand') continue;
      results.push(...collectPrecacheFiles(rootDir, fullPath));
    } else if (entry.isFile()) {
      const rel = `/${path.relative(rootDir, fullPath).replace(/\\/g, '/')}`;
      if (rel === '/sw.js' || rel === '/sitemap.xml' || rel === '/robots.txt') continue;
      if (/\.(html|js|css|wasm|png|svg|webmanifest)$/.test(rel)) {
        results.push(rel);
      }
    }
  }
  return results.sort();
}

function pwaServiceWorkerPlugin(): Plugin {
  return {
    name: 'devkit-pwa-sw',
    apply: 'build',
    closeBundle() {
      const distDir = path.resolve(process.cwd(), 'dist');
      if (!fs.existsSync(distDir)) return;

      const files = collectPrecacheFiles(distDir);
      const precacheUrls = Array.from(new Set(['/', ...files]));
      const hash = crypto
        .createHash('sha256')
        .update(precacheUrls.join('\n'))
        .digest('hex')
        .slice(0, 12);
      const cacheName = `devkit-${hash}`;

      const swSource = `/* Auto-generated by devkit-pwa-sw */
const CACHE_NAME = ${JSON.stringify(cacheName)};
const PRECACHE_URLS = ${JSON.stringify(precacheUrls, null, 2)};

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('devkit-') && key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/s/') ||
    url.pathname.startsWith('/m/') ||
    url.pathname.startsWith('/r/')
  ) {
    return;
  }

  // Navigation requests: network-first with offline fallback to prerendered tool or index.html
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) return cached;
          const toolHtml = await caches.match(url.pathname + '.html');
          if (toolHtml) return toolHtml;
          const fallback = await caches.match('/index.html');
          return fallback || new Response('Offline', { status: 503 });
        }),
    );
    return;
  }

  // Hashed build assets: cache-first
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            if (response.ok) {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return response;
          }),
      ),
    );
    return;
  }

  // Other same-origin static files: stale-while-revalidate
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);
      return cached || networkFetch;
    }),
  );
});
`;

      fs.writeFileSync(path.join(distDir, 'sw.js'), swSource, 'utf-8');
    },
  };
}

function devApiProxyPlugin(): Plugin {
  return {
    name: 'dev-api-proxy',
    configureServer(server) {
      server.middlewares.use('/api/proxy', async (req, res, next) => {
        if (req.method !== 'POST') {
          next();
          return;
        }

        try {
          const chunks: Buffer[] = [];
          for await (const chunk of req) {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
          }
          const body = Buffer.concat(chunks).toString('utf-8');
          const webReq = new Request('http://localhost/api/proxy', {
            method: 'POST',
            headers: { 'Content-Type': req.headers['content-type'] ?? 'application/json' },
            body,
          });
          const webRes = await handleProxyRequest(webReq);
          res.statusCode = webRes.status;
          webRes.headers.forEach((value, key) => {
            res.setHeader(key, value);
          });
          res.end(await webRes.text());
        } catch (err) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(
            JSON.stringify({
              error: err instanceof Error ? err.message : 'Dev proxy middleware failed.',
            }),
          );
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    tailwindcss(),
    analyticsAndVerificationPlugin(mode),
    devApiProxyPlugin(),
    seoPrerenderPlugin(),
    pwaServiceWorkerPlugin(),
  ],
  build: {
    outDir: 'dist',
    rollupOptions: {
      output: {
        manualChunks: {
          codemirror: [
            '@uiw/react-codemirror',
            '@codemirror/lang-json',
            '@codemirror/lang-markdown',
            '@codemirror/lint',
            '@codemirror/theme-one-dark',
            '@codemirror/view',
          ],
          jsonpath: ['jsonpath-plus'],
        },
      },
    },
  },
}));
