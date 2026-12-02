import { describe, expect, it } from 'vitest';
import { analyzeText, formatBytes } from '../textStats';

describe('analyzeText', () => {
  it('returns all zeros for empty string', () => {
    expect(analyzeText('')).toEqual({
      characters: 0,
      utf16Length: 0,
      charactersNoSpaces: 0,
      words: 0,
      lines: 0,
      paragraphs: 0,
      bytes: 0,
    });
  });

  it('counts whitespace-only strings accurately', () => {
    expect(analyzeText('   \n  ')).toEqual({
      characters: 6,
      utf16Length: 6,
      charactersNoSpaces: 0,
      words: 0,
      lines: 2,
      paragraphs: 0,
      bytes: 6,
    });
  });

  it('counts ASCII text, words, lines, and paragraphs', () => {
    const input = 'Hello world!\nSecond line.\n\nSecond paragraph here.';
    expect(analyzeText(input)).toEqual({
      characters: input.length,
      utf16Length: input.length,
      charactersNoSpaces: 42,
      words: 7,
      lines: 4,
      paragraphs: 2,
      bytes: input.length,
    });
  });

  it('handles CRLF line endings', () => {
    const input = 'line 1\r\nline 2\r\n\r\nline 3';
    const stats = analyzeText(input);
    expect(stats.lines).toBe(4);
    expect(stats.paragraphs).toBe(2);
    expect(stats.words).toBe(6);
  });

  it('counts Unicode Vietnamese characters and multi-codepoint emojis as single graphemes', () => {
    const vietnamese = 'Xin chào Việt Nam';
    const vnStats = analyzeText(vietnamese);
    expect(vnStats.characters).toBe(17);
    expect(vnStats.charactersNoSpaces).toBe(14);
    expect(vnStats.words).toBe(4);
    expect(vnStats.bytes).toBeGreaterThan(17);

    // Family emoji 👨‍👩‍👧‍👦 is 1 grapheme, 11 UTF-16 code units, 25 UTF-8 bytes
    const familyEmoji = '👨‍👩‍👧‍👦';
    const emojiStats = analyzeText(familyEmoji);
    expect(emojiStats.characters).toBe(1);
    expect(emojiStats.utf16Length).toBe(11);
    expect(emojiStats.charactersNoSpaces).toBe(1);
    expect(emojiStats.bytes).toBe(25);
  });
});

describe('formatBytes', () => {
  it('formats bytes, KB, and MB cleanly', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1024)).toBe('1.00 KB');
    expect(formatBytes(1024 * 1024)).toBe('1.00 MB');
  });
});
