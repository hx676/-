import { User } from 'lucide-react';
import { createCharacterAsset } from '../../../../api/characters';
import type { GraphNode, GraphNodeByType } from '../../../../domains/types/graphTypes';
import type { CreateEntitySettings } from '../../../types';
import type { ApiConfig } from '../../../../stores/apiConfigStore';
import type { HistoryItem } from '../../../../domains/types/historyTypes';
import type { CharacterLibraryItem } from '../../../../stores/characterStore';

type Updater<T> = T | ((prev: T) => T);

type CreateEntityNodeProps = {
  node: GraphNodeByType<'create-character' | 'create-scene'>;
  theme: string;
  updateNodeSettings: (nodeId: string, updates: Partial<CreateEntitySettings>) => void;
  apiConfigs: ApiConfig[];
  getConnectedSourceNodeByType: (nodeId: string, types: string | string[]) => GraphNode | null;
  history: HistoryItem[];
  characterLibrary: CharacterLibraryItem[];
  setCharacterLibrary: (updater: Updater<CharacterLibraryItem[]>) => void;
  setSettingsOpen: (value: boolean) => void;
  createCharacterEndpoint: string;
};

export const CreateEntityNode = ({
  node,
  theme,
  updateNodeSettings,
  apiConfigs,
  getConnectedSourceNodeByType,
  history,
  characterLibrary,
  setCharacterLibrary,
  setSettingsOpen,
  createCharacterEndpoint,
}: CreateEntityNodeProps) => {
  const isCharacter = node.type === 'create-character';
  const title = isCharacter ? '创建角色' : '创建场景';

  // 解析旧数据：早期 create-scene 使用 timeRange（例如 "1,3"）
  const parseTimeRangeToSeconds = (tr?: string | number | null) => {
    if (!tr) return null;
    try {
      const cleaned = String(tr)
        .trim()
        .replace(/[，\s]+/g, ',')
        .replace(/[~\-–—]+/g, ',');
      const parts = cleaned
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (parts.length < 2) return null;
      const start = parseFloat(parts[0]);
      const end = parseFloat(parts[1]);
      if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
      return { start, end };
    } catch (e) {
      return null;
    }
  };
  const parsedRange = !isCharacter ? parseTimeRangeToSeconds(node.settings?.timeRange) : null;
  const uiStartSecond = node.settings?.startSecond ?? parsedRange?.start ?? 1;
  const uiEndSecond = node.settings?.endSecond ?? parsedRange?.end ?? 3;

  return (
    <div
      className={`relative w-full h-full flex flex-col transition-colors pointer-events-auto ${
        theme === 'dark' ? 'bg-zinc-900/80' : 'bg-zinc-100'
      }`}
    >
      <div
        className={`flex items-center gap-1.5 px-3 py-2 border-b text-xs font-semibold shrink-0 ${
          theme === 'dark' ? 'text-zinc-300' : 'text-zinc-700'
        }`}
      >
        <User size={12} className={isCharacter ? 'text-blue-500' : 'text-green-500'} />
        <span>{title}</span>
      </div>

      <div className="flex-1 flex flex-col gap-3 p-3 overflow-y-auto min-h-0">
        <div>
          <label className="text-[10px] block mb-1 text-zinc-500">
            {isCharacter ? '角色名称' : '场景名称'}
          </label>
          <input
            type="text"
            value={node.settings?.name || ''}
            onChange={(e) => updateNodeSettings(node.id, { name: e.target.value })}
            className={`w-full px-2 py-1 rounded text-xs border ${
              theme === 'dark'
                ? 'bg-zinc-800 border-zinc-700 text-zinc-200'
                : 'bg-white border-zinc-300 text-zinc-800'
            }`}
            placeholder={isCharacter ? '输入角色名称...' : '输入场景名称...'}
            onMouseDown={(e) => e.stopPropagation()}
          />
        </div>

        <div>
          <label className="text-[10px] block mb-1 text-zinc-500">
            时间范围（秒，间隔需在 1-3 秒之间）
          </label>
          <div className="flex gap-2 items-center flex-wrap">
            <input
              type="number"
              min="0"
              step="0.1"
              value={uiStartSecond}
              onChange={(e) =>
                updateNodeSettings(node.id, { startSecond: parseFloat(e.target.value) || 0 })
              }
              className={`w-20 px-2 py-1 rounded text-xs border ${
                theme === 'dark'
                  ? 'bg-zinc-800 border-zinc-700 text-zinc-200'
                  : 'bg-white border-zinc-300 text-zinc-800'
              }`}
              onMouseDown={(e) => e.stopPropagation()}
            />
            <span className={`text-xs ${theme === 'dark' ? 'text-zinc-400' : 'text-zinc-500'}`}>
              到
            </span>
            <input
              type="number"
              min="0"
              step="0.1"
              value={uiEndSecond}
              onChange={(e) =>
                updateNodeSettings(node.id, { endSecond: parseFloat(e.target.value) || 0 })
              }
              className={`w-20 px-2 py-1 rounded text-xs border ${
                theme === 'dark'
                  ? 'bg-zinc-800 border-zinc-700 text-zinc-200'
                  : 'bg-white border-zinc-300 text-zinc-800'
              }`}
              onMouseDown={(e) => e.stopPropagation()}
            />
            <span className={`text-xs ${theme === 'dark' ? 'text-zinc-400' : 'text-zinc-500'}`}>
              秒（间隔: {(uiEndSecond - uiStartSecond).toFixed(1)}s）
            </span>
            {!isCharacter && (
              <span
                className={`text-[10px] ${theme === 'dark' ? 'text-zinc-600' : 'text-zinc-500'}`}
              >
                （旧版时间截: {node.settings?.timeRange || '无'}）
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 进度条显示 */}
      {node.settings?.isCreating && (
        <div className="px-3 py-2 border-t shrink-0">
          <div className="flex items-center gap-2 mb-2">
            <div className="flex-1">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] text-zinc-500">{title}中...</span>
                <span className="text-[10px] text-zinc-500">
                  {node.settings?.createProgress || 0}%
                </span>
              </div>
              <div
                className={`w-full h-1.5 rounded-full overflow-hidden ${
                  theme === 'dark' ? 'bg-zinc-800' : 'bg-zinc-200'
                }`}
              >
                <div
                  className="h-full bg-blue-500 transition-all duration-300"
                  style={{ width: `${node.settings?.createProgress || 0}%` }}
                />
              </div>
            </div>
          </div>
          {node.settings?.createError && (
            <div className="text-[10px] text-red-500 mt-1">{node.settings.createError}</div>
          )}
        </div>
      )}

      <div className="px-3 py-2 border-t shrink-0">
        <button
          className={`w-full py-2 rounded text-xs font-medium transition-colors ${
            node.settings?.isCreating
              ? 'bg-zinc-400 cursor-not-allowed text-white'
              : theme === 'dark'
                ? 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white'
                : 'bg-blue-600 hover:bg-blue-500 text-white'
          }`}
          onMouseDown={(e) => e.stopPropagation()}
          type="button"
          disabled={node.settings?.isCreating}
          onClick={async () => {
            const name = node.settings?.name || '';

            if (!name || name.trim().length === 0) {
              alert(`请填写${isCharacter ? '角色' : '场景'}名称`);
              return;
            }

            // 如果是角色，使用Sora角色库API创建（完全复用Sora角色库逻辑）
            if (isCharacter) {
              const startSecond = uiStartSecond ?? 1;
              const endSecond = uiEndSecond ?? 3;

              // 验证时间范围
              if (endSecond - startSecond < 1 || endSecond - startSecond > 3) {
                alert('时间范围必须在 1-3 秒之间');
                return;
              }

              // 获取关联的视频节点
              const videoNode = getConnectedSourceNodeByType(node.id, 'generate-character-video');

              if (!videoNode) {
                alert('找不到关联的视频节点');
                return;
              }

              if (videoNode.type !== 'generate-character-video') {
                alert('关联的视频节点类型不正确');
                return;
              }
              const videoUrl = videoNode.settings?.videoUrl || videoNode.content || '';
              if (!videoUrl) {
                alert('视频节点没有视频URL');
                return;
              }

              // 从历史记录中查找是否有对应的 taskId（优先使用 from_task）
              let fromTaskId = null;
              const historyItem = history.find(
                (h) =>
                  h.type === 'video' &&
                  h.sourceNodeId === videoNode.id &&
                  h.status === 'completed' &&
                  h.remoteTaskId,
              );
              if (historyItem && historyItem.remoteTaskId) {
                fromTaskId = historyItem.remoteTaskId;
                console.log('[Create Character Node] Found taskId from history:', fromTaskId);
              }

              // 设置创建状态
              updateNodeSettings(node.id, {
                isCreating: true,
                createProgress: 10,
                createError: null,
              });

              // 使用与Sora角色库完全相同的逻辑
              try {
                // 1. 获取配置
                const soraConfig = apiConfigs.find(
                  (c) => c.type === 'Video' && (c.id === 'sora-2' || c.id === 'sora-2-pro'),
                );
                if (!soraConfig) {
                  updateNodeSettings(node.id, {
                    isCreating: false,
                    createError: '未找到 Sora 2 模型配置',
                  });
                  alert('未找到 Sora 2 模型配置，请先在设置中配置 Sora 2 或 Sora 2 Pro');
                  return;
                }

                // 更新进度
                updateNodeSettings(node.id, { createProgress: 30 });

                // 2. 自动构造 endpoint
                const endpoint =
                  createCharacterEndpoint && createCharacterEndpoint.trim()
                    ? createCharacterEndpoint.trim()
                    : '/api/characters';

                // 3. 构造 Body（优先使用 from_task，否则使用 url）
                const timestamps = `${startSecond},${endSecond}`;
                const payload = fromTaskId
                  ? { from_task: fromTaskId, timestamps }
                  : { url: videoUrl, timestamps };

                // 更新进度
                updateNodeSettings(node.id, { createProgress: 50 });

                // 4. 详细调试日志
                console.log('[Create Character Node] Request Details:', {
                  endpoint,
                  payload,
                  fromTaskId,
                  videoUrl: fromTaskId ? 'N/A (using from_task)' : videoUrl,
                });

                // 更新进度
                updateNodeSettings(node.id, { createProgress: 70 });

                // 5. 发送请求
                const data = await createCharacterAsset(payload, endpoint);
                console.log('[Create Character Node] Success:', data);

                updateNodeSettings(node.id, { createProgress: 90 });

                // 更新进度
                updateNodeSettings(node.id, { createProgress: 100 });

                // 7. 保存到角色库（与Sora角色库完全一致）
                if (data.id && data.username) {
                  const newCharacter = {
                    id: data.id,
                    username: data.username,
                    profile_picture_url: data.profile_picture_url || '',
                    permalink: data.permalink || '',
                  };

                  const updated = [...characterLibrary, newCharacter];
                  setCharacterLibrary(updated);

                  // 延迟一下再清除状态，让用户看到成功
                  setTimeout(() => {
                    updateNodeSettings(node.id, {
                      isCreating: false,
                      createProgress: 0,
                      createError: null,
                    });
                    alert(`角色 "${data.username}" 创建成功！`);
                  }, 500);
                } else {
                  throw new Error('返回数据缺少 id 或 username');
                }
              } catch (err) {
                console.error('[Create Character Node] Failed:', err);
                let msg = err.message;

                // 特殊处理：原任务已过期或无法访问
                if (msg === 'TASK_NOT_FOUND') {
                  updateNodeSettings(node.id, {
                    isCreating: false,
                    createProgress: 0,
                    createError: '原任务已过期或无法访问',
                  });
                  alert(
                    '创建失败：原任务已过期或无法访问。\n\n请尝试获取该视频的下载链接，使用"输入视频 URL"方式重新创建。',
                  );
                  return;
                }

                // 处理网络错误
                if (
                  msg.includes('Failed to fetch') ||
                  err.name === 'TypeError' ||
                  err.message.includes('NetworkError')
                ) {
                  msg =
                    '连接失败。可能原因：\n\n1. API 地址填写错误\n   - 请检查 API 接口地址是否多余了 "/sora" 前缀\n   - 有些服务商的路径可能不同，请询问服务商 Sora 角色创建接口的准确路径\n\n2. 跨域限制 (CORS)\n   - 请尝试安装 Allow CORS 浏览器插件\n\n3. 网络问题\n   - 请检查网络连接';
                }

                updateNodeSettings(node.id, {
                  isCreating: false,
                  createProgress: 0,
                  createError: msg,
                });
                alert(`创建角色失败: ${msg}`);
              }
            } else {
              const startSecond = uiStartSecond ?? 1;
              const endSecond = uiEndSecond ?? 3;

              // 验证时间范围
              if (endSecond - startSecond < 1 || endSecond - startSecond > 3) {
                alert('时间范围必须在 1-3 秒之间');
                return;
              }

              // 获取关联的视频节点
              const videoNode = getConnectedSourceNodeByType(node.id, 'generate-scene-video');

              if (!videoNode) {
                alert('找不到关联的视频节点');
                return;
              }

              if (videoNode.type !== 'generate-scene-video') {
                alert('关联的视频节点类型不正确');
                return;
              }
              const videoUrl = videoNode.settings?.videoUrl || videoNode.content || '';
              if (!videoUrl) {
                alert('视频节点没有视频URL');
                return;
              }

              // 从历史记录中查找是否有对应的 taskId（优先使用 from_task）
              let fromTaskId = null;
              const historyItem = history.find(
                (h) =>
                  h.type === 'video' &&
                  h.sourceNodeId === videoNode.id &&
                  h.status === 'completed' &&
                  h.remoteTaskId,
              );
              if (historyItem && historyItem.remoteTaskId) {
                fromTaskId = historyItem.remoteTaskId;
                console.log('[Create Scene Node] Found taskId from history:', fromTaskId);
              }

              // 设置创建状态
              updateNodeSettings(node.id, {
                isCreating: true,
                createProgress: 10,
                createError: null,
              });

              // 场景创建：沿用创建角色的 Sora 库创建逻辑（仅更换 endpoint）
              try {
                const soraConfig = apiConfigs.find(
                  (c) => c.type === 'Video' && (c.id === 'sora-2' || c.id === 'sora-2-pro'),
                );
                if (!soraConfig) {
                  updateNodeSettings(node.id, {
                    isCreating: false,
                    createError: '未找到 Sora 2 模型配置',
                  });
                  alert('未找到 Sora 2 模型配置，请先在设置中配置 Sora 2 或 Sora 2 Pro');
                  return;
                }

                updateNodeSettings(node.id, { createProgress: 30 });

                const endpoint =
                  createCharacterEndpoint && createCharacterEndpoint.trim()
                    ? createCharacterEndpoint.trim()
                    : '/api/characters';

                const timestamps = `${startSecond},${endSecond}`;
                const payload = fromTaskId
                  ? { from_task: fromTaskId, timestamps }
                  : { url: videoUrl, timestamps };

                updateNodeSettings(node.id, { createProgress: 70 });

                console.log('[Create Scene Node] Request Details:', {
                  endpoint,
                  payload,
                  fromTaskId,
                  videoUrl: fromTaskId ? 'N/A (using from_task)' : videoUrl,
                });

                const data = await createCharacterAsset(payload, endpoint);
                console.log('[Create Scene Node] Success:', data);
                updateNodeSettings(node.id, { createProgress: 100 });

                // 注意：后端返回结构与“创建角色”一致（id/username）
                // 按用户要求：仍按“角色”来显示与保存（不使用中文 name 作为标识）
                if (!data?.id || !data?.username) {
                  throw new Error('返回数据缺少 id 或 username');
                }
                const characterId = data.id;
                const characterUsername = data.username;

                // 写入角色库（与创建角色一致）
                try {
                  const newCharacter = {
                    id: characterId,
                    username: characterUsername,
                    profile_picture_url: data.profile_picture_url || '',
                    permalink: data.permalink || '',
                  };
                  const updated = [...characterLibrary, newCharacter];
                  setCharacterLibrary(updated);
                } catch (e) {
                  console.warn('写入角色库失败:', e);
                }

                // 记录结果到节点，便于用户确认
                setTimeout(() => {
                  updateNodeSettings(node.id, {
                    isCreating: false,
                    createProgress: 0,
                    createError: null,
                    characterId,
                    characterUsername,
                  });
                  alert(`角色 "${characterUsername}" 创建成功！`);
                }, 300);
              } catch (err) {
                console.error('[Create Scene Node] Failed:', err);
                let msg = err.message;

                if (msg === 'TASK_NOT_FOUND') {
                  updateNodeSettings(node.id, {
                    isCreating: false,
                    createProgress: 0,
                    createError: '原任务已过期或无法访问',
                  });
                  alert(
                    '创建失败：原任务已过期或无法访问。\n\n请尝试获取该视频的下载链接，使用"输入视频 URL"方式重新创建。',
                  );
                  return;
                }

                if (
                  msg.includes('Failed to fetch') ||
                  err.name === 'TypeError' ||
                  err.message.includes('NetworkError')
                ) {
                  msg =
                    '连接失败。可能原因：\n\n1. API 地址填写错误\n   - 请检查 API 接口地址是否多余了 "/sora" 前缀\n   - 有些服务商的路径可能不同，请询问服务商 Sora 场景创建接口的准确路径\n\n2. 跨域限制 (CORS)\n   - 请尝试安装 Allow CORS 浏览器插件\n\n3. 网络问题\n   - 请检查网络连接';
                }

                updateNodeSettings(node.id, {
                  isCreating: false,
                  createProgress: 0,
                  createError: msg,
                });
                alert(`创建场景失败: ${msg}`);
              }
            }
          }}
        >
          {isCharacter ? '创建角色' : '创建场景'}
        </button>
      </div>
    </div>
  );
};
