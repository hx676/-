export type ApiType = 'openai' | 'gemini' | 'modelscope' | 'custom' | string;

export type ModelType = 'Chat' | 'Image' | 'Video' | 'ChatImage' | string;

export type ProviderConfig = {
  id: string;
  name: string;
  baseUrl?: string;
  apiType: ApiType;
  forceAsync?: boolean;
  enabled?: boolean;
  extraHeaders?: Record<string, string>;
  notes?: string;
};

export type ModelConfig = {
  id: string;
  providerId: string;
  type: ModelType;
  modelName: string;
  displayName?: string;
  libraryId?: string;
  durations?: string[];
  videoResolutions?: string[];
  enabled?: boolean;
  defaultParams?: Record<string, unknown>;
};

export type CustomParam = {
  name: string;
  values?: string[];
  override?: boolean;
  notes?: Record<string, string>;
  notesEnabled?: boolean;
};

export type RequestTemplate = {
  enabled: boolean;
  endpoint: string;
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  bodyType: 'json' | 'multipart' | 'raw' | 'auto';
  headers?: Record<string, string>;
  query?: Record<string, unknown>;
  files?: Record<string, unknown>;
  timeoutMs?: number | null;
  responseParser?: string;
  body?: Record<string, unknown>;
};

export type AsyncConfig = {
  enabled: boolean;
  requestIdPaths: string[];
  pollIntervalMs: number;
  maxAttempts: number;
  statusRequest: RequestTemplate;
  statusPath: string;
  successValues: string[];
  failureValues: string[];
  outputsRequest: RequestTemplate;
  outputsPath: string;
  outputsUrlField: string;
  errorPath?: string;
};

export type ModelLibraryEntry = {
  id: string;
  modelName: string;
  displayName?: string;
  type: ModelType;
  apiType?: ApiType;
  customParams?: CustomParam[];
  ratioLimits?: string[] | null;
  resolutionLimits?: string[] | null;
  durations?: string[] | null;
  videoResolutions?: string[] | null;
  supportsFirstLastFrame?: boolean;
  supportsHD?: boolean;
  requestTemplate: RequestTemplate;
  previewOverrideEnabled?: boolean;
  previewOverridePatch?: Record<string, unknown> | null;
  requestOverrideEnabled?: boolean;
  requestOverridePatch?: Record<string, unknown> | null;
  asyncConfig?: AsyncConfig | null;
};

export type ApiBundle = {
  providers: ProviderConfig[];
  models: ModelConfig[];
  modelLibrary: ModelLibraryEntry[];
};
