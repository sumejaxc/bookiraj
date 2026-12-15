import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { getStats, type Period } from '../../../src/api/stats';
import { StatsView } from '../../../src/features/setup/StatsView';
import { useMode } from '../../../src/features/mode/useMode';

// How the salon is doing.
export default function StatsScreen() {
  const { salonId } = useMode();
  const [period, setPeriod] = useState<Period>('month');
  const q = useQuery({ queryKey: ['stats', salonId, period], queryFn: () => getStats(salonId!, period), enabled: !!salonId });
  return <StatsView period={period} setPeriod={setPeriod} data={q.data} failed={q.isError} />;
}
