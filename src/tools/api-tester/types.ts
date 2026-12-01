export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD' | 'OPTIONS';

export type BodyMode = 'none' | 'json' | 'text' | 'form';

export type AuthType = 'none' | 'bearer' | 'basic' | 'apikey';

export interface KeyValueRow {
  id: string;
  key: string;
  value: string;
  enabled: boolean;
}

export interface AuthConfig {
  type: AuthType;
  bearerToken: string;
  basicUsername: string;
  basicPassword: string;
  apiKeyName: string;
  apiKeyValue: string;
}

export interface ApiResponseState {
  status: number;
  statusText: string;
  headers: Array<[string, string]>;
  body: string;
  sizeBytes: number;
  elapsedMs: number;
  finalUrl: string;
}

export interface HistoryEntry {
  id: string;
  method: HttpMethod;
  url: string;
  headers: KeyValueRow[];
  bodyMode: BodyMode;
  bodyText: string;
  formRows: KeyValueRow[];
  auth: AuthConfig;
  status?: number;
  elapsedMs?: number;
  timestamp: string;
}
