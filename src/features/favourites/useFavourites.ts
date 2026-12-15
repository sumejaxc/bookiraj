import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { myFavourites, setFavourite } from '../../api/favourites';
import { useSession } from '../auth/useSession';

export function useFavourites() {
  const queryClient = useQueryClient();
  const { session } = useSession();
  const uid = session?.user.id;
  const key = ['favourites', uid];
  const q = useQuery({ queryKey: key, queryFn: myFavourites, enabled: !!uid });
  const toggle = useMutation({
    mutationFn: (a: { id: string; on: boolean }) => setFavourite(a.id, a.on),
    // The heart fills at once, and goes back if the server says no.
    onMutate: ({ id, on }) => {
      const before = queryClient.getQueryData<string[]>(key) ?? [];
      queryClient.setQueryData(key, on ? [id, ...before] : before.filter((x) => x !== id));
      return { before };
    },
    onError: (_e, _a, context) => queryClient.setQueryData(key, context?.before),
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });
  return { signedIn: !!uid, ids: q.data ?? [], loading: !!uid && q.isPending, set: (id: string, on: boolean) => toggle.mutate({ id, on }) };
}
