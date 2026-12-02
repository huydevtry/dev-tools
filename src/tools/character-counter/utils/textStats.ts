export interface TextStats {
  characters: number;
  utf16Length: number;
  charactersNoSpaces: number;
  words: number;
  lines: number;
  paragraphs: number;
  bytes: number;
}

const graphemeSegmenter =
  typeof Intl !== 'undefined' && 'Segmenter' in Intl
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null;

const textEncoder = new TextEncoder();

function getGraphemes(text: string): string[] {
  if (!text) return [];
  if (graphemeSegmenter) {
    return Array.from(graphemeSegmenter.segment(text), (s) => s.segment);
  }
  return Array.from(text);
}

/**
 * Compute character, word, line, paragraph, and UTF-8 byte statistics for a string.
 */
export function analyzeText(text: string): TextStats {
  if (!text) {
    return {
      characters: 0,
      utf16Length: 0,
      charactersNoSpaces: 0,
      words: 0,
      lines: 0,
      paragraphs: 0,
      bytes: 0,
    };
  }

  const graphemes = getGraphemes(text);
  let charactersNoSpaces = 0;
  for (const ch of graphemes) {
    if (!/\s/.test(ch)) {
      charactersNoSpaces++;
    }
  }

  const trimmed = text.trim();
  const words = trimmed ? trimmed.split(/\s+/).length : 0;
  const lines = text.split(/\r\n|\r|\n/).length;
  const paragraphs = trimmed
    ? trimmed
        .replace(/\r\n|\r/g, '\n')
        .split(/\n\s*\n+/)
        .filter((p) => p.trim().length > 0).length
    : 0;
  const bytes = textEncoder.encode(text).length;

  return {
    characters: graphemes.length,
    utf16Length: text.length,
    charactersNoSpaces,
    words,
    lines,
    paragraphs,
    bytes,
  };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
