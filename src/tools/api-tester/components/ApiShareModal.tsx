import { useEffect, useMemo, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { ShareLinkModal } from '../../../components/ui/ShareLinkModal';
import { formatBytes } from '../utils/requestBuilder';
import {
  createApiShareLink,
  deriveRequestTitle,
  getUtf8ByteLength,
  MAX_API_SHARE_BYTES,
  serializeSharedRequest,
  type ShareableApiRequest,
} from '../utils/shareApi';

interface ApiShareModalProps {
  open: boolean;
  onClose: () => void;
  request: ShareableApiRequest;
}

export function ApiShareModal({ open, onClose, request }: ApiShareModalProps) {
  const [includeAuth, setIncludeAuth] = useState(false);

  const hasAuth = request.auth.type !== 'none';

  useEffect(() => {
    if (open) setIncludeAuth(false);
  }, [open, request.method, request.url]);

  const serialized = useMemo(
    () => serializeSharedRequest(request, includeAuth),
    [request, includeAuth],
  );
  const payloadBytes = useMemo(() => getUtf8ByteLength(serialized), [serialized]);
  const defaultTitle = useMemo(
    () => deriveRequestTitle(request.method, request.url),
    [request.method, request.url],
  );

  return (
    <ShareLinkModal
      open={open}
      onClose={onClose}
      heading="Share Request"
      defaultTitle={defaultTitle}
      allowCustomTitle
      titlePlaceholder="GET api.example.com/users"
      payloadBytes={payloadBytes}
      maxBytes={MAX_API_SHARE_BYTES}
      disabled={!request.url.trim()}
      limitExceededMessage={`Request exceeds the ${formatBytes(MAX_API_SHARE_BYTES)} share limit.`}
      extraOptions={
        hasAuth ? (
          <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-2 text-[11px] text-amber-800 dark:text-amber-200">
            <input
              type="checkbox"
              checked={includeAuth}
              onChange={(e) => setIncludeAuth(e.target.checked)}
              className="mt-0.5 rounded border-amber-400 text-emerald-600 focus:ring-emerald-500"
            />
            <span className="space-y-0.5">
              <span className="flex items-center gap-1 font-medium">
                <ShieldAlert className="h-3 w-3 shrink-0" />
                Include Auth credentials
              </span>
              <span className="block opacity-85">
                {includeAuth
                  ? 'Warning: token/API key/password will be visible to anyone with the link.'
                  : 'Excluded by default for safety.'}
              </span>
            </span>
          </label>
        ) : undefined
      }
      onCreate={({ title, ttlSeconds }) =>
        createApiShareLink(title.trim() || 'Shared Request', serialized, ttlSeconds)
      }
    />
  );
}
