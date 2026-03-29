import type { AsyncConfig, ProviderConfig, ModelConfig } from '../../domains/ai/types';
import { executeTemplateRequest } from './templateRequest';
import { getPathValue } from './templateEngine';

type AsyncJobInput = {
  asyncConfig: AsyncConfig;
  baseUrl: string;
  provider?: ProviderConfig;
  model?: ModelConfig;
  inputs?: Record<string, unknown>;
  customParams?: Record<string, unknown>;
  requestId: string;
};

type AsyncJobResult =
  | {
      status: 'success';
      outputs: string[];
      raw: unknown;
    }
  | {
      status: 'failed';
      outputs: string[];
      error: string;
      raw?: unknown;
    };

export const extractRequestId = (data: unknown, requestIdPaths: string[]) => {
  for (const path of requestIdPaths) {
    const value = getPathValue(data, path);
    if (typeof value === 'string' && value.trim()) return value;
  }
  return null;
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const normalizeOutputs = (outputs: unknown, urlField: string): string[] => {
  if (!outputs) return [];
  if (Array.isArray(outputs)) {
    return outputs
      .map((entry) => {
        if (typeof entry === 'string') return entry;
        if (entry && typeof entry === 'object' && urlField in entry) {
          const value = (entry as Record<string, unknown>)[urlField];
          return typeof value === 'string' ? value : null;
        }
        return null;
      })
      .filter((value): value is string => typeof value === 'string' && value.length > 0);
  }
  if (typeof outputs === 'string') return [outputs];
  return [];
};

export const pollAsyncJob = async ({
  asyncConfig,
  baseUrl,
  provider,
  model,
  inputs,
  customParams,
  requestId,
}: AsyncJobInput): Promise<AsyncJobResult> => {
  const maxAttempts = asyncConfig.maxAttempts || 60;
  const intervalMs = asyncConfig.pollIntervalMs || 1500;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const statusResult = await executeTemplateRequest({
      template: asyncConfig.statusRequest,
      baseUrl,
      provider,
      model,
      inputs,
      customParams,
      requestId,
    });

    const statusData = statusResult.json || statusResult.text;
    const statusValue = getPathValue(statusData, asyncConfig.statusPath);
    if (typeof statusValue === 'string') {
      if (asyncConfig.successValues.includes(statusValue)) {
        const outputsResult = await executeTemplateRequest({
          template: asyncConfig.outputsRequest,
          baseUrl,
          provider,
          model,
          inputs,
          customParams,
          requestId,
        });
        const outputsData = outputsResult.json || outputsResult.text;
        const outputsRaw = getPathValue(outputsData, asyncConfig.outputsPath);
        const outputs = normalizeOutputs(outputsRaw, asyncConfig.outputsUrlField);
        return {
          status: 'success',
          outputs,
          raw: outputsData,
        };
      }
      if (asyncConfig.failureValues.includes(statusValue)) {
        const errorValue = asyncConfig.errorPath
          ? getPathValue(statusData, asyncConfig.errorPath)
          : null;
        const errorMessage =
          typeof errorValue === 'string' && errorValue.trim()
            ? errorValue
            : `Async task failed: ${statusValue}`;
        return {
          status: 'failed',
          outputs: [],
          error: errorMessage,
          raw: statusData,
        };
      }
    }
    await sleep(intervalMs);
  }

  return {
    status: 'failed',
    outputs: [],
    error: 'Async task timeout',
  };
};
