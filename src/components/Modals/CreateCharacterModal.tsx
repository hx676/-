import type { ApiConfig } from '../../stores/apiConfigStore';
import type { HistoryItem as HistoryItemType } from '../../domains/types/historyTypes';
import type { IconsMap } from '../../constants/icons';
import { Button } from '../ui/button';

type CreateCharacterModalProps = {
  createCharacterOpen: boolean;
  theme: string;
  setCreateCharacterOpen: (value: boolean) => void;
  createCharacterVideoSourceType: string;
  setCreateCharacterVideoSourceType: (value: string) => void;
  setCreateCharacterSelectedTaskId: (value: string) => void;
  setCreateCharacterVideoUrl: (value: string) => void;
  setCreateCharacterVideoError: (value: string | null) => void;
  createCharacterVideoUrl: string;
  createCharacterSelectedTaskId: string;
  createCharacterHistoryDropdownOpen: boolean;
  setCreateCharacterHistoryDropdownOpen: (value: boolean) => void;
  history: HistoryItemType[];
  historyMap: Map<string, HistoryItemType>;
  createCharacterVideoError: string | null;
  createCharacterStartSecond: number;
  setCreateCharacterStartSecond: (value: number) => void;
  createCharacterEndSecond: number;
  setCreateCharacterEndSecond: (value: number) => void;
  createCharacterEndpoint: string;
  setCreateCharacterEndpoint: (value: string) => void;
  apiConfigs: ApiConfig[];
  createCharacter: (...args: unknown[]) => Promise<unknown> | void;
  createCharacterSubmitting: boolean;
  setCreateCharacterSubmitting: (value: boolean) => void;
  icons: IconsMap;
};

