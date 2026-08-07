import type { AuditUrlItem } from '../types';

export const ALL_TAB = 'all';

export interface AuditTab {
  key: string; // ALL_TAB or an audit type string
  label: string;
  count: number;
}

// Audit types never surfaced as tabs. wikipedia-analysis is excluded because
// Wikipedia URLs are not managed here (Mystique fetches Wikipedia directly).
export const EXCLUDED_AUDIT_TYPES = new Set(['wikipedia-analysis']);

// Builds the tab list from the data: one tab per distinct audit type found in
// any item's `audits` (minus EXCLUDED_AUDIT_TYPES), sorted alphabetically,
// preceded by an "All" tab. This is why the app never shows an empty or
// mislabeled tab, and why new audit types appear automatically.
export function deriveAuditTabs(items: AuditUrlItem[]): AuditTab[] {
  const counts = new Map<string, number>();
  for (const item of items) {
    for (const audit of item.audits ?? []) {
      if (EXCLUDED_AUDIT_TYPES.has(audit)) {
        continue;
      }
      counts.set(audit, (counts.get(audit) ?? 0) + 1);
    }
  }

  const auditTabs: AuditTab[] = [...counts.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([key, count]) => ({ key, label: key, count }));

  return [{ key: ALL_TAB, label: 'All', count: items.length }, ...auditTabs];
}

export function filterByTab(items: AuditUrlItem[], tab: string): AuditUrlItem[] {
  if (tab === ALL_TAB) {
    return items;
  }
  return items.filter((item) => (item.audits ?? []).includes(tab));
}

export function searchUrls(items: AuditUrlItem[], query: string): AuditUrlItem[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return items;
  }
  return items.filter((item) => item.url.toLowerCase().includes(normalized));
}

// Serializes URL items to CSV. audits is joined with ';' so it stays one cell;
// every field is quote-escaped so commas/quotes/newlines in a URL are safe.
export function toCsv(items: AuditUrlItem[]): string {
  const headers = [
    'url',
    'audits',
    'byCustomer',
    'createdAt',
    'updatedAt',
    'createdBy',
    'updatedBy',
    'siteId',
  ];
  const escape = (value: string) => `"${String(value ?? '').replace(/"/g, '""')}"`;
  const rows = items.map((item) => [
    item.url,
    (item.audits ?? []).join(';'),
    String(item.byCustomer),
    item.createdAt,
    item.updatedAt,
    item.createdBy,
    item.updatedBy,
    item.siteId,
  ].map(escape).join(','));
  return [headers.join(','), ...rows].join('\n');
}

export type SortKey = 'url' | 'updatedAt';
export type SortOrder = 'asc' | 'desc';

export function sortUrls(
  items: AuditUrlItem[],
  key: SortKey,
  order: SortOrder,
): AuditUrlItem[] {
  const sorted = [...items].sort((a, b) => {
    if (key === 'url') {
      return a.url.localeCompare(b.url);
    }
    return (a.updatedAt ?? '').localeCompare(b.updatedAt ?? '');
  });
  return order === 'desc' ? sorted.reverse() : sorted;
}
