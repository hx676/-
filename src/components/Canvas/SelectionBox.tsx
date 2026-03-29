import React from 'react';

export type SelectionBoxState = {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
};

type SelectionBoxProps = {
  selectionBox: SelectionBoxState | null;
  className?: string;
};

export const SelectionBox = ({ selectionBox, className }: SelectionBoxProps) => {
  if (!selectionBox) return null;
  return (
    <div
      className={className}
      style={{
        left: Math.min(selectionBox.startX, selectionBox.endX),
        top: Math.min(selectionBox.startY, selectionBox.endY),
        width: Math.abs(selectionBox.endX - selectionBox.startX),
        height: Math.abs(selectionBox.endY - selectionBox.startY),
      }}
    />
  );
};
