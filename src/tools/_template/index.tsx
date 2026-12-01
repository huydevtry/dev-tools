import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { CopyButton } from '../../components/ui/CopyButton';
import { ToolHeader } from '../../components/ui/ToolHeader';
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
      <ToolHeader
        icon={Sparkles}
        title="Tool Template"
        description="Reference template for building new DevTools modules."
        actions={<CopyButton value={input} />}
      />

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