export function CreateCharacterModal({
  createCharacterOpen,
  theme,
  setCreateCharacterOpen,
  createCharacterVideoSourceType,
  setCreateCharacterVideoSourceType,
  setCreateCharacterSelectedTaskId,
  setCreateCharacterVideoUrl,
  setCreateCharacterVideoError,
  createCharacterVideoUrl,
  createCharacterSelectedTaskId,
  createCharacterHistoryDropdownOpen,
  setCreateCharacterHistoryDropdownOpen,
  history,
  historyMap,
  createCharacterVideoError,
  createCharacterStartSecond,
  setCreateCharacterStartSecond,
  createCharacterEndSecond,
  setCreateCharacterEndSecond,
  createCharacterEndpoint,
  setCreateCharacterEndpoint,
  apiConfigs,
  createCharacter,
  createCharacterSubmitting,
  setCreateCharacterSubmitting,
  icons,
}: CreateCharacterModalProps) {
  if (!createCharacterOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-black/50 z-[100] flex items-center justify-center"
      onClick={() => setCreateCharacterOpen(false)}
    >
      <div
        className={`w-[500px] max-h-[90vh] overflow-y-auto rounded-lg shadow-2xl flex flex-col ${
          theme === 'dark' ? 'bg-[#121214] border-zinc-800' : 'bg-white border-zinc-200'
        } border`}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`p-4 border-b flex justify-between items-center ${
            theme === 'dark' ? 'border-zinc-800' : 'border-zinc-200'
          }`}
        >
          <h3
            className={`font-bold text-sm ${theme === 'dark' ? 'text-zinc-300' : 'text-zinc-700'}`}
          >
            新建角色
          </h3>
          <Button
            variant="ghost"
            size="sm"
            className="h-6 w-6 p-0"
            onClick={() => setCreateCharacterOpen(false)}
          >
            <icons.X size={16} className={theme === 'dark' ? 'text-zinc-500' : 'text-zinc-400'} />
          </Button>
        </div>
        <div className="p-4 space-y-4">
          {/* 视频源选择 */}
          <div>
            <label
              className={`block text-xs mb-2 ${
                theme === 'dark' ? 'text-zinc-300' : 'text-zinc-700'
              }`}
            >
              视频源
            </label>
            <div className="flex gap-2 mb-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setCreateCharacterVideoSourceType('url');
                  setCreateCharacterSelectedTaskId('');
                }}
                className={`px-3 py-1.5 text-xs rounded transition-colors ${
                  createCharacterVideoSourceType === 'url'
                    ? theme === 'dark'
                      ? 'bg-blue-600 text-white'
                      : 'bg-blue-500 text-white'
                    : theme === 'dark'
                      ? 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'
                      : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                }`}
              >
                输入视频 URL
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setCreateCharacterVideoSourceType('history');
                  setCreateCharacterVideoUrl('');
                  setCreateCharacterVideoError(null);
                }}
                className={`px-3 py-1.5 text-xs rounded transition-colors ${
                  createCharacterVideoSourceType === 'history'
                    ? theme === 'dark'
                      ? 'bg-blue-600 text-white'
                      : 'bg-blue-500 text-white'
                    : theme === 'dark'
                      ? 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'
                      : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                }`}
              >
                从历史记录选择
              </Button>
            </div>

            {createCharacterVideoSourceType === 'url' ? (
              <input
                type="text"
                value={createCharacterVideoUrl}
                onChange={(e) => setCreateCharacterVideoUrl(e.target.value)}
                placeholder="输入视频 URL..."
                className={`w-full px-3 py-2 text-xs rounded border outline-none ${
                  theme === 'dark'
                    ? 'bg-zinc-900 border-zinc-700 text-zinc-200 placeholder-zinc-600'
                    : 'bg-white border-zinc-300 text-zinc-800 placeholder-zinc-400'
                }`}
              />
            ) : (
              <div className="relative">
                {/* 自定义下拉框触发器 */}
                <div
                  onClick={() =>
                    setCreateCharacterHistoryDropdownOpen(!createCharacterHistoryDropdownOpen)
                  }
                  className={`w-full px-3 py-2 text-xs rounded border outline-none cursor-pointer flex items-center justify-between ${
                    theme === 'dark'
                      ? 'bg-zinc-900 border-zinc-700 text-zinc-200'
                      : 'bg-white border-zinc-300 text-zinc-800'
                  }`}
                >
                  <span className={createCharacterSelectedTaskId ? '' : 'opacity-60'}>
                    {createCharacterSelectedTaskId
                      ? (() => {
                          const item = historyMap.get(createCharacterSelectedTaskId);
                          return item
                            ? `${item.prompt?.slice(0, 40) || '未命名'} - ${item.time}`
                            : '选择历史记录中的视频...';
                        })()
                      : '选择历史记录中的视频...'}
                  </span>
                  <icons.ChevronDown
                    size={14}
                    className={`transition-transform ${createCharacterHistoryDropdownOpen ? 'rotate-180' : ''}`}
                  />
                </div>

                {/* 下拉列表 - 带缩略图 */}
                {createCharacterHistoryDropdownOpen && (
                  <div
                    className={`absolute z-50 w-full mt-1 rounded-lg border shadow-xl max-h-80 overflow-y-auto custom-scrollbar ${
                      theme === 'dark' ? 'bg-zinc-900 border-zinc-700' : 'bg-white border-zinc-300'
                    }`}
                  >
                    {history.filter((h) => h.type === 'video' && h.status === 'completed' && h.url)
                      .length === 0 ? (
                      <div
                        className={`p-4 text-xs text-center ${
                          theme === 'dark' ? 'text-zinc-500' : 'text-zinc-400'
                        }`}
                      >
                        暂无已完成的视频
                      </div>
                    ) : (
                      history
                        .filter((h) => h.type === 'video' && h.status === 'completed' && h.url)
                        .map((item) => (
                          <div
                            key={item.id}
                            onClick={() => {
                              setCreateCharacterSelectedTaskId(item.id);
                              setCreateCharacterHistoryDropdownOpen(false);
                              // 自动填充URL
                              if (item.url) {
                                setCreateCharacterVideoSourceType('url');
                                setCreateCharacterVideoUrl(item.url);
                                setCreateCharacterSelectedTaskId('');
                              }
                            }}
                            className={`flex items-center gap-3 p-2 cursor-pointer transition-colors ${
                              theme === 'dark' ? 'hover:bg-zinc-800' : 'hover:bg-zinc-100'
                            }`}
                          >
                            {/* 视频缩略图 */}
                            <div
                              className={`w-20 h-12 flex-shrink-0 rounded overflow-hidden ${
                                theme === 'dark' ? 'bg-zinc-800' : 'bg-zinc-200'
                              }`}
                            >
                              <video
                                src={item.url || item.originalUrl}
                                className="w-full h-full object-cover"
                                muted
                                preload="metadata"
                                onLoadedMetadata={(e) => {
                                  // 跳到第一帧作为缩略图
                                  e.currentTarget.currentTime = 0.1;
                                }}
                              />
                            </div>
                            {/* 视频信息 */}
                            <div className="flex-1 min-w-0">
                              <div
                                className={`text-xs font-medium truncate ${
                                  theme === 'dark' ? 'text-zinc-200' : 'text-zinc-800'
                                }`}
                              >
                                {item.prompt?.slice(0, 50) || '未命名视频'}
                              </div>
                              <div
                                className={`text-[10px] mt-0.5 flex items-center gap-2 ${
                                  theme === 'dark' ? 'text-zinc-500' : 'text-zinc-400'
                                }`}
                              >
                                <span>{item.modelName || '未知模型'}</span>
                                <span>•</span>
                                <span>{item.time}</span>
                              </div>
                            </div>
                          </div>
                        ))
                    )}
                  </div>
                )}

                {/* 点击外部关闭下拉框 */}
                {createCharacterHistoryDropdownOpen && (
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setCreateCharacterHistoryDropdownOpen(false)}
                  />
                )}
              </div>
            )}

            {/* 视频预览区域 */}
            {(() => {
              let currentVideoUrl = null;
              if (createCharacterVideoSourceType === 'url' && createCharacterVideoUrl.trim()) {
                currentVideoUrl = createCharacterVideoUrl.trim();
              } else if (
                createCharacterVideoSourceType === 'history' &&
                createCharacterSelectedTaskId
              ) {
                const selectedHistoryItem = historyMap.get(createCharacterSelectedTaskId);
                if (selectedHistoryItem && selectedHistoryItem.url) {
                  currentVideoUrl = selectedHistoryItem.url;
                }
              }

              return currentVideoUrl ? (
                <div className="mt-2 mb-2">
                  <video
                    key={currentVideoUrl}
                    controls
                    crossOrigin="anonymous"
                    className="w-full h-40 object-contain bg-black rounded-lg"
                    src={currentVideoUrl}
                    onError={(e) => {
                      console.error('视频加载失败:', currentVideoUrl, e);
                      setCreateCharacterVideoError('无法加载视频预览，请检查链接有效性或跨域限制');
                    }}
                    onLoadStart={() => {
                      // 清除错误提示
                      setCreateCharacterVideoError(null);
                    }}
                    onLoadedData={() => {
                      // 视频加载成功，清除错误
                      setCreateCharacterVideoError(null);
                    }}
                  />
                  {createCharacterVideoError && (
                    <div className="text-red-500 text-xs mt-1 text-center">
                      {createCharacterVideoError}
                    </div>
                  )}
                </div>
              ) : null;
            })()}
          </div>

          {/* 时间范围 */}
          <div>
            <label
              className={`block text-xs mb-2 ${
                theme === 'dark' ? 'text-zinc-300' : 'text-zinc-700'
              }`}
            >
              时间范围（秒，间隔需在 1-3 秒之间）
            </label>
            <div className="flex gap-2 items-center">
              <input
                type="number"
                min="0"
                step="0.1"
                value={createCharacterStartSecond}
                onChange={(e) => setCreateCharacterStartSecond(parseFloat(e.target.value) || 0)}
                className={`w-20 px-2 py-1.5 text-xs rounded border outline-none ${
                  theme === 'dark'
                    ? 'bg-zinc-900 border-zinc-700 text-zinc-200'
                    : 'bg-white border-zinc-300 text-zinc-800'
                }`}
              />
              <span className={`text-xs ${theme === 'dark' ? 'text-zinc-400' : 'text-zinc-500'}`}>
                到
              </span>
              <input
                type="number"
                min="0"
                step="0.1"
                value={createCharacterEndSecond}
                onChange={(e) => setCreateCharacterEndSecond(parseFloat(e.target.value) || 0)}
                className={`w-20 px-2 py-1.5 text-xs rounded border outline-none ${
                  theme === 'dark'
                    ? 'bg-zinc-900 border-zinc-700 text-zinc-200'
                    : 'bg-white border-zinc-300 text-zinc-800'
                }`}
              />
              <span className={`text-xs ${theme === 'dark' ? 'text-zinc-400' : 'text-zinc-500'}`}>
                秒（间隔: {(createCharacterEndSecond - createCharacterStartSecond).toFixed(1)}s）
              </span>
            </div>
          </div>

          {/* 高级设置：API 接口地址 */}
          <div>
            <label
              className={`block text-xs mb-2 ${
                theme === 'dark' ? 'text-zinc-300' : 'text-zinc-700'
              }`}
            >
              API 接口地址 (API Endpoint)
            </label>
            <input
              type="text"
              value={createCharacterEndpoint}
              onChange={(e) => setCreateCharacterEndpoint(e.target.value)}
              placeholder="例如: https://your-domain.com/sora/v1/characters"
              className={`w-full px-3 py-2 text-xs rounded border outline-none font-mono ${
                theme === 'dark'
                  ? 'bg-zinc-900 border-zinc-700 text-zinc-200 placeholder-zinc-600'
                  : 'bg-white border-zinc-300 text-zinc-800 placeholder-zinc-400'
              }`}
              onFocus={(e) => {
                // 如果为空，自动填充默认值
                if (!e.target.value) {
                  const soraConfig = apiConfigs.find(
                    (c) => c.type === 'Video' && (c.id === 'sora-2' || c.id === 'sora-2-pro'),
                  );
                  const baseUrl = '/api';
                  setCreateCharacterEndpoint(`${baseUrl}/sora/v1/characters`);
                }
              }}
            />
            <p
              className={`text-[10px] mt-1 ${theme === 'dark' ? 'text-zinc-500' : 'text-zinc-400'}`}
            >
              默认自动填充，可根据服务商要求修改路径
            </p>
          </div>

          {/* 提交按钮 */}
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setCreateCharacterOpen(false)}
              className={`px-4 py-2 text-xs rounded transition-colors ${
                theme === 'dark'
                  ? 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                  : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
              }`}
            >
              取消
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={async () => {
                if (createCharacterVideoSourceType === 'url' && !createCharacterVideoUrl.trim()) {
                  alert('请输入视频 URL');
                  return;
                }
                if (
                  createCharacterVideoSourceType === 'history' &&
                  !createCharacterSelectedTaskId
                ) {
                  alert('请选择历史记录中的视频');
                  return;
                }
                if (
                  createCharacterEndSecond - createCharacterStartSecond < 1 ||
                  createCharacterEndSecond - createCharacterStartSecond > 3
                ) {
                  alert('时间范围必须在 1-3 秒之间');
                  return;
                }
                setCreateCharacterSubmitting(true);
                try {
                  // 优先使用用户手动输入的 API 地址，如果为空则使用默认地址
                  const endpointToUse = createCharacterEndpoint.trim() || null;

                  if (createCharacterVideoSourceType === 'url') {
                    await createCharacter(
                      createCharacterVideoUrl,
                      createCharacterStartSecond,
                      createCharacterEndSecond,
                      null,
                      endpointToUse,
                    );
                  } else {
                    await createCharacter(
                      '',
                      createCharacterStartSecond,
                      createCharacterEndSecond,
                      createCharacterSelectedTaskId,
                      endpointToUse,
                    );
                  }
                } finally {
                  setCreateCharacterSubmitting(false);
                }
              }}
              disabled={createCharacterSubmitting}
              className={`px-4 py-2 text-xs rounded transition-colors ${
                createCharacterSubmitting
                  ? 'bg-zinc-400 text-zinc-200 cursor-not-allowed'
                  : theme === 'dark'
                    ? 'bg-blue-600 text-white hover:bg-blue-500'
                    : 'bg-blue-500 text-white hover:bg-blue-600'
              }`}
            >
              {createCharacterSubmitting ? '创建中...' : '创建角色'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
