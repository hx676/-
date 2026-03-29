import { create } from 'zustand';
import { debounce } from '../utils/debounce';

const CHAT_SESSIONS_KEY = 'paicanvas_chat_sessions';

export type ChatMessage = {
  id?: string;
  role?: string;
  content?: string;
  files?: ChatFile[];
  timestamp?: number;
  modelId?: string;
  isError?: boolean;
  [key: string]: unknown;
};

export type ChatFile = {
  name: string;
  type: string;
  content?: string | ArrayBuffer | null;
  isImage?: boolean;
  isVideo?: boolean;
  isAudio?: boolean;
  isPDF?: boolean;
  isDoc?: boolean;
  isExcel?: boolean;
  isCode?: boolean;
  fileExt?: string;
};

export type ChatSession = {
  id: string;
  title: string;
  messages: ChatMessage[];
};

type Updater<T> = T | ((prev: T) => T);

type ChatStoreState = {
  sessions: ChatSession[];
  currentSessionId: string;
  input: string;
  isOpen: boolean;
  width: number;
  files: ChatFile[];
  model: string;
  isSending: boolean;
  setSessions: (updater: Updater<ChatSession[]>) => void;
  addSession: (session: ChatSession) => void;
  deleteSession: (sessionId: string) => void;
  setCurrentSession: (sessionId: string) => void;
  addMessage: (sessionId: string, message: ChatMessage, options?: { title?: string }) => void;
  setInput: (input: string) => void;
  setModel: (model: string) => void;
  setFiles: (updater: Updater<ChatFile[]>) => void;
  toggleOpen: () => void;
  setOpen: (isOpen: boolean) => void;
  setWidth: (width: number) => void;
  setIsSending: (isSending: boolean) => void;
};

const createDefaultSession = (): ChatSession => ({ id: 'default', title: '新对话', messages: [] });

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const getInitialSessions = (): ChatSession[] => {
  try {
    const saved = localStorage.getItem(CHAT_SESSIONS_KEY);
    const parsed = saved ? JSON.parse(saved) : null;
    if (Array.isArray(parsed) && parsed.length > 0) {
      let didChange = false;

      const normalized: ChatSession[] = [];

      for (const sessionValue of parsed) {
        if (!isRecord(sessionValue) || typeof sessionValue.id !== 'string') continue;

        const sessionId = sessionValue.id;
        let sessionChanged = false;

        let title = '新对话';
        if (typeof sessionValue.title === 'string' && sessionValue.title.trim().length > 0) {
          title = sessionValue.title;
        } else {
          sessionChanged = true;
        }

        const messagesRaw = sessionValue.messages;
        const messages = Array.isArray(messagesRaw) ? (messagesRaw as unknown[]) : [];
        if (!Array.isArray(messagesRaw)) sessionChanged = true;

        const normalizedMessages: ChatMessage[] = messages.map((messageValue, index: number) => {
          const message = isRecord(messageValue) ? (messageValue as ChatMessage) : {};
          const id =
            typeof message.id === 'string' && message.id.trim().length > 0 ? message.id : null;
          if (id) return message;

          sessionChanged = true;
          const ts =
            typeof message.timestamp === 'number' && Number.isFinite(message.timestamp)
              ? message.timestamp
              : Date.now();

          return {
            ...message,
            id: `msg-${sessionId}-${ts}-${index}`,
            timestamp: ts,
          };
        });

        if (sessionChanged) {
          didChange = true;
          normalized.push(
            {
              ...(sessionValue as Record<string, unknown>),
              id: sessionId,
              title,
              messages: normalizedMessages,
            } as ChatSession,
          );
        } else {
          normalized.push(sessionValue as ChatSession);
        }
      }

      if (normalized.length > 0) {
        if (didChange) {
          try {
            localStorage.setItem(CHAT_SESSIONS_KEY, JSON.stringify(normalized));
          } catch {
            /* ignore storage errors */
          }
        }
        return normalized;
      }
    }
    return [createDefaultSession()];
  } catch (e) {
    return [createDefaultSession()];
  }
};

const debouncedSaveSessions = debounce((sessions: ChatSession[]) => {
  try {
    localStorage.setItem(CHAT_SESSIONS_KEY, JSON.stringify(sessions));
  } catch (e) {
    /* ignore storage errors */
  }
}, 1000);

export const useChatStore = create<ChatStoreState>((set) => ({
  sessions: getInitialSessions(),
  currentSessionId: 'default',
  input: '',
  isOpen: false,
  width: 400,
  files: [],
  model: 'gemini-3-pro',
  isSending: false,
  setSessions: (updater) =>
    set((state) => {
      const nextSessions = typeof updater === 'function' ? updater(state.sessions) : updater;
      debouncedSaveSessions(nextSessions);
      return { sessions: nextSessions };
    }),
  addSession: (session) =>
    set((state) => {
      const nextSessions = [session, ...state.sessions];
      debouncedSaveSessions(nextSessions);
      return { sessions: nextSessions, currentSessionId: session.id };
    }),
  deleteSession: (sessionId) =>
    set((state) => {
      const nextSessions = state.sessions.filter((session) => session.id !== sessionId);
      if (nextSessions.length === 0) {
        const fallback = createDefaultSession();
        debouncedSaveSessions([fallback]);
        return { sessions: [fallback], currentSessionId: fallback.id };
      }
      const nextCurrentId =
        state.currentSessionId === sessionId ? nextSessions[0].id : state.currentSessionId;
      debouncedSaveSessions(nextSessions);
      return { sessions: nextSessions, currentSessionId: nextCurrentId };
    }),
  setCurrentSession: (sessionId) => set({ currentSessionId: sessionId }),
  addMessage: (sessionId, message, options = {}) =>
    set((state) => {
      const nextSessions = state.sessions.map((session) => {
        if (session.id !== sessionId) return session;
        const nextMessages = [...(session.messages || []), message];
        const nextTitle = options.title ?? session.title;
        return { ...session, messages: nextMessages, title: nextTitle };
      });
      debouncedSaveSessions(nextSessions);
      return { sessions: nextSessions };
    }),
  setInput: (input) => set({ input }),
  setModel: (model) => set({ model }),
  setFiles: (updater) =>
    set((state) => ({
      files: typeof updater === 'function' ? updater(state.files) : updater,
    })),
  toggleOpen: () => set((state) => ({ isOpen: !state.isOpen })),
  setOpen: (isOpen) => set({ isOpen }),
  setWidth: (width) => set({ width }),
  setIsSending: (isSending) => set({ isSending }),
}));
