import { useEffect } from 'react';
import type { AppRoute } from '../router';
import { HOME_SEO, SITE_NAME, SITE_URL, getSeoMetaForTool } from './metadata';

function upsertMeta(attrName: 'name' | 'property', attrValue: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attrName}="${attrValue}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string) {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function upsertJsonLd(data: Record<string, unknown>) {
  let el = document.head.querySelector<HTMLScriptElement>('script[type="application/ld+json"]');
  if (!el) {
    el = document.createElement('script');
    el.setAttribute('type', 'application/ld+json');
    document.head.appendChild(el);
  }
  el.textContent = JSON.stringify(data);
}

export function useSeoMeta(route: AppRoute, toolExists: boolean) {
  useEffect(() => {
    if (route.view === 'tool' && route.routeParam) {
      // Shared links (/s/:shareId, /m/:shareId, /r/:shareId) should not be indexed
      const isMarkdownShare = route.toolId === 'markdown-preview';
      const isApiShare = route.toolId === 'api-tester';
      document.title = isMarkdownShare
        ? `Shared Markdown — ${SITE_NAME}`
        : isApiShare
          ? `Shared API Request — ${SITE_NAME}`
          : `Shared JSON — ${SITE_NAME}`;
      upsertMeta('name', 'robots', 'noindex, nofollow');
      upsertMeta(
        'name',
        'description',
        isMarkdownShare
          ? `View a shared Markdown document on ${SITE_NAME}.`
          : isApiShare
            ? `View and run a shared HTTP request on ${SITE_NAME}.`
            : `View and compare a shared JSON document on ${SITE_NAME}.`,
      );
      upsertCanonical(
        isMarkdownShare
          ? `${SITE_URL}/tools/markdown-preview`
          : isApiShare
            ? `${SITE_URL}/tools/api-tester`
            : `${SITE_URL}/tools/json-view`,
      );
      return;
    }

    if (route.view === 'tool' && toolExists) {
      const meta = getSeoMetaForTool(route.toolId);
      if (meta) {
        document.title = meta.title;
        upsertMeta('name', 'description', meta.description);
        upsertMeta('name', 'keywords', meta.keywords.join(', '));
        upsertMeta('name', 'robots', meta.robots);
        upsertCanonical(meta.canonicalUrl);
        upsertMeta('property', 'og:url', meta.canonicalUrl);
        upsertMeta('property', 'og:title', meta.title);
        upsertMeta('property', 'og:description', meta.description);
        upsertMeta('name', 'twitter:title', meta.title);
        upsertMeta('name', 'twitter:description', meta.description);
        upsertJsonLd(meta.jsonLd);
        return;
      }
    }

    if (route.view === 'not-found' || (route.view === 'tool' && !toolExists)) {
      document.title = `Not Found — ${SITE_NAME}`;
      upsertMeta('name', 'robots', 'noindex, nofollow');
      return;
    }

    // Dashboard (/)
    document.title = HOME_SEO.title;
    upsertMeta('name', 'description', HOME_SEO.description);
    upsertMeta('name', 'keywords', HOME_SEO.keywords.join(', '));
    upsertMeta('name', 'robots', HOME_SEO.robots);
    upsertCanonical(HOME_SEO.canonicalUrl);
    upsertMeta('property', 'og:url', HOME_SEO.canonicalUrl);
    upsertMeta('property', 'og:title', HOME_SEO.title);
    upsertMeta('property', 'og:description', HOME_SEO.description);
    upsertMeta('name', 'twitter:title', HOME_SEO.title);
    upsertMeta('name', 'twitter:description', HOME_SEO.description);
    upsertJsonLd(HOME_SEO.jsonLd);
  }, [route, toolExists]);
}
