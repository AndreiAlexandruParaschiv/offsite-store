import { Plus, RefreshCw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { SpacecatClient } from './api/spacecat';
import { AddUrlsDialog } from './components/AddUrlsDialog';
import { EditAuditsDialog } from './components/EditAuditsDialog';
import { UrlStoreTable } from './components/UrlStoreTable';
import { API_DEFAULT_BASE_URL, type AuditUrlItem, type FetchStatus } from './types';
import {
  ALL_TAB,
  deriveAuditTabs,
  filterByTab,
  searchUrls,
  sortUrls,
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
  const [siteId, setSiteId] = useState('');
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

  const trimmedSiteId = siteId.trim();
  const canLoad =
    status !== 'loading' && token.trim().length > 0 && baseUrl.trim().length > 0 && trimmedSiteId.length > 0;

  const load = async () => {
    setStatus('loading');
    setError('');
    setProgress('Loading URLs');
    sessionStorage.setItem(BASE_URL_STORAGE_KEY, baseUrl);
    sessionStorage.setItem(TOKEN_STORAGE_KEY, token);

    try {
      const all = await client.listAllUrls(trimmedSiteId, (running) =>
        setProgress(`Loaded ${running} URLs`),
      );
      setItems(all);
      setActiveTab(ALL_TAB);
      setStatus('success');
      setProgress(`Loaded ${all.length} URLs for site ${trimmedSiteId}`);
    } catch (loadError) {
      setStatus('error');
      setItems([]);
      setError(loadError instanceof Error ? loadError.message : 'Failed to load URLs');
      setProgress('');
    }
  };

  const reload = async () => {
    if (!trimmedSiteId) {
      return;
    }
    try {
      const all = await client.listAllUrls(trimmedSiteId);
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
      `Add ${entries.length} URL(s) to the URL store for site ${trimmedSiteId}?\n\nThis writes to live production data.`,
    );
    if (!confirmed) {
      return;
    }
    const result = await client.addUrls(trimmedSiteId, entries);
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
    const result = await client.updateUrls(trimmedSiteId, [{ url, audits }]);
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
      const result = await client.deleteUrls(trimmedSiteId, [item.url]);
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
        <p className="eyebrow">Spacecat</p>
        <h1>URL Store</h1>
        <p className="header-copy">
          View and manage the URL store for one Spacecat site. Enter a site ID and load its
          stored URLs, grouped by audit type.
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
          Site ID
          <input
            value={siteId}
            onChange={(event) => setSiteId(event.target.value)}
            placeholder="00000000-0000-0000-0000-000000000000"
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
        <span>{progress || (error ? 'Load failed' : 'Enter a site ID and load')}</span>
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
