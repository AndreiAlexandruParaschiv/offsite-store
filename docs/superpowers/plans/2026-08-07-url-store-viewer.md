# URL Store Viewer/Manager Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a single-page React app in the `offsite-store` repo that, given a Spacecat site ID, lists that site's URL-store entries by audit type and lets the user add / edit / delete them against the production API.

**Architecture:** Browser-only SPA (no backend). A thin `SpacecatClient` calls the `spacecat-api-service` `url-store` endpoints with a user-pasted bearer token. All URLs for a site are fetched once (both `byCustomer` values, merged), audit-type tabs are derived from the data, and filtering/sorting/search happen client-side. Writes call the bulk POST/PATCH/delete endpoints and then re-fetch.

**Tech Stack:** React 19, Vite 6, TypeScript, `lucide-react`. No test framework (POC).

## Global Constraints

- POC repo — **do not add a test framework or write automated tests**. Verification per task is `npm run lint` + `npm run build` green.
- Default API base URL: `https://spacecat.experiencecloud.live/api/v1` (editable in UI).
- Token + base URL persist to `sessionStorage` only. Never log the token.
- Audit types for writes are exactly `cited-analysis`, `reddit-analysis`, `youtube-analysis`. **Never** offer `wikipedia-analysis`.
- Every write (add/edit/delete) confirms first and states it modifies live production data.
- Delete is only allowed for `byCustomer: true` (customer-added) URLs; the API rejects system URLs.
- Node 20+ recommended. Work happens directly on `main` (private POC repo).

---

### Task 1: Scaffold the Vite + React + TS project

**Files:**
- Create: `package.json`, `vite.config.ts`, `eslint.config.js`, `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`, `index.html`, `src/main.tsx`, `src/vite-env.d.ts`, `src/App.tsx`, `src/styles.css`
- Modify: `.gitignore`

**Interfaces:**
- Consumes: nothing.
- Produces: a buildable app shell. `src/App.tsx` exports `default function App()`.

- [ ] **Step 1: Create `package.json`**

```json
{
  "name": "offsite-store",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite --host 0.0.0.0",
    "build": "tsc -b && vite build",
    "lint": "eslint .",
    "preview": "vite preview --host 0.0.0.0"
  },
  "dependencies": {
    "lucide-react": "^0.468.0",
    "react": "^19.0.0",
    "react-dom": "^19.0.0"
  },
  "devDependencies": {
    "@eslint/js": "9.39.4",
    "@types/node": "^26.1.1",
    "@types/react": "^19.0.2",
    "@types/react-dom": "^19.0.2",
    "@vitejs/plugin-react": "4.7.0",
    "eslint": "9.39.4",
    "eslint-plugin-react-hooks": "5.1.0",
    "eslint-plugin-react-refresh": "0.4.16",
    "globals": "^15.14.0",
    "typescript": "~5.7.2",
    "typescript-eslint": "8.18.2",
    "vite": "6.4.3"
  }
}
```

- [ ] **Step 2: Create config files**

`vite.config.ts`:
```ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
});
```

`eslint.config.js`:
```js
import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist'] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
    },
  },
);
```

`tsconfig.json`:
```json
{
  "files": [],
  "references": [
    { "path": "./tsconfig.app.json" },
    { "path": "./tsconfig.node.json" }
  ]
}
```

`tsconfig.app.json`:
```json
{
  "compilerOptions": {
    "tsBuildInfoFile": "./node_modules/.tmp/tsconfig.app.tsbuildinfo",
    "target": "ES2020",
    "useDefineForClassFields": true,
    "lib": ["ES2020", "DOM", "DOM.Iterable"],
    "allowJs": false,
    "skipLibCheck": true,
    "esModuleInterop": true,
    "allowSyntheticDefaultImports": true,
    "strict": true,
    "forceConsistentCasingInFileNames": true,
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "jsx": "react-jsx"
  },
  "include": ["src"]
}
```

