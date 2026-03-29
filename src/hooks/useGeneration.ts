import { createTaskLifecycle } from '../domains/generation/taskLifecycle';
import type { TaskLifecycleDeps } from '../domains/generation/taskLifecycle';

export const useGeneration = (deps: TaskLifecycleDeps) => {
  const { start } = createTaskLifecycle(deps);
  return {
    startGeneration: start,
  };
};
