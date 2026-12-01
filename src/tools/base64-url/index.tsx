import { useMemo, useState } from 'react';
import { ArrowLeftRight, Binary, Trash2 } from 'lucide-react';
import { CopyButton } from '../../components/ui/CopyButton';
import { ToolHeader } from '../../components/ui/ToolHeader';
import type { ToolComponentProps } from '../../core/types/tool';

type CodecKind = 'base64' | 'base64url' | 'url';
type Direction = 'encode' | 'decode';

function encodeUtf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function decodeBase64ToUtf8(base64: string): string {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function transformText(
  input: string,
  codec: CodecKind,
  direction: Direction,
): { output: string; error: string | null } {
  if (!input) return { output: '', error: null };

  try {
    if (codec === 'url') {
      return {
        output:
          direction === 'encode' ? encodeURIComponent(input) : decodeURIComponent(input),
        error: null,
      };
    }

    if (codec === 'base64') {
      return {
        output:
          direction === 'encode'
            ? encodeUtf8ToBase64(input)
            : decodeBase64ToUtf8(input.trim()),
        error: null,
      };
    }

    // base64url
    if (direction === 'encode') {
      const b64 = encodeUtf8ToBase64(input);
      return {
        output: b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
        error: null,
      };
    } else {
      let b64 = input.trim().replace(/-/g, '+').replace(/_/g, '/');
      while (b64.length % 4 !== 0) {
        b64 += '=';
      }
      return { output: decodeBase64ToUtf8(b64), error: null };
    }
  } catch (err) {
    return {
      output: '',
      error: err instanceof Error ? err.message : 'Invalid input for decoding.',
    };
  }
}

export function Base64UrlTool(_props: ToolComponentProps) {
  const [codec, setCodec] = useState<CodecKind>('base64');
  const [direction, setDirection] = useState<Direction>('encode');
  const [input, setInput] = useState('Hello, DevTools! 🚀');

  const { output, error } = useMemo(
    () => transformText(input, codec, direction),
    [input, codec, direction],
  );

  const handleSwap = () => {
    if (error || !output) return;
    setInput(output);
    setDirection((prev) => (prev === 'encode' ? 'decode' : 'encode'));
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <ToolHeader
        icon={Binary}
        title="Base64 & URL Encoder / Decoder"
        description="UTF-8 safe Base64, Base64URL, and URL component encoding & decoding."
        actions={
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800">
              {(['base64', 'base64url', 'url'] as CodecKind[]).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setCodec(item)}
                  className={`rounded px-2.5 py-1 text-xs font-medium uppercase cursor-pointer ${
                    codec === item
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>

            <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800">
              {(['encode', 'decode'] as Direction[]).map((dir) => (
                <button
                  key={dir}
                  type="button"
                  onClick={() => setDirection(dir)}
                  className={`rounded px-2.5 py-1 text-xs font-medium capitalize cursor-pointer ${
                    direction === dir
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {dir}
                </button>
              ))}
            </div>
          </div>
        }
      />

      <div className="grid flex-1 grid-cols-1 gap-3 overflow-y-auto p-4 lg:grid-cols-2">
        <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2 dark:border-slate-800">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Input ({direction === 'encode' ? 'Plain text' : 'Encoded'})
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleSwap}
                disabled={Boolean(error) || !output}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                title="Use output as input and flip direction"
              >
                <ArrowLeftRight className="h-3 w-3" />
                <span>Swap</span>
              </button>
              <button
                type="button"
                onClick={() => setInput('')}
                disabled={!input}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Trash2 className="h-3 w-3" />
                <span>Clear</span>
              </button>
            </div>
          </div>
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Paste text to encode or decode..."
            className="min-h-[240px] flex-1 resize-none bg-transparent p-3 font-mono text-xs leading-relaxed text-slate-900 outline-none dark:text-slate-100"
          />
        </div>

        <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2 dark:border-slate-800">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Output ({direction === 'encode' ? 'Encoded' : 'Plain text'})
            </span>
            <CopyButton value={output} disabled={Boolean(error)} />
          </div>
          {error ? (
            <div className="p-4 text-xs text-rose-600 dark:text-rose-400">
              Failed to decode: {error}
            </div>
          ) : (
            <textarea
              readOnly
              value={output}
              placeholder="Result will appear here..."
              className="min-h-[240px] flex-1 resize-none bg-transparent p-3 font-mono text-xs leading-relaxed text-slate-900 outline-none dark:text-slate-100"
            />
          )}
        </div>
      </div>
    </div>
  );
}

export default Base64UrlTool;