`tsconfig.node.json`:
```json
{
  "compilerOptions": {
    "tsBuildInfoFile": "./node_modules/.tmp/tsconfig.node.tsbuildinfo",
    "target": "ES2022",
    "lib": ["ES2023"],
    "module": "ESNext",
    "skipLibCheck": true,
    "moduleResolution": "Bundler",
    "allowSyntheticDefaultImports": true,
    "strict": true,
    "noEmit": true
  },
  "include": ["vite.config.ts", "eslint.config.js"]
}
```

- [ ] **Step 3: Create HTML + entry files**

`index.html`:
```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>URL Store</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

`src/main.tsx`:
```tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
```

`src/vite-env.d.ts`:
```ts
/// <reference types="vite/client" />
```

`src/App.tsx` (placeholder, replaced in Task 6):
```tsx
function App() {
  return <main>URL Store</main>;
}

export default App;
```

- [ ] **Step 4: Create `src/styles.css`**

```css
:root {
  color-scheme: light;
  font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  color: #17201a;
  background: #f7f8f5;
  -webkit-font-smoothing: antialiased;
}

* { box-sizing: border-box; }
body { margin: 0; min-width: 320px; }
button, input, select { font: inherit; }
button { cursor: pointer; }
button:disabled { cursor: not-allowed; opacity: 0.54; }

main {
  width: min(1360px, calc(100% - 40px));
  margin: 0 auto;
  padding: 24px 0 44px;
}

