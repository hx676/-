import React from 'react';
import { PAICanvasAppView } from './components/App/PAICanvasAppView';
import { usePAICanvasAppState } from './hooks/app/usePAICanvasAppState';

export default function PAICanvasAppContainer() {
  const state = usePAICanvasAppState();
  return <PAICanvasAppView state={state} />;
}
