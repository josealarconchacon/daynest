import { createContext, useContext } from 'react';
import type { MyWorkspace } from '@/features/workspace/useMyWorkspaces';

export interface WorkspaceContextValue {
  workspace: MyWorkspace;
  isOwner: boolean;
}

export const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

/** the current workspace. Only rendered once membership is confirmed. */
export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used inside <WorkspaceProvider>');
  return ctx;
}
