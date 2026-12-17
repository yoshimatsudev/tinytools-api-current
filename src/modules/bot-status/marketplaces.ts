/**
 * Marketplaces the bot sends invoices for. The key is the `store` query
 * parameter of /webhook/startRoutine (tiny-scrap-2's storeEnum).
 */
export const MARKETPLACES = [
  { key: 'tiktok', label: 'TikTok Shop' },
  { key: 'shopee', label: 'Shopee' },
  { key: 'mercado', label: 'Mercado Livre' },
  { key: 'shein', label: 'Shein' },
  { key: 'aliexpress', label: 'Aliexpress' },
] as const;

export type MarketplaceKey = (typeof MARKETPLACES)[number]['key'];

export const MARKETPLACE_KEYS: string[] = MARKETPLACES.map((m) => m.key);

export function isMarketplace(key: unknown): key is MarketplaceKey {
  return typeof key === 'string' && MARKETPLACE_KEYS.includes(key);
}

/**
 * Keeps only known marketplaces with a non-negative integer count, so a
 * malformed report cannot store arbitrary JSON. Null when nothing is left.
 */
export function sanitizeSkipped(
  value: unknown,
): Record<string, number> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const result: Record<string, number> = {};
  for (const key of MARKETPLACE_KEYS) {
    const count = (value as Record<string, unknown>)[key];
    if (Number.isInteger(count) && (count as number) > 0) {
      result[key] = count as number;
    }
  }
  return Object.keys(result).length ? result : null;
}
