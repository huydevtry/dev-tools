import type { SharedRecord } from './index';

export type ShareRoutePrefix = 's' | 'm' | 'r';

export interface MatchedShareRoute {
  prefix: ShareRoutePrefix;
  id: string;
}

export interface SharePreviewMeta {
  title: string;
  description: string;
  canonicalUrl: string;
  shareUrl: string;
  robots: string;
}

const SITE_NAME = 'DevKit';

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

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

function formatExpiryDate(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function matchSharePageRoute(pathname: string): MatchedShareRoute | null {
  const match = pathname.match(/^\/(s|m|r)\/([A-Za-z0-9]{6,12})$/);
  if (!match) return null;
  return {
    prefix: match[1] as ShareRoutePrefix,
    id: match[2],
  };
}

export function buildSharePreviewMeta(
  record: SharedRecord | null,
  prefix: ShareRoutePrefix,
  origin: string,
  pathname: string,
): SharePreviewMeta {
  const shareUrl = `${origin}${pathname}`;
  const canonicalToolPath =
    prefix === 'm'
      ? '/tools/markdown-preview'
      : prefix === 'r'
        ? '/tools/api-tester'
        : '/tools/json-view';
  const canonicalUrl = `${origin}${canonicalToolPath}`;

  if (!record) {
    return {
      title: `Shared Link Not Found — ${SITE_NAME}`,
      description: `This shared link may have expired or does not exist on ${SITE_NAME}.`,
      canonicalUrl,
      shareUrl,
      robots: 'noindex, nofollow',
    };
  }

  const expiry = formatExpiryDate(record.expiresAt);
  const expirySuffix = expiry ? ` Expires ${expiry}.` : '';
  const leftTitle = record.left.title.trim();

  if (prefix === 'm' || record.tool === 'markdown-preview') {
    const size = formatByteSize(new TextEncoder().encode(record.left.text).length);
    const title =
      leftTitle && leftTitle !== 'Shared Markdown'
        ? `${leftTitle} — Shared Markdown | ${SITE_NAME}`
        : `Shared Markdown Document | ${SITE_NAME}`;
    return {
      title,
      description: `Read this shared GitHub Flavored Markdown document (${size}) on ${SITE_NAME}.${expirySuffix}`,
      canonicalUrl,
      shareUrl,
      robots: 'noindex, nofollow',
    };
  }

  if (prefix === 'r' || record.tool === 'api-tester') {
    const title =
      leftTitle && leftTitle !== 'Shared Request'
        ? `${leftTitle} — Shared API Request | ${SITE_NAME}`
        : `Shared HTTP API Request | ${SITE_NAME}`;
    return {
      title,
      description: `Inspect and replay this shared HTTP request in ${SITE_NAME} API Tester.${expirySuffix}`,
      canonicalUrl,
      shareUrl,
      robots: 'noindex, nofollow',
    };
  }

  // JSON View (/s/:id)
  if (record.type === 'compare' && record.right) {
    const rightTitle = record.right.title.trim();
    const pairLabel =
      leftTitle && rightTitle && (leftTitle !== 'Shared JSON' || rightTitle !== 'Shared JSON')
        ? `${leftTitle} vs ${rightTitle}`
        : 'JSON Diff Compare';
    return {
      title: `${pairLabel} — Shared JSON Diff | ${SITE_NAME}`,
      description: `Compare two shared JSON documents side-by-side on ${SITE_NAME}.${expirySuffix}`,
      canonicalUrl,
      shareUrl,
      robots: 'noindex, nofollow',
    };
  }

  const size = formatByteSize(new TextEncoder().encode(record.left.text).length);
  const title =
    leftTitle && leftTitle !== 'Shared JSON'
      ? `${leftTitle} — Shared JSON | ${SITE_NAME}`
      : `Shared JSON Document | ${SITE_NAME}`;
  return {
    title,
    description: `View and inspect this shared JSON document (${size}) on ${SITE_NAME}.${expirySuffix}`,
    canonicalUrl,
    shareUrl,
    robots: 'noindex, nofollow',
  };
}

export function injectShareMetaIntoHtml(html: string, meta: SharePreviewMeta): string {
  let out = html;
  out = out.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtmlText(meta.title)}</title>`);
  out = out.replace(
    /<meta\s+name="description"[\s\S]*?\/>/,
    `<meta name="description" content="${escapeHtmlAttr(meta.description)}" />`,
  );
  out = out.replace(
    /<meta\s+name="robots"[^>]*\/>/,
    `<meta name="robots" content="${escapeHtmlAttr(meta.robots)}" />`,
  );
  out = out.replace(
    /<link\s+rel="canonical"[^>]*\/>/,
    `<link rel="canonical" href="${escapeHtmlAttr(meta.canonicalUrl)}" />`,
  );
  out = out.replace(
    /<meta\s+property="og:url"[^>]*\/>/,
    `<meta property="og:url" content="${escapeHtmlAttr(meta.shareUrl)}" />`,
  );
  out = out.replace(
    /<meta\s+property="og:title"[\s\S]*?\/>/,
    `<meta property="og:title" content="${escapeHtmlAttr(meta.title)}" />`,
  );
  out = out.replace(
    /<meta\s+property="og:description"[\s\S]*?\/>/,
    `<meta property="og:description" content="${escapeHtmlAttr(meta.description)}" />`,
  );
  out = out.replace(
    /<meta\s+name="twitter:title"[\s\S]*?\/>/,
    `<meta name="twitter:title" content="${escapeHtmlAttr(meta.title)}" />`,
  );
  out = out.replace(
    /<meta\s+name="twitter:description"[\s\S]*?\/>/,
    `<meta name="twitter:description" content="${escapeHtmlAttr(meta.description)}" />`,
  );
  return out;
}
