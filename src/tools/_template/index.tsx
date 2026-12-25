import { useState } from 'react';
import { CopyButton } from '../../components/ui/CopyButton';
import type { ToolComponentProps } from '../../core/types/tool';

/**
 * Starter template for creating a new developer tool.
 * 1. Copy this folder to `src/tools/<your-tool-id>/`
 * 2. Implement your tool component
 * 3. Register it in `src/tools/registry.ts`
 */
export function TemplateTool(_props: ToolComponentProps) {
  const [input, setInput] = useState('');

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <h1 className="sr-only">Tool Template</h1>

      <div className="flex items-center justify-end gap-2 border-b border-slate-200 bg-white px-3 py-1.5 dark:border-slate-800 dark:bg-slate-900">
        <CopyButton value={input} />
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type something..."
          className="h-48 w-full rounded-lg border border-slate-200 bg-white p-3 font-mono text-sm outline-none focus:border-emerald-500 dark:border-slate-800 dark:bg-slate-900"
        />
      </div>
    </div>
  );
}

export default TemplateTool;
