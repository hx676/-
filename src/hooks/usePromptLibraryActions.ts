import { useCallback } from 'react';
import type { PromptLibraryForm, PromptLibraryItem } from '../stores/projectStore';
import type { NodeSettingsUpdate } from '../nodes/types';

type Updater<T> = T | ((prev: T) => T);

type UsePromptLibraryActionsParams = {
  promptLibraryForm: PromptLibraryForm;
  setPromptLibrary: (updater: Updater<PromptLibraryItem[]>) => void;
  setPromptLibraryForm: (updater: Updater<PromptLibraryForm>) => void;
  updateNodeSettings: (nodeId: string, updates: NodeSettingsUpdate) => void;
};

export const usePromptLibraryActions = ({
  promptLibraryForm,
  setPromptLibrary,
  setPromptLibraryForm,
  updateNodeSettings,
}: UsePromptLibraryActionsParams) => {
  const addPromptLibraryItem = useCallback(() => {
    const name = promptLibraryForm.name.trim();
    const prompt = promptLibraryForm.prompt.trim();
    if (!name || !prompt) {
      alert('请输入名称和提示词内容');
      return;
    }
    setPromptLibrary((prev) => [{ id: `custom-${Date.now()}`, name, prompt }, ...prev]);
    setPromptLibraryForm({ name: '', prompt: '' });
  }, [promptLibraryForm, setPromptLibrary, setPromptLibraryForm]);

  const removePromptLibraryItem = useCallback(
    (id: string) => {
      setPromptLibrary((prev) => prev.filter((p) => p.id !== id));
    },
    [setPromptLibrary],
  );

  const applyLibraryPrompt = useCallback(
    (nodeId: string, promptText: string) => {
      if (!nodeId || !promptText) return;
      updateNodeSettings(nodeId, { prompt: promptText });
    },
    [updateNodeSettings],
  );

  return {
    addPromptLibraryItem,
    removePromptLibraryItem,
    applyLibraryPrompt,
  };
};
