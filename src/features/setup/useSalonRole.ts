import { useQuery } from '@tanstack/react-query';

import { supabase } from '../../lib/supabase';
import { useSession } from '../auth/useSession';
import { useMode } from '../mode/useMode';

export type SalonRole = 'owner' | 'staff';

// The signed-in user's role in the selected salon and their own staff id (if any).
export function useSalonRole() {
  const { session } = useSession();
  const { salonId } = useMode();
  const uid = session?.user.id;
  const { data } = useQuery({
    queryKey: ['salon-role', salonId, uid],
    enabled: !!uid && !!salonId,
    queryFn: async () => {
      const { data: m, error } = await supabase
        .from('salon_members')
        .select('role')
        .eq('salon_id', salonId as string)
        .eq('user_id', uid as string)
        .maybeSingle();
      if (error) throw error;
      const { data: st, error: stError } = await supabase
        .from('staff')
        .select('id')
        .eq('salon_id', salonId as string)
        .eq('user_id', uid as string)
        .maybeSingle();
      if (stError) throw stError;
      return { role: (m?.role ?? 'staff') as SalonRole, ownStaffId: st?.id ?? null };
    },
  });
  return { salonId, role: data?.role ?? null, ownStaffId: data?.ownStaffId ?? null, ready: !!data };
}

export function useSalonStaff(salonId: string | null) {
  return useQuery({
    queryKey: ['salon-staff', salonId],
    enabled: !!salonId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('staff')
        .select('id, display_name, photo_path')
        .eq('salon_id', salonId as string)
        .eq('active', true)
        .order('display_name');
      if (error) throw error;
      return data;
    },
  });
}
