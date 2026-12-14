import { useQuery } from '@tanstack/react-query';

import { getProfilePhone } from '../../api/auth';

export const profilePhoneKey = (userId: string | null) => ['profile-phone', userId] as const;

// Google accounts arrive without a phone number, which booking requires.
export function useProfilePhone(userId: string | null) {
  const query = useQuery({
    queryKey: profilePhoneKey(userId),
    queryFn: () => getProfilePhone(userId!),
    enabled: !!userId,
  });
  return { pending: !!userId && query.isPending, missing: !!userId && query.data === '' };
}
