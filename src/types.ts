export const API_DEFAULT_BASE_URL = 'https://spacecat.experiencecloud.live/api/v1';

// Audit types offered when writing URLs. wikipedia-analysis is intentionally
// excluded: Wikipedia URLs are never stored in the URL store (Mystique fetches
// Wikipedia directly).
export const WRITE_AUDIT_TYPES = [
  'cited-analysis',
  'reddit-analysis',
  'youtube-analysis',
  'offsite-linkedin-analysis',
] as const;

export type WriteAuditType = (typeof WRITE_AUDIT_TYPES)[number];

export type FetchStatus = 'idle' | 'loading' | 'success' | 'error';

// Shape returned by the url-store API (AuditUrlDto).
export interface AuditUrlItem {
  siteId: string;
  url: string;
  byCustomer: boolean; // true = customer-added, false = system-added (audit worker)
  audits: string[];
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  updatedBy: string;
}

// Subset of the Spacecat site object returned by GET /sites/by-base-url/{base64}.
export interface SpacecatSite {
  id: string;
  baseURL: string;
  name?: string | null;
  [key: string]: unknown;
}

// Bulk write responses (POST / PATCH / delete) share this envelope.
export interface UrlStoreWriteResult {
  metadata: { total: number; success: number; failure: number };
  failures: { url: string; reason: string }[];
  items?: AuditUrlItem[];
}
