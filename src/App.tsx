import { Download, Plus, RefreshCw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { SpacecatClient } from './api/spacecat';
import { AddUrlsDialog } from './components/AddUrlsDialog';
import { EditAuditsDialog } from './components/EditAuditsDialog';
import { UrlStoreTable } from './components/UrlStoreTable';
import {
  API_DEFAULT_BASE_URL,
  type AuditUrlItem,
  type FetchStatus,
  type SpacecatSite,
} from './types';
import {
  ALL_TAB,
  deriveAuditTabs,
  filterByTab,
  searchUrls,
  sortUrls,
  toCsv,
  type SortKey,
  type SortOrder,
} from './utils/urlStore';

const TOKEN_STORAGE_KEY = 'offsite-store.token';
const BASE_URL_STORAGE_KEY = 'offsite-store.baseUrl';

function App() {
  const [baseUrl, setBaseUrl] = useState(
    () => sessionStorage.getItem(BASE_URL_STORAGE_KEY) ?? API_DEFAULT_BASE_URL,
  );
  const [token, setToken] = useState(() => sessionStorage.getItem(TOKEN_STORAGE_KEY) ?? '');
  // What the user types — a site base URL (e.g. "lovesac.com").
  const [siteInput, setSiteInput] = useState('');
  // Resolved from siteInput on Load; all URL-store calls key off this UUID.
  const [resolvedSite, setResolvedSite] = useState<SpacecatSite | null>(null);
  const [status, setStatus] = useState<FetchStatus>('idle');
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const [items, setItems] = useState<AuditUrlItem[]>([]);
  const [activeTab, setActiveTab] = useState<string>(ALL_TAB);
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('updatedAt');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
  const [showAdd, setShowAdd] = useState(false);
  const [editItem, setEditItem] = useState<AuditUrlItem | null>(null);

  const client = useMemo(() => new SpacecatClient({ baseUrl, token }), [baseUrl, token]);

  const tabs = useMemo(() => deriveAuditTabs(items), [items]);
  const visibleItems = useMemo(() => {
    const byTab = filterByTab(items, activeTab);
    const searched = searchUrls(byTab, search);
    return sortUrls(searched, sortKey, sortOrder);
  }, [items, activeTab, search, sortKey, sortOrder]);

  const trimmedSiteInput = siteInput.trim();
  const resolvedSiteId = resolvedSite?.id ?? '';
  const canLoad =
    status !== 'loading' && token.trim().length > 0 && baseUrl.trim().length > 0 && trimmedSiteInput.length > 0;

  const load = async () => {
    setStatus('loading');
    setError('');
    setProgress(`Resolving ${trimmedSiteInput}`);
    setResolvedSite(null);
    sessionStorage.setItem(BASE_URL_STORAGE_KEY, baseUrl);
    sessionStorage.setItem(TOKEN_STORAGE_KEY, token);

    try {
      const site = await client.resolveSite(trimmedSiteInput);
      setResolvedSite(site);
      setProgress(`Loading URLs for ${site.baseURL}`);

      const all = await client.listAllUrls(site.id, (running) =>
        setProgress(`Loaded ${running} URLs`),
      );
      setItems(all);
      setActiveTab(ALL_TAB);
      setStatus('success');
      setProgress(`Loaded ${all.length} URLs for ${site.baseURL} (siteId: ${site.id})`);
    } catch (loadError) {
      setStatus('error');
      setItems([]);
      setError(loadError instanceof Error ? loadError.message : 'Failed to load URLs');
      setProgress('');
    }
  };

  const reload = async () => {
    if (!resolvedSiteId) {
      return;
    }
    try {
      const all = await client.listAllUrls(resolvedSiteId);
      setItems(all);
      setActiveTab((current) => {
        if (current === ALL_TAB) {
          return current;
        }
        const stillExists = all.some((item) => (item.audits ?? []).includes(current));
        return stillExists ? current : ALL_TAB;
      });
    } catch (reloadError) {
      setError(reloadError instanceof Error ? reloadError.message : 'Failed to reload URLs');
    }
  };

  // Exports the currently visible rows (active tab + search + sort) as CSV.
  const exportCsv = () => {
    const csv = toCsv(visibleItems);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const href = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const host = (resolvedSite?.baseURL ?? trimmedSiteInput).replace(/^https?:\/\//, '').replace(/\/+$/, '');
    const date = new Date().toISOString().slice(0, 10);
    link.href = href;
    link.download = `url-store-${host || 'site'}-${activeTab}-${date}.csv`;
    link.click();
    URL.revokeObjectURL(href);
  };

  const toggleSort = (key: SortKey) => {
    if (key === sortKey) {
      setSortOrder((current) => (current === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortOrder('asc');
    }
  };

  const handleAdd = async (
    entries: { url: string; audits: string[]; byCustomer: boolean }[],
  ) => {
    const confirmed = window.confirm(
      `Add ${entries.length} URL(s) to the URL store for ${resolvedSite?.baseURL ?? resolvedSiteId}?\n\nThis writes to live production data.`,
    );
    if (!confirmed) {
      return;
    }
    const result = await client.addUrls(resolvedSiteId, entries);
    await reload();
    setShowAdd(false);
    if (result.failures.length > 0) {
      window.alert(
        `${result.metadata.success} added, ${result.metadata.failure} failed:\n` +
          result.failures.map((f) => `${f.url}: ${f.reason}`).join('\n'),
      );
    }
  };

  const handleEdit = async (url: string, audits: string[]) => {
    const confirmed = window.confirm(
      `Update audits for ${url} to [${audits.join(', ') || 'none'}]?\n\nThis writes to live production data.`,
    );
    if (!confirmed) {
      return;
    }
    const result = await client.updateUrls(resolvedSiteId, [{ url, audits }]);
    await reload();
    setEditItem(null);
    if (result.failures.length > 0) {
      window.alert(`Update failed: ${result.failures.map((f) => f.reason).join('; ')}`);
    }
  };

  const handleDelete = async (item: AuditUrlItem) => {
    const confirmed = window.confirm(
      `Delete ${item.url} from the URL store?\n\nThis writes to live production data and cannot be undone.`,
    );
    if (!confirmed) {
      return;
    }
    try {
      const result = await client.deleteUrls(resolvedSiteId, [item.url]);
      await reload();
      if (result.failures.length > 0) {
        window.alert(`Delete failed: ${result.failures.map((f) => f.reason).join('; ')}`);
      }
    } catch (deleteError) {
      window.alert(
        `Delete failed: ${deleteError instanceof Error ? deleteError.message : 'unknown error'}`,
      );
    }
  };

  return (
    <main>
      <header className="app-header">
        <p className="eyebrow">Off-Site</p>
        <h1>Off-Site URL Store</h1>
        <p className="header-copy">
          View and manage the third-party URLs in the URL Store. Enter a site base URL (e.g.
          lovesac.com) and load its stored URLs, grouped by audit type.
        </p>
        <p className="build-stamp" title={__APP_BUILD_DATE__ ? `Built ${__APP_BUILD_DATE__}` : undefined}>
          version <code>{__APP_VERSION__}</code>
          {__APP_BUILD_DATE__ ? ` · ${__APP_BUILD_DATE__}` : ''}
        </p>
      </header>

      <section className="control-bar" aria-label="API controls">
        <label>
          API base URL
          <input
            value={baseUrl}
            onChange={(event) => setBaseUrl(event.target.value)}
            placeholder={API_DEFAULT_BASE_URL}
          />
        </label>
        <label>
          IMS or session token
          <input
            value={token}
            onChange={(event) => setToken(event.target.value)}
            type="password"
            placeholder="Bearer token"
          />
        </label>
        <label>
          Site base URL
          <input
            value={siteInput}
            onChange={(event) => setSiteInput(event.target.value)}
            placeholder="lovesac.com"
          />
        </label>
        <div className="actions">
          <button type="button" className="btn" onClick={load} disabled={!canLoad}>
            <RefreshCw size={16} className={status === 'loading' ? 'spin' : ''} />
            Load
          </button>
          <button
            type="button"
            className="btn secondary"
            onClick={() => setShowAdd(true)}
            disabled={status !== 'success'}
          >
            <Plus size={16} />
            Add URLs
          </button>
        </div>
      </section>

      <section className="load-state" aria-live="polite">
        <span className={`load-state__dot load-state__dot--${status}`} />
        <span>{progress || (error ? 'Load failed' : 'Enter a site base URL and load')}</span>
        {error ? <strong>{error}</strong> : null}
      </section>

      {status === 'success' ? (
        <>
          <div className="tabs" role="tablist">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.key}
                className={`tab${activeTab === tab.key ? ' tab--active' : ''}`}
                onClick={() => setActiveTab(tab.key)}
              >
                {tab.label}
                <span className="tab__count">{tab.count}</span>
              </button>
            ))}
          </div>

          <div className="toolbar">
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search URLs"
              aria-label="Search URLs"
            />
            <span>{visibleItems.length} shown</span>
            <button
              type="button"
              className="btn secondary toolbar__export"
              onClick={exportCsv}
              disabled={visibleItems.length === 0}
            >
              <Download size={16} />
              Export CSV
            </button>
          </div>

          <UrlStoreTable
            items={visibleItems}
            sortKey={sortKey}
            sortOrder={sortOrder}
            onSort={toggleSort}
            onEdit={setEditItem}
            onDelete={handleDelete}
          />
        </>
      ) : null}

      {showAdd ? <AddUrlsDialog onClose={() => setShowAdd(false)} onSubmit={handleAdd} /> : null}
      {editItem ? (
        <EditAuditsDialog
          item={editItem}
          onClose={() => setEditItem(null)}
          onSubmit={handleEdit}
        />
      ) : null}
    </main>
  );
}

export default App;
