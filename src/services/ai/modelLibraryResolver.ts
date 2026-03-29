import type { ModelLibraryEntry } from '../../domains/ai/types';
import type { ApiConfig } from '../../stores/apiConfigStore';

export const resolveModelLibraryEntry = ({
  modelId,
  config,
  modelLibrary,
}: {
  modelId: string;
  config?: ApiConfig;
  modelLibrary: ModelLibraryEntry[];
}) => {
  if (!modelLibrary || modelLibrary.length === 0) return null;
  const byId = modelLibrary.find((entry) => entry.id === modelId);
  if (byId) return byId;
  const modelName = config?.modelName || modelId;
  const byName = modelLibrary.find((entry) => entry.modelName === modelName);
  if (byName) return byName;
  const type = config?.type;
  if (type) {
    const byDefault = modelLibrary.find(
      (entry) => entry.type === type && entry.id.startsWith('default-'),
    );
    if (byDefault) return byDefault;
    const byType = modelLibrary.find((entry) => entry.type === type);
    if (byType) return byType;
  }
  return null;
};
