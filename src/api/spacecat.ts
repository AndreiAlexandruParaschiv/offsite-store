import type { AuditUrlItem, UrlStoreWriteResult } from '../types';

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

      // eslint-disable-next-line no-await-in-loop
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
