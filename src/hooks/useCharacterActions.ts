import { useCallback } from 'react';
import { backendRequest } from '../api/backendClient';
import type { ApiConfig } from '../stores/apiConfigStore';
import type { CharacterLibraryItem } from '../stores/characterStore';

type Updater<T> = T | ((prev: T) => T);

type UseCharacterActionsParams = {
  apiConfigs: ApiConfig[];
  characterLibrary: CharacterLibraryItem[];
  setCharacterLibrary: (updater: Updater<CharacterLibraryItem[]>) => void;
  setCreateCharacterOpen: (value: boolean) => void;
  setCreateCharacterVideoSourceType: (value: string) => void;
  setCreateCharacterVideoUrl: (value: string) => void;
  setCreateCharacterSelectedTaskId: (value: string) => void;
  setCreateCharacterStartSecond: (value: number) => void;
  setCreateCharacterEndSecond: (value: number) => void;
  setCreateCharacterEndpoint: (value: string) => void;
  setCreateCharacterSubmitting: (value: boolean) => void;
};

export const useCharacterActions = ({
  apiConfigs,
  characterLibrary,
  setCharacterLibrary,
  setCreateCharacterOpen,
  setCreateCharacterVideoSourceType,
  setCreateCharacterVideoUrl,
  setCreateCharacterSelectedTaskId,
  setCreateCharacterStartSecond,
  setCreateCharacterEndSecond,
  setCreateCharacterEndpoint,
  setCreateCharacterSubmitting,
}: UseCharacterActionsParams) => {
  const createCharacter = useCallback(
    async (
      videoUrl: string,
      startSecond: number,
      endSecond: number,
      fromTaskId: string | null = null,
      customEndpoint: string | null = null,
    ) => {
      try {
        const soraConfig = apiConfigs.find(
          (c) => c.type === 'Video' && (c.id === 'sora-2' || c.id === 'sora-2-pro'),
        );
        if (!soraConfig) {
          alert('未找到 Sora 2 模型配置，请先在设置中配置 Sora 2 或 Sora 2 Pro');
          setCreateCharacterSubmitting(false);
          return;
        }

        if (endSecond - startSecond < 1 || endSecond - startSecond > 3) {
          alert('时间范围必须在 1-3 秒之间');
          setCreateCharacterSubmitting(false);
          return;
        }

        const timestamps = `${startSecond},${endSecond}`;
        let endpoint;
        if (customEndpoint && customEndpoint.trim()) {
          endpoint = customEndpoint.trim();
        } else {
          endpoint = '/api/characters';
        }

        const payload = fromTaskId
          ? { from_task: fromTaskId, timestamps }
          : { url: videoUrl, timestamps };

        console.log('[Create Character] Request Details:', {
          endpoint,
          payload,
          fromTaskId,
          videoUrl: fromTaskId ? 'N/A (using from_task)' : videoUrl,
          customEndpoint: customEndpoint || 'N/A (using default)',
        });

        const data = await backendRequest<any>(endpoint, {
          method: 'POST',
          body: payload,
        });
        console.log('[Create Character] Success:', data);

        if (data.id && data.username) {
          const newCharacter = {
            id: data.id,
            username: data.username,
            profile_picture_url: data.profile_picture_url || '',
            permalink: data.permalink || '',
          };

          const updated = [...characterLibrary, newCharacter];
          setCharacterLibrary(updated);
          alert(`角色 "${data.username}" 创建成功！`);
          setCreateCharacterOpen(false);
          setCreateCharacterVideoSourceType('url');
          setCreateCharacterVideoUrl('');
          setCreateCharacterSelectedTaskId('');
          setCreateCharacterStartSecond(1);
          setCreateCharacterEndSecond(3);
          setCreateCharacterEndpoint('');
        } else {
          throw new Error('返回数据缺少 id 或 username');
        }
      } catch (err) {
        console.error('[Create Character] Failed:', err);
        let msg = err.message;

        if (msg === 'TASK_NOT_FOUND') {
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
            '连接失败。可能原因：\n\n1. API 地址填写错误\n   - 请检查 API 接口地址是否多余了 "/sora" 前缀\n   - 有些服务商的路径可能不同，请询问服务商 Sora 角色创建接口的准确路径\n\n2. 跨域限制 (CORS)\n   - 请尝试安装 Allow CORS 浏览器插件\n\n3. 网络问题\n   - 请检查网络连接';
        }

        alert(`创建角色失败: ${msg}`);
      } finally {
        setCreateCharacterSubmitting(false);
      }
    },
    [
      apiConfigs,
      characterLibrary,
      setCharacterLibrary,
      setCreateCharacterEndpoint,
      setCreateCharacterEndSecond,
      setCreateCharacterOpen,
      setCreateCharacterSelectedTaskId,
      setCreateCharacterStartSecond,
      setCreateCharacterSubmitting,
      setCreateCharacterVideoSourceType,
      setCreateCharacterVideoUrl,
    ],
  );

  return {
    createCharacter,
  };
};
