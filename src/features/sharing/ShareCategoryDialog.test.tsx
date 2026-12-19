import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'sonner';
import { WorkspaceContext } from '@/app/providers/workspaceContext';
import type { MyWorkspace } from '@/features/workspace/useMyWorkspaces';
import { ShareCategoryDialog } from './ShareCategoryDialog';

const URL_ = 'https://daynest.test/join/tok-1';
const link = {
  url: null as string | null,
  isOn: false,
  isPending: false,
  isError: false,
  isSaving: false,
  refetch: vi.fn(),
  enable: vi.fn(),
  regenerate: vi.fn(),
  revoke: vi.fn(),
};
vi.mock('./useShareLink', () => ({ useShareLink: () => link }));
// The list has its own tests; here it only needs to be there.
vi.mock('./MembersList', () => ({ MembersList: () => <p>People with access</p> }));

let copied = true;
vi.mock('@/lib/clipboard', () => ({ copyText: vi.fn(() => Promise.resolve(copied)) }));
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }));
let breakpoint: 'mobile' | 'desktop' = 'desktop';
vi.mock('@/lib/breakpoints', () => ({ useBreakpoint: () => breakpoint }));

function setup() {
  render(
    <WorkspaceContext.Provider
      value={{ workspace: { id: 'ws1', name: "Maya's workspace" } as MyWorkspace, isOwner: true }}
    >
      <ShareCategoryDialog category={{ id: 'cat1', name: 'Home' }} open onOpenChange={vi.fn()} />
    </WorkspaceContext.Provider>,
  );
  return userEvent.setup();
}

const turnOn = () => Object.assign(link, { url: URL_, isOn: true });
const sharingSwitch = () => screen.getByRole('switch', { name: 'Share with a link' });

beforeEach(() => {
  Object.assign(link, {
    url: null,
    isOn: false,
    isPending: false,
    isError: false,
    isSaving: false,
  });
  for (const fn of [link.enable, link.regenerate, link.revoke, link.refetch])
    vi.mocked(fn).mockClear();
  vi.mocked(toast).mockClear();
  vi.mocked(toast.error).mockClear();
  copied = true;
  breakpoint = 'desktop';
});

describe('ShareCategoryDialog', () => {
  it('is titled with the category and starts off', () => {
    setup();
    expect(screen.getByRole('dialog', { name: 'Share Home' })).toBeInTheDocument();
    expect(sharingSwitch()).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByText('Sharing is off. Only you can see this category.')).toBeInTheDocument();
    expect(screen.queryByLabelText('Share link')).toBeNull();
  });

  it('the switch turns sharing on', async () => {
    const user = setup();
    await user.click(sharingSwitch());
    expect(link.enable).toHaveBeenCalled();
  });

  it('with sharing on, shows the link and a warning', () => {
    turnOn();
    setup();
    expect(sharingSwitch()).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByLabelText('Share link')).toHaveValue(URL_);
    expect(screen.getByText(/Only share this link with people you trust/)).toBeInTheDocument();
  });

  it('Copy link copies, then says Copied', async () => {
    turnOn();
    const user = setup();
    await user.click(screen.getByRole('button', { name: 'Copy link' }));
    expect(toast).toHaveBeenCalledWith('Link copied');
    expect(screen.getByRole('button', { name: 'Copied' })).toBeInTheDocument();
  });

  it('when copying fails, selects the link and explains', async () => {
    turnOn();
    copied = false;
    const user = setup();
    await user.click(screen.getByRole('button', { name: 'Copy link' }));
    expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/Couldn't copy/));
    expect(screen.getByRole('button', { name: 'Copy link' })).toBeInTheDocument();
  });

  it('Replace link asks first, then replaces', async () => {
    turnOn();
    const user = setup();
    await user.click(screen.getByRole('button', { name: 'Replace link' }));
    const confirm = screen.getByRole('alertdialog', { name: 'Replace link' });
    expect(confirm).toHaveTextContent('Anyone using the current link will lose access.');
    expect(link.regenerate).not.toHaveBeenCalled();

    await user.click(within(confirm).getByRole('button', { name: 'Replace link' }));
    expect(link.regenerate).toHaveBeenCalled();
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('cancelling the replace changes nothing', async () => {
    turnOn();
    const user = setup();
    await user.click(screen.getByRole('button', { name: 'Replace link' }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(link.regenerate).not.toHaveBeenCalled();
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('Revoke link and the switch both turn sharing off', async () => {
    turnOn();
    const user = setup();
    await user.click(screen.getByRole('button', { name: 'Revoke link' }));
    await user.click(sharingSwitch());
    expect(link.revoke).toHaveBeenCalledTimes(2);
  });

  it('phones with a share sheet also get Send link…', async () => {
    turnOn();
    breakpoint = 'mobile';
    const share = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
    const user = setup();
    await user.click(screen.getByRole('button', { name: 'Send link…' }));
    expect(share).toHaveBeenCalledWith({ url: URL_ });
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
  });

  it('desktop has no Send link…', () => {
    turnOn();
    setup();
    expect(screen.queryByRole('button', { name: 'Send link…' })).toBeNull();
  });

  it('a load error offers Try again', async () => {
    link.isError = true;
    const user = setup();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(link.refetch).toHaveBeenCalled();
  });
});
