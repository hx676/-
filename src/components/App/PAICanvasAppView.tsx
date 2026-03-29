import React from 'react';
import { ArtisticProgress } from '../Common/ArtisticProgress';
import { AppShell } from '../Layout/AppShell';
import { TopBar } from '../Layout/TopBar';
import { CanvasArea } from '../Layout/CanvasArea';
import { PanelsArea } from '../Layout/PanelsArea';
import { ModalsArea } from '../Layout/ModalsArea';
import { ContextMenus } from '../ContextMenus/ContextMenus';
import type { PAICanvasAppState } from '../../hooks/app/usePAICanvasAppState';

type PAICanvasAppViewProps = {
  state: PAICanvasAppState;
};

export const PAICanvasAppView = ({ state }: PAICanvasAppViewProps) => {
  const {
    artProgressProps,
    appShellProps,
    layoutClassName,
    topBarProps,
    panelsAreaProps,
    canvasAreaProps,
    contextMenusProps,
    modalsAreaProps,
  } = state;

  return (
    <>
      <ArtisticProgress {...artProgressProps} />
      <AppShell {...appShellProps}>
        <TopBar {...topBarProps} />
        <div className={layoutClassName}>
          <PanelsArea {...panelsAreaProps} />
          <CanvasArea {...canvasAreaProps}>
            <ContextMenus {...contextMenusProps} />
          </CanvasArea>
        </div>
        <ModalsArea {...modalsAreaProps} />
      </AppShell>
    </>
  );
};
