import { useQuery } from '@tanstack/react-query';

import { getOnboarding } from '../../api/auth';

export const onboardingKey = (userId: string | null) => ['onboarding', userId] as const;

// What a new account has still to tell us: the phone booking needs (Google and
// Apple don't send one) and, once, what they are interested in.
export function useOnboarding(userId: string | null) {
  const query = useQuery({
    queryKey: onboardingKey(userId),
    queryFn: () => getOnboarding(userId!),
    enabled: !!userId,
  });
  return {
    pending: !!userId && query.isPending,
    missing: !!userId && query.data?.phone === '',
    needsInterests: !!userId && query.data !== undefined && query.data.interests === null,
    interests: query.data?.interests ?? null,
  };
}
