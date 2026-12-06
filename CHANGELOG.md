# Changelog

All notable changes to `vite-plugin-request-logger` are documented in this file.

## [1.3.0] - 2026-12-06

### Added
- `apiUrls` option (with `endpoints`, `include`, and `apiPaths` aliases) for client-side filtering of both relative paths and full external URLs (`http://`, `https://`, `ws://`, `wss://`).
- `consoleOnly` mode for logging browser `fetch`, `XMLHttpRequest`, and `WebSocket` traffic directly to DevTools without posting to `/__vprl_log`.
- `logWebSocket` support for intercepting `window.WebSocket` connections, sends, and messages.
- `ignorePatterns` option for early client-side URL bailout before reading request bodies.
- Regression test suite (`tests/regression.test.ts`).

### Fixed
- Avoided wrapping `req.push` when `req.body` is already populated.
- Bounded stream body buffering using `Buffer[]` capped to `maxBodyLength * 4` bytes and decoded with `Buffer.concat` to preserve multi-byte UTF-8 characters.
- Prevented `/__vprl_log` errors from falling through to `next()`.
- Tightened `transformIndexHtml` guard to `!ctx?.server`.
- Made `res.end` patching idempotent and restored `res.end` on aborted connections.
- Added recursive directory creation and serialized per-file writes in `writeLogToFile`.
- Cleaned up `window` event listeners in `VPRLClient.destroy()` and guarded invalid CSS selectors in `maskSelectors`.

## [1.2.7] - 2026-12-04

### Added
- `@vprl/client` browser telemetry agent with PII masking, batching, and circuit breaker.
- `vprlTraceMiddleware` and `AsyncLocalStorage` trace context propagation.
- Grafana Loki and OpenShift/Kubernetes stdout transports.

