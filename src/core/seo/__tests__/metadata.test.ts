import { describe, expect, it } from 'vitest';
import { TOOLS } from '../../../tools/registry';
import {
  HOME_SEO,
  SITE_NAME,
  SITE_URL,
  TOOL_SEO_ENTRIES,
  getSeoMetaForTool,
} from '../metadata';

describe('SEO metadata completeness', () => {
  it('uses unified DevKit branding', () => {
    expect(SITE_NAME).toBe('DevKit');
    expect(HOME_SEO.title).toContain('DevKit');
  });

  it('provides rich SEO metadata, use cases, and FAQPage schema for every registered tool', () => {
    for (const tool of TOOLS) {
      const entry = TOOL_SEO_ENTRIES[tool.id];
      expect(entry, `Missing TOOL_SEO_ENTRIES for "${tool.id}"`).toBeDefined();
      expect(entry.title).toContain('DevKit');
      expect(entry.summary.length).toBeGreaterThan(40);
      expect(entry.privacyNote.length).toBeGreaterThan(15);
      expect(entry.useCases.length).toBeGreaterThanOrEqual(2);
      expect(entry.faqs.length).toBeGreaterThanOrEqual(3);

      const meta = getSeoMetaForTool(tool.id);
      expect(meta).not.toBeNull();
      expect(meta?.canonicalUrl).toBe(`${SITE_URL}/tools/${tool.id}`);
      expect(meta?.title.length).toBeGreaterThan(15);
      expect(meta?.description.length).toBeGreaterThan(50);
      expect(meta?.keywords.length).toBeGreaterThanOrEqual(4);
      expect(meta?.robots).toContain('index, follow');

      const serialized = JSON.stringify(meta?.jsonLd);
      expect(serialized).toContain('WebApplication');
      expect(serialized).toContain('BreadcrumbList');
      expect(serialized).toContain('FAQPage');
    }
  });

  it('provides valid homepage SEO metadata and search action schema', () => {
    expect(HOME_SEO.canonicalUrl).toBe(`${SITE_URL}/`);
    expect(HOME_SEO.robots).toContain('index, follow');
    const serialized = JSON.stringify(HOME_SEO.jsonLd);
    expect(serialized).toContain('SearchAction');
    expect(serialized).toContain('ItemList');
  });
});
