// A package's price applies whenever all its services are chosen together. Each
// service counts for one package only; the bigger saving goes first.
// Mirrors private.booking_total in the database, which is what is charged.
export function bestDeals(
  services: { id: string; price: number }[],
  packages: { id: string; name: string; price: number; serviceIds: string[] }[],
): { name: string; saving: number }[] {
  const left = new Set(services.map((s) => s.id));
  const price = new Map(services.map((s) => [s.id, s.price]));
  return packages
    .filter((p) => p.serviceIds.every((id) => price.has(id)))
    .map((p) => ({ ...p, saving: p.serviceIds.reduce((sum, id) => sum + price.get(id)!, 0) - p.price }))
    .filter((p) => p.saving > 0)
    .sort((a, b) => b.saving - a.saving || a.id.localeCompare(b.id))
    .flatMap((p) => {
      if (!p.serviceIds.every((id) => left.has(id))) return [];
      p.serviceIds.forEach((id) => left.delete(id));
      return [{ name: p.name, saving: p.saving }];
    });
}
