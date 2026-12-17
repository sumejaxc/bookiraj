import { bestDeals } from './deals';

// A worker can charge their own price for a service; without one the service's own price applies.
type Worker = { id: string; prices?: Record<string, number> };
type Service = { id: string; price: number };

export const priceFor = (service: Service, worker?: Worker | null): number => worker?.prices?.[service.id] ?? service.price;

// The cheapest and dearest price among the workers who do the service.
export function priceRange(service: Service, workers: (Worker & { serviceIds: string[] })[]): { from: number; to: number } {
  const prices = workers.filter((w) => w.serviceIds.includes(service.id)).map((w) => priceFor(service, w));
  if (!prices.length) return { from: service.price, to: service.price };
  return { from: Math.min(...prices), to: Math.max(...prices) };
}

type Pack = { id: string; name: string; price: number; serviceIds: string[] };

// What these services cost with this worker (the cheapest worker when none is chosen), package deals taken off.
export function totalFor(services: Service[], worker: Worker | null, packages: Pack[], workers: (Worker & { serviceIds: string[] })[] = []): number {
  const priced = services.map((s) => ({ id: s.id, price: worker ? priceFor(s, worker) : priceRange(s, workers).from }));
  return priced.reduce((n, s) => n + s.price, 0) - bestDeals(priced, packages).reduce((n, d) => n + d.saving, 0);
}

// True when workers charge different amounts for something in the list.
export const pricesVary = (services: Service[], workers: (Worker & { serviceIds: string[] })[]) =>
  services.some((s) => {
    const r = priceRange(s, workers);
    return r.to > r.from;
  });
