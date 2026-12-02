import { beforeEach, describe, expect, it } from 'vitest';
import {
  getLastView,
  getLastWorkspaceId,
  resolveWorkspaceId,
  setLastView,
  setLastWorkspaceId,
  type WorkspaceChoice,
} from './lastLocation';

const mine: WorkspaceChoice = { id: 'ws-mine', role: 'owner' };
const shared: WorkspaceChoice = { id: 'ws-shared', role: 'editor' };

describe('resolveWorkspaceId (§8.3.2)', () => {
  it('prefers the workspace stored in this browser when still a member', () => {
    expect(resolveWorkspaceId([mine, shared], 'ws-shared', 'ws-mine')).toBe('ws-shared');
  });

  it('falls back to profile.last_workspace_id when the stored one is no longer accessible', () => {
    expect(resolveWorkspaceId([mine, shared], 'ws-revoked', 'ws-shared')).toBe('ws-shared');
  });

  it('then the first owned workspace', () => {
    expect(resolveWorkspaceId([shared, mine], null, 'ws-gone')).toBe('ws-mine');
  });

  it('then any workspace (a guest owns none)', () => {
    expect(resolveWorkspaceId([shared], null, null)).toBe('ws-shared');
  });

  it('returns null with no workspaces', () => {
    expect(resolveWorkspaceId([], 'ws-mine', 'ws-mine')).toBeNull();
  });
});

describe('last view storage (§3.6)', () => {
  beforeEach(() => window.localStorage.clear());

  it('round-trips path and search params per workspace', () => {
    setLastView('ws-1', '/w/ws-1/today?priority=high');
    setLastView('ws-2', '/w/ws-2/settings');
    expect(getLastView('ws-1')).toBe('/w/ws-1/today?priority=high');
    expect(getLastView('ws-2')).toBe('/w/ws-2/settings');
  });

  it('ignores paths outside the workspace, including look-alike ids', () => {
    setLastView('ws-1', '/w/ws-10/today');
    setLastView('ws-1', '/signin');
    expect(getLastView('ws-1')).toBeNull();
  });

  it('ignores a tampered stored value that points elsewhere', () => {
    window.localStorage.setItem('daynest:lastView:ws-1', 'https://evil.example/w/ws-1');
    expect(getLastView('ws-1')).toBeNull();
  });

  it('stores the last workspace id', () => {
    setLastWorkspaceId('ws-9');
    expect(getLastWorkspaceId()).toBe('ws-9');
  });
});
