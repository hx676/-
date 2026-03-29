import type { MutableRefObject } from 'react';
import { useCallback } from 'react';
import { GRID_PROMPT_TEXT, UPSCALE_PROMPT_TEXT } from '../constants/prompts';
import type { GraphNode } from '../domains/types/graphTypes';
import type { NodeSettingsUpdate } from '../nodes/types';

type UseGridPromptActionsParams = {
  selectedNodeIdRef: MutableRefObject<string | null>;
  nodesRef: MutableRefObject<GraphNode[]>;
  getConnectedInputImages: (nodeId: string, inputType?: string) => string[];
  updateNodeSettings: (nodeId: string, updates: NodeSettingsUpdate) => void;
};

export const useGridPromptActions = ({
  selectedNodeIdRef,
  nodesRef,
  getConnectedInputImages,
  updateNodeSettings,
}: UseGridPromptActionsParams) => {
  const generateGridPrompt = useCallback(() => {
    const currentSelectedId = selectedNodeIdRef.current;
    if (!currentSelectedId) {
      alert('请先选中一个AI绘图节点');
      return;
    }

    const targetNode = nodesRef.current.find((n) => n.id === currentSelectedId);
    if (!targetNode || targetNode.type !== 'gen-image') {
      alert('请选中一个AI绘图节点（gen-image）');
      return;
    }

    const connectedImages = getConnectedInputImages(targetNode.id, 'default');
    const hasReferenceImage = connectedImages.length > 0;

    const gridPrompt = hasReferenceImage
      ? GRID_PROMPT_TEXT
      : '生成一张九宫格（3x3 grid）布局的分镜脚本。在9个格子中展示同一个角色不同的动作、表情和拍摄角度（如正面、侧面、背面、特写等）。要求风格高度统一，形成一张完整的角色动态表（Character Sheet）。';

    updateNodeSettings(targetNode.id, { prompt: gridPrompt });
    alert('已生成九宫格分镜脚本提示词！');
  }, [getConnectedInputImages, nodesRef, selectedNodeIdRef, updateNodeSettings]);

  const handleUpscale = useCallback(() => {
    const currentSelectedId = selectedNodeIdRef.current;
    if (!currentSelectedId) {
      alert('请选择图片生成节点进行放大。');
      return;
    }

    const targetNode = nodesRef.current.find((n) => n.id === currentSelectedId);
    if (!targetNode || targetNode.type !== 'gen-image') {
      alert('请选择图片生成节点进行放大。');
      return;
    }

    const upscalePrompt = UPSCALE_PROMPT_TEXT;
    updateNodeSettings(targetNode.id, { prompt: upscalePrompt });
    alert('已生成高清放大提示词！');
  }, [nodesRef, selectedNodeIdRef, updateNodeSettings]);

  return {
    generateGridPrompt,
    handleUpscale,
  };
};
