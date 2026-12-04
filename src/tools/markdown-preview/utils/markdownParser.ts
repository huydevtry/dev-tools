import DOMPurify from 'dompurify';
import { Marked } from 'marked';

export interface MarkdownStats {
  words: number;
  chars: number;
  lines: number;
  bytes: number;
  readingTimeMinutes: number;
}

export interface MarkdownHeading {
  level: number;
  text: string;
  slug: string;
}

const markdownEngine = new Marked({
  gfm: true,
  breaks: false,
});

function fallbackStripUnsafeHtml(html: string): string {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src)\s*=\s*(['"])\s*javascript:[^'"]*\2/gi, '$1=$2#$2');
}

export function sanitizeHtml(html: string): string {
  if (typeof window !== 'undefined' && typeof DOMPurify.sanitize === 'function') {
    return DOMPurify.sanitize(html, {
      USE_PROFILES: { html: true },
      ADD_ATTR: ['target', 'rel'],
    });
  }
  return fallbackStripUnsafeHtml(html);
}

export function renderMarkdownToHtml(markdown: string): string {
  if (!markdown.trim()) return '';
  const rawHtml = markdownEngine.parse(markdown, { async: false });
  return sanitizeHtml(rawHtml);
}

export function computeMarkdownStats(markdown: string): MarkdownStats {
  if (!markdown) {
    return {
      words: 0,
      chars: 0,
      lines: 0,
      bytes: 0,
      readingTimeMinutes: 0,
    };
  }

  const chars = Array.from(markdown).length;
  const lines = markdown.split(/\r\n|\r|\n/).length;
  const bytes = new TextEncoder().encode(markdown).length;
  const trimmed = markdown.trim();
  const words = trimmed ? trimmed.split(/\s+/).length : 0;
  const readingTimeMinutes = words === 0 ? 0 : Math.max(1, Math.ceil(words / 200));

  return {
    words,
    chars,
    lines,
    bytes,
    readingTimeMinutes,
  };
}

export function extractHeadings(markdown: string): MarkdownHeading[] {
  const headings: MarkdownHeading[] = [];
  const lines = markdown.split(/\r\n|\r|\n/);
  let inCodeFence = false;

  for (const line of lines) {
    if (/^\s*(```|~~~)/.test(line)) {
      inCodeFence = !inCodeFence;
      continue;
    }
    if (inCodeFence) continue;

    const match = line.match(/^(#{1,6})\s+(.+?)\s*#*$/);
    if (!match) continue;

    const level = match[1].length;
    const text = match[2].trim();
    const slug = text
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s-]/gu, '')
      .trim()
      .replace(/\s+/g, '-');

    headings.push({ level, text, slug });
  }

  return headings;
}

function escapeHtmlText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function wrapStandaloneHtml(title: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtmlText(title)}</title>
  <style>
    :root { color-scheme: light dark; }
    body {
      max-width: 820px;
      margin: 40px auto;
      padding: 0 20px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      line-height: 1.65;
      color: #1e293b;
      background: #ffffff;
    }
    @media (prefers-color-scheme: dark) {
      body { color: #e2e8f0; background: #0f172a; }
      a { color: #34d399; }
      code, pre { background: #1e293b; }
      blockquote { border-left-color: #334155; color: #94a3b8; }
      th, td { border-color: #334155; }
      th { background: #1e293b; }
    }
    h1, h2, h3, h4 { line-height: 1.25; margin-top: 1.5em; margin-bottom: 0.5em; }
    h1, h2 { border-bottom: 1px solid #e2e8f0; padding-bottom: 0.3em; }
    code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.9em; background: #f1f5f9; padding: 0.15em 0.35em; border-radius: 4px; }
    pre { background: #f1f5f9; padding: 14px 16px; border-radius: 8px; overflow-x: auto; }
    pre code { background: transparent; padding: 0; }
    blockquote { border-left: 4px solid #cbd5e1; margin: 1em 0; padding: 0.25em 1em; color: #475569; }
    table { border-collapse: collapse; width: 100%; margin: 1em 0; }
    th, td { border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; }
    th { background: #f8fafc; font-weight: 600; }
    img { max-width: 100%; height: auto; }
  </style>
</head>
<body>
${bodyHtml}
</body>
</html>
`;
}
