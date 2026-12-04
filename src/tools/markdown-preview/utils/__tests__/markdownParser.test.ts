import { describe, expect, it } from 'vitest';
import {
  computeMarkdownStats,
  extractHeadings,
  renderMarkdownToHtml,
  wrapStandaloneHtml,
} from '../markdownParser';

describe('markdownParser', () => {
  it('renders GitHub Flavored Markdown elements', () => {
    const md = `# Title

**Bold** and *Italic* and ~~Strike~~

| Key | Value |
| --- | --- |
| a | 1 |

- [x] Done
- [ ] Todo

\`\`\`ts
const x = 1;
\`\`\`
`;

    const html = renderMarkdownToHtml(md);
    expect(html).toContain('<h1>Title</h1>');
    expect(html).toContain('<strong>Bold</strong>');
    expect(html).toContain('<em>Italic</em>');
    expect(html).toContain('<del>Strike</del>');
    expect(html).toContain('<table>');
    expect(html).toContain('type="checkbox"');
    expect(html).toContain('<pre><code class="language-ts">');
  });

  it('returns empty string for blank input', () => {
    expect(renderMarkdownToHtml('   \n  ')).toBe('');
  });

  it('sanitizes unsafe script tags and inline event handlers', () => {
    const md = `Hello <script>alert(1)</script><img src="x" onerror="alert(2)" /> [bad](javascript:alert(3))`;
    const html = renderMarkdownToHtml(md);
    expect(html).not.toContain('<script');
    expect(html).not.toContain('onerror=');
    expect(html).not.toContain('javascript:');
  });

  it('computes words, chars, lines, and reading time accurately', () => {
    expect(computeMarkdownStats('')).toEqual({
      words: 0,
      chars: 0,
      lines: 0,
      bytes: 0,
      readingTimeMinutes: 0,
    });

    const stats = computeMarkdownStats('Xin chào 🚀\nDevTools Markdown');
    expect(stats.words).toBe(5);
    expect(stats.chars).toBe(28);
    expect(stats.lines).toBe(2);
    expect(stats.bytes).toBe(32);
    expect(stats.readingTimeMinutes).toBe(1);
  });

  it('extracts headings outside fenced code blocks', () => {
    const md = `# Intro
\`\`\`bash
# Not a heading
\`\`\`
## Setup Guide
### Sub-section
`;
    expect(extractHeadings(md)).toEqual([
      { level: 1, text: 'Intro', slug: 'intro' },
      { level: 2, text: 'Setup Guide', slug: 'setup-guide' },
      { level: 3, text: 'Sub-section', slug: 'sub-section' },
    ]);
  });

  it('wraps standalone HTML with escaped title', () => {
    const doc = wrapStandaloneHtml('My <Doc>', '<p>Body</p>');
    expect(doc).toContain('<title>My &lt;Doc&gt;</title>');
    expect(doc).toContain('<p>Body</p>');
  });
});
