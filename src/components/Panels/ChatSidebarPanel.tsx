import type { ChangeEvent, KeyboardEvent, MouseEvent, MouseEventHandler } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { marked } from 'marked';
import { icons } from '../../constants/icons';
import { useChatStore } from '../../stores/chatStore';
import type { ChatFile, ChatMessage, ChatSession } from '../../stores/chatStore';
import type { ApiConfig } from '../../stores/apiConfigStore';
import { Button } from '../ui/button';

type ChatSidebarPanelProps = {
  theme: string;
  handleChatResizeStart: MouseEventHandler<HTMLDivElement>;
  apiConfigs: ApiConfig[];
  getStatusColor: (modelId: string) => string;
  sendChatMessage: () => void;
};

export function ChatSidebarPanel({
  theme,
  handleChatResizeStart,
  apiConfigs,
  getStatusColor,
  sendChatMessage,
}: ChatSidebarPanelProps) {
  const isChatOpen = useChatStore((s) => s.isOpen);
  const setIsChatOpen = useChatStore((s) => s.setOpen);
  const chatWidth = useChatStore((s) => s.width);
  const chatModel = useChatStore((s) => s.model);
  const setChatModel = useChatStore((s) => s.setModel);
  const chatSessions = useChatStore((s) => s.sessions);
  const currentChatId = useChatStore((s) => s.currentSessionId);
  const setCurrentChatId = useChatStore((s) => s.setCurrentSession);
  const isChatSending = useChatStore((s) => s.isSending);
  const chatFiles = useChatStore((s) => s.files);
  const setChatFiles = useChatStore((s) => s.setFiles);
  const chatInput = useChatStore((s) => s.input);
  const setChatInput = useChatStore((s) => s.setInput);
  const addSession = useChatStore((s) => s.addSession);
  const deleteChatSession = useChatStore((s) => s.deleteSession);
  const [chatSessionDropdownOpen, setChatSessionDropdownOpen] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const currentSession = useMemo<ChatSession | undefined>(
    () => chatSessions.find((s) => s.id === currentChatId) || chatSessions[0],
    [chatSessions, currentChatId],
  );

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [currentSession?.messages, isChatOpen]);

  const createNewChat = () => {
    const newId = `chat-${crypto.randomUUID()}`;
    const newSession: ChatSession = { id: newId, title: '新对话', messages: [] };
    addSession(newSession);
  };

  const handleDeleteChatSession = (e: MouseEvent<HTMLButtonElement>, id: string) => {
    e.stopPropagation();
    deleteChatSession(id);
  };

  const handleChatFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const result = ev.target?.result;
        const content = typeof result === 'string' ? result : '';
        const fileExt = file.name.split('.').pop()?.toLowerCase() || '';

        // 判断文件类型
        const isImage = file.type.startsWith('image/');
        const isVideo = file.type.startsWith('video/');
        const isAudio = file.type.startsWith('audio/');
        const isPDF = file.type === 'application/pdf' || fileExt === 'pdf';
        const isDoc = ['doc', 'docx'].includes(fileExt) || file.type.includes('word');
        const isExcel =
          ['xls', 'xlsx'].includes(fileExt) ||
          file.type.includes('excel') ||
          file.type.includes('spreadsheet');
        const isCode = [
          'js',
          'jsx',
          'ts',
          'tsx',
          'py',
          'java',
          'cpp',
          'c',
          'html',
          'css',
          'json',
          'xml',
          'yaml',
          'yml',
          'md',
          'txt',
          'sh',
          'bash',
        ].includes(fileExt);

        setChatFiles((prev) => [
          ...prev,
          {
            name: file.name,
            type: file.type,
            content: content,
            isImage,
            isVideo,
            isAudio,
            isPDF,
            isDoc,
            isExcel,
            isCode,
            fileExt,
          },
        ]);
      };

      // 根据文件类型选择读取方式
      if (
        file.type.startsWith('image/') ||
        file.type.startsWith('video/') ||
        file.type.startsWith('audio/')
      ) {
        reader.readAsDataURL(file);
      } else if (file.type === 'application/pdf') {
        // PDF 也转换为 data URL
        reader.readAsDataURL(file);
      } else if (
        file.name.match(
          /\.(txt|md|js|jsx|ts|tsx|py|html|css|json|csv|xml|yaml|yml|sh|bash|java|cpp|c)$/i,
        )
      ) {
        // 代码和文本文件读取为文本
        reader.readAsText(file);
      } else {
        // 其他文件（如 Word、Excel）也尝试读取为 data URL
        reader.readAsDataURL(file);
      }
    });
    e.target.value = '';
  };

  const removeChatFile = (index: number) => {
    setChatFiles((prev) => prev.filter((_, i) => i !== index));
  };
  return (
    <div
      className={`fixed right-0 top-12 bottom-0 border-l shadow-2xl flex flex-col z-50 transition-transform duration-300 ease-in-out select-text ${
        theme === 'dark' ? 'bg-[#121214] border-zinc-800' : 'bg-white border-zinc-200'
      } ${isChatOpen ? 'translate-x-0' : 'translate-x-full'}`}
      style={{
        width: chatWidth,
        pointerEvents: isChatOpen ? 'auto' : 'none',
      }}
    >
      <div
        className={`absolute left-0 top-0 bottom-0 w-1.5 cursor-ew-resize transition-colors z-50 flex items-center justify-center group ${
          theme === 'dark' ? 'hover:bg-blue-600/50' : 'hover:bg-blue-400/30'
        }`}
        onMouseDown={handleChatResizeStart}
      >
        <div
          className={`h-8 w-1 rounded transition-colors ${
            theme === 'dark'
              ? 'bg-zinc-700 group-hover:bg-blue-500'
              : 'bg-zinc-300 group-hover:bg-blue-500'
          }`}
        ></div>
      </div>
      <div
        className={`h-12 flex items-center justify-between px-3 shrink-0 border-b ${
          theme === 'dark' ? 'border-zinc-800' : 'border-zinc-200'
        }`}
      >
        <div className="flex items-center gap-2 overflow-hidden">
          <div className="relative">
            <select
              value={chatModel}
              onChange={(e) => setChatModel(e.target.value)}
              className={`text-xs border rounded pl-2 pr-6 py-1 appearance-none outline-none focus:border-blue-500 cursor-pointer max-w-[180px] truncate ${
                theme === 'dark'
                  ? 'bg-zinc-800 text-zinc-300 border-zinc-700'
                  : 'bg-white text-zinc-800 border-zinc-300'
              }`}
            >
              {apiConfigs
                .filter((c) => c.type === 'Chat')
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.provider} ({c.modelName})
                  </option>
                ))}
            </select>
            <div className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none">
              <div className={`w-1.5 h-1.5 rounded-full ${getStatusColor(chatModel)}`}></div>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={createNewChat}
            className={`p-1.5 rounded ${
              theme === 'dark'
                ? 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100'
            }`}
            title="新对话"
          >
            <icons.Plus size={16} />
          </Button>
          {chatSessions.length > 1 && (
            <div className="relative">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setChatSessionDropdownOpen(!chatSessionDropdownOpen)}
                className={`p-1.5 rounded ${
                  theme === 'dark'
                    ? 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                    : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100'
                }`}
              >
                <icons.History size={16} />
              </Button>
              {chatSessionDropdownOpen && (
                <div
                  className={`absolute right-0 top-full mt-1 w-48 rounded-lg shadow-xl py-1 z-50 border ${
                    theme === 'dark' ? 'bg-[#18181b] border-zinc-700' : 'bg-white border-zinc-200'
                  }`}
                  onMouseLeave={() => setChatSessionDropdownOpen(false)}
                >
                  {chatSessions.map((s) => (
                    <div
                      key={s.id}
                      className={`flex items-center justify-between px-3 py-2 text-xs cursor-pointer ${
                        currentChatId === s.id
                          ? theme === 'dark'
                            ? 'bg-zinc-800 text-white'
                            : 'bg-zinc-100 text-zinc-900'
                          : theme === 'dark'
                            ? 'text-zinc-400 hover:bg-zinc-800/50'
                            : 'text-zinc-500 hover:bg-zinc-100'
                      }`}
                      onClick={() => {
                        setCurrentChatId(s.id);
                        setChatSessionDropdownOpen(false);
                      }}
                    >
                      <span className="truncate flex-1">{s.title}</span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          handleDeleteChatSession(e, s.id);
                        }}
                        className={`p-1 ${
                          theme === 'dark'
                            ? 'text-zinc-600 hover:text-red-500'
                            : 'text-zinc-400 hover:text-red-500'
                        }`}
                      >
                        <icons.X size={10} />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsChatOpen(false)}
            className={`p-1.5 rounded ${
              theme === 'dark'
                ? 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100'
            }`}
          >
            <icons.ChevronRight size={16} />
          </Button>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-4 select-text">
        {currentSession?.messages.map((msg: ChatMessage, index: number) => (
          <div
            key={msg.id ?? `${msg.timestamp ?? 'msg'}-${index}`}
            className={`flex gap-3 select-text ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}
          >
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 select-none ${msg.role === 'user' ? 'bg-blue-600' : 'bg-green-600'}`}
            >
              {msg.role === 'user' ? (
                <icons.User size={16} className="text-white" />
              ) : (
                <icons.Bot size={16} className="text-white" />
              )}
            </div>
            <div
              className={`flex flex-col gap-1 max-w-[85%] select-text ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              {msg.files && msg.files.length > 0 && (
                <div
                  className={`flex flex-wrap gap-2 mb-1 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {msg.files.map((f: ChatFile, i: number) => {
                    const fileContent = typeof f.content === 'string' ? f.content : '';
                    return (
                      <div
                        key={i}
                        className={`rounded p-1 border flex items-center gap-1 ${
                          theme === 'dark'
                            ? 'bg-zinc-800 border-zinc-700'
                            : 'bg-zinc-100 border-zinc-300'
                        }`}
                      >
                        {f.isImage ? (
                          <img
                            src={fileContent}
                            className="w-16 h-16 object-cover rounded"
                            alt={f.name}
                          />
                        ) : f.isVideo ? (
                          <video
                            src={fileContent}
                            controls
                            className={`max-w-full rounded-lg bg-black max-h-[300px] border ${
                              theme === 'dark' ? 'border-zinc-700' : 'border-zinc-300'
                            }`}
                            playsInline
                          />
                        ) : f.isAudio ? (
                          <div
                            className={`w-12 h-12 rounded flex flex-col items-center justify-center ${
                              theme === 'dark'
                                ? 'bg-zinc-800 border border-zinc-700 text-zinc-400'
                                : 'bg-zinc-100 border border-zinc-300 text-zinc-500'
                            }`}
                          >
                            <icons.FileAudio size={16} />
                            <span className="text-[8px] mt-1">音频</span>
                          </div>
                        ) : f.isPDF ? (
                          <div
                            className={`w-12 h-12 rounded flex flex-col items-center justify-center ${
                              theme === 'dark'
                                ? 'bg-zinc-800 border border-zinc-700 text-zinc-400'
                                : 'bg-zinc-100 border border-zinc-300 text-zinc-500'
                            }`}
                          >
                            <icons.FileText size={16} />
                            <span className="text-[8px] mt-1">PDF</span>
                          </div>
                        ) : f.isDoc ? (
                          <div
                            className={`w-12 h-12 rounded flex flex-col items-center justify-center ${
                              theme === 'dark'
                                ? 'bg-zinc-800 border border-zinc-700 text-zinc-400'
                                : 'bg-zinc-100 border border-zinc-300 text-zinc-500'
                            }`}
                          >
                            <icons.FileText size={16} />
                            <span className="text-[8px] mt-1">DOC</span>
                          </div>
                        ) : f.isExcel ? (
                          <div
                            className={`w-12 h-12 rounded flex flex-col items-center justify-center ${
                              theme === 'dark'
                                ? 'bg-zinc-800 border border-zinc-700 text-zinc-400'
                                : 'bg-zinc-100 border border-zinc-300 text-zinc-500'
                            }`}
                          >
                            <icons.FileText size={16} />
                            <span className="text-[8px] mt-1">XLS</span>
                          </div>
                        ) : (
                          <div
                            className={`w-12 h-12 rounded flex flex-col items-center justify-center ${
                              theme === 'dark'
                                ? 'bg-zinc-800 border border-zinc-700 text-zinc-400'
                                : 'bg-zinc-100 border border-zinc-300 text-zinc-500'
                            }`}
                          >
                            <icons.FileText size={16} />
                            <span className="text-[8px] mt-1 max-w-full truncate px-1">
                              {f.fileExt || f.name.split('.').pop() || '文件'}
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
              {(msg.content || (msg.files && msg.files.length > 0)) && (
                <div
                  className={`rounded-2xl px-4 py-2 text-sm select-text break-words whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? theme === 'dark'
                        ? 'bg-zinc-800 text-white rounded-tr-none'
                        : 'bg-zinc-300 text-zinc-900 rounded-tr-none'
                      : theme === 'dark'
                        ? 'bg-zinc-800/50 text-zinc-300 rounded-tl-none border border-zinc-800'
                        : 'bg-zinc-100 text-zinc-800 rounded-tl-none border border-zinc-200'
                  }`}
                  style={{ userSelect: 'text', cursor: 'text' }}
                >
                  {msg.isError ? (
                    <span
                      className="text-red-500 select-text cursor-text"
                      style={{ userSelect: 'text', cursor: 'text' }}
                    >
                      {msg.content}
                    </span>
                  ) : msg.content ? (
                    <div
                      className="markdown-body"
                      dangerouslySetInnerHTML={{ __html: marked.parse(msg.content) }}
                      style={{ userSelect: 'text', cursor: 'text' }}
                    ></div>
                  ) : null}
                </div>
              )}
            </div>
          </div>
        ))}
        {isChatSending && (
          <div className="flex gap-3">
            <div className="w-8 h-8 rounded-full bg-green-600 flex items-center justify-center shrink-0">
              <icons.Bot size={16} className="text-white" />
            </div>
            <div
              className={`rounded-2xl rounded-tl-none px-4 py-2 border flex items-center ${
                theme === 'dark' ? 'bg-zinc-800/50 border-zinc-800' : 'bg-zinc-100 border-zinc-200'
              }`}
            >
              <div className="flex gap-1">
                <div
                  className="w-1.5 h-1.5 bg-zinc-500 rounded-full animate-bounce"
                  style={{ animationDelay: '0s' }}
                ></div>
                <div
                  className="w-1.5 h-1.5 bg-zinc-500 rounded-full animate-bounce"
                  style={{ animationDelay: '0.2s' }}
                ></div>
                <div
                  className="w-1.5 h-1.5 bg-zinc-500 rounded-full animate-bounce"
                  style={{ animationDelay: '0.4s' }}
                ></div>
              </div>
            </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>
      <div
        className={`p-3 border-t ${
          theme === 'dark' ? 'border-zinc-800 bg-[#121214]' : 'border-zinc-200 bg-zinc-50'
        }`}
      >
        {chatFiles.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pb-2 mb-2 custom-scrollbar">
            {chatFiles.map((f: ChatFile, i: number) => {
              const fileContent = typeof f.content === 'string' ? f.content : '';
              return (
                <div key={i} className="relative group shrink-0">
                  {f.isImage ? (
                    <img
                      src={fileContent}
                      className={`w-12 h-12 object-cover rounded border ${
                        theme === 'dark' ? 'border-zinc-700' : 'border-zinc-300'
                      }`}
                      alt={f.name}
                    />
                  ) : f.isVideo ? (
                    <video
                      src={fileContent}
                      className={`w-16 h-12 object-cover rounded border bg-black ${
                        theme === 'dark' ? 'border-zinc-700' : 'border-zinc-300'
                      }`}
                      muted
                      playsInline
                    />
                  ) : f.isAudio ? (
                    <div
                      className={`w-12 h-12 rounded flex flex-col items-center justify-center ${
                        theme === 'dark'
                          ? 'bg-zinc-800 border border-zinc-700 text-zinc-400'
                          : 'bg-zinc-100 border border-zinc-300 text-zinc-500'
                      }`}
                    >
                      <icons.FileAudio size={16} />
                      <span className="text-[8px] mt-1">音频</span>
                    </div>
                  ) : f.isPDF ? (
                    <div
                      className={`w-12 h-12 rounded flex flex-col items-center justify-center ${
                        theme === 'dark'
                          ? 'bg-zinc-800 border border-zinc-700 text-zinc-400'
                          : 'bg-zinc-100 border border-zinc-300 text-zinc-500'
                      }`}
                    >
                      <icons.FileText size={16} />
                      <span className="text-[8px] mt-1">PDF</span>
                    </div>
                  ) : f.isDoc ? (
                    <div
                      className={`w-12 h-12 rounded flex flex-col items-center justify-center ${
                        theme === 'dark'
                          ? 'bg-zinc-800 border border-zinc-700 text-zinc-400'
                          : 'bg-zinc-100 border border-zinc-300 text-zinc-500'
                      }`}
                    >
                      <icons.FileText size={16} />
                      <span className="text-[8px] mt-1">DOC</span>
                    </div>
                  ) : f.isExcel ? (
                    <div
                      className={`w-12 h-12 rounded flex flex-col items-center justify-center ${
                        theme === 'dark'
                          ? 'bg-zinc-800 border border-zinc-700 text-zinc-400'
                          : 'bg-zinc-100 border border-zinc-300 text-zinc-500'
                      }`}
                    >
                      <icons.FileText size={16} />
                      <span className="text-[8px] mt-1">XLS</span>
                    </div>
                  ) : (
                    <div
                      className={`w-12 h-12 rounded flex flex-col items-center justify-center ${
                        theme === 'dark'
                          ? 'bg-zinc-800 border border-zinc-700 text-zinc-400'
                          : 'bg-zinc-100 border border-zinc-300 text-zinc-500'
                      }`}
                    >
                      <icons.FileText size={16} />
                      <span className="text-[8px] mt-1 max-w-full truncate px-1">
                        {f.fileExt || f.name.split('.').pop() || '文件'}
                      </span>
                    </div>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => removeChatFile(i)}
                    className={`absolute -top-1 -right-1 rounded-full p-0.5 border opacity-0 group-hover:opacity-100 transition-opacity ${
                      theme === 'dark'
                        ? 'bg-zinc-900 text-zinc-400 hover:text-white border-zinc-700'
                        : 'bg-white text-zinc-500 hover:text-zinc-900 border-zinc-300'
                    }`}
                  >
                    <icons.X size={10} />
                  </Button>
                </div>
              );
            })}
          </div>
        )}
        <div
          className={`relative rounded-xl flex items-end p-2 focus-within:border-blue-500/50 transition-colors border ${
            theme === 'dark' ? 'bg-zinc-800/50 border-zinc-700' : 'bg-white border-zinc-300'
          }`}
        >
          <label
            className={`p-2 cursor-pointer transition-colors ${
              theme === 'dark'
                ? 'text-zinc-400 hover:text-white'
                : 'text-zinc-500 hover:text-zinc-900'
            }`}
            title="上传文件"
          >
            <icons.Paperclip size={18} />
            <input
              type="file"
              multiple
              className="hidden"
              onChange={handleChatFileUpload}
              accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.md,.js,.py,.html,.css,.json,.csv"
            />
          </label>
          <textarea
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            onKeyDown={(e: KeyboardEvent<HTMLTextAreaElement>) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendChatMessage();
              }
            }}
            placeholder="发送消息..."
            className={`w-full bg-transparent text-sm resize-none outline-none max-h-32 py-2 px-1 custom-scrollbar ${
              theme === 'dark'
                ? 'text-white placeholder-zinc-500'
                : 'text-zinc-800 placeholder-zinc-400'
            }`}
            rows={1}
            style={{ minHeight: '36px' }}
          />
          <Button
            variant="ghost"
            size="sm"
            onClick={sendChatMessage}
            disabled={(!chatInput.trim() && chatFiles.length === 0) || isChatSending}
            className={`p-2 rounded-lg transition-all mb-0.5 ${
              (!chatInput.trim() && chatFiles.length === 0) || isChatSending
                ? 'opacity-50 bg-transparent text-zinc-400'
                : 'bg-blue-600 text-white hover:bg-blue-500'
            }`}
          >
            <icons.Send size={16} />
          </Button>
        </div>
        <div
          className={`text-[10px] text-center mt-2 ${theme === 'dark' ? 'text-zinc-600' : 'text-zinc-500'}`}
        >
          支持 MP4/MP3/PDF/Doc/Excel/Code 等格式 • Enter 发送
        </div>
      </div>
    </div>
  );
}
