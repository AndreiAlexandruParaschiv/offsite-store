import type { AuditUrlItem, SpacecatSite, UrlStoreWriteResult } from '../types';

interface UrlStoreListResponse {
  items: AuditUrlItem[];
  pagination?: { limit: number; cursor?: string | null; hasMore?: boolean };
}

interface SpacecatClientOptions {
  baseUrl: string;
  token: string;
}

const PAGE_SIZE = 500;

const normalizeBaseUrl = (baseUrl: string) => baseUrl.replace(/\/+$/, '');

// Standard base64 of a UTF-8 string (the getByBaseURL endpoint decodes with
// Buffer.from(value, 'base64')). btoa needs a Latin-1 string, so widen first.
const toBase64 = (value: string) => btoa(unescape(encodeURIComponent(value)));

// Turns user input like "lovesac.com", "www.lovesac.com", or a full URL into an
// ordered list of full base-URL candidates to try against the exact-match
// GET /sites/by-base-url endpoint (with and without scheme / www).
const baseUrlCandidates = (input: string): string[] => {
  const trimmed = input.trim().replace(/\/+$/, '');
  const candidates: string[] = [];
  const add = (candidate: string) => {
    if (candidate && !candidates.includes(candidate)) {
      candidates.push(candidate);
    }
  };

  if (/^https?:\/\//i.test(trimmed)) {
    add(trimmed);
    try {
      const url = new URL(trimmed);
      const bareHost = url.hostname.replace(/^www\./i, '');
      const path = url.pathname === '/' ? '' : url.pathname;
      add(`${url.protocol}//${bareHost}${path}`);
      add(`${url.protocol}//www.${bareHost}${path}`);
    } catch {
      // malformed URL — the as-is candidate is the only attempt
    }
  } else {
    const bareHost = trimmed.replace(/^www\./i, '');
    add(`https://${bareHost}`);
    add(`https://www.${bareHost}`);
  }

  return candidates;
};

const readErrorBody = async (response: Response) => {
  const text = await response.text();
  if (!text) {
    return response.statusText;
  }
  try {
    const json = JSON.parse(text) as { message?: string; error?: string };
    return json.message ?? json.error ?? text;
  } catch {
    return text;
  }
};

export class SpacecatClient {
  private readonly baseUrl: string;

  private readonly token: string;

  constructor({ baseUrl, token }: SpacecatClientOptions) {
    this.baseUrl = normalizeBaseUrl(baseUrl);
    this.token = token.trim().replace(/^Bearer\s+/i, '');
  }

  private async request<T>(
    path: string,
    init?: { method?: string; body?: unknown },
  ): Promise<T> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      method: init?.method ?? 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${this.token}`,
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: init?.body ? JSON.stringify(init.body) : undefined,
    });

    if (!response.ok) {
      const message = await readErrorBody(response);
      throw new Error(`${response.status} ${message}`);
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return response.json() as Promise<T>;
  }

  // Resolves a user-typed base URL (e.g. "lovesac.com") to a Spacecat site via
  // GET /sites/by-base-url/{base64(baseURL)}, which requires an exact match on
  // the stored base URL. Tries normalized candidates and returns the first hit.
  async resolveSite(input: string): Promise<SpacecatSite> {
    const candidates = baseUrlCandidates(input);
    if (candidates.length === 0) {
      throw new Error('Enter a site base URL, e.g. lovesac.com');
    }

    let lastError: Error | null = null;
    for (const candidate of candidates) {
      const encoded = encodeURIComponent(toBase64(candidate));
      try {
        return await this.request<SpacecatSite>(`/sites/by-base-url/${encoded}`);
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        // 404 just means this candidate isn't the stored form — try the next.
        // Anything else (401/403/5xx) is a real failure; surface it now.
        if (!/^404\b/.test(lastError.message)) {
          throw lastError;
        }
      }
    }

    throw new Error(`No Spacecat site found for "${input}". Tried: ${candidates.join(', ')}`);
  }

  // Pages GET /url-store for one byCustomer value, following the cursor.
  private async listUrlsByCustomer(
    siteId: string,
    byCustomer: boolean,
    onPage?: (running: number) => void,
  ): Promise<AuditUrlItem[]> {
    const collected: AuditUrlItem[] = [];
    let cursor: string | null | undefined;

    do {
      const params = new URLSearchParams({
        limit: String(PAGE_SIZE),
        byCustomer: String(byCustomer),
      });
      if (cursor) {
        params.set('cursor', cursor);
      }

      const response = await this.request<UrlStoreListResponse>(
        `/sites/${encodeURIComponent(siteId)}/url-store?${params.toString()}`,
      );

      collected.push(...(response.items ?? []));
      onPage?.(collected.length);
      cursor = response.pagination?.hasMore ? response.pagination?.cursor : null;
    } while (cursor);

    return collected;
  }

  // Fetches every URL for the site: customer-added and system-added, merged and
  // de-duplicated by url (a URL can only exist once per site).
  async listAllUrls(
    siteId: string,
    onProgress?: (running: number) => void,
  ): Promise<AuditUrlItem[]> {
    const byUrl = new Map<string, AuditUrlItem>();

    const customer = await this.listUrlsByCustomer(siteId, true, onProgress);
    for (const item of customer) {
      byUrl.set(item.url, item);
    }

    const system = await this.listUrlsByCustomer(
      siteId,
      false,
      (running) => onProgress?.(byUrl.size + running),
    );
    for (const item of system) {
      byUrl.set(item.url, item);
    }

    return [...byUrl.values()];
  }

  async addUrls(
    siteId: string,
    entries: { url: string; audits: string[]; byCustomer: boolean }[],
  ): Promise<UrlStoreWriteResult> {
    return this.request<UrlStoreWriteResult>(
      `/sites/${encodeURIComponent(siteId)}/url-store`,
      { method: 'POST', body: entries },
    );
  }

  async updateUrls(
    siteId: string,
    updates: { url: string; audits: string[] }[],
  ): Promise<UrlStoreWriteResult> {
    return this.request<UrlStoreWriteResult>(
      `/sites/${encodeURIComponent(siteId)}/url-store`,
      { method: 'PATCH', body: updates },
    );
  }

  async deleteUrls(siteId: string, urls: string[]): Promise<UrlStoreWriteResult> {
    return this.request<UrlStoreWriteResult>(
      `/sites/${encodeURIComponent(siteId)}/url-store/delete`,
      { method: 'POST', body: { urls } },
    );
  }
}
