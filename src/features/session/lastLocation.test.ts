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

const mine2: WorkspaceChoice = { id: 'ws-mine-2', role: 'owner' };

describe('resolveWorkspaceId (§8.3.2, home is your own workspace)', () => {
  it('opens the owned workspace stored in this browser', () => {
    expect(resolveWorkspaceId([mine, mine2, shared], 'ws-mine-2', 'ws-mine')).toBe('ws-mine-2');
  });

  it('then the owned one on your profile', () => {
    expect(resolveWorkspaceId([mine, mine2, shared], 'ws-revoked', 'ws-mine-2')).toBe('ws-mine-2');
  });

  it('never starts in a shared workspace when you own one, even if you opened it last', () => {
    expect(resolveWorkspaceId([mine, shared], 'ws-shared', 'ws-shared')).toBe('ws-mine');
  });

  it('then the first owned workspace', () => {
    expect(resolveWorkspaceId([shared, mine], null, 'ws-gone')).toBe('ws-mine');
  });

  it('only with no workspace of your own: the last shared one, else any', () => {
    expect(resolveWorkspaceId([shared, { id: 'ws-b', role: 'editor' }], 'ws-b', null)).toBe('ws-b');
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
