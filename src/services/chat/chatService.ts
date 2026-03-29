import { sendBackendChatMessage, testBackendProviderConnection } from '../../api/chat';
import type { ApiStatusEntry } from '../../stores/apiConfigStore';
import type { ChatFile, ChatMessage, ChatSession } from '../../stores/chatStore';

type ApiConfigLike = {
  modelName?: string;
  provider?: string;
  [key: string]: unknown;
};

type ApiStatusMap = Record<string, ApiStatusEntry | undefined>;

type AddChatMessage = (chatId: string, message: ChatMessage, options?: { title?: string }) => void;

export const testApiConnection = async ({
  id,
  apiConfigsMap,
  setApiStatus,
  setApiTesting,
}: {
  id: string;
  apiConfigsMap: Map<string, ApiConfigLike>;
  setApiStatus: (updater: (prev: ApiStatusMap) => ApiStatusMap) => void;
  setApiTesting: (value: string | null) => void;
}): Promise<void> => {
  setApiTesting(id);
  setApiStatus((prev) => ({ ...prev, [id]: { status: 'idle' } }));
  const config = apiConfigsMap.get(id);

  try {
    const result = await testBackendProviderConnection(id);
    setApiStatus((prev) => ({
      ...prev,
      [id]: { status: result.status || 'success', message: result.message },
    }));
  } catch {
    setApiStatus((prev) => ({ ...prev, [id]: { status: 'error' } }));
  }
  setApiTesting(null);
};

export const sendChatMessage = async ({
  chatInput,
  chatFiles,
  isChatSending,
  chatModel,
  apiConfigsMap,
  currentChatId,
  chatSessions,
  setCurrentChatId,
  setSettingsOpen,
  setChatInput,
  setChatFiles,
  setIsChatSending,
  addChatMessage,
}: {
  chatInput: string;
  chatFiles: ChatFile[];
  isChatSending: boolean;
  chatModel: string;
  apiConfigsMap: Map<string, ApiConfigLike>;
  currentChatId: string | null;
  chatSessions: ChatSession[];
  setCurrentChatId: (value: string | null) => void;
  setSettingsOpen: (value: boolean) => void;
  setChatInput: (value: string) => void;
  setChatFiles: (value: ChatFile[]) => void;
  setIsChatSending: (value: boolean) => void;
  addChatMessage: AddChatMessage;
}): Promise<void> => {
  if ((!chatInput.trim() && chatFiles.length === 0) || isChatSending) return;

  const config = apiConfigsMap.get(chatModel);
  if (!config && !chatModel) {
    alert('请先选择可用模型');
    setSettingsOpen(true);
    return;
  }

  const chatIdToUse = currentChatId || chatSessions[0]?.id;
  const sessionToUse = chatSessions.find((s) => s.id === chatIdToUse) || chatSessions[0];
  const currentSessionMessages = sessionToUse?.messages || [];
  if (sessionToUse && sessionToUse.id !== currentChatId) setCurrentChatId(sessionToUse.id);

  setIsChatSending(true);

  const newUserMsg = {
    id: `msg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    role: 'user',
    content: chatInput,
    files: [...chatFiles],
    timestamp: Date.now(),
    modelId: chatModel,
  };

  const shouldUpdateTitle = (sessionToUse?.messages?.length ?? 0) === 0;
  addChatMessage(chatIdToUse, newUserMsg, {
    title: shouldUpdateTitle ? chatInput.slice(0, 20) : undefined,
  });
  setChatInput('');
  setChatFiles([]);

  const allMessages = [...currentSessionMessages, newUserMsg];
  const MAX_HISTORY_MESSAGES = 20;
  const recentMessages =
    allMessages.length > MAX_HISTORY_MESSAGES
      ? allMessages.slice(-MAX_HISTORY_MESSAGES)
      : allMessages;

  const apiMessages: Array<{ role: 'system' | 'user' | 'assistant'; content: any }> = [
    {
      role: 'system',
      content: '你是一名多模态AI助手，需要结合整个对话的上下文进行连续回答。',
    },
    ...recentMessages.map((m) => ({
      role: (m.role === 'assistant' ? 'assistant' : m.role === 'system' ? 'system' : 'user') as
        | 'system'
        | 'user'
        | 'assistant',
      content: m.content,
    })),
  ];

  const currentContent: Array<Record<string, any>> = [];
  if (newUserMsg.content) currentContent.push({ type: 'text', text: newUserMsg.content });

  newUserMsg.files.forEach((f) => {
    const isGeminiLike = (config?.modelName ?? '').toLowerCase().includes('gemini');
    const fileContent = typeof f.content === 'string' ? f.content : '';

    if (f.isImage) {
      currentContent.push({
        type: 'image_url',
        image_url: { url: fileContent },
      });
    } else if (f.isVideo) {
      if (isGeminiLike) {
        currentContent.push({
          type: 'image_url',
          image_url: { url: fileContent },
        });
      } else {
        currentContent.push({
          type: 'text',
          text: `\n[User attached video: ${f.name}]\n`,
        });
      }
    } else if (f.isAudio) {
      currentContent.push({
        type: 'text',
        text: `\n[User attached audio: ${f.name}]\n`,
      });
    } else if (f.isPDF || f.isDoc || f.isExcel) {
      currentContent.push({
        type: 'text',
        text: `\n[User attached document: ${f.name} (${f.isPDF ? 'PDF' : f.isDoc ? 'Word' : 'Excel'})]\n`,
      });
    } else if (
      f.isCode ||
      (f.content && typeof f.content === 'string' && f.content.length < 50000)
    ) {
      currentContent.push({
        type: 'text',
        text: `\n[File: ${f.name}]\n\`\`\`${f.fileExt || 'text'}\n${f.content}\n\`\`\`\n`,
      });
    } else {
      currentContent.push({
        type: 'text',
        text: `\n[User attached file: ${f.name}]\n`,
      });
    }
  });

  apiMessages.push({ role: 'user', content: currentContent });
  const targetSessionId = currentChatId || chatIdToUse;

  try {
    const data = await sendBackendChatMessage({
      sessionId: targetSessionId,
      modelId: chatModel,
      messages: apiMessages,
      attachments: newUserMsg.files,
    });

    let aiContent = data.message?.content || data.content || null;

    if (!aiContent || aiContent.trim() === '') {
      console.error('[聊天] API 响应内容为空:', data);
      aiContent = 'No response';
    }

    const newAssistantMsg = {
      id: `msg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      role: 'assistant',
      content: aiContent,
      timestamp: data.message?.timestamp || Date.now(),
      modelId: data.message?.modelId || chatModel,
    };

    addChatMessage(targetSessionId, newAssistantMsg);
  } catch (error) {
    console.error('Chat Error', error);
    const errorMsg = {
      id: `msg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      role: 'assistant',
      content: `Error: ${error.message}`,
      isError: true,
      timestamp: Date.now(),
    };

    addChatMessage(targetSessionId, errorMsg);
  } finally {
    setIsChatSending(false);
  }
};
