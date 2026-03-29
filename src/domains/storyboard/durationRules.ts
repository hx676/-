export const getDefaultDurationForModel = (modelId?: string): string => {
  if (!modelId) return '5s';
  if (modelId === 'sora-2-pro') return '15s';
  if (modelId.includes('sora-2') || modelId === 'sora-2') return '15s';
  if (modelId.includes('veo') || modelId === 'google-veo3') return '8s';
  if (modelId.includes('grok') || modelId === 'grok-3') return '8s';
  return '5s';
};

export const getDefaultDurationsForModel = (modelId?: string): string[] => {
  if (!modelId) return ['5s', '10s', '8s'];
  if (modelId === 'sora-2-pro') return ['15s', '25s'];
  if (modelId.includes('sora-2') || modelId === 'sora-2') return ['5s', '10s', '15s'];
  if (modelId.includes('veo') || modelId === 'google-veo3') return ['8s'];
  if (modelId.includes('grok') || modelId === 'grok-3') return ['8s', '5s'];
  return ['5s', '10s', '8s'];
};
