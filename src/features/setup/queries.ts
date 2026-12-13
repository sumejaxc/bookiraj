import { useQuery } from '@tanstack/react-query';

import { supabase } from '../../lib/supabase';

export function useSalonServices(salonId: string | null) {
  return useQuery({
    queryKey: ['salon-services-list', salonId],
    enabled: !!salonId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('services')
        .select('id, name')
        .eq('salon_id', salonId as string)
        .eq('active', true)
        .order('name');
      if (error) throw error;
      return data;
    },
  });
}

export function useStaffServiceIds(staffId: string | null) {
  return useQuery({
    queryKey: ['staff-service-ids', staffId],
    enabled: !!staffId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('staff_services')
        .select('service_id')
        .eq('staff_id', staffId as string);
      if (error) throw error;
      return data.map((r) => r.service_id);
    },
  });
}

export type HoursRow = { weekday: number; start: string; end: string };

export function useWorkingHours(staffId: string | null) {
  return useQuery({
    queryKey: ['working-hours', staffId],
    enabled: !!staffId,
    queryFn: async (): Promise<HoursRow[]> => {
      const { data, error } = await supabase
        .from('working_hours')
        .select('weekday, start_time, end_time')
        .eq('staff_id', staffId as string)
        .order('weekday')
        .order('start_time');
      if (error) throw error;
      return data.map((x) => ({
        weekday: x.weekday,
        start: x.start_time.slice(0, 5),
        end: x.end_time.slice(0, 5),
      }));
    },
  });
}
