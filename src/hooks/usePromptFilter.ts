import { useCallback } from 'react';
import { requestPromptFilter } from '../api/analysis';
import type { ApiConfig } from '../stores/apiConfigStore';

type UsePromptFilterParams = {
  apiConfigs: ApiConfig[];
};

export const usePromptFilter = ({ apiConfigs }: UsePromptFilterParams) => {
  const filterCharacterPromptLocal = useCallback((prompt: string) => {
    if (!prompt) return '';

    let filtered = prompt.replace(/["'""「」](.*?)[^,，。；！？、\s]["'""「」]/g, '');
    filtered = filtered.replace(/利用《.*?》游戏.*?/g, '');
    filtered = filtered.replace(/内心(.*?)(?=[，。；！？、\s])/g, '');
    filtered = filtered.replace(
      /(推动|拉动|操作|转身|站立|走动|说|介绍|正在|负责|穿着|站在|面对|做)(.*?)(?=[，。；！？、\s])/g,
      '',
    );
    filtered = filtered.replace(
      /(天命杠杆|战舰|游戏|操作|控制|推进|推动|极低速度|以极低速度|最终|最后|现在|正在|目前|此前|起先|起初)/g,
      '',
    );
    filtered = filtered.replace(/，然后缓慢转一圈360度全方位展示身体/g, '');
    filtered = filtered.replace(
      /(背景|场景|环境|建筑|地点|位置|周围|附近|后面|前面|旁边)(.*?)(?=[，。；！？、\s])/g,
      '',
    );

    if (!filtered.includes('白色背景') && !filtered.includes('纯白色背景')) {
      filtered = filtered.replace(/(动漫风格，全身视角，)/, '$1站在纯白色背景前，');
      if (!filtered.includes('纯白色背景')) {
        filtered = `动漫风格，全身视角，站在纯白色背景前，${filtered}`;
      }
    }

    filtered = filtered
      .replace(/\s{2,}/g, ' ')
      .replace(/[，。；！？、]{2,}/g, '，')
      .trim();
    if (filtered.length < 50) {
      filtered = '动漫风格，全身视角，站在纯白色背景前，角色穿着简洁的服装，表情平静，姿态自然';
    }

    return filtered;
  }, []);

  const filterScenePromptLocal = useCallback((prompt: string) => {
    if (!prompt) return '';

    let filtered = prompt.replace(
      /(人物|角色|角色名|人名|站在|面向|说|介绍|正在|负责|穿着|动作|表情|姿态|外貌|服装)(.*?)(?=[，。；！？、\s])/g,
      '',
    );
    filtered = filtered.replace(/["'""「」](.*?)[^,，。；！？、\s]["'""「」]/g, '');
    filtered = filtered.replace(
      /(名叫|角色|人物|角色名|人名|站在|面向|说|介绍|正在|负责|穿着|动作|表情|姿态|外貌|服装|角色特征)/g,
      '',
    );

    filtered = filtered
      .replace(/\s{2,}/g, ' ')
      .replace(/[，。；！？、]{2,}/g, '，')
      .trim();
    if (filtered.length < 30) {
      filtered = '场景描述：环境、建筑、背景';
    }

    return filtered;
  }, []);

  const filterCharacterPrompt = useCallback(
    async (rawPrompt: string) => {
      if (!rawPrompt || rawPrompt.trim().length === 0) return rawPrompt;

      try {
        const chatConfig = apiConfigs.find((c) => c.type === 'Chat');
        if (!chatConfig) {
          console.warn('未找到聊天模型配置，使用本地过滤');
          return filterCharacterPromptLocal(rawPrompt);
        }

        let filtered =
          (await requestPromptFilter({
            mode: 'character',
            modelId: chatConfig.modelName || chatConfig.id,
            prompt: rawPrompt,
          })) || rawPrompt;

        if (!filtered.includes('白色背景') && !filtered.includes('纯白色背景')) {
          filtered = filtered.replace(/(全身视角[，,])/, '$1站在纯白色背景前，');
          if (!filtered.includes('纯白色背景')) {
            filtered = `全身视角，站在纯白色背景前，${filtered}`;
          }
        }

        return filtered;
      } catch (error) {
        console.error('提示词过滤失败:', error);
        return filterCharacterPromptLocal(rawPrompt);
      }
    },
    [apiConfigs, filterCharacterPromptLocal],
  );

  const filterScenePrompt = useCallback(
    async (rawPrompt: string) => {
      if (!rawPrompt || rawPrompt.trim().length === 0) return rawPrompt;

      try {
        const chatConfig = apiConfigs.find((c) => c.type === 'Chat');
        if (!chatConfig) {
          console.warn('未找到聊天模型配置，使用本地过滤');
          return filterScenePromptLocal(rawPrompt);
        }

        return (
          (await requestPromptFilter({
            mode: 'scene',
            modelId: chatConfig.modelName || chatConfig.id,
            prompt: rawPrompt,
          })) || rawPrompt
        );
      } catch (error) {
        console.error('场景提示词过滤失败:', error);
        return filterScenePromptLocal(rawPrompt);
      }
    },
    [apiConfigs, filterScenePromptLocal],
  );

  return {
    filterCharacterPrompt,
    filterScenePrompt,
  };
};
