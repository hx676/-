import { useCallback } from 'react';
import type { GraphConnection, GraphNode } from '../domains/types/graphTypes';
import { buildGraphConnection, buildGraphNode } from '../domains/graph/graphAdapter';

type Updater<T> = T | ((prev: T) => T);

type CharacterAnalysis = {
  id?: string;
  name?: string;
  age?: string;
  gender?: string;
  description?: string;
  role?: string;
};

type SceneAnalysis = {
  id?: string;
  name?: string;
  description?: string;
};

type AnalysisResults = {
  characters?: CharacterAnalysis[];
  scenes?: SceneAnalysis[];
};

const getStylePrefix = (style: string) => {
  switch (style) {
    case '2d-anime':
      return '2D动漫风格';
    case '3d-anime':
      return '3D动漫风格';
    case 'realistic':
      return '写实风格';
    case 'selfie':
      return '自拍风格';
    case 'news':
      return '新闻风格';
    case 'manga':
      return '漫画风格';
    default:
      return '动漫风格';
  }
};

const generateCharacterPrompt = (character: CharacterAnalysis, mode = 'video', style = 'none') => {
  const age = character.age || '25';
  const gender = character.gender || '年轻男人';
  const stylePrefix = getStylePrefix(style);
  const basePrompt = `${stylePrefix}，全身视角，名叫${character.name}的${age}岁左右${gender}站在白色背景前，${character.description || '皮肤因长期处于室内而显得苍白，凌乱的黑色碎发遮住额头，眼神疲惫却透着一股锐利的机智，深灰色瞳孔，上身穿着一件原本华丽但此刻解开扣子、袖口卷起的白色金边军礼服外套，内搭一件普通的深灰色吸汗T恤，下身穿着沾染了少许机油污渍的白色笔挺军裤，脚穿厚重的黑色防滑军靴，身材精瘦结实，气质颓废中带着不羁'}，正在用中文普通话面向镜头做自我介绍，说着：我是${character.name}，${character.role || '这艘船的首席手动推进官，也就是个推杆子的苦力'}`;

  if (mode === 'video') {
    return `${basePrompt}，然后缓慢转一圈360度全方位展示身体`;
  }

  return basePrompt;
};

const generateScenePrompt = (scene: SceneAnalysis) => {
  return (
    scene.description ||
    '极度奢华的星际战舰舰桥内部，空间广阔如同一座宫殿，四壁装饰着繁复的黄金浮雕与象牙立柱，地面铺着深红色的天鹅绒地毯，巨大的落地舷窗外是深邃星空，中央悬挂着水晶吊灯，操作台被伪装成古典家具的样子，整体色调金碧辉煌，氛围庄严却透着一种不切实际的荒谬感'
  );
};

type UseExtractWorkflowActionsParams = {
  nodesMap: Map<string, GraphNode>;
  setNodes: (updater: Updater<GraphNode[]>) => void;
  setConnections: (updater: Updater<GraphConnection[]>) => void;
};

