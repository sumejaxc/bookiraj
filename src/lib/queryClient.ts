import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient();
export const SALONS_QUERY_KEY = ['my-salons'] as const;
