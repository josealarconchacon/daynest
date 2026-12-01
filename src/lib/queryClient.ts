import { QueryClient } from '@tanstack/react-query';

/** In-memory cache only (§5.7): nothing is persisted for offline use. */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, refetchOnWindowFocus: true, retry: 1 },
    mutations: { retry: 0 },
  },
});
