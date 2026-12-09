import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  File as FileIcon,
  FileText,
  Fingerprint,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Upload,
} from 'lucide-react';
import { CopyButton } from '../../components/ui/CopyButton';
import { ResizableSplitPane } from '../../components/ui/ResizableSplitPane';
import { ToolHeader } from '../../components/ui/ToolHeader';
import type { ToolComponentProps } from '../../core/types/tool';
import {
  HASH_ALGORITHMS,
  MAX_HASH_FILE_BYTES,
  computeAllDigests,
  formatHashFileSize,
  matchExpectedHash,
  type HashAlgorithm,
} from './utils/hashUtils';

type HashMode = 'text' | 'file';

interface HashedFileMeta {
  name: string;
  size: number;
  mime: string;
  durationMs: number;
}

const EMPTY_DIGESTS: Record<HashAlgorithm, string> = {
  MD5: '',
  'SHA-1': '',
  'SHA-256': '',
  'SHA-384': '',
  'SHA-512': '',
};

function generateUuids(count: number, uppercase: boolean): string[] {
  return Array.from({ length: count }, () => {
    const id = crypto.randomUUID();
    return uppercase ? id.toUpperCase() : id;
  });
}

export function UuidHashTool(_props: ToolComponentProps) {
  const [uuidCount, setUuidCount] = useState(5);
  const [uppercaseUuids, setUppercaseUuids] = useState(false);
  const [uuids, setUuids] = useState<string[]>(() => generateUuids(5, false));

  const [hashMode, setHashMode] = useState<HashMode>('text');
  const [uppercaseHex, setUppercaseHex] = useState(false);
  const [hashInput, setHashInput] = useState('hello world');
  const [textDigests, setTextDigests] = useState<Record<HashAlgorithm, string>>(EMPTY_DIGESTS);

  const [fileBytes, setFileBytes] = useState<Uint8Array | null>(null);
  const [fileMeta, setFileMeta] = useState<HashedFileMeta | null>(null);
  const [fileDigests, setFileDigests] = useState<Record<HashAlgorithm, string>>(EMPTY_DIGESTS);
  const [fileError, setFileError] = useState<string | null>(null);
  const [hashingFile, setHashingFile] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [expectedHash, setExpectedHash] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  const regenerateUuids = useCallback(() => {
    setUuids(generateUuids(uuidCount, uppercaseUuids));
  }, [uuidCount, uppercaseUuids]);

  useEffect(() => {
    regenerateUuids();
  }, [regenerateUuids]);

  useEffect(() => {
    let cancelled = false;
    const bytes = new TextEncoder().encode(hashInput);
    computeAllDigests(bytes, uppercaseHex).then((res) => {
      if (!cancelled) setTextDigests(res.digests);
    });
    return () => {
      cancelled = true;
    };
  }, [hashInput, uppercaseHex]);

  useEffect(() => {
    if (!fileBytes) return;
    let cancelled = false;
    computeAllDigests(fileBytes, uppercaseHex).then((res) => {
      if (!cancelled) setFileDigests(res.digests);
    });
    return () => {
      cancelled = true;
    };
  }, [fileBytes, uppercaseHex]);

  const handleHashFile = async (file: File) => {
    setFileError(null);
    if (file.size > MAX_HASH_FILE_BYTES) {
      setFileError(
        `File "${file.name}" (${formatHashFileSize(file.size)}) exceeds the ${formatHashFileSize(MAX_HASH_FILE_BYTES)} client-side limit.`,
      );
      return;
    }

    setHashingFile(true);
    try {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      const { digests, durationMs } = await computeAllDigests(bytes, uppercaseHex);
      setFileBytes(bytes);
      setFileDigests(digests);
      setFileMeta({
        name: file.name,
        size: file.size,
        mime: file.type || 'application/octet-stream',
        durationMs,
      });
    } catch (err) {
      setFileError(err instanceof Error ? err.message : 'Failed to hash file.');
    } finally {
      setHashingFile(false);
    }
  };

  const activeDigests = hashMode === 'text' ? textDigests : fileDigests;

  const checksumMatch = useMemo(
    () => matchExpectedHash(expectedHash, activeDigests),
    [expectedHash, activeDigests],
  );

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <ToolHeader
        icon={Fingerprint}
        title="UUID & Hash Generator"
        description="Generate v4 UUIDs and compute MD5 / SHA-1 / SHA-256 / SHA-384 / SHA-512 checksums for text and files (max 100 MB)."
      />

      <ResizableSplitPane
        storageKey="uuid-hash:split"
        className="gap-3 overflow-y-auto p-4 lg:gap-0 lg:overflow-hidden"
        left={
        <section className="flex min-h-0 flex-1 flex-col overflow-y-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              UUID v4 Generator
            </h3>
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                <span>Count:</span>
                <select
                  value={uuidCount}
                  onChange={(e) => setUuidCount(Number(e.target.value))}
                  className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  {[1, 5, 10, 20].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex items-center gap-1 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={uppercaseUuids}
                  onChange={(e) => setUppercaseUuids(e.target.checked)}
                  className="accent-emerald-600"
                />
                <span>Uppercase</span>
              </label>

              <button
                type="button"
                onClick={regenerateUuids}
                className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-500 cursor-pointer"
              >
                <RefreshCw className="h-3 w-3" />
                <span>Generate</span>
              </button>

              <CopyButton value={uuids.join('\n')} label="Copy All" />
            </div>
          </div>

          <div className="divide-y divide-slate-100 p-2 dark:divide-slate-800/80">
            {uuids.map((id, index) => (
              <div
                key={`${id}-${index}`}
                className="flex items-center justify-between gap-2 rounded-md px-2 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800/50"
              >
                <code className="truncate font-mono text-xs text-slate-800 dark:text-slate-200">
                  {id}
                </code>
                <CopyButton value={id} />
              </div>
            ))}
          </div>
        </section>
        }
        right={
        <section className="flex min-h-0 flex-1 flex-col overflow-y-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-2.5 dark:border-slate-800">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Cryptographic Hash &amp; File Checksum
            </h3>

            <div className="flex items-center gap-2.5">
              <label className="flex items-center gap-1 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={uppercaseHex}
                  onChange={(e) => setUppercaseHex(e.target.checked)}
                  className="accent-emerald-600"
                />
                <span>Uppercase</span>
              </label>

              <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setHashMode('text')}
                  className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium cursor-pointer ${
                    hashMode === 'text'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  <FileText className="h-3 w-3" />
                  <span>Text</span>
                </button>
                <button
                  type="button"
                  onClick={() => setHashMode('file')}
                  className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium cursor-pointer ${
                    hashMode === 'file'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  <FileIcon className="h-3 w-3" />
                  <span>File</span>
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-4 p-4">
            {hashMode === 'text' ? (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Input Text
                </label>
                <textarea
                  value={hashInput}
                  onChange={(e) => setHashInput(e.target.value)}
                  placeholder="Enter text to hash..."
                  rows={4}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 p-2.5 font-mono text-xs text-slate-900 outline-none focus:border-emerald-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:bg-slate-900"
                />
              </div>
            ) : (
              <div className="space-y-2.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleHashFile(file);
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file) void handleHashFile(file);
                  }}
                  className={`flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed px-4 py-5 text-center transition-colors cursor-pointer ${
                    isDragging
                      ? 'border-emerald-500 bg-emerald-500/10'
                      : 'border-slate-300 bg-slate-50/70 hover:border-emerald-500/60 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950/50 dark:hover:border-emerald-500/60'
                  }`}
                >
                  {hashingFile ? (
                    <Loader2 className="h-5 w-5 animate-spin text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Upload className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                  )}
                  <div className="text-xs font-medium text-slate-700 dark:text-slate-200">
                    {hashingFile ? (
                      'Computing checksums...'
                    ) : (
                      <>
                        Drop a file here or{' '}
                        <span className="text-emerald-600 dark:text-emerald-400 underline">
                          choose file
                        </span>
                      </>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Computed locally in browser · Max 100 MB
                  </div>
                </button>

                {fileError && (
                  <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-300">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{fileError}</span>
                  </div>
                )}

                {fileMeta && (
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-950/60">
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-slate-800 dark:text-slate-100">
                        {fileMeta.name}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {formatHashFileSize(fileMeta.size)} · {fileMeta.mime} · {fileMeta.durationMs} ms
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setFileBytes(null);
                        setFileMeta(null);
                        setFileDigests(EMPTY_DIGESTS);
                        setFileError(null);
                        if (fileInputRef.current) fileInputRef.current.value = '';
                      }}
                      className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-xs text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>Clear</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Verify Expected Checksum */}
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Verify Checksum (Optional)
              </label>
              <input
                type="text"
                value={expectedHash}
                onChange={(e) => setExpectedHash(e.target.value)}
                placeholder="Paste expected MD5 / SHA-256 / SHA-512 hash to compare..."
                spellCheck={false}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 font-mono text-xs text-slate-900 outline-none focus:border-emerald-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:bg-slate-900"
              />
              {checksumMatch.normalizedInput && (
                <div
                  className={`mt-1.5 flex items-center gap-1.5 text-xs font-medium ${
                    checksumMatch.matchedAlg
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {checksumMatch.matchedAlg ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Matches {checksumMatch.matchedAlg} digest</span>
                    </>
                  ) : (
                    <>
                      <ShieldAlert className="h-3.5 w-3.5" />
                      <span>Does not match any computed digest</span>
                    </>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-2.5">
              {HASH_ALGORITHMS.map((alg) => {
                const isMatched = checksumMatch.matchedAlg === alg;
                return (
                  <div
                    key={alg}
                    className={`rounded-lg border p-2.5 transition-colors ${
                      isMatched
                        ? 'border-emerald-400 bg-emerald-50/70 dark:border-emerald-700 dark:bg-emerald-950/30'
                        : 'border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/60'
                    }`}
                  >
                    <div className="mb-1 flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        {alg}
                      </span>
                      <CopyButton value={activeDigests[alg]} />
                    </div>
                    <code className="block break-all font-mono text-xs text-slate-800 dark:text-slate-200">
                      {activeDigests[alg] || (hashMode === 'file' ? 'Select a file to compute' : '')}
                    </code>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
        }
      />
    </div>
  );
}

export default UuidHashTool;
