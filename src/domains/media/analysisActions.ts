import { requestMediaAnalysis } from '../../api/analysis';

type Updater<T> = T | ((prev: T) => T);
type Keyframe = { time: number; url?: string; [key: string]: any };

type MediaAnalysisDeps = {
  apiConfigs: Array<{
    id?: string;
    type?: string;
    modelName?: string;
    provider?: string;
    [key: string]: any;
  }>;
  setSettingsOpen: (value: boolean) => void;
  nodesMap: Map<string, any>;
  setNodes: (updater: Updater<any[]>) => void;
  setHistory?: (updater: Updater<any[]>) => void;
  getConnectedVideoInputNode: (nodeId: string) => any;
  createStoryboardFromAnalysisResult?: (...args: any[]) => void;
};

const groupKeyframesByTime = (keyframes: Keyframe[], segmentDuration: number): Keyframe[][] => {
  if (!keyframes || keyframes.length === 0) return [];
  const sorted = [...keyframes].sort((a, b) => a.time - b.time);
  const groups: Keyframe[][] = [];
  let currentGroup: Keyframe[] = [];
  let currentGroupStart = sorted[0].time;

  sorted.forEach((frame) => {
    if (frame.time - currentGroupStart >= segmentDuration && currentGroup.length > 0) {
      groups.push([...currentGroup]);
      currentGroup = [frame];
      currentGroupStart = frame.time;
    } else {
      currentGroup.push(frame);
    }
  });

  if (currentGroup.length > 0) {
    groups.push(currentGroup);
  }

  return groups;
};

const parseJsonContent = (aiContent: string, logPrefix: string) => {
  if (!aiContent || aiContent.trim() === '' || aiContent === '{}') {
    throw new Error('API 返回内容为空');
  }

  let jsonStr = aiContent.trim();
  if (jsonStr.startsWith('```')) {
    jsonStr = jsonStr.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '');
  }

  try {
    return JSON.parse(jsonStr);
  } catch (e) {
    console.error(`${logPrefix} 解析 JSON 失败:`, e);
    try {
      jsonStr = jsonStr.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*/g, '');
      jsonStr = jsonStr.replace(/,(\s*[}\]])/g, '$1');
      return JSON.parse(jsonStr);
    } catch (e2) {
      console.error(`${logPrefix} JSON修复后仍解析失败:`, e2);
      throw new Error(`模型返回的不是有效的 JSON 格式。原始内容: ${jsonStr.substring(0, 200)}`);
    }
  }
};

