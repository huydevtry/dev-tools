import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import {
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

function seoPrerenderPlugin(): Plugin {
  return {
    name: 'devtools-seo-prerender',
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

      for (const entry of Object.values(TOOL_SEO_ENTRIES)) {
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
        const noscriptBlock = `<noscript>
      <main style="max-width:720px;margin:48px auto;padding:0 16px;font-family:system-ui,sans-serif">
        <h1>${escapeHtmlText(entry.name)}</h1>
        <p>${escapeHtmlText(meta.description)}</p>
        <ul>${entry.features.map((f) => `<li>${escapeHtmlText(f)}</li>`).join('')}</ul>
        <p><a href="/">Back to all DevTools utilities</a></p>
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

export default defineConfig({
  plugins: [react(), tailwindcss(), devApiProxyPlugin(), seoPrerenderPlugin()],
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
});
