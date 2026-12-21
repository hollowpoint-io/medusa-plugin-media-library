# Changelog

## 0.2.0

- Published under the `@hollowpoint` npm scope (`@hollowpoint/medusa-plugin-media-library`).
- Capture alt text directly in the Admin upload modal alongside role and file selection.
- Harden `GET /admin/media` pagination (`limit` clamped to `1..500`, `offset >= 0`) and `POST /admin/media` payload validation (URL scheme checks, length limits, batch cap of 200, same-batch URL deduplication).
- Remove host-specific S3/backfill copy from Admin UI so the plugin accurately reflects any configured Medusa File Module provider.
- Add `medusa-plugin-integration` directory discovery keyword, exclude test files from tarballs, trim test/CLI peers, and add GitHub Actions OIDC release workflow.

## 0.1.0

Initial public release (under legacy `@hollowpoint-io` scope).