export const createMediaAnalysisActions = ({
  apiConfigs,
  setSettingsOpen,
  nodesMap,
  setNodes,
  setHistory,
  getConnectedVideoInputNode,
  createStoryboardFromAnalysisResult,
}: MediaAnalysisDeps) => {
  const safeSetHistory = setHistory || (() => {});
  const safeCreateStoryboard = createStoryboardFromAnalysisResult || (() => {});

  const handleGeneratePrompts = async (nodeId: string) => {
    const node = nodesMap.get(nodeId);
    if (!node || node.type !== 'video-analyze') return;

    const videoInputNode = getConnectedVideoInputNode(nodeId);
    if (!videoInputNode) {
      alert('请先连接一个视频输入节点');
      return;
    }

    const selectedKeyframes = videoInputNode.selectedKeyframes || [];
    if (selectedKeyframes.length === 0) {
      alert('请先在视频输入节点中选择关键帧');
      return;
    }

    const config = apiConfigs.find((c) => c.id === node.settings?.model || 'gemini-3-pro');
    if (!config) {
      alert('请先选择可用的分析模型');
      setSettingsOpen(true);
      return;
    }

    const segmentDuration = node.settings?.segmentDuration || 3;
    const groups = groupKeyframesByTime(selectedKeyframes, segmentDuration);

    if (groups.length === 0) {
      alert('无法分组关键帧');
      return;
    }

    setNodes((prev) =>
      prev.map((n) => (n.id === nodeId ? { ...n, isGenerating: true, analysisResults: [] } : n)),
    );

    const allResults: any[] = [];
    const videoFileName = videoInputNode.videoFileName || 'video.mp4';
    const analysisMode = node.settings?.analysisMode || 'manual';

    try {
      for (let sceneIndex = 0; sceneIndex < groups.length; sceneIndex++) {
        const group = groups[sceneIndex];
        const timeRange = `${group[0].time.toFixed(1)}s-${group[group.length - 1].time.toFixed(1)}s`;

        const systemPrompt = `你是一个专业的视频拆解和提示词生成助手。请分析提供的视频关键帧，动态拆解视频内容，并根据用户选中的关键帧生成高质量的AI绘图提示词。\n\n请返回严格的 JSON 格式，结构如下：\n{\n  "video_id": "${videoFileName}",\n  "scene_index": ${sceneIndex + 1},\n  "time_range": "${timeRange}",\n  "keyframes": [\n    {\n      "type": "prev",\n      "time": 5.2,\n      "description": "上一画面内容简介",\n      "mj_prompt": "Midjourney 英文提示词",\n      "jimeng_prompt": "即梦中文提示词"\n    },\n    {\n      "type": "current",\n      "time": 6.8,\n      "description": "当前画面内容简介",\n      "mj_prompt": "Midjourney 英文提示词",\n      "jimeng_prompt": "即梦中文提示词"\n    },\n    {\n      "type": "next",\n      "time": 8.7,\n      "description": "下一画面内容简介",\n      "mj_prompt": "Midjourney 英文提示词",\n      "jimeng_prompt": "即梦中文提示词"\n    }\n  ],\n  "global_tags": {\n    "style": ["赛博朋克", "末日科幻"],\n    "camera": ["低机位", "广角"],\n    "color": ["冷暖对比"]\n  }\n}\n\n要求：\n1. 为每个关键帧生成 prev/current/next 三种类型的描述和提示词\n2. mj_prompt 使用英文，适合 Midjourney\n3. jimeng_prompt 使用中文，适合即梦AI\n4. global_tags 提取整个场景的风格、镜头、色彩特征`;

        const userContent: Array<Record<string, any>> = [
          {
            type: 'text',
            text: `请分析以下视频关键帧（场景 ${sceneIndex + 1}，时间段：${timeRange}），生成详细的提示词：`,
          },
        ];

        const maxFrames = 15;
        const framesToSend = group.length > maxFrames ? group.slice(0, maxFrames) : group;
        framesToSend.forEach((frame, idx) => {
          userContent.push({
            type: 'image_url',
            image_url: { url: frame.url },
          });
          if (idx < framesToSend.length - 1) {
            userContent.push({
              type: 'text',
              text: `关键帧 ${idx + 1}（时间：${frame.time.toFixed(2)}s）`,
            });
          }
        });
        if (group.length > maxFrames) {
          userContent.push({
            type: 'text',
            text: `注意：该场景共有 ${group.length} 个关键帧，但为了符合API限制，仅发送了前 ${maxFrames} 个关键帧进行分析。`,
          });
        }

        const aiContent = await requestMediaAnalysis({
          modelId: config.modelName || config.id,
          mode: 'storyboard',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userContent },
          ],
        });

        if (!aiContent || aiContent.trim() === '' || aiContent === '{}') {
          throw new Error('API 返回内容为空');
        }

        let result;
        try {
          result = parseJsonContent(aiContent, '[视频拆解]');
        } catch {
          result = {
            video_id: videoFileName,
            scene_index: sceneIndex + 1,
            time_range: timeRange,
            keyframes: group.map((frame, fIdx) => ({
              type: fIdx === 0 ? 'prev' : fIdx === 1 ? 'current' : 'next',
              time: frame.time,
              description: `视频帧 ${frame.time.toFixed(1)}s`,
              mj_prompt: 'A detailed scene from the video',
              jimeng_prompt: '视频场景描述',
            })),
            global_tags: { style: [], camera: [], color: [] },
          };
        }

        allResults.push(result);

        setNodes((prev: any[]) =>
          prev.map((n: any) => {
            if (n.id === nodeId) {
              const currentResults = n.analysisResults || [];
              return { ...n, analysisResults: [...currentResults, result] };
            }
            return n;
          }),
        );

        if (analysisMode !== 'manual') {
          const taskId = `analyze-${nodeId}-${sceneIndex}-${Date.now()}`;
          safeSetHistory((prev: any[]) => [
            {
              id: taskId,
              type: 'analyze',
              prompt: `视频拆解 - 场景 ${sceneIndex + 1}`,
              url: group[0]?.url || '',
              status: 'completed',
              progress: 100,
              modelName: config?.provider || 'Analysis Model',
              time: new Date().toLocaleString('zh-CN'),
              sourceNodeId: nodeId,
              analysisResult: result,
              videoFileName,
              sceneIndex: sceneIndex + 1,
              timeRange,
            },
            ...prev,
          ]);
        }
      }

      setNodes((prev: any[]) =>
        prev.map((n: any) =>
          n.id === nodeId
            ? {
                ...n,
                isGenerating: false,
                analysisResults: allResults.length > 0 ? allResults : n.analysisResults || [],
              }
            : n,
        ),
      );
    } catch (error) {
      const errorMsg = (error as Error).message || '未知错误';
      setNodes((prev: any[]) =>
        prev.map((n: any) => (n.id === nodeId ? { ...n, isGenerating: false, errorMsg } : n)),
      );
    }
  };

  const handleAutoVideoAnalysis = async (nodeId: string) => {
    const node = nodesMap.get(nodeId);
    if (!node || node.type !== 'video-analyze') return;

    const videoInputNode = getConnectedVideoInputNode(nodeId);
    if (!videoInputNode || !videoInputNode.content) {
      alert('请先连接一个包含视频的视频输入节点');
      return;
    }

    let videoDataUrl = videoInputNode.content;
    if (videoDataUrl.startsWith('blob:')) {
      try {
        const blob = await fetch(videoDataUrl).then((r) => r.blob());
        videoDataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onerror = () => reject(new Error('FileReader failed'));
          reader.onloadend = () => {
            if (typeof reader.result === 'string') {
              resolve(reader.result);
            } else {
              reject(new Error('FileReader result is not a string'));
            }
          };
          reader.readAsDataURL(blob);
        });
      } catch {
        alert('视频转换失败，无法发送给 AI');
        return;
      }
    }

    let config = apiConfigs.find((c) => c.id === 'gemini-3-pro' && c.type === 'Chat');
    if (!config)
      config = apiConfigs.find(
        (c) => (c.id?.toLowerCase() || '').includes('gemini') && c.type === 'Chat',
      );
    if (!config) config = apiConfigs.find((c) => c.type === 'Chat');

    if (!config) {
      alert('请先选择可用的分析模型');
      setSettingsOpen(true);
      return;
    }

    setNodes((prev: any[]) =>
      prev.map((n: any) =>
        n.id === nodeId
          ? {
              ...n,
              isGenerating: true,
              settings: {
                ...n.settings,
                voiceoverResults: [] as any[],
                analysisResults: [] as any[],
              },
            }
          : n,
      ),
    );

    try {
      const systemPrompt = `你是一位世界级的**游戏买量视频拆解专家**和**AI视觉导演**。你需要同时完成两项任务：\n\n1. **视觉拆解**：分析视频的每一个分镜，推测其运镜手法（推拉摇移）、画面动态、人物关系。\n\n2. **听觉提取**：提取视频中的口播文案（Voiceover）。\n\n请按时间顺序，将视频拆解为多个关键场景，并返回如下 **JSON 格式**（不要包含Markdown代码块标记）：\n\n{\n  "voiceover_script": [\n    { "time_range": "0s-3s", "text": "提取的口播文案..." }\n  ],\n  "scenes": [\n    {\n      "scene_id": 1,\n      "time_range": "0s-2.5s",\n      "visual_analysis": {\n"camera_movement": "详细描述运镜，例如：镜头瞬间快速拉远(Dolly Zoom Out)，或 环绕拍摄(Orbit)",\n"subject_dynamics": "描述主体动作，例如：角色从王座上猛然站起，披风飞扬",\n"atmosphere": "赛博朋克，冷峻，高科技感"\n      },\n      "prompts": {\n"jimeng_prompt": "即梦提示词：一定要包含运镜描述。格式：(运镜描述)+画面主体+环境+风格。例如：(镜头急速拉远)，一名黑发年轻男子坐在虚拟王座上，身穿黑色长风衣...",\n"mj_prompt": "Midjourney Prompt: English description, include camera directives like 'dynamic angle', 'fast zoom out', 'cinematic lighting'..."\n      }\n    }\n  ]\n}\n\n**重要要求：**\n- **运镜分析**要非常精准。\n- **即梦提示词**必须将"运镜描述"放在最前面，用括号括起来。\n- **口播提取**要依靠视频中的音频内容，如果视频没有声音则留空。`;

      const aiContent = await requestMediaAnalysis({
        modelId: config.modelName || config.id,
        mode: 'storyboard',
        messages: [
          { role: 'system', content: systemPrompt },
          {
            role: 'user',
            content: [
              { type: 'text', text: '请分析这段视频。请严格按JSON格式输出拆解报告。' },
              { type: 'image_url', image_url: { url: videoDataUrl } },
            ],
          },
        ],
      });

      const result = parseJsonContent(aiContent, '[AI导演拆解]');
      const voiceoverResults = (result.voiceover_script || []).map((v: any, idx: number) => ({
        time: idx,
        text: v.text || '',
      }));
      const analysisResults = (result.scenes || []).map((scene: any, idx: number) => ({
        scene_index: scene.scene_id || idx + 1,
        time_range: scene.time_range || '',
        keyframes: [
          {
            type: 'current',
            time: 0,
            description:
              `${scene.visual_analysis?.camera_movement || ''} ${scene.visual_analysis?.subject_dynamics || ''}`.trim(),
            mj_prompt: scene.prompts?.mj_prompt || '',
            jimeng_prompt: scene.prompts?.jimeng_prompt || '',
          },
        ],
        global_tags: {
          style: scene.visual_analysis?.atmosphere ? [scene.visual_analysis.atmosphere] : [],
          camera: scene.visual_analysis?.camera_movement
            ? [scene.visual_analysis.camera_movement]
            : [],
          color: [] as string[],
        },
      }));

      setNodes((prev: any[]) =>
        prev.map((n: any) =>
          n.id === nodeId
            ? {
                ...n,
                isGenerating: false,
                settings: {
                  ...n.settings,
                  voiceoverResults,
                  analysisResults,
                },
              }
            : n,
        ),
      );

      if (analysisResults.length > 0) {
        setTimeout(() => {
          safeCreateStoryboard(nodeId, analysisResults);
        }, 100);
      }
    } catch (error) {
      const errorMsg = (error as Error).message || 'AI视频分析失败';
      setNodes((prev: any[]) =>
        prev.map((n: any) => (n.id === nodeId ? { ...n, isGenerating: false, errorMsg } : n)),
      );
    }
  };

  return {
    handleGeneratePrompts,
    handleAutoVideoAnalysis,
  };
};
