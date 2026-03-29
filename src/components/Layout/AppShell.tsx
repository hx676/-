import type { MouseEventHandler, ReactNode } from 'react';
import React from 'react';

type AppShellProps = {
  theme: string;
  isPerfMode: boolean;
  isInteracting: boolean;
  onRootClick?: MouseEventHandler<HTMLDivElement>;
  children?: ReactNode;
};

export const AppShell = ({
  theme,
  isPerfMode,
  isInteracting,
  onRootClick,
  children,
}: AppShellProps) => (
  <div
    className={`w-full h-screen font-sans overflow-hidden select-none flex flex-col transition-colors duration-300 ${
      theme === 'dark' ? 'bg-[#09090b] text-white' : 'bg-zinc-100 text-zinc-900'
    } ${isPerfMode ? 'perf-mode' : ''} ${isInteracting ? 'interacting' : ''}`}
    onClick={onRootClick}
  >
    {children}
  </div>
);
