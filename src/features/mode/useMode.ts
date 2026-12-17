import { useQuery } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';

import { SALONS_QUERY_KEY } from '../../lib/queryClient';
import { supabase } from '../../lib/supabase';
import { useSession } from '../auth/useSession';

export type Mode = 'client' | 'salon';
export type SalonSummary = { id: string; name: string; role?: string };

let override: Mode | null = null;
let selectedSalonId: string | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function resetModeOverride() {
  override = null;
  selectedSalonId = null;
  emit();
}

export function setModeOverride(m: Mode) {
  override = m;
  emit();
}

export function setSelectedSalon(id: string) {
  selectedSalonId = id;
  emit();
}

export { SALONS_QUERY_KEY };

export const peekModeOverride = () => override;

export function useMode() {
  const mo = useSyncExternalStore(subscribe, () => override);
  const sel = useSyncExternalStore(subscribe, () => selectedSalonId);

  const { session, loading } = useSession();
  const uid = session?.user.id;

  const { data, isSuccess, isFetching } = useQuery({
    queryKey: [...SALONS_QUERY_KEY, uid],
    enabled: !!uid,
    queryFn: async (): Promise<SalonSummary[]> => {
      const { data: rows, error } = await supabase
        .from('salon_members')
        .select('salon_id, role, salons(id, name)')
        .eq('user_id', uid as string);
      if (error) throw error;
      const seen = new Set<string>();
      const out: SalonSummary[] = [];
      for (const r of rows ?? []) {
        const salon = Array.isArray(r.salons) ? r.salons[0] : r.salons;
        if (!salon || seen.has(salon.id)) continue;
        seen.add(salon.id);
        out.push({ id: salon.id, name: salon.name, role: r.role });
      }
      return out;
    },
  });

  const salons = uid ? (data ?? []) : [];
  const canUseSalon = salons.length > 0;
  const mode: Mode = canUseSalon ? (mo ?? 'salon') : 'client';
  const salonId = canUseSalon ? (salons.find((s) => s.id === sel)?.id ?? salons[0].id) : null;

  // True once we know the memberships (or there is no user): routing may decide.
  const settled = !loading && (!uid || (isSuccess && !isFetching));

  return {
    mode,
    canUseSalon,
    // An owner can't register a second salon.
    isOwner: salons.some((x) => x.role === 'owner'),
    settled,
    salonId,
    salons,
    setMode: setModeOverride,
  };
}
