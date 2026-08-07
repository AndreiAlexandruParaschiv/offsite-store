# offsite-store — URL Store Viewer/Manager — Design

Date: 2026-08-07
Repo: `AndreiAlexandruParaschiv/offsite-store`

## Purpose

A single-page app to view and manage the Spacecat **URL store** for one site at a
time. Enter a site ID, see the URLs stored for that site grouped by audit type, and
add / edit / delete URLs directly against the production API.

The URL store is owned by `spacecat-api-service` (`src/controllers/url-store.js`,
model `AuditUrl` in `spacecat-shared`). URLs are written by `spacecat-audit-worker`
(`src/utils/store-client.js`, `src/offsite-brand-presence/handler.js`).

## Stack

Reuse the `offsite-viewer` stack verbatim:

- React 19 + Vite + TypeScript
- `lucide-react` icons
- No backend of its own. Talks directly to the Spacecat API from the browser using a
  user-pasted IMS/Spacecat bearer token.
- Base URL + token persisted to `sessionStorage` only (never logged, never persisted
  longer-term).
- Thin `SpacecatClient` fetch wrapper (`Authorization: Bearer <token>`).

Default base URL: `https://spacecat.experiencecloud.live/api/v1` (editable in the UI).

## API surface (spacecat-api-service `url-store`)

All routes are org-access-controlled server-side (caller must belong to the site's org).

| Method + path | Use |
|---|---|
| `GET /sites/:siteId/url-store?byCustomer=&limit=&cursor=&sortBy=&sortOrder=` | List URLs (cursor paginated). `byCustomer` defaults to `true` server-side, so both `true` and `false` are fetched and merged. |
| `POST /sites/:siteId/url-store` | Add URLs in bulk (array of `{ url, audits[], byCustomer }`). Upsert/idempotent. Max 100 per request. |
| `PATCH /sites/:siteId/url-store` | Update audit tags in bulk (array of `{ url, audits[] }`). Overrides existing audits. Max 100. |
| `POST /sites/:siteId/url-store/delete` | Delete URLs in bulk (`{ urls: string[] }`). **Only `byCustomer:true` URLs can be deleted**; the API rejects system URLs. Max 100. |

Item shape returned (`AuditUrlDto`):

```ts
interface AuditUrlItem {
  siteId: string;
  url: string;
  byCustomer: boolean;   // true = customer-added, false = system-added (audit worker)
  audits: string[];      // audit types this URL belongs to
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  updatedBy: string;
}
```

List responses are `{ items: AuditUrlItem[], pagination: { limit, cursor, hasMore } }`.

The single-URL `GET /url-store/:base64Url` and the `by-audit/:auditType` endpoints are
**not used** — tabs are data-driven (see below), so a full list fetch covers both.

## Audit types

URLs are stored tagged with these audit types (`spacecat-shared` `Audit.AUDIT_TYPES`):

- `cited-analysis`
- `reddit-analysis`
- `youtube-analysis`

`wikipedia-analysis` is **excluded** — Wikipedia URLs are never stored (Mystique fetches
Wikipedia directly). It is not offered in the Add/Edit audit-type options.

## Behavior

### Load

1. Control bar: API base URL, bearer token, **Site ID** input, **Load** button.
2. On Load: `SpacecatClient.listAllUrls(siteId)` pages `GET /url-store` over `cursor`,
   once with `byCustomer=true` and once with `byCustomer=false`, and merges into a single
   `AuditUrlItem[]` (dedup by `url`). Live progress text while paging.
3. Token + base URL saved to `sessionStorage`.

### Tabs (data-driven)

- Derive the distinct set of audit types from the union of every item's `audits[]`.
- Render one tab per distinct audit type, plus an **All** tab. Each tab shows its count.
- Switching tabs filters the already-loaded set **client-side** — no extra API calls.
- This reflects the audit types that actually exist for the site, so no empty or
  mislabeled tabs, and new audit types appear automatically without code changes.

### Table

Columns: `URL`, `audits` (chips), source pill (`customer` for `byCustomer:true`,
`system` for `false`), `updatedAt`, `updatedBy`, and a row actions cell.

- Text search over URL.
- Sort by URL / updatedAt.
- Row actions: **Edit audits**, **Delete** (Delete disabled for `system` rows, with a
  tooltip explaining only customer-added URLs are deletable).

### Writes (all confirm first — live production data)

- **Add URLs**: dialog with a URL field (one or more URLs), audit-type checkboxes
  (`cited-analysis` / `reddit-analysis` / `youtube-analysis`), and a `byCustomer` toggle
  (default true). Submit → `POST /url-store`. Report per-URL success/failure from the
  response `metadata` + `failures`.
- **Edit audits**: per-row inline/dialog edit of the audit-type set → `PATCH /url-store`.
- **Delete**: per-row, `byCustomer:true` only → `POST /url-store/delete`.
- After any successful write, re-fetch the site's URL list to stay consistent with the
  server (upsert/canonicalization happens server-side).

## Files (mirror offsite-viewer layout)

- `src/api/spacecat.ts` — `SpacecatClient` with `listAllUrls(siteId)`, `addUrls`,
  `updateUrls`, `deleteUrls`. Same request/error-handling shape as offsite-viewer.
- `src/types.ts` — `AuditUrlItem`, `AUDIT_TYPES` (the 3 write options), `FetchStatus`,
  base URL default.
- `src/utils/urlStore.ts` — pure helpers: merge/dedup lists, derive audit-type tab set +
  counts, filter by tab, text search, sort. Unit-tested.
- `src/App.tsx` — control bar, load orchestration, tab state, wiring writes.
- `src/components/UrlStoreTable.tsx` — table with search/sort + row actions.
- `src/components/AddUrlsDialog.tsx` — add-URLs form.
- `src/components/EditAuditsDialog.tsx` — edit-audits form.
- `src/styles.css`, `index.html`, `src/main.tsx`, config files (`vite.config.ts`,
  `tsconfig*.json`, `eslint.config.js`, `package.json`) — copied/adapted from
  offsite-viewer.
- `src/utils/urlStore.test.ts` — vitest unit tests for the pure helpers.

## Out of scope (YAGNI)

- Listing all sites / opportunities / entitlements (this app is single-site by ID).
- CSV export.
- The `by-audit/:auditType` and single-URL `base64Url` GET endpoints.
- `wikipedia-analysis`.

## Testing

- Vitest unit tests for `src/utils/urlStore.ts` (merge/dedup, tab derivation + counts,
  filter, sort, search).
- `npm run lint`, `npm run build`, `npm run test` all green before completion.

## Security / safety

- Token in `sessionStorage` only; never logged.
- All writes confirm first and state they modify live production data.
- Access control is enforced server-side (org membership); the UI surfaces 4xx errors
  from the API rather than hiding them.
