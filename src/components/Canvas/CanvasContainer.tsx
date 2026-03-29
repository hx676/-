import type { MouseEventHandler, ReactNode, RefObject } from 'react';
import React from 'react';
import type { Viewport } from '@xyflow/react';
import { SelectionBox } from './SelectionBox';
import type { SelectionBoxState } from './SelectionBox';

type CanvasContainerProps = {
  children?: ReactNode;
  canvasRef: RefObject<HTMLDivElement>;
  theme: string;
  view: Viewport;
  onMouseDown?: MouseEventHandler<HTMLDivElement>;
  onMouseMove?: MouseEventHandler<HTMLDivElement>;
  onClick?: MouseEventHandler<HTMLDivElement>;
  onDoubleClick?: MouseEventHandler<HTMLDivElement>;
  onContextMenu?: MouseEventHandler<HTMLDivElement>;
  selectionBox: SelectionBoxState | null;
};

export const CanvasContainer = ({
  children,
  canvasRef,
  theme,
  view,
  onMouseDown,
  onMouseMove,
  onClick,
  onDoubleClick,
  onContextMenu,
  selectionBox,
}: CanvasContainerProps) => (
  <div
    ref={canvasRef}
    id="canvas-bg"
    data-testid="canvas-root"
    className="flex-1 h-full cursor-default relative"
    onMouseDown={onMouseDown}
    onMouseMove={onMouseMove}
    onClick={onClick}
    onDoubleClick={onDoubleClick}
    onContextMenu={onContextMenu}
    style={{
      backgroundImage:
        theme === 'dark'
          ? 'radial-gradient(#27272a 1px, transparent 1px)'
          : 'radial-gradient(rgba(0, 0, 0, 0.08) 0.5px, transparent 0.5px)',
      backgroundSize: `${20 * view.zoom}px ${20 * view.zoom}px`,
      backgroundPosition: `${view.x}px ${view.y}px`,
      WebkitFontSmoothing: 'antialiased',
      MozOsxFontSmoothing: 'grayscale',
      textRendering: 'optimizeLegibility',
      transform: 'translateZ(0)',
      backfaceVisibility: 'hidden',
    }}
  >
    {children}
    <SelectionBox
      selectionBox={selectionBox}
      className="absolute border-2 border-blue-500 bg-blue-500/10 pointer-events-none z-50"
    />
  </div>
);
