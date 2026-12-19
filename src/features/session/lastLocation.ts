const LAST_WORKSPACE_KEY = 'daynest:lastWorkspaceId';
const lastViewKey = (workspaceId: string) => `daynest:lastView:${workspaceId}`;

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage full or blocked (private mode): losing "last view" is harmless.
  }
}

export const getLastWorkspaceId = () => read(LAST_WORKSPACE_KEY);
export const setLastWorkspaceId = (id: string) => write(LAST_WORKSPACE_KEY, id);

/** The last path + search inside a workspace, only if it still belongs to that workspace. */
export function getLastView(workspaceId: string): string | null {
  const view = read(lastViewKey(workspaceId));
  return view && isWorkspacePath(view, workspaceId) ? view : null;
}

export function setLastView(workspaceId: string, pathWithSearch: string) {
  if (isWorkspacePath(pathWithSearch, workspaceId)) write(lastViewKey(workspaceId), pathWithSearch);
}

function isWorkspacePath(path: string, workspaceId: string) {
  const base = `/w/${workspaceId}`;
  return path === base || path.startsWith(`${base}/`) || path.startsWith(`${base}?`);
}

export interface WorkspaceChoice {
  id: string;
  role: 'owner' | 'editor';
}

/**
 * Where `/app` opens. Home is always a workspace you own (Slack-style): a shared
 * workspace is somewhere you switch to, not where the app starts.
 * Your last owned workspace (this browser, then your profile) → your first owned one →
 * only if you own none: the last shared one you opened → any.
 */
export function resolveWorkspaceId(
  workspaces: readonly WorkspaceChoice[],
  storedId: string | null,
  profileLastId: string | null,
): string | null {
  const isMember = (id: string | null): id is string => !!id && workspaces.some((w) => w.id === id);
  const isOwned = (id: string | null): id is string =>
    !!id && workspaces.some((w) => w.id === id && w.role === 'owner');

  if (isOwned(storedId)) return storedId;
  if (isOwned(profileLastId)) return profileLastId;
  const firstOwned = workspaces.find((w) => w.role === 'owner');
  if (firstOwned) return firstOwned.id;
  if (isMember(storedId)) return storedId;
  if (isMember(profileLastId)) return profileLastId;
  return workspaces[0]?.id ?? null;
}
