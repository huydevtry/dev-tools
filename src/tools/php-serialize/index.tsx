import { useMemo } from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  Download,
  Package,
  Trash2,
} from 'lucide-react';
import { CopyButton } from '../../components/ui/CopyButton';
import { ToolHeader } from '../../components/ui/ToolHeader';
import { useLocalStorage } from '../../core/hooks/useLocalStorage';
import type { ToolComponentProps } from '../../core/types/tool';
import {
  detectInputFormat,
  serializeFromJson,
  unserializeToJson,
} from './utils/phpSerialize';
import { PHP_SERIALIZE_SAMPLES } from './utils/samples';

type ConversionMode = 'unserialize' | 'serialize';

const textEncoder = new TextEncoder();

function downloadTextFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function PhpSerializeTool(_props: ToolComponentProps) {
  const [mode, setMode] = useLocalStorage<ConversionMode>(
    'php-serialize:mode',
    'unserialize',
  );
  const [input, setInput] = useLocalStorage<string>(
    'php-serialize:input',
    '',
  );
  const [indent, setIndent] = useLocalStorage<number>('php-serialize:indent', 2);
  const [preservePhpObjects, setPreservePhpObjects] = useLocalStorage<boolean>(
    'php-serialize:preserve-objects',
    true,
  );

  const { output, error } = useMemo(() => {
    if (!input.trim()) {
      return { output: '', error: null };
    }
    try {
      const converted =
        mode === 'unserialize'
          ? unserializeToJson(input, { indent, preservePhpObjects })
          : serializeFromJson(input, { restorePhpObjects: preservePhpObjects });
      return { output: converted, error: null };
    } catch (err) {
      return {
        output: '',
        error: err instanceof Error ? err.message : 'Unable to convert input.',
      };
    }
  }, [input, mode, indent, preservePhpObjects]);

  const inputBytes = useMemo(() => textEncoder.encode(input).length, [input]);
  const outputBytes = useMemo(() => textEncoder.encode(output).length, [output]);
  const detectedFormat = useMemo(() => detectInputFormat(input), [input]);

  const handleSwap = () => {
    const nextMode: ConversionMode = mode === 'unserialize' ? 'serialize' : 'unserialize';
    if (output) {
      setInput(output);
    }
    setMode(nextMode);
  };

  const handleLoadSample = (phpSample: string) => {
    setMode('unserialize');
    setInput(phpSample);
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <ToolHeader
        icon={Package}
        title="PHP Serialize / Unserialize"
        description="Convert between PHP serialize() strings and JSON 100% locally with UTF-8 byte accuracy."
        actions={
          <div className="flex items-center gap-2">
            <CopyButton value={output} label="Copy Output" />
            <button
              type="button"
              disabled={!output}
              onClick={() =>
                downloadTextFile(
                  output,
                  mode === 'unserialize' ? 'unserialized.json' : 'serialized.txt',
                  mode === 'unserialize' ? 'application/json' : 'text/plain',
                )
              }
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download</span>
            </button>
            <button
              type="button"
              disabled={!input}
              onClick={() => setInput('')}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear</span>
            </button>
          </div>
        }
      />

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-2 dark:border-slate-800 dark:bg-slate-900/60">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setMode('unserialize')}
              className={`rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                mode === 'unserialize'
                  ? 'bg-emerald-500 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              Unserialize (PHP → JSON)
            </button>
            <button
              type="button"
              onClick={() => setMode('serialize')}
              className={`rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                mode === 'serialize'
                  ? 'bg-emerald-500 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              Serialize (JSON → PHP)
            </button>
          </div>

          <button
            type="button"
            onClick={handleSwap}
            title="Swap output to input and flip conversion direction"
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            <span>Swap</span>
          </button>

          {mode === 'unserialize' && (
            <select
              aria-label="JSON Indentation"
              value={indent}
              onChange={(e) => setIndent(Number(e.target.value))}
              className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value={2}>2 spaces</option>
              <option value={4}>4 spaces</option>
              <option value={0}>Minified</option>
            </select>
          )}

          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={preservePhpObjects}
              onChange={(e) => setPreservePhpObjects(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            <span>Preserve __php_class</span>
          </label>
        </div>

        {/* Sample presets */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-slate-500 dark:text-slate-400">Samples:</span>
          {PHP_SERIALIZE_SAMPLES.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => handleLoadSample(sample.php)}
              className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-xs text-slate-600 transition-colors hover:border-emerald-500/50 hover:text-emerald-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:text-emerald-400 cursor-pointer"
            >
              {sample.label}
            </button>
          ))}
        </div>
      </div>

      {/* Format mismatch hint */}
      {((mode === 'unserialize' && detectedFormat === 'json') ||
        (mode === 'serialize' && detectedFormat === 'php')) && (
        <div className="flex items-center justify-between gap-2 border-b border-amber-200 bg-amber-50 px-4 py-1.5 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300">
          <span>
            Input looks like{' '}
            <strong>{detectedFormat === 'json' ? 'JSON' : 'PHP serialized data'}</strong>.
          </span>
          <button
            type="button"
            onClick={() =>
              setMode(detectedFormat === 'json' ? 'serialize' : 'unserialize')
            }
            className="font-medium underline hover:no-underline cursor-pointer"
          >
            Switch to {detectedFormat === 'json' ? 'Serialize (JSON → PHP)' : 'Unserialize (PHP → JSON)'}
          </button>
        </div>
      )}

      {/* Dual-Pane Workspace */}
      <div className="grid flex-1 grid-cols-1 gap-4 overflow-hidden p-4 lg:grid-cols-2">
        {/* Input Pane */}
        <div className="flex min-h-0 flex-col overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-900/80">
            <span className="font-medium text-slate-700 dark:text-slate-200">
              {mode === 'unserialize' ? 'PHP Serialized Input' : 'JSON Input'}
            </span>
            <span className="text-slate-500 dark:text-slate-400">
              {input.length.toLocaleString()} chars · {inputBytes.toLocaleString()} bytes
            </span>
          </div>
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            spellCheck={false}
            placeholder={
              mode === 'unserialize'
                ? 'Paste PHP serialize() string here, e.g. a:2:{s:4:"name";s:4:"John";s:3:"age";i:30;}'
                : 'Paste JSON here, e.g. {"name":"John","age":30}'
            }
            className="flex-1 resize-none bg-transparent p-3 font-mono text-xs leading-relaxed text-slate-900 outline-none placeholder:text-slate-400 dark:text-slate-100 dark:placeholder:text-slate-500"
          />
        </div>

        {/* Output Pane */}
        <div className="flex min-h-0 flex-col overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-900/80">
            <span className="font-medium text-slate-700 dark:text-slate-200">
              {mode === 'unserialize' ? 'JSON Output' : 'PHP Serialized Output'}
            </span>
            <span className="text-slate-500 dark:text-slate-400">
              {output.length.toLocaleString()} chars · {outputBytes.toLocaleString()} bytes
            </span>
          </div>

          {error ? (
            <div className="m-3 flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="min-w-0">
                <p className="font-semibold">
                  {mode === 'unserialize' ? 'Unserialize Error' : 'Serialize Error'}
                </p>
                <p className="mt-0.5 break-words font-mono">{error}</p>
              </div>
            </div>
          ) : (
            <textarea
              readOnly
              value={output}
              spellCheck={false}
              placeholder="Converted output will appear here..."
              className="flex-1 resize-none bg-transparent p-3 font-mono text-xs leading-relaxed text-slate-900 outline-none placeholder:text-slate-400 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          )}
        </div>
      </div>
    </div>
  );
}

export default PhpSerializeTool;
