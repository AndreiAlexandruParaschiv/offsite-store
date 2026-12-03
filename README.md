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

- Takes a site **base URL** (e.g. `lovesac.com`), resolves it to a site ID via
  `GET /sites/by-base-url/{base64}` (tries `https://`/`www.` variants), then loads
  that site's URLs via `GET /sites/{siteId}/url-store` (both `byCustomer=true` and
  `byCustomer=false`, merged).
- Builds audit-type tabs from the data (`cited-analysis`, `reddit-analysis`,
  `youtube-analysis`, `offsite-linkedin-analysis`; `wikipedia-analysis` is excluded).
- Shows the running commit SHA + build date in the header.
- Add URLs (`POST`), edit audit tags (`PATCH`), delete customer-added URLs
  (`POST .../url-store/delete`). Every write confirms first and modifies live
  production data.

## Build and lint

```bash
npm run lint
npm run build
```
