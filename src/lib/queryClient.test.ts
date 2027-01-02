import { MutationObserver, onlineManager } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
import { queryClient } from './queryClient';

afterEach(() => onlineManager.setOnline(true));

it('a save made offline fails right away instead of waiting for the connection', async () => {
  onlineManager.setOnline(false);
  const onError = vi.fn();
  const save = new MutationObserver(queryClient, {
    mutationFn: () => Promise.reject(new TypeError('Failed to fetch')),
    onError,
  });
  await expect(save.mutate(undefined)).rejects.toThrow('Failed to fetch');
  expect(onError).toHaveBeenCalledOnce();
});
