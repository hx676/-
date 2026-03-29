import type { ApiConfig } from '../../stores/apiConfigStore';
import type { CharacterLibraryItem } from '../../stores/characterStore';
import type { IconsMap } from '../../constants/icons';
import { Button } from '../ui/button';

type Updater<T> = T | ((prev: T) => T);

type CharactersPanelProps = {
  charactersOpen: boolean;
  theme: string;
  apiConfigs: ApiConfig[];
  setCreateCharacterEndpoint: (value: string) => void;
  setCreateCharacterOpen: (value: boolean) => void;
  setCharactersOpen: (value: boolean) => void;
  characterLibrary: CharacterLibraryItem[];
  setCharacterLibrary: (updater: Updater<CharacterLibraryItem[]>) => void;
  icons: IconsMap;
};

export function CharactersPanel({
  charactersOpen,
  theme,
  apiConfigs,
  setCreateCharacterEndpoint,
  setCreateCharacterOpen,
  setCharactersOpen,
  characterLibrary,
  setCharacterLibrary,
  icons,
}: CharactersPanelProps) {
  if (!charactersOpen) return null;

  return (
    <div
      className={`w-72 z-30 flex flex-col animate-in slide-in-from-left border-r transition-colors duration-300 ${
        theme === 'dark' ? 'bg-[#121214] border-zinc-800' : 'bg-zinc-50 border-zinc-200'
      }`}
    >
      <div
        className={`p-3 border-b flex justify-between items-center ${
          theme === 'dark' ? 'border-zinc-800' : 'border-zinc-200'
        }`}
      >
        <h3 className={`font-bold text-xs ${theme === 'dark' ? 'text-zinc-300' : 'text-zinc-700'}`}>
          Sora 角色库
        </h3>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              // 自动计算默认 endpoint
              const soraConfig = apiConfigs.find(
                (c) => c.type === 'Video' && (c.id === 'sora-2' || c.id === 'sora-2-pro'),
              );
              if (soraConfig) {
                const baseUrl = '/api';
                setCreateCharacterEndpoint(`${baseUrl}/sora/v1/characters`);
              } else {
                const baseUrl = '/api';
                setCreateCharacterEndpoint(`${baseUrl}/sora/v1/characters`);
              }
              setCreateCharacterOpen(true);
            }}
            className={`px-2 py-1 text-[10px] rounded transition-colors ${
              theme === 'dark'
                ? 'bg-blue-600 hover:bg-blue-500 text-white'
                : 'bg-blue-500 hover:bg-blue-600 text-white'
            }`}
          >
            新建角色
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-6 w-6 p-0"
            onClick={() => setCharactersOpen(false)}
          >
            <icons.X size={12} className={theme === 'dark' ? 'text-zinc-500' : 'text-zinc-400'} />
          </Button>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto custom-scrollbar p-3">
        {characterLibrary.length === 0 ? (
          <div
            className={`text-center py-8 text-sm ${
              theme === 'dark' ? 'text-zinc-500' : 'text-zinc-400'
            }`}
          >
            暂无角色，点击"新建角色"开始创建
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {characterLibrary.map((character) => (
              <div
                key={character.id}
                className={`group rounded-lg overflow-hidden border cursor-pointer hover:border-blue-500/50 transition-colors ${
                  theme === 'dark' ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-zinc-200'
                }`}
                onClick={() => {
                  const tag = ` @${character.username} `;
                  // 尝试找到当前激活的输入框
                  const activeElement = document.activeElement;
                  if (
                    activeElement instanceof HTMLTextAreaElement ||
                    activeElement instanceof HTMLInputElement
                  ) {
                    const textarea = activeElement;
                    const start = textarea.selectionStart || 0;
                    const end = textarea.selectionEnd || 0;
                    const text = textarea.value;
                    const newText = text.slice(0, start) + tag + text.slice(end);
                    textarea.value = newText;
                    const newCursorPos = start + tag.length;
                    textarea.setSelectionRange(newCursorPos, newCursorPos);
                    textarea.dispatchEvent(new Event('input', { bubbles: true }));
                    textarea.focus();
                  } else {
                    // 复制到剪贴板
                    navigator.clipboard.writeText(tag.trim()).then(() => {
                      alert(`已复制角色标签: ${tag.trim()}`);
                    });
                  }
                }}
              >
                <div className="aspect-square bg-zinc-800 relative group/char">
                  {character.profile_picture_url ? (
                    <img
                      src={character.profile_picture_url}
                      alt={character.username}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-zinc-500">
                      <icons.User size={24} />
                    </div>
                  )}
                  {/* 删除按钮 */}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (confirm(`确定要删除角色 "${character.username}" 吗？`)) {
                        const updated = characterLibrary.filter((c) => c.id !== character.id);
                        setCharacterLibrary(updated);
                      }
                    }}
                    className="absolute top-1 right-1 h-6 w-6 p-0 rounded-full bg-black/50 text-white opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600 z-10"
                    title="删除角色"
                  >
                    <icons.Trash2 size={12} />
                  </Button>
                </div>
                <div className="p-2 relative">
                  <p
                    className={`text-xs truncate flex items-center gap-1 ${
                      theme === 'dark' ? 'text-zinc-300' : 'text-zinc-700'
                    }`}
                  >
                    {character.username}
                    <span title="Sora 2 已同步">
                      <icons.LinkIcon size={12} className="text-green-500 shrink-0" />
                    </span>
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
