import type { MutableRefObject } from 'react';
import { useCallback } from 'react';
import type { GraphNode } from '../domains/types/graphTypes';
import { buildGraphNode } from '../domains/graph/graphAdapter';

type Updater<T> = T | ((prev: T) => T);

type SplitImage = {
  url: string;
  width: number;
  height: number;
};

const splitGridImage = async (imageUrl: string): Promise<SplitImage[]> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';

    const timeout = setTimeout(() => {
      reject(new Error('图片加载超时'));
    }, 30000);

    img.onload = () => {
      clearTimeout(timeout);
      try {
        const singleWidth = Math.floor(img.width / 3);
        const singleHeight = Math.floor(img.height / 3);

        const cropPromises: Array<Promise<SplitImage>> = [];

        for (let row = 0; row < 3; row++) {
          for (let col = 0; col < 3; col++) {
            const cropX = Math.max(0, Math.min(col * singleWidth, img.width - singleWidth));
            const cropY = Math.max(0, Math.min(row * singleHeight, img.height - singleHeight));
            const cropW = Math.min(singleWidth, img.width - cropX);
            const cropH = Math.min(singleHeight, img.height - cropY);

            const cropCanvas = document.createElement('canvas');
            cropCanvas.width = cropW;
            cropCanvas.height = cropH;
            const cropCtx = cropCanvas.getContext('2d');

            cropCtx.fillStyle = '#ffffff';
            cropCtx.fillRect(0, 0, cropW, cropH);

            cropCtx.drawImage(img, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);

            const cropPromise = new Promise<SplitImage>((resolveCrop, rejectCrop) => {
              cropCanvas.toBlob((blob) => {
                if (blob) {
                  const blobUrl = URL.createObjectURL(blob);
                  resolveCrop({
                    url: blobUrl,
                    width: cropW,
                    height: cropH,
                  });
                } else {
                  rejectCrop(new Error('Canvas toBlob 失败'));
                }
              }, 'image/png');
            });

            cropPromises.push(cropPromise);
          }
        }

        Promise.all(cropPromises).then(resolve).catch(reject);
      } catch (error) {
        reject(error);
      }
    };

    img.onerror = () => {
      clearTimeout(timeout);
      reject(new Error('图片加载失败'));
    };

    img.src = imageUrl;
  });
};

type UseGridImageActionsParams = {
  selectedNodeIdRef: MutableRefObject<string | null>;
  selectedNodeIdsRef: MutableRefObject<Set<string>>;
  nodesRef: MutableRefObject<GraphNode[]>;
  setNodes: (updater: Updater<GraphNode[]>) => void;
  screenToWorld: (x: number, y: number) => { x: number; y: number };
};

type GridSplitOptions = {
  originX?: number;
  originY?: number;
  cols?: number;
  spacing?: number;
  nodeWidth?: number;
  nodeHeight?: number;
  replaceSelected?: boolean;
};

export const useGridImageActions = ({
  selectedNodeIdRef,
  selectedNodeIdsRef,
  nodesRef,
  setNodes,
  screenToWorld,
}: UseGridImageActionsParams) => {
  const handleSplitGridImage = useCallback(async () => {
    const currentSelectedId = selectedNodeIdRef.current;
    if (!currentSelectedId) {
      alert('请先选中一个图片节点');
      return;
    }

    const targetNode = nodesRef.current.find((n) => n.id === currentSelectedId);
    if (!targetNode) {
      alert('未找到选中的节点');
      return;
    }

    const imageUrl = targetNode.content;
    if (!imageUrl) {
      alert('选中的节点没有图片内容');
      return;
    }

    try {
      const croppedImages = await splitGridImage(imageUrl);

      if (croppedImages.length !== 9) {
        alert('切割失败：未能生成9张图片');
        return;
      }

      const sourceX = targetNode.x;
      const sourceY = targetNode.y;
      const sourceWidth = targetNode.width || 260;
      const nodeWidth = 260;
      const nodeHeight = 260;
      const spacing = 20;

      const cols = 3;
      const startX = sourceX + sourceWidth + spacing;
      const startY = sourceY;

      const baseId = crypto.randomUUID();
      const newNodes: GraphNode[] = [];
      for (let i = 0; i < croppedImages.length; i++) {
        const row = Math.floor(i / cols);
        const col = i % cols;
        const x = startX + col * (nodeWidth + spacing);
        const y = startY + row * (nodeHeight + spacing);

        const newNode = buildGraphNode({
          id: `node-${baseId}-${i}`,
          type: 'input-image',
          x,
          y,
          width: nodeWidth,
          height: nodeHeight,
          content: croppedImages[i].url,
          dimensions: { w: croppedImages[i].width, h: croppedImages[i].height },
        });
        newNodes.push(newNode);
      }

      setNodes((prev) => [...prev, ...newNodes]);
    } catch (error) {
      const message = error instanceof Error ? error.message : '未知错误';
      alert(`切割失败: ${message}`);
    }
  }, [nodesRef, selectedNodeIdRef, setNodes]);

  const handleSplitGridFromUrl = useCallback(
    async (imageUrl: string, options: GridSplitOptions = {}) => {
      if (!imageUrl) return;
      const {
        originX,
        originY,
        cols = 3,
        spacing = 20,
        nodeWidth = 260,
        nodeHeight = 260,
        replaceSelected = false,
      } = options;

      try {
        const croppedImages = await splitGridImage(imageUrl);
        if (croppedImages.length !== 9) {
          alert('切割失败：未能生成9张图片');
          return;
        }

        const currentSelectedIds = selectedNodeIdsRef.current;
        if (replaceSelected && currentSelectedIds && currentSelectedIds.size === 9) {
          const selectedIdsArray = Array.from(currentSelectedIds);
          setNodes((prev) =>
            prev.map((node) => {
              const index = selectedIdsArray.indexOf(node.id);
              if (index !== -1 && index < croppedImages.length) {
                return {
                  ...node,
                  content: croppedImages[index].url,
                  dimensions: {
                    w: croppedImages[index].width,
                    h: croppedImages[index].height,
                  },
                };
              }
              return node;
            }),
          );
          return;
        }

        const world = screenToWorld(window.innerWidth / 2, window.innerHeight / 2);
        const startX = originX !== undefined ? originX : world.x;
        const startY = originY !== undefined ? originY : world.y;
        const newNodes: GraphNode[] = [];
        const baseId = crypto.randomUUID();
        for (let i = 0; i < croppedImages.length; i++) {
          const row = Math.floor(i / cols);
          const col = i % cols;
          const x = startX + col * (nodeWidth + spacing);
          const y = startY + row * (nodeHeight + spacing);
          newNodes.push(
            buildGraphNode({
              id: `node-${baseId}-${i}`,
              type: 'input-image',
              x,
              y,
              width: nodeWidth,
              height: nodeHeight,
              content: croppedImages[i].url,
              dimensions: { w: croppedImages[i].width, h: croppedImages[i].height },
            }),
          );
        }
        setNodes((prev) => [...prev, ...newNodes]);
      } catch (e) {
        const message = e instanceof Error ? e.message : '未知错误';
        alert(`切割失败: ${message}`);
      }
    },
    [screenToWorld, selectedNodeIdsRef, setNodes],
  );

  return {
    handleSplitGridImage,
    handleSplitGridFromUrl,
  };
};
