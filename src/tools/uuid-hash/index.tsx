import { useCallback, useEffect, useState } from 'react';
import { Fingerprint, RefreshCw } from 'lucide-react';
import { CopyButton } from '../../components/ui/CopyButton';
import { ToolHeader } from '../../components/ui/ToolHeader';
import type { ToolComponentProps } from '../../core/types/tool';

type HashAlgorithm = 'SHA-1' | 'SHA-256' | 'SHA-384' | 'SHA-512';

const HASH_ALGORITHMS: HashAlgorithm[] = ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'];

async function computeHashes(text: string): Promise<Record<HashAlgorithm, string>> {
  const data = new TextEncoder().encode(text);
  const entries = await Promise.all(
    HASH_ALGORITHMS.map(async (alg) => {
      const buffer = await crypto.subtle.digest(alg, data);
      const hex = Array.from(new Uint8Array(buffer))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      return [alg, hex] as const;
    }),
  );
  return Object.fromEntries(entries) as Record<HashAlgorithm, string>;
}

function generateUuids(count: number, uppercase: boolean): string[] {
  return Array.from({ length: count }, () => {
    const id = crypto.randomUUID();
    return uppercase ? id.toUpperCase() : id;
  });
}

export function UuidHashTool(_props: ToolComponentProps) {
  const [uuidCount, setUuidCount] = useState(5);
  const [uppercase, setUppercase] = useState(false);
  const [uuids, setUuids] = useState<string[]>(() => generateUuids(5, false));

  const [hashInput, setHashInput] = useState('hello world');
  const [hashes, setHashes] = useState<Record<HashAlgorithm, string>>({
    'SHA-1': '',
    'SHA-256': '',
    'SHA-384': '',
    'SHA-512': '',
  });

  const regenerateUuids = useCallback(() => {
    setUuids(generateUuids(uuidCount, uppercase));
  }, [uuidCount, uppercase]);

  useEffect(() => {
    regenerateUuids();
  }, [regenerateUuids]);

  useEffect(() => {
    let cancelled = false;
    computeHashes(hashInput).then((result) => {
      if (!cancelled) setHashes(result);
    });
    return () => {
      cancelled = true;
    };
  }, [hashInput]);

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <ToolHeader
        icon={Fingerprint}
        title="UUID & Hash Generator"
        description="Generate v4 UUIDs and compute SHA-1 / SHA-256 / SHA-384 / SHA-512 digests locally."
      />

      <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 lg:grid-cols-2">
        {/* UUID v4 Generator */}
        <section className="flex flex-col rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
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
                  checked={uppercase}
                  onChange={(e) => setUppercase(e.target.checked)}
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

        {/* WebCrypto Hash Generator */}
        <section className="flex flex-col rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Cryptographic Hash (Web Crypto)
            </h3>
          </div>

          <div className="space-y-4 p-4">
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

            <div className="space-y-2.5">
              {HASH_ALGORITHMS.map((alg) => (
                <div
                  key={alg}
                  className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-slate-950/60"
                >
                  <div className="mb-1 flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {alg}
                    </span>
                    <CopyButton value={hashes[alg]} />
                  </div>
                  <code className="block break-all font-mono text-xs text-slate-800 dark:text-slate-200">
                    {hashes[alg]}
                  </code>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

export default UuidHashTool;
