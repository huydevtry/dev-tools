import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  Binary,
  Download,
  File as FileIcon,
  FileText,
  Image as ImageIcon,
  Trash2,
  Upload,
} from 'lucide-react';
import { CopyButton } from '../../components/ui/CopyButton';
import { OpenInJsonViewerButton } from '../../components/ui/OpenInJsonViewerButton';
import { ResizableSplitPane } from '../../components/ui/ResizableSplitPane';
import { ToolHeader } from '../../components/ui/ToolHeader';
import type { ToolComponentProps } from '../../core/types/tool';
import {
  BASE64_PREVIEW_CHAR_LIMIT,
  BASE64_PREVIEW_SLICE_CHARS,
  MAX_BASE64_FILE_BYTES,
  decodeBase64ToFileData,
  decodeBase64ToUtf8,
  detectMimeFromBytes,
  encodeBytesToBase64,
  encodeUtf8ToBase64,
  formatBase64FileOutput,
  formatFileSize,
  type FileBase64Format,
} from './utils/base64Codec';

type InputMode = 'text' | 'file';
type CodecKind = 'base64' | 'base64url' | 'url';
type Direction = 'encode' | 'decode';

interface SelectedFileState {
  name: string;
  mime: string;
  size: number;
  rawBase64: string;
  isImage: boolean;
  previewUrl: string | null;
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