export const useExtractWorkflowActions = ({
  nodesMap,
  setNodes,
  setConnections,
}: UseExtractWorkflowActionsParams) => {
  const generateFullWorkflow = useCallback(
    (extractNodeId: string, analysisResults: AnalysisResults) => {
      const extractNode = nodesMap.get(extractNodeId);
      if (!extractNode) return;

      const worldX = extractNode.x + extractNode.width + 100;
      const worldY = extractNode.y;

      const descriptionNodes: GraphNode[] = [];
      const videoNodes: GraphNode[] = [];
      const createNodes: GraphNode[] = [];
      const newConnections: GraphConnection[] = [];
      const timestamp = Date.now();

      if (analysisResults.characters && analysisResults.characters.length > 0) {
        analysisResults.characters.forEach((character, idx) => {
          const descNodeId = `node-char-desc-${timestamp}-${idx}`;
          descriptionNodes.push(
            buildGraphNode({
              id: descNodeId,
              type: 'character-description',
              x: worldX,
              y: worldY + idx * 450,
              width: 400,
              height: 400,
              settings: {
                characterId: character.id,
                characterName: character.name,
                role: character.role,
                description: character.description,
                duration: '15s',
                style: 'none',
                mode: 'video',
                prompt: generateCharacterPrompt(character, 'video'),
              },
            }),
          );

          const videoNodeId = `node-char-video-${timestamp}-${idx}`;
          videoNodes.push(
            buildGraphNode({
              id: videoNodeId,
              type: 'generate-character-video',
              x: worldX + 420,
              y: worldY + idx * 450,
              width: 400,
              height: 450,
              settings: {
                model: 'sora-2',
                duration: '15s',
                ratio: '16:9',
                videoPrompt: generateCharacterPrompt(character),
                sourceType: 'character-description',
                sourceId: descNodeId,
              },
            }),
          );

          const createNodeId = `node-char-create-${timestamp}-${idx}`;
          createNodes.push(
            buildGraphNode({
              id: createNodeId,
              type: 'create-character',
              x: worldX + 840,
              y: worldY + idx * 450,
              width: 350,
              height: 300,
              settings: {
                name: character.name,
                startSecond: 1,
                endSecond: 3,
              },
            }),
          );

          newConnections.push(
            buildGraphConnection({
              id: `conn-char-${timestamp}-${idx}`,
              from: extractNodeId,
              to: descNodeId,
            }),
          );
          newConnections.push(
            buildGraphConnection({
              id: `conn-video-${timestamp}-${idx}`,
              from: descNodeId,
              to: videoNodeId,
            }),
          );
          newConnections.push(
            buildGraphConnection({
              id: `conn-create-${timestamp}-${idx}`,
              from: videoNodeId,
              to: createNodeId,
            }),
          );
        });
      }

      if (analysisResults.scenes && analysisResults.scenes.length > 0) {
        const characterCount = analysisResults.characters ? analysisResults.characters.length : 0;
        analysisResults.scenes.forEach((scene, idx) => {
          const descNodeId = `node-scene-desc-${timestamp}-${idx}`;
          descriptionNodes.push(
            buildGraphNode({
              id: descNodeId,
              type: 'scene-description',
              x: worldX,
              y: worldY + (characterCount + idx) * 450,
              width: 400,
              height: 400,
              settings: {
                sceneId: scene.id,
                sceneName: scene.name,
                description: scene.description,
                duration: '15s',
                style: 'none',
                prompt: generateScenePrompt(scene),
              },
            }),
          );

          const videoNodeId = `node-scene-video-${timestamp}-${idx}`;
          videoNodes.push(
            buildGraphNode({
              id: videoNodeId,
              type: 'generate-scene-video',
              x: worldX + 420,
              y: worldY + (characterCount + idx) * 450,
              width: 400,
              height: 450,
              settings: {
                model: 'sora-2',
                duration: '15s',
                ratio: '16:9',
                videoPrompt: generateScenePrompt(scene),
                sourceType: 'scene-description',
                sourceId: descNodeId,
              },
            }),
          );

          const createNodeId = `node-scene-create-${timestamp}-${idx}`;
          createNodes.push(
            buildGraphNode({
              id: createNodeId,
              type: 'create-scene',
              x: worldX + 840,
              y: worldY + (characterCount + idx) * 450,
              width: 350,
              height: 300,
              settings: {
                name: scene.name,
                timeRange: '1,3',
              },
            }),
          );

          newConnections.push(
            buildGraphConnection({
              id: `conn-scene-${timestamp}-${idx}`,
              from: extractNodeId,
              to: descNodeId,
            }),
          );
          newConnections.push(
            buildGraphConnection({
              id: `conn-video-scene-${timestamp}-${idx}`,
              from: descNodeId,
              to: videoNodeId,
            }),
          );
          newConnections.push(
            buildGraphConnection({
              id: `conn-create-scene-${timestamp}-${idx}`,
              from: videoNodeId,
              to: createNodeId,
            }),
          );
        });
      }

      const allNodes = [...descriptionNodes, ...videoNodes, ...createNodes];
      if (allNodes.length > 0) {
        setNodes((prev) => [...prev, ...allNodes]);
      }
      if (newConnections.length > 0) {
        setConnections((prev) => [...prev, ...newConnections]);
      }
    },
    [nodesMap, setConnections, setNodes],
  );

  return {
    getStylePrefix,
    generateFullWorkflow,
  };
};