.app-header { padding: 12px 0 22px; border-bottom: 1px solid #d9ded4; }
.eyebrow { margin: 0 0 8px; color: #5e6b5f; font-size: 0.77rem; font-weight: 700; text-transform: uppercase; }
h1 { margin: 0; font-size: 2.2rem; line-height: 1.05; }
.header-copy { max-width: 680px; margin: 12px 0 0; color: #4e5a50; line-height: 1.55; }

.control-bar {
  display: grid;
  grid-template-columns: minmax(200px, 1fr) minmax(220px, 1.3fr) minmax(220px, 1fr) auto;
  gap: 16px;
  align-items: end;
  padding: 18px 0;
  border-bottom: 1px solid #d9ded4;
}

label { display: grid; gap: 8px; color: #4b574e; font-size: 0.78rem; font-weight: 700; }

input, select {
  width: 100%;
  min-height: 38px;
  padding: 0 12px;
  color: #18221b;
  background: #fff;
  border: 1px solid #c8d0c4;
  border-radius: 6px;
  outline: none;
}
input:focus, select:focus { border-color: #276e53; box-shadow: 0 0 0 3px rgba(39, 110, 83, 0.13); }

.actions { display: flex; gap: 10px; }
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 38px;
  padding: 0 13px;
  color: #fff;
  background: #225f49;
  border: 1px solid #225f49;
  border-radius: 6px;
  font-weight: 800;
}
.btn.secondary { color: #1d2a20; background: #fff; border-color: #c8d0c4; }
.btn.danger { color: #8f241e; background: #fff; border-color: #e0b3ae; }

.load-state {
  display: flex; align-items: center; flex-wrap: wrap; gap: 10px;
  min-height: 34px; margin: 12px 0; color: #556153; font-size: 0.88rem;
}
.load-state strong { color: #9d261f; }
.load-state__dot { display: inline-block; width: 8px; height: 8px; border-radius: 999px; background: #a9b1a5; }
.load-state__dot--loading { background: #275f9f; }
.load-state__dot--success { background: #1f8d5b; }
.load-state__dot--error { background: #b8322a; }

.tabs { display: flex; flex-wrap: wrap; gap: 8px; margin: 16px 0 12px; }
.tab {
  min-height: 32px; padding: 0 12px;
  color: #415048; background: #fff; border: 1px solid #c8d0c4;
  border-radius: 999px; font-size: 0.82rem; font-weight: 800;
}
.tab--active { color: #fff; background: #225f49; border-color: #225f49; }
.tab__count { margin-left: 6px; opacity: 0.8; font-variant-numeric: tabular-nums; }

.toolbar { display: flex; gap: 12px; align-items: center; margin-bottom: 10px; }
.toolbar input { max-width: 320px; }

.table-shell {
  width: 100%; max-height: 70vh; margin-bottom: 18px;
  overflow: auto; background: #fff; border: 1px solid #d9ded4; border-radius: 6px;
}
table { width: 100%; min-width: 860px; border-collapse: collapse; }
th, td { padding: 10px 14px; border-bottom: 1px solid #e4e8df; text-align: left; vertical-align: middle; }
th {
  position: sticky; top: 0; z-index: 1;
  color: #546052; background: #fbfcf9; font-size: 0.73rem; font-weight: 850; text-transform: uppercase;
}
.th-sort { background: transparent; border: 0; font: inherit; font-weight: 850; text-transform: inherit; color: inherit; padding: 0; cursor: pointer; }
tbody tr:last-child td { border-bottom: 0; }
tbody tr:hover td { background: #fbfcf9; }
.url-cell { max-width: 460px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.url-cell a { color: #38628d; text-decoration: none; }

.chips { display: flex; flex-wrap: wrap; gap: 4px; }
.chip {
  padding: 2px 8px; color: #415048; background: #e8ece4;
  border-radius: 999px; font-size: 0.72rem; font-weight: 700;
}

.pill { padding: 2px 10px; border-radius: 999px; font-size: 0.75rem; font-weight: 800; }
.pill--customer { color: #145833; background: #dff4e8; }
.pill--system { color: #35506a; background: #dfe9f4; }

.row-actions { display: inline-flex; gap: 6px; }
.icon-btn {
  display: inline-flex; align-items: center; justify-content: center;
  width: 28px; height: 28px; color: #667063; background: #fff;
  border: 1px solid #d9ded4; border-radius: 6px;
}
.icon-btn:hover:not(:disabled) { color: #17201a; border-color: #a9b1a5; }
.icon-btn.danger:hover:not(:disabled) { color: #8f241e; border-color: #e0b3ae; }

.empty-cell { color: #657062; text-align: center; }

.dialog-backdrop {
  position: fixed; inset: 0; display: flex; align-items: center; justify-content: center;
  background: rgba(23, 32, 26, 0.35); z-index: 10;
}
.dialog {
  width: min(560px, calc(100% - 32px)); max-height: 86vh; overflow: auto;
  padding: 22px; background: #fff; border-radius: 10px;
}
.dialog h2 { margin: 0 0 6px; font-size: 1.15rem; }
.dialog__hint { margin: 0 0 16px; color: #667063; font-size: 0.85rem; }
.dialog__field { display: grid; gap: 8px; margin-bottom: 16px; }
.dialog textarea {
  min-height: 96px; padding: 10px 12px; color: #18221b; background: #fff;
  border: 1px solid #c8d0c4; border-radius: 6px; resize: vertical; outline: none;
}
.checkbox-row { display: flex; flex-wrap: wrap; gap: 14px; }
.checkbox-row label { flex-direction: row; align-items: center; display: flex; gap: 6px; font-weight: 700; }
.checkbox-row input { width: auto; min-height: auto; }
.dialog__actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 8px; }
.dialog__result { margin-top: 12px; font-size: 0.85rem; }
.dialog__result--error { color: #9d261f; }

.spin { animation: spin 0.8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }

@media (max-width: 900px) {
  .control-bar { grid-template-columns: 1fr; }
  .actions { width: 100%; }
  .actions .btn { flex: 1; }
}
```

- [ ] **Step 5: Append to `.gitignore`**

Ensure these lines are present (append any that are missing):
```
node_modules/
dist/
node_modules/.tmp/
```

- [ ] **Step 6: Install and verify build**

Run:
```bash
npm install
npm run build
```
Expected: install succeeds; `tsc -b && vite build` completes with a `dist/` output and no type errors.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "chore: scaffold vite react ts app shell"
```

---

### Task 2: Types and API client

**Files:**
- Create: `src/types.ts`, `src/api/spacecat.ts`

**Interfaces:**
- Consumes: nothing.
- Produces:
  - `src/types.ts`: `API_DEFAULT_BASE_URL: string`; `WRITE_AUDIT_TYPES: readonly ['cited-analysis','reddit-analysis','youtube-analysis']`; `type WriteAuditType`; `type FetchStatus`; `interface AuditUrlItem`; `interface UrlStoreWriteResult`.
  - `src/api/spacecat.ts`: `class SpacecatClient` with methods `listAllUrls(siteId: string, onProgress?: (n: number) => void): Promise<AuditUrlItem[]>`, `addUrls(siteId, entries: { url: string; audits: string[]; byCustomer: boolean }[]): Promise<UrlStoreWriteResult>`, `updateUrls(siteId, updates: { url: string; audits: string[] }[]): Promise<UrlStoreWriteResult>`, `deleteUrls(siteId, urls: string[]): Promise<UrlStoreWriteResult>`.

- [ ] **Step 1: Create `src/types.ts`**

```ts
export const API_DEFAULT_BASE_URL = 'https://spacecat.experiencecloud.live/api/v1';

// Audit types offered when writing URLs. wikipedia-analysis is intentionally
// excluded: Wikipedia URLs are never stored in the URL store (Mystique fetches
// Wikipedia directly).
export const WRITE_AUDIT_TYPES = [
  'cited-analysis',
  'reddit-analysis',
  'youtube-analysis',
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

// Bulk write responses (POST / PATCH / delete) share this envelope.
export interface UrlStoreWriteResult {
  metadata: { total: number; success: number; failure: number };
  failures: { url: string; reason: string }[];
  items?: AuditUrlItem[];
}
```

- [ ] **Step 2: Create `src/api/spacecat.ts`**

```ts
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
```

- [ ] **Step 2b: Note on the delete endpoint**

The delete route is `POST /sites/:siteId/url-store/delete` with body `{ urls: string[] }` (not HTTP DELETE) — confirmed against `spacecat-api-service/src/routes/index.js`. Keep it as written above.

- [ ] **Step 3: Verify**

Run:
```bash
npm run lint
npm run build
```
Expected: no lint errors, no type errors.

- [ ] **Step 4: Commit**

```bash
git add src/types.ts src/api/spacecat.ts
git commit -m "feat: add url-store types and api client"
```

---

### Task 3: Pure client-side helpers

**Files:**
- Create: `src/utils/urlStore.ts`

**Interfaces:**
- Consumes: `AuditUrlItem` from `src/types.ts`.
- Produces: `ALL_TAB = 'all'`; `interface AuditTab { key: string; label: string; count: number }`; `deriveAuditTabs(items): AuditTab[]`; `filterByTab(items, tab): AuditUrlItem[]`; `searchUrls(items, query): AuditUrlItem[]`; `type SortKey = 'url' | 'updatedAt'`; `type SortOrder = 'asc' | 'desc'`; `sortUrls(items, key, order): AuditUrlItem[]`.

- [ ] **Step 1: Create `src/utils/urlStore.ts`**

```ts
import type { AuditUrlItem } from '../types';

export const ALL_TAB = 'all';

export interface AuditTab {
  key: string; // ALL_TAB or an audit type string
  label: string;
  count: number;
}

// Builds the tab list from the data: one tab per distinct audit type found in
// any item's `audits`, sorted alphabetically, preceded by an "All" tab. This is
// why the app never shows an empty or mislabeled tab, and why new audit types
// appear automatically.
export function deriveAuditTabs(items: AuditUrlItem[]): AuditTab[] {
  const counts = new Map<string, number>();
  for (const item of items) {
    for (const audit of item.audits ?? []) {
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
```

- [ ] **Step 2: Verify**

Run:
```bash
npm run lint
npm run build
```
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/utils/urlStore.ts
git commit -m "feat: add url-store client-side helpers"
```

---

### Task 4: URL store table component

**Files:**
- Create: `src/components/UrlStoreTable.tsx`

**Interfaces:**
- Consumes: `AuditUrlItem` from `src/types.ts`; `SortKey`, `SortOrder` from `src/utils/urlStore.ts`.
- Produces: `export function UrlStoreTable(props: UrlStoreTableProps)` where
  ```ts
  interface UrlStoreTableProps {
    items: AuditUrlItem[];      // already filtered to the active tab
    sortKey: SortKey;
    sortOrder: SortOrder;
    onSort: (key: SortKey) => void;
    onEdit: (item: AuditUrlItem) => void;
    onDelete: (item: AuditUrlItem) => void;
  }
  ```

- [ ] **Step 1: Create `src/components/UrlStoreTable.tsx`**

```tsx
import { ArrowDown, ArrowUp, Pencil, Trash2 } from 'lucide-react';
import type { AuditUrlItem } from '../types';
import type { SortKey, SortOrder } from '../utils/urlStore';

interface UrlStoreTableProps {
  items: AuditUrlItem[];
  sortKey: SortKey;
  sortOrder: SortOrder;
  onSort: (key: SortKey) => void;
  onEdit: (item: AuditUrlItem) => void;
  onDelete: (item: AuditUrlItem) => void;
}

const formatDate = (value: string) => {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return '';
  }
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(parsed);
};

function SortHeader({
  label,
  column,
  sortKey,
  sortOrder,
  onSort,
}: {
  label: string;
  column: SortKey;
  sortKey: SortKey;
  sortOrder: SortOrder;
  onSort: (key: SortKey) => void;
}) {
  const active = sortKey === column;
  return (
    <th>
      <button type="button" className="th-sort" onClick={() => onSort(column)}>
        {label}
        {active ? (sortOrder === 'asc' ? <ArrowUp size={12} /> : <ArrowDown size={12} />) : null}
      </button>
    </th>
  );
}

export function UrlStoreTable({
  items,
  sortKey,
  sortOrder,
  onSort,
  onEdit,
  onDelete,
}: UrlStoreTableProps) {
  return (
    <div className="table-shell">
      <table>
        <thead>
          <tr>
            <SortHeader label="URL" column="url" sortKey={sortKey} sortOrder={sortOrder} onSort={onSort} />
            <th>Audits</th>
            <th>Source</th>
            <SortHeader label="Updated" column="updatedAt" sortKey={sortKey} sortOrder={sortOrder} onSort={onSort} />
            <th>Updated by</th>
            <th aria-label="Actions" />
          </tr>
        </thead>
        <tbody>
          {items.length === 0 ? (
            <tr>
              <td className="empty-cell" colSpan={6}>
                No URLs
              </td>
            </tr>
          ) : (
            items.map((item) => (
              <tr key={item.url}>
                <td className="url-cell" title={item.url}>
                  <a href={item.url} target="_blank" rel="noreferrer">
                    {item.url}
                  </a>
                </td>
                <td>
                  <span className="chips">
                    {(item.audits ?? []).map((audit) => (
                      <span key={audit} className="chip">
                        {audit}
                      </span>
                    ))}
                  </span>
                </td>
                <td>
                  <span className={`pill pill--${item.byCustomer ? 'customer' : 'system'}`}>
                    {item.byCustomer ? 'customer' : 'system'}
                  </span>
                </td>
                <td>{formatDate(item.updatedAt)}</td>
                <td>{item.updatedBy}</td>
                <td>
                  <span className="row-actions">
                    <button
                      type="button"
                      className="icon-btn"
                      title="Edit audits"
                      onClick={() => onEdit(item)}
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn danger"
                      title={
                        item.byCustomer
                          ? 'Delete URL'
                          : 'Only customer-added URLs can be deleted'
                      }
                      disabled={!item.byCustomer}
                      onClick={() => onDelete(item)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </span>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
```

- [ ] **Step 2: Verify**

Run:
```bash
npm run lint
npm run build
```
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/components/UrlStoreTable.tsx
git commit -m "feat: add url store table component"
```

---

### Task 5: Add and Edit dialog components

**Files:**
- Create: `src/components/AddUrlsDialog.tsx`, `src/components/EditAuditsDialog.tsx`

**Interfaces:**
- Consumes: `WRITE_AUDIT_TYPES`, `WriteAuditType`, `AuditUrlItem` from `src/types.ts`.
- Produces:
  - `export function AddUrlsDialog(props)`:
    ```ts
    interface AddUrlsDialogProps {
      onClose: () => void;
      onSubmit: (entries: { url: string; audits: string[]; byCustomer: boolean }[]) => Promise<void>;
    }
    ```
  - `export function EditAuditsDialog(props)`:
    ```ts
    interface EditAuditsDialogProps {
      item: AuditUrlItem;
      onClose: () => void;
      onSubmit: (url: string, audits: string[]) => Promise<void>;
    }
    ```
  - Both call their `onSubmit`, show a busy state, and surface a thrown error's message; the parent handles the confirm() + reload.

- [ ] **Step 1: Create `src/components/AddUrlsDialog.tsx`**

```tsx
import { useState } from 'react';
import { WRITE_AUDIT_TYPES, type WriteAuditType } from '../types';

interface AddUrlsDialogProps {
  onClose: () => void;
  onSubmit: (
    entries: { url: string; audits: string[]; byCustomer: boolean }[],
  ) => Promise<void>;
}

export function AddUrlsDialog({ onClose, onSubmit }: AddUrlsDialogProps) {
  const [urlsText, setUrlsText] = useState('');
  const [selected, setSelected] = useState<Set<WriteAuditType>>(new Set());
  const [byCustomer, setByCustomer] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const toggleAudit = (audit: WriteAuditType) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(audit)) {
        next.delete(audit);
      } else {
        next.add(audit);
      }
      return next;
    });
  };

  const parsedUrls = urlsText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const canSubmit = !busy && parsedUrls.length > 0;

  const submit = async () => {
    setError('');
    const audits = [...selected];
    const entries = parsedUrls.map((url) => ({ url, audits, byCustomer }));
    setBusy(true);
    try {
      await onSubmit(entries);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Failed to add URLs');
      setBusy(false);
    }
  };

  return (
    <div className="dialog-backdrop" role="dialog" aria-modal="true">
      <div className="dialog">
        <h2>Add URLs</h2>
        <p className="dialog__hint">One URL per line. This writes to live production data.</p>

        <div className="dialog__field">
          <label htmlFor="add-urls">URLs</label>
          <textarea
            id="add-urls"
            value={urlsText}
            onChange={(event) => setUrlsText(event.target.value)}
            placeholder={'https://example.com/page-a\nhttps://example.com/page-b'}
          />
        </div>

        <div className="dialog__field">
          <span>Audit types</span>
          <div className="checkbox-row">
            {WRITE_AUDIT_TYPES.map((audit) => (
              <label key={audit}>
                <input
                  type="checkbox"
                  checked={selected.has(audit)}
                  onChange={() => toggleAudit(audit)}
                />
                {audit}
              </label>
            ))}
          </div>
        </div>

        <div className="dialog__field">
          <div className="checkbox-row">
            <label>
              <input
                type="checkbox"
                checked={byCustomer}
                onChange={(event) => setByCustomer(event.target.checked)}
              />
              byCustomer (customer-added)
            </label>
          </div>
        </div>

        {error ? <div className="dialog__result dialog__result--error">{error}</div> : null}

        <div className="dialog__actions">
          <button type="button" className="btn secondary" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="btn" onClick={submit} disabled={!canSubmit}>
            {busy ? 'Adding…' : `Add ${parsedUrls.length || ''} URL${parsedUrls.length === 1 ? '' : 's'}`}
          </button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Create `src/components/EditAuditsDialog.tsx`**

```tsx
import { useState } from 'react';
import { WRITE_AUDIT_TYPES, type AuditUrlItem, type WriteAuditType } from '../types';

interface EditAuditsDialogProps {
  item: AuditUrlItem;
  onClose: () => void;
  onSubmit: (url: string, audits: string[]) => Promise<void>;
}

export function EditAuditsDialog({ item, onClose, onSubmit }: EditAuditsDialogProps) {
  const [selected, setSelected] = useState<Set<string>>(new Set(item.audits ?? []));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const toggleAudit = (audit: WriteAuditType) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(audit)) {
        next.delete(audit);
      } else {
        next.add(audit);
      }
      return next;
    });
  };

  const submit = async () => {
    setError('');
    setBusy(true);
    try {
      await onSubmit(item.url, [...selected]);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Failed to update audits');
      setBusy(false);
    }
  };

  return (
    <div className="dialog-backdrop" role="dialog" aria-modal="true">
      <div className="dialog">
        <h2>Edit audits</h2>
        <p className="dialog__hint">{item.url}</p>

        <div className="dialog__field">
          <span>Audit types</span>
          <div className="checkbox-row">
            {WRITE_AUDIT_TYPES.map((audit) => (
              <label key={audit}>
                <input
                  type="checkbox"
                  checked={selected.has(audit)}
                  onChange={() => toggleAudit(audit)}
                />
                {audit}
              </label>
            ))}
          </div>
        </div>

        {error ? <div className="dialog__result dialog__result--error">{error}</div> : null}

        <div className="dialog__actions">
          <button type="button" className="btn secondary" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="btn" onClick={submit} disabled={busy}>
            {busy ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Verify**

Run:
```bash
npm run lint
npm run build
```
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add src/components/AddUrlsDialog.tsx src/components/EditAuditsDialog.tsx
git commit -m "feat: add add-urls and edit-audits dialogs"
```

---

### Task 6: App orchestration

**Files:**
- Modify: `src/App.tsx` (replace the Task 1 placeholder entirely)

**Interfaces:**
- Consumes: `SpacecatClient` (`src/api/spacecat.ts`); `API_DEFAULT_BASE_URL`, `AuditUrlItem`, `FetchStatus` (`src/types.ts`); `ALL_TAB`, `deriveAuditTabs`, `filterByTab`, `searchUrls`, `sortUrls`, `SortKey`, `SortOrder` (`src/utils/urlStore.ts`); `UrlStoreTable`, `AddUrlsDialog`, `EditAuditsDialog` (components).
- Produces: default-exported `App`.

- [ ] **Step 1: Replace `src/App.tsx`**

```tsx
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
```

- [ ] **Step 2: Verify**

Run:
```bash
npm run lint
npm run build
```
Expected: no lint errors, no type errors, `dist/` produced.

- [ ] **Step 3: Commit**

```bash
git add src/App.tsx
git commit -m "feat: wire url store viewer/manager app"
```

---

### Task 7: README and manual smoke test

**Files:**
- Modify: `README.md`

**Interfaces:**
- Consumes: the finished app.
- Produces: usage docs.

- [ ] **Step 1: Replace `README.md`**

```markdown
# offsite-store

A single-page viewer/manager for the Spacecat **URL store**. Enter a site ID to
see the URLs stored for that site, grouped by audit type, and add / edit / delete
them directly against the API.

## Run locally

```bash
npm install
npm run dev
```

Default API base URL:

```text
https://spacecat.experiencecloud.live/api/v1
```

Paste an IMS bearer token or Spacecat session token into the app. The token is
stored in `sessionStorage` only and sent as `Authorization: Bearer <token>`.

## What it does

- Loads all URLs for a site via `GET /sites/{siteId}/url-store` (both
  `byCustomer=true` and `byCustomer=false`, merged).
- Builds audit-type tabs from the data (`cited-analysis`, `reddit-analysis`,
  `youtube-analysis`; `wikipedia-analysis` is never stored).
- Add URLs (`POST`), edit audit tags (`PATCH`), delete customer-added URLs
  (`POST .../url-store/delete`). Every write confirms first and modifies live
  production data.

## Build and lint

```bash
npm run lint
npm run build
```
```

- [ ] **Step 2: Manual smoke test**

Run `npm run dev`, open the app, and with a valid token + a real site ID:
1. Load — verify URLs appear and tabs reflect the audit types present.
2. Switch tabs — verify the table filters and counts match.
3. Search + sort — verify both work.
4. Add a test URL with an audit type — verify it appears after reload.
5. Edit that URL's audits — verify the change persists after reload.
6. Delete that URL (customer-added) — verify it disappears; confirm the delete
   button is disabled for `system` rows.

- [ ] **Step 3: Commit**

```bash
git add README.md
git commit -m "docs: url store app usage"
```

---

## Notes for the implementer

- The API enforces org access control and canonicalizes URLs server-side; the UI
  re-fetches after every write so the displayed state matches the server (e.g. a
  trailing slash the server stripped).
- `POST /url-store` is idempotent/upsert — re-adding an existing URL updates it
  rather than erroring.
- Bulk write endpoints cap at 100 URLs per request; the Add dialog is expected to
  be used well under that for a POC. If a paste exceeds 100, the API returns a
  400 and the dialog surfaces the error.
