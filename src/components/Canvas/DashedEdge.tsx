import React, { useMemo, useState } from 'react';
import {
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  getSmoothStepPath,
  type EdgeProps,
} from '@xyflow/react';
import { useSettingsStore } from '../../stores/settingsStore';
import type { EdgeLineStyle } from '../../stores/settingsStore';
import { useFlowNodeContext } from './FlowCanvasContext';

type EdgeGeometry = {
  edgePath: string;
  labelX: number;
  labelY: number;
};

const getPolylinePath = (
  sourceX: number,
  sourceY: number,
  targetX: number,
  targetY: number,
): EdgeGeometry => {
  const midX = (sourceX + targetX) / 2;
  const midY = (sourceY + targetY) / 2;

  return {
    edgePath: `M ${sourceX},${sourceY} L ${midX},${midY} L ${targetX},${targetY}`,
    labelX: midX,
    labelY: midY,
  };
};

const getOrthogonalPath = (
  sourceX: number,
  sourceY: number,
  targetX: number,
  targetY: number,
  sourcePosition: EdgeProps['sourcePosition'],
  targetPosition: EdgeProps['targetPosition'],
): EdgeGeometry => {
  const [edgePath, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    borderRadius: 0,
    offset: 24,
  });

  return { edgePath, labelX, labelY };
};

const getEdgeGeometry = (
  lineStyle: EdgeLineStyle,
  props: Pick<
    EdgeProps,
    'sourceX' | 'sourceY' | 'targetX' | 'targetY' | 'sourcePosition' | 'targetPosition'
  >,
): EdgeGeometry => {
  const { sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition } = props;

  if (lineStyle === 'polyline') {
    return getPolylinePath(sourceX, sourceY, targetX, targetY);
  }

  if (lineStyle === 'orthogonal') {
    return getOrthogonalPath(
      sourceX,
      sourceY,
      targetX,
      targetY,
      sourcePosition,
      targetPosition,
    );
  }

  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });

  return { edgePath, labelX, labelY };
};

export const DashedEdge = ({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  style = {},
  markerEnd,
}: EdgeProps) => {
  const [hovered, setHovered] = useState(false);
  const ctx = useFlowNodeContext();
  const theme = ctx?.getTheme?.() || 'dark';
  const edgeLineStyle = useSettingsStore((state) => state.edgeLineStyle);

  const { edgePath, labelX, labelY } = useMemo(
    () =>
      getEdgeGeometry(edgeLineStyle, {
        sourceX,
        sourceY,
        targetX,
        targetY,
        sourcePosition,
        targetPosition,
      }),
    [edgeLineStyle, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition],
  );

  const handleDisconnect = (event: React.MouseEvent) => {
    event.stopPropagation();
    ctx?.nodeRuntime?.disconnect?.(id);
  };

  return (
    <>
      <path
        d={edgePath}
        fill="none"
        stroke="transparent"
        strokeWidth={20}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      />
      <BaseEdge
        path={edgePath}
        markerEnd={markerEnd}
        style={{
          ...style,
          strokeDasharray: '6 4',
          stroke: hovered
            ? theme === 'dark'
              ? '#71717a'
              : '#a1a1aa'
            : theme === 'dark'
              ? '#3f3f46'
              : '#d4d4d8',
          strokeWidth: hovered ? 2 : 1.5,
          transition: 'stroke 0.15s, stroke-width 0.15s',
        }}
      />
      <EdgeLabelRenderer>
        <div
          style={{
            position: 'absolute',
            transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
            pointerEvents: 'all',
          }}
          className="nodrag nopan"
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
        >
          <button
            onClick={handleDisconnect}
            style={{
              width: 18,
              height: 18,
              borderRadius: '50%',
              background: theme === 'dark' ? '#dc2626' : '#ef4444',
              border: `2px solid ${theme === 'dark' ? '#18181b' : '#ffffff'}`,
              color: '#fff',
              fontSize: 10,
              lineHeight: '12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              opacity: hovered ? 1 : 0,
              transition: 'opacity 0.15s, transform 0.15s',
              transform: hovered ? 'scale(1)' : 'scale(0.5)',
            }}
            title="断开连接"
          >
            ×
          </button>
        </div>
      </EdgeLabelRenderer>
    </>
  );
};