    const isUrlSafe = codec === 'base64url';
    return {
      output:
        direction === 'encode'
          ? encodeUtf8ToBase64(input, isUrlSafe)
          : decodeBase64ToUtf8(input),
      error: null,
    };
  } catch (err) {
    return {
      output: '',
      error: err instanceof Error ? err.message : 'Invalid input for decoding.',
    };
  }
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Base64UrlTool(_props: ToolComponentProps) {
  const [inputMode, setInputMode] = useState<InputMode>('text');
  const [codec, setCodec] = useState<CodecKind>('base64');
  const [direction, setDirection] = useState<Direction>('encode');
  const [textInput, setTextInput] = useState('Hello, DevTools! 🚀');

  // File/Image encode state
  const [fileState, setFileState] = useState<SelectedFileState | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [fileOutputFormat, setFileOutputFormat] = useState<FileBase64Format>('data-uri');
  const [isDragging, setIsDragging] = useState(false);

  // File/Image decode state
  const [fileDecodeInput, setFileDecodeInput] = useState('');
  const [decodeFileName, setDecodeFileName] = useState('decoded-file');
  const [decodedDimensions, setDecodedDimensions] = useState<{ w: number; h: number } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const decodeTextFileRef = useRef<HTMLInputElement>(null);

  // Clean up encode file object URL
  useEffect(() => {
    const url = fileState?.previewUrl;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [fileState?.previewUrl]);

  const { output: textOutput, error: textError } = useMemo(
    () => transformText(textInput, codec, direction),
    [textInput, codec, direction],
  );

  const decodedFileResult = useMemo(() => {
    if (inputMode !== 'file' || direction !== 'decode' || !fileDecodeInput.trim()) {
      return { data: null, error: null };
    }
    try {
      return { data: decodeBase64ToFileData(fileDecodeInput), error: null };
    } catch (err) {
      return {
        data: null,
        error: err instanceof Error ? err.message : 'Unable to decode Base64 input.',
      };
    }
  }, [fileDecodeInput, inputMode, direction]);

  const decodedPreviewUrl = useMemo(() => {
    if (!decodedFileResult.data || !decodedFileResult.data.isImage) return null;
    const copy = new Uint8Array(decodedFileResult.data.bytes.byteLength);
    copy.set(decodedFileResult.data.bytes);
    const blob = new Blob([copy.buffer], { type: decodedFileResult.data.detectedMime });
    return URL.createObjectURL(blob);
  }, [decodedFileResult.data]);

  useEffect(() => {
    setDecodedDimensions(null);
    return () => {
      if (decodedPreviewUrl) URL.revokeObjectURL(decodedPreviewUrl);
    };
  }, [decodedPreviewUrl]);

  const formattedFileOutput = useMemo(() => {
    if (!fileState) return '';
    return formatBase64FileOutput(fileState.rawBase64, fileState.mime, fileOutputFormat);
  }, [fileState, fileOutputFormat]);

  const isOutputTruncated = formattedFileOutput.length > BASE64_PREVIEW_CHAR_LIMIT;
  const displayedFileOutput = isOutputTruncated
    ? `${formattedFileOutput.slice(0, BASE64_PREVIEW_SLICE_CHARS)}\n\n... [Preview truncated at ${BASE64_PREVIEW_SLICE_CHARS.toLocaleString()} chars for smooth UI performance. Copy & Download still use the full ${formattedFileOutput.length.toLocaleString()}-char output.]`
    : formattedFileOutput;

  const handleModeSwitch = (nextMode: InputMode) => {
    setInputMode(nextMode);
    if (nextMode === 'file' && codec === 'url') {
      setCodec('base64');
    }
  };

  const handleCodecSelect = (nextCodec: CodecKind) => {
    setCodec(nextCodec);
    if (nextCodec === 'url' && inputMode === 'file') {
      setInputMode('text');
    }
  };

  const handleSwapText = () => {
    if (textError || !textOutput) return;
    setTextInput(textOutput);
    setDirection((prev) => (prev === 'encode' ? 'decode' : 'encode'));
  };

  const handleProcessFile = async (file: File) => {
    setFileError(null);
    if (file.size > MAX_BASE64_FILE_BYTES) {
      setFileError(
        `File "${file.name}" (${formatFileSize(file.size)}) exceeds the ${formatFileSize(MAX_BASE64_FILE_BYTES)} browser limit.`,
      );
      return;
    }

    try {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      const rawBase64 = encodeBytesToBase64(bytes, false);
      const sniffed = detectMimeFromBytes(bytes);
      const mime = file.type || sniffed.mime;
      const isImage = mime.startsWith('image/');
      const previewUrl = isImage ? URL.createObjectURL(file) : null;

      setFileState({
        name: file.name,
        mime,
        size: file.size,
        rawBase64,
        isImage,
        previewUrl,
      });

      if (!isImage && (fileOutputFormat === 'html-img' || fileOutputFormat === 'css-url')) {
        setFileOutputFormat('data-uri');
      }
    } catch (err) {
      setFileError(err instanceof Error ? err.message : 'Failed to read file.');
    }
  };

  const handleLoadEncodedTextFile = async (file: File) => {
    setFileError(null);
    if (file.size > MAX_BASE64_FILE_BYTES * 1.4) {
      setFileError(`Base64 text file exceeds the ${formatFileSize(MAX_BASE64_FILE_BYTES * 1.4)} limit.`);
      return;
    }
    const content = await file.text();
    setFileDecodeInput(content);
  };

  const handleDownloadDecodedFile = () => {
    if (!decodedFileResult.data) return;
    const { bytes, detectedMime, extension } = decodedFileResult.data;
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const blob = new Blob([copy.buffer], { type: detectedMime });
    const baseName = decodeFileName.trim() || 'decoded-file';
    const hasExt = /\.[a-z0-9]{1,8}$/i.test(baseName);
    downloadBlob(blob, hasExt ? baseName : `${baseName}${extension}`);
  };

  const handleDownloadBase64Txt = () => {
    if (!formattedFileOutput || !fileState) return;
    const blob = new Blob([formattedFileOutput], { type: 'text/plain;charset=utf-8' });
    downloadBlob(blob, `${fileState.name}.base64.txt`);
  };

  const formatOptions: { id: FileBase64Format; label: string; imageOnly?: boolean }[] = [
    { id: 'raw', label: 'Raw Base64' },
    { id: 'base64url', label: 'Base64URL' },
    { id: 'data-uri', label: 'Data URI' },
    { id: 'html-img', label: 'HTML <img>', imageOnly: true },
    { id: 'css-url', label: 'CSS url()', imageOnly: true },
  ];

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <ToolHeader
        icon={Binary}
        title="Base64 & URL Encoder / Decoder"
        description="UTF-8 safe Text, URL component, and File / Image Base64 encoding & decoding (max 10 MB)."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {/* Input Mode Toggle */}
            <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => handleModeSwitch('text')}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium cursor-pointer ${
                  inputMode === 'text'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <FileText className="h-3 w-3" />
                <span>Text</span>
              </button>
              <button
                type="button"
                onClick={() => handleModeSwitch('file')}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium cursor-pointer ${
                  inputMode === 'file'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <ImageIcon className="h-3 w-3" />
                <span>File / Image</span>
              </button>
            </div>

            {inputMode === 'text' && (
              <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800">
                {(['base64', 'base64url', 'url'] as CodecKind[]).map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => handleCodecSelect(item)}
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
            )}

            <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800">
              {(['encode', 'decode'] as Direction[]).map((dir) => (
                <button
                  key={dir}
                  type="button"
                  onClick={() => {
                    setDirection(dir);
                    setFileError(null);
                  }}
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

      {inputMode === 'text' ? (
        <ResizableSplitPane
          storageKey="base64-url:split"
          className="gap-3 overflow-y-auto p-4 lg:gap-0 lg:overflow-hidden"
          left={
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2 dark:border-slate-800">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Input ({direction === 'encode' ? 'Plain text' : 'Encoded'})
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleSwapText}
                  disabled={Boolean(textError) || !textOutput}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                  title="Use output as input and flip direction"
                >
                  <ArrowLeftRight className="h-3 w-3" />
                  <span>Swap</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTextInput('')}
                  disabled={!textInput}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Clear</span>
                </button>
              </div>
            </div>
            <textarea
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder="Paste text to encode or decode..."
              className="min-h-[240px] flex-1 resize-none bg-transparent p-3 font-mono text-xs leading-relaxed text-slate-900 outline-none dark:text-slate-100"
            />
          </div>
          }
          right={
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2 dark:border-slate-800">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Output ({direction === 'encode' ? 'Encoded' : 'Plain text'})
              </span>
              <div className="flex items-center gap-1.5">
                {!textError &&
                  (() => {
                    const trimmed = textOutput.trim();
                    if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) return false;
                    try {
                      JSON.parse(trimmed);
                      return true;
                    } catch {
                      return false;
                    }
                  })() && (
                    <OpenInJsonViewerButton
                      value={textOutput}
                      title="Base64 Decoded JSON"
                    />
                  )}
                <CopyButton value={textOutput} disabled={Boolean(textError)} />
              </div>
            </div>
            {textError ? (
              <div className="p-4 text-xs text-rose-600 dark:text-rose-400">
                Failed to decode: {textError}
              </div>
            ) : (
              <textarea
                readOnly
                value={textOutput}
                placeholder="Result will appear here..."
                className="min-h-[240px] flex-1 resize-none bg-transparent p-3 font-mono text-xs leading-relaxed text-slate-900 outline-none dark:text-slate-100"
              />
            )}
          </div>
          }
        />
      ) : direction === 'encode' ? (
        /* File / Image -> Base64 */
        <ResizableSplitPane
          storageKey="base64-url:split"
          className="gap-3 overflow-y-auto p-4 lg:gap-0 lg:overflow-hidden"
          left={
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2 dark:border-slate-800">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Source File / Image (Max 10 MB)
              </span>
              {fileState && (
                <button
                  type="button"
                  onClick={() => {
                    setFileState(null);
                    setFileError(null);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Clear</span>
                </button>
              )}
            </div>

            <div className="flex flex-1 flex-col gap-3 p-4 overflow-y-auto">
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleProcessFile(file);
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
                  if (file) void handleProcessFile(file);
                }}
                className={`flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors cursor-pointer ${
                  isDragging
                    ? 'border-emerald-500 bg-emerald-500/10'
                    : 'border-slate-300 bg-slate-50/70 hover:border-emerald-500/60 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950/50 dark:hover:border-emerald-500/60'
                }`}
              >
                <Upload className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
                <div className="text-xs font-medium text-slate-700 dark:text-slate-200">
                  Drop an image or file here, or <span className="text-emerald-600 dark:text-emerald-400 underline">browse</span>
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Supports PNG, JPG, SVG, WEBP, PDF, JSON, binary files · Limit 10 MB
                </div>
              </button>

              {fileError && (
                <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-300">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{fileError}</span>
                </div>
              )}

              {fileState && (
                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60">
                  <div className="flex items-center gap-2.5">
                    {fileState.isImage ? (
                      <ImageIcon className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <FileIcon className="h-4 w-4 shrink-0 text-slate-500" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                        {fileState.name}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {fileState.mime} · {formatFileSize(fileState.size)} →{' '}
                        {formattedFileOutput.length.toLocaleString()} chars Base64
                      </div>
                    </div>
                  </div>

                  {fileState.previewUrl && (
                    <div className="flex max-h-60 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white p-2 dark:border-slate-800 dark:bg-slate-900">
                      <img
                        src={fileState.previewUrl}
                        alt={fileState.name}
                        className="max-h-56 max-w-full rounded object-contain"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
          }
          right={
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-3 py-2 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-1">
                {formatOptions
                  .filter((opt) => !opt.imageOnly || fileState?.isImage)
                  .map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFileOutputFormat(opt.id)}
                      className={`rounded px-2 py-1 text-[11px] font-medium cursor-pointer ${
                        fileOutputFormat === opt.id
                          ? 'bg-emerald-600 text-white'
                          : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={!formattedFileOutput}
                  onClick={handleDownloadBase64Txt}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                >
                  <Download className="h-3 w-3" />
                  <span>.txt</span>
                </button>
                <CopyButton value={formattedFileOutput} disabled={!formattedFileOutput} />
              </div>
            </div>

            {isOutputTruncated && (
              <div className="border-b border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300">
                Large output ({formattedFileOutput.length.toLocaleString()} chars): preview truncated for UI speed. Copy and Download export 100% of the string.
              </div>
            )}

            <textarea
              readOnly
              value={displayedFileOutput}
              placeholder="Select or drop a file on the left to encode it to Base64..."
              className="min-h-[240px] flex-1 resize-none bg-transparent p-3 font-mono text-xs leading-relaxed text-slate-900 outline-none dark:text-slate-100"
            />
          </div>
          }
        />
      ) : (
        /* Base64 / Data URI -> File / Image */
        <ResizableSplitPane
          storageKey="base64-url:split"
          className="gap-3 overflow-y-auto p-4 lg:gap-0 lg:overflow-hidden"
          left={
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2 dark:border-slate-800">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Base64 or Data URI Input
              </span>
              <div className="flex items-center gap-1.5">
                <input
                  ref={decodeTextFileRef}
                  type="file"
                  accept=".txt,.b64,.base64,text/plain"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleLoadEncodedTextFile(file);
                  }}
                />
                <button
                  type="button"
                  onClick={() => decodeTextFileRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Upload className="h-3 w-3" />
                  <span>Load .txt</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFileDecodeInput('');
                    setFileError(null);
                  }}
                  disabled={!fileDecodeInput}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Clear</span>
                </button>
              </div>
            </div>
            {fileError && (
              <div className="border-b border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-300">
                {fileError}
              </div>
            )}
            <textarea
              value={fileDecodeInput}
              onChange={(e) => {
                setFileError(null);
                setFileDecodeInput(e.target.value);
              }}
              placeholder="Paste raw Base64, Base64URL, or data:image/png;base64,... string"
              spellCheck={false}
              className="min-h-[240px] flex-1 resize-none bg-transparent p-3 font-mono text-xs leading-relaxed text-slate-900 outline-none dark:text-slate-100"
            />
          </div>
          }
          right={
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-3 py-2 dark:border-slate-800">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Decoded File &amp; Preview
              </span>
              {decodedFileResult.data && (
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={decodeFileName}
                    onChange={(e) => setDecodeFileName(e.target.value)}
                    placeholder="filename"
                    className="w-36 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={handleDownloadDecodedFile}
                    className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-500 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download ({decodedFileResult.data.extension})</span>
                  </button>
                </div>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {decodedFileResult.error ? (
                <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-300">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{decodedFileResult.error}</span>
                </div>
              ) : decodedFileResult.data ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-2 text-xs">
                    <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      MIME: <code className="font-mono">{decodedFileResult.data.detectedMime}</code>
                    </span>
                    <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      Size: {formatFileSize(decodedFileResult.data.bytes.length)}
                    </span>
                    {decodedDimensions && (
                      <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                        Dimensions: {decodedDimensions.w} × {decodedDimensions.h} px
                      </span>
                    )}
                  </div>

                  {decodedPreviewUrl ? (
                    <div className="flex min-h-[200px] items-center justify-center rounded-xl border border-slate-200 bg-slate-100 p-4 dark:border-slate-800 dark:bg-slate-950">
                      <img
                        src={decodedPreviewUrl}
                        alt="Decoded Base64 preview"
                        onLoad={(e) => {
                          const img = e.currentTarget;
                          setDecodedDimensions({
                            w: img.naturalWidth,
                            h: img.naturalHeight,
                          });
                        }}
                        className="max-h-72 max-w-full rounded object-contain shadow-sm"
                      />
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-6 text-center dark:border-slate-800 dark:bg-slate-950/60">
                      <FileIcon className="h-8 w-8 text-slate-400" />
                      <div className="text-xs font-medium text-slate-700 dark:text-slate-200">
                        Binary / document decoded cleanly ({decodedFileResult.data.detectedMime}).
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Click &quot;Download ({decodedFileResult.data.extension})&quot; above to save the file.
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex h-full min-h-[200px] items-center justify-center text-xs text-slate-400 dark:text-slate-500">
                  Paste Base64 or a Data URI on the left to preview image or download file.
                </div>
              )}
            </div>
          </div>
          }
        />
      )}
    </div>
  );
}

export default Base64UrlTool;
