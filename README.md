# vite-plugin-request-logger

[![CI](https://github.com/EyalShapiro/vite-plugin-request-logger/actions/workflows/ci.yml/badge.svg)](https://github.com/EyalShapiro/vite-plugin-request-logger/actions/workflows/ci.yml)
[![npm version](https://img.shields.io/npm/v/vite-plugin-request-logger.svg)](https://www.npmjs.com/package/vite-plugin-request-logger)
[![npm downloads](https://img.shields.io/npm/dm/vite-plugin-request-logger.svg)](https://www.npmjs.com/package/vite-plugin-request-logger)
[![license](https://img.shields.io/npm/l/vite-plugin-request-logger.svg)](./LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-Ready-blue.svg)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-5%20%7C%206%20%7C%207%20%7C%208%2B-646cff.svg)](https://vitejs.dev/)
[![Open in StackBlitz](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/EyalShapiro/vite-plugin-request-logger/tree/main/example/advanced)

HTTP request logger for Vite 5, 6, 7, and 8+ with body printing, PII redaction, standalone Express/Node middleware, and a zero-config CLI (`vprl`).

## Quick Start

Run directly with zero config:

```bash
npx vprl dev
```

Or add the plugin to `vite.config.ts`:

```ts
// vite.config.ts
import { defineConfig } from 'vite';
import viteRequestLogger from 'vite-plugin-request-logger';

export default defineConfig({
  plugins: [viteRequestLogger()], // defaults: prefix '/api', format 'dev', logBody true
});
```

## Terminal Demo

```
[00:12:34] POST   /api/users 201 +14.23ms
  Body: {
    "name": "Eyal",
    "password": "[REDACTED]"
  }
```

<!-- Add terminal demo GIF/screenshot here: ![vprl terminal demo](./media/demo.gif) -->

## Why `vite-plugin-request-logger`

- Zero runtime dependencies.
- Defaults to `apply: 'serve'` (0KB and no script injection in production builds).
- Proxy-aware logging: captures requests before Vite forwards them to your backend.
- Automatic PII redaction for sensitive keys (`password`, `token`, `secret`, `authorization`, etc.) in bodies and headers.
- Standalone Connect/Express/Node middleware (`vite-plugin-request-logger/middleware`).

---

## Features

- Tested across Vite 5, 6, 7, and 8+.
- Color-coded terminal output for HTTP method, status, and response timing.
- Pretty-prints JSON request bodies for POST, PUT, PATCH, and DELETE requests.
- Redacts sensitive keys (`password`, `token`, `secret`, and similar fields) with `[REDACTED]`.
- Filters requests by URL prefix (such as `/api`) to ignore Vite internal requests.
- Optionally appends plain-text logs to a file with ANSI codes stripped.
- Catches internal plugin errors when `silentOnError` is enabled so the dev server stays running.
- Ships TypeScript declarations for all options and exports.
- Includes `createRequestLoggerMiddleware` for standalone use in Express, Fastify, or `node:http`.
- Injects a development client script to log browser `fetch` and `XMLHttpRequest` calls.
- Defaults to `apply: 'serve'` so no scripts or endpoints are added to production builds.
- Captures request body chunks by wrapping `req.push` without switching streams to flowing mode, avoiding body-parser hangs.
- Provides the `vprl` (`vite-plugin-request-logger`) CLI binary for starting Vite with request logging enabled.

---

## Installation

### npm

```bash
npm install -D vite-plugin-request-logger
```

### pnpm

```bash
pnpm add -D vite-plugin-request-logger
```

### yarn

```bash
yarn add -D vite-plugin-request-logger
```

### bun

```bash
bun add -D vite-plugin-request-logger
```

---

## Vite CLI Usage

Run Vite directly using the built-in `vprl` (`vite-plugin-request-logger`) binary while keeping `vite.config.ts` unchanged:

```bash
# Start Vite dev server with request logging (default port: 5173)
npx vprl dev
npx vprl serve    # alias for dev

# Start the Vite preview server with request logging (default port: 4173)
npx vprl preview

# Run a Vite build (plugin active during build transforms)
npx vprl build

# Print usage help
npx vprl --help
npx vprl help
```

The CLI enables `logBody: true` and `format: 'dev'` by default.

### Global installation

```bash
npm install -g vite-plugin-request-logger
vprl dev
vprl preview
```

### `package.json` scripts

```json
{
  "scripts": {
    "dev": "vprl dev",
    "preview": "vprl preview"
  }
}
```

---

## Configuration

```ts
viteRequestLogger({
  enabled: true, // Toggle plugin execution (e.g. process.env.NODE_ENV !== 'production')
  prefix: '/api', // Only log URLs that start with this path
  format: 'dev', // 'dev' | 'tiny' | 'short' | 'combined'
  logBody: true, // Log request body (POST / PUT / PATCH / DELETE)
  maxBodyLength: 1000, // Truncate body output at N characters
  logHeaders: false, // Log all request headers
  redactKeys: ['password', 'token', 'secret'], // Redact sensitive fields
  redactValue: '[REDACTED]', // Custom placeholder, or false / { hidden: true } to omit key
  logToFile: 'logs/dev.log', // Also write logs to a file (optional)
  colors: true, // ANSI colors in terminal
  timezone: 'he-IL', // Locale for timestamps (BCP 47)
  silentOnError: true, // Never crash the dev server on plugin error
});
```

### Options Reference

| Option                | Type                                      | Default                                                                                       | Description                                                                             |
| :-------------------- | :---------------------------------------- | :-------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------- |
| `enabled`             | `boolean`                                 | `true`                                                                                        | Enable or disable the plugin (useful for environment variable flags).                   |
| `disabled`            | `boolean`                                 | `false`                                                                                       | Inverse toggle for `enabled`.                                                           |
| `apply`               | `'serve' \| 'build' \| Function`          | `'serve'`                                                                                     | Vite command scope. Defaults to `'serve'` to skip production builds.                    |
| `injectClientScript`  | `boolean`                                 | `true`                                                                                        | Inject browser fetch/XHR interceptor into `index.html` during development.              |
| `disableClientScript` | `boolean`                                 | `false`                                                                                       | Inverse toggle for `injectClientScript`.                                                |
| `prefix`              | `string`                                  | `'/api'`                                                                                      | Only log requests whose URL starts with this prefix. Use `'/'` for all.                 |
| `filter`              | `(req) => boolean`                        | `undefined`                                                                                   | Custom filter function (overrides `prefix` when provided).                              |
| `customMsg`           | `(req, res, responseTimeMs) => string`    | `undefined`                                                                                   | Callback returning a custom suffix string to append to log lines.                       |
| `logger`              | `CustomLogger \| 'console' \| 'silent'`   | `'console'`                                                                                   | Custom logger instance (e.g. Pino, Winston) or preset (`'silent'`).                     |
| `format`              | `'dev' \| 'tiny' \| 'short' \| 'combined'` | `'dev'`                                                                                       | Log line format preset.                                                                 |
| `logBody`             | `boolean`                                 | `true`                                                                                        | Log request body for POST / PUT / PATCH / DELETE.                                       |
| `maxBodyLength`       | `number`                                  | `1000`                                                                                        | Max characters of body to display before truncating.                                    |
| `logHeaders`          | `boolean`                                 | `false`                                                                                       | Include all request headers in log output.                                              |
| `redactKeys`          | `string[]`                                | `['token', 'password', 'secret', 'authorization', 'cookie', 'apiKey', 'api_key', 'authorization_token']` | Keys replaced with `[REDACTED]` in bodies and headers (case-insensitive).               |
| `redactValue`         | `string \| false \| RedactOption`         | `'[REDACTED]'`                                                                                | Custom placeholder for redacted keys, or `false` / `{ hidden: true }` to omit key.    |
| `logToFile`           | `string`                                  | `undefined`                                                                                   | Path to append plain-text logs (e.g. `'logs/requests.log'`).                            |
| `colors`              | `boolean`                                 | `true`                                                                                        | Enable ANSI colors in terminal output.                                                  |
| `timezone`            | `string \| ((d: Date) => string)`         | `'he-IL'`                                                                                     | BCP 47 locale for timestamp formatting (e.g. `'en-US'`) or a custom formatter function. |
| `ignorePaths`         | `(string \| RegExp)[]`                    | `undefined`                                                                                   | Paths or patterns to exclude from logging (e.g. `['/health', /^\/assets\//]`).          |
| `skipAssets`          | `boolean`                                 | `false`                                                                                       | Skip logging of static asset requests (`.js`, `.css`, images, fonts, etc.).             |
| `disableClientLogs`   | `boolean`                                 | `false`                                                                                       | Suppress browser DevTools console output while keeping server-side telemetry.           |
| `apiUrls`             | `string \| string[]`                      | `undefined`                                                                                   | Client-side URL filter for `fetch`, `XHR`, and `WebSocket` (`/api/v1`, `https://...`, `wss://...`). |
| `endpoints`           | `string \| string[]`                      | `undefined`                                                                                   | Alias for `apiUrls` (also available as `include` / `apiPaths`).                        |
| `logWebSocket`        | `boolean`                                 | `true`                                                                                        | Intercept `window.WebSocket` connections, sends, and messages in the browser.          |
| `consoleOnly`         | `boolean`                                 | `false`                                                                                       | Log client `fetch`/`XHR`/`WS` calls only to browser DevTools console (no `/__vprl_log` POST). |
| `ignorePatterns`      | `(string \| RegExp)[]`                    | `[/\/@vite\//, /\/node_modules\//, /\.hot-update\./, /\/__vprl_log/]`                         | Client-side patterns to skip before reading request bodies.                             |
| `silentOnError`       | `boolean`                                 | `true`                                                                                        | Catch internal plugin errors to prevent dev server crashes.                             |

---

## Log Formats

| Format     | Example output                                     |
| :--------- | :------------------------------------------------- |
| `dev`      | `[12:00:00] POST   /api/users 201 +12.34ms`        |
| `tiny`     | `POST /api/users 201 - 12.34 ms`                   |
| `short`    | `POST /api/users 201 12.34 ms`                     |
| `combined` | `POST /api/users 201 12.34 ms` _(alias for short)_ |

---

## Examples

### Zero config (log only `/api`)

```ts
viteRequestLogger();
```

### Log all requests (including Vite HMR and assets)

```ts
viteRequestLogger({ prefix: '/' });
```

### Redact additional sensitive fields

```ts
viteRequestLogger({
  redactKeys: ['password', 'token', 'secret', 'apiKey', 'authorization', 'ssn'],
});
```

### Custom redaction placeholder or field omission

```ts
viteRequestLogger({
  redactKeys: ['password', 'token', 'secret', 'pin'],
  // Custom mask string:
  redactValue: '***',
  // Or omit sensitive fields from output:
  // redactValue: false, // or { hidden: true }
});
```

### Persist logs to a file

```ts
viteRequestLogger({
  logToFile: 'logs/dev-requests.log',
  colors: true, // colors in terminal; ANSI codes stripped automatically in the file
});
```

### Minimal terminal output

```ts
viteRequestLogger({
  format: 'tiny',
  logBody: false,
  logHeaders: false,
});
```

### Disable colors (CI / piped output)

```ts
viteRequestLogger({ colors: false });
```

### Full configuration example

```ts
// vite.config.ts
import { defineConfig } from 'vite';
import viteRequestLogger from 'vite-plugin-request-logger';

export default defineConfig({
  plugins: [
    viteRequestLogger({
      prefix: '/api',
      format: 'dev',
      logBody: true,
      maxBodyLength: 2000,
      logHeaders: true,
      redactKeys: ['password', 'token', 'secret', 'authorization'],
      logToFile: 'logs/requests.log',
      colors: true,
      timezone: 'en-US',
      silentOnError: true,
    }),
  ],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
});
```

### With Vite proxy to a backend

The plugin logs the request before it is forwarded, so you see the URL, body, and timing for every proxied call.

```ts
// vite.config.ts
import { defineConfig } from 'vite';
import viteRequestLogger from 'vite-plugin-request-logger';

export default defineConfig({
  plugins: [viteRequestLogger({ prefix: '/api' })],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:4000', // your Express / Fastify / NestJS server
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
});
```

### With React (Vite + @vitejs/plugin-react)

```ts
// vite.config.ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import viteRequestLogger from 'vite-plugin-request-logger';

export default defineConfig({
  plugins: [
    react(),
    viteRequestLogger({
      prefix: '/api',
      format: 'dev',
      logBody: true,
    }),
  ],
});
```

### With Vue (Vite + @vitejs/plugin-vue)

```ts
// vite.config.ts
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import viteRequestLogger from 'vite-plugin-request-logger';

export default defineConfig({
  plugins: [
    vue(),
    viteRequestLogger({
      prefix: '/api',
      format: 'tiny', // minimal output for Vue projects
    }),
  ],
});
```

### With tRPC (log `/trpc` prefix)

```ts
// vite.config.ts
import { defineConfig } from 'vite';
import viteRequestLogger from 'vite-plugin-request-logger';

export default defineConfig({
  plugins: [
    viteRequestLogger({
      prefix: '/trpc', // log all tRPC procedure calls
      format: 'dev',
      logBody: true,
    }),
  ],
});
```

### Custom filtering (multiple prefixes or regex)

Pass a custom `filter` function to log requests matching multiple endpoints, regexes, or exclude specific routes:

```ts
viteRequestLogger({
  filter: (req) =>
    req.url?.startsWith('/api') ||
    req.url?.startsWith('/trpc') ||
    (req.url?.includes('/graphql') ?? false),
});
```

### Custom message suffix (`customMsg`)

Annotate log lines with custom labels (for example, tagging slow requests or environment headers):

```ts
viteRequestLogger({
  customMsg: (req, res, responseTimeMs) => (responseTimeMs > 500 ? '⚠️ SLOW' : undefined),
});
```

### Custom Logger (Pino / Winston / Silent)

Pass an external logger instance (such as Pino or Winston) or the `'silent'` preset:

#### With Pino

```ts
import pino from 'pino';
import viteRequestLogger from 'vite-plugin-request-logger';

const pinoLogger = pino();

export default defineConfig({
  plugins: [
    viteRequestLogger({
      logger: pinoLogger,
    }),
  ],
});
```

#### With Winston

```ts
import winston from 'winston';
import viteRequestLogger from 'vite-plugin-request-logger';

const winstonLogger = winston.createLogger({
  transports: [new winston.transports.Console()],
});

export default defineConfig({
  plugins: [
    viteRequestLogger({
      logger: winstonLogger,
    }),
  ],
});
```

#### Silent Mode (suppress all console output)

```ts
viteRequestLogger({
  logger: 'silent',
});
```

### Multiple prefixes (alternative)

You can also instantiate the plugin twice with different prefixes:

```ts
// vite.config.ts
import { defineConfig } from 'vite';
import viteRequestLogger from 'vite-plugin-request-logger';

export default defineConfig({
  plugins: [
    viteRequestLogger({ prefix: '/api', format: 'dev' }),
    viteRequestLogger({ prefix: '/trpc', format: 'tiny' }),
  ],
});
```

### Environment-based configuration

Enable verbose logging in local dev and minimal logging in staging:

```ts
// vite.config.ts
import { defineConfig } from 'vite';
import viteRequestLogger from 'vite-plugin-request-logger';

export default defineConfig(({ mode }) => ({
  plugins: [
    viteRequestLogger({
      prefix: '/api',
      format: mode === 'development' ? 'dev' : 'tiny',
      logBody: mode === 'development',
      logHeaders: mode === 'development',
      colors: mode === 'development',
      // write logs to file only in staging
      logToFile: mode === 'staging' ? 'logs/requests.log' : undefined,
    }),
  ],
}));
```

### Write logs to file without showing them in the terminal

```ts
viteRequestLogger({
  logToFile: 'logs/requests.log',
  colors: false,
  logger: 'silent', // suppress terminal output
});
```

The log file is written as plain text with ANSI codes stripped, so you can inspect it with `tail -f logs/requests.log` or ship it to a log aggregator.

### Skip health-check and asset routes

```ts
viteRequestLogger({
  ignorePaths: ['/health', '/ping', /^\/metrics/],
  skipAssets: true,
});
```

### Zero-proxy / external APIs & WebSockets (`consoleOnly` + `apiUrls`)

When calling external APIs or WebSockets directly from the browser without a Vite proxy, use `apiUrls` (supporting relative paths and full `https://` / `wss://` URLs) and `consoleOnly: true`:

```ts
viteRequestLogger({
  apiUrls: ['/api/v1', 'https://api.external.com/v1', 'wss://ws.example.com'],
  consoleOnly: true,
  logWebSocket: true,
  logBody: true,
  maxBodyLength: 1000,
});
```

### Standalone middleware (Express / Fastify / pure Node.js)

Use `createRequestLoggerMiddleware` directly in production servers or any Connect-compatible framework:

```ts
import express from 'express';
import { createRequestLoggerMiddleware } from 'vite-plugin-request-logger';

const app = express();
app.use(
  createRequestLoggerMiddleware({
    prefix: '/api',
    format: 'dev',
    logBody: true,
    redactKeys: ['password', 'token'],
  }),
);
```

Or with a pure `node:http` server:

```ts
import http from 'node:http';
import { createRequestLoggerMiddleware } from 'vite-plugin-request-logger';

const logger = createRequestLoggerMiddleware({ prefix: '/api' });

const server = http.createServer((req, res) => {
  logger(req, res, () => {
    // your handler
    res.end('Hello');
  });
});
server.listen(3000);
```

---

## Browser Telemetry & Privacy (`@vprl/client`)

`@vprl/client` is a browser telemetry client that captures user interactions (clicks, form inputs, uncaught errors) and sends them in batches to your server with PII redaction and a circuit breaker.

### Basic Usage

```ts
import { VPRLClient } from 'vite-plugin-request-logger/client';

const client = new VPRLClient({
  endpoint: '/api/telemetry',
});
```

### Configurable Sensitive Input Types & PII Masking

By default, `@vprl/client` redacts sensitive input types (`'password'`, `'email'`, `'tel'`, `'card'`) as `[REDACTED]`. You can configure custom sensitive input types (such as `ssn`, `pin`, or `credit-card`) or supply custom sanitizers:

```ts
import { VPRLClient, DEFAULT_SENSITIVE_INPUT_TYPES } from 'vite-plugin-request-logger/client';

const client = new VPRLClient({
  endpoint: '/api/telemetry',
  batchSize: 10,
  flushInterval: 2000,

  // When false, non-sensitive inputs (like text) pass through while sensitive types are redacted
  maskInputValues: false,

  // Add extra sensitive input types on top of 'password', 'email', 'tel', 'card'
  additionalSensitiveInputTypes: ['ssn', 'pin', 'credit-card', 'search'],

  // Or override the sensitive types list:
  // sensitiveInputTypes: ['password', 'ssn', 'pin'],

  // Redact elements matching CSS selectors
  maskSelectors: ['.sensitive', '[data-vprl-mask]', '#bank-account'],

  // Custom sanitizer override (optional)
  customSanitizer: (element, value) => {
    if (element.hasAttribute('data-allow-plain')) return value;
    return value.replace(/\d{4}/g, '****');
  },

  // Lifecycle hooks
  beforeSend: (event) => {
    // Return modified event, or null to drop
    return event;
  },
  onFlushSuccess: (events) => {
    console.log(`Delivered ${events.length} telemetry events`);
  },
});
```

### `@vprl/client` Configuration Options

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `endpoint` | `string` | (Required) | The server endpoint URL where batched telemetry is POSTed. |
| `batchSize` | `number` | `10` | Max events per batch POST. Triggers immediate flush when reached. |
| `flushInterval` | `number` | `2000` | Interval in ms for periodic automatic flushes. |
| `maxQueueSize` | `number` | `100` | Max in-memory queue size before dropping oldest events (FIFO). |
| `maskInputValues` | `boolean` | `true` | When `true`, masks all input fields. When `false`, masks only sensitive types. |
| `sensitiveInputTypes` | `string[]` | `['password', 'email', 'tel', 'card']` | Overrides the list of input types that are always redacted. |
| `additionalSensitiveInputTypes` | `string[]` | `[]` | Appends extra input types to be redacted alongside defaults. |
| `maskSelectors` | `string[]` | `['.sensitive', '[data-vprl-mask]']` | CSS selectors for elements whose content is always redacted. |
| `customSanitizer` | `(element, value) => string` | `undefined` | Custom function to sanitize/redact values before queueing. |
| `enableClickTracking` | `boolean` | `true` | Automatic click tracking with interactive element lookup. |
| `enableInputTracking` | `boolean` | `true` | Automatic input/change tracking on form fields. |
| `enableErrorTracking` | `boolean` | `true` | Automatic uncaught error tracking (`window.onerror`). |
| `beforeSend` | `(event) => VPRLEvent \| null` | `undefined` | Hook to transform or filter events before queueing. |
| `onFlushSuccess` | `(events) => void` | `undefined` | Hook called after a batch is successfully delivered. |
| `onFlushError` | `(error, events) => void` | `undefined` | Hook called when a batch delivery fails. |
| `customHeaders` | `Record<string, string> \| (() => ...)` | `undefined` | Additional HTTP headers sent with each flush. |
| `maxFailures` | `number` | `5` | Failures before opening the circuit breaker. |
| `cooldownPeriod` | `number` | `30000` | Circuit breaker recovery cooldown in ms. |

---

## How It Works

The plugin registers a middleware in Vite's dev server using `configureServer`. It patches `res.end` to capture the status code and response time when the response is sent, giving accurate timing that includes proxy round-trips.

Request filtering: Only URLs that start with `prefix` (default: `/api`) are logged. Vite's HMR, source-file, and asset requests are ignored by default.

Stream-safe body capture: For mutating methods (POST, PUT, PATCH, DELETE), request body chunks are captured by wrapping `req.push`. This avoids attaching premature `data` listeners that would switch the Node.js stream into flowing mode, preventing request hangs when downstream body parsers (such as `express.json()` or custom async handlers) consume the stream. The captured body is parsed, formatted, and redacted before logging.

Dual client and server interception: The plugin injects a small script during development that wraps `window.fetch` and `XMLHttpRequest`. In addition to browser console output, client network events are beaconed back to `/__vprl_log` to be logged in your server terminal.

No production overhead: Defaults to `apply: 'serve'` and includes build-context guards in `transformIndexHtml`, so no scripts, interceptors, or endpoints are injected into production `dist/` bundles.

File logging: Logs are written to disk asynchronously using `fs/promises`. ANSI color codes are stripped before writing so the file contains plain text.

---

## Runnable Examples

Standalone examples are bundled under [`example/`](./example/):

| Example                                               | Port | StackBlitz | Description                                                             |
| :---------------------------------------------------- | :--- | :--------- | :---------------------------------------------------------------------- |
| [`react-query-axios`](./example/react-query-axios/)   | 5180 | [Open](https://stackblitz.com/github/EyalShapiro/vite-plugin-request-logger/tree/main/example/react-query-axios) | React 19 + `@tanstack/react-query` + Axios Instance                     |
| [`solid-ts`](./example/solid-ts/)                     | 5181 | [Open](https://stackblitz.com/github/EyalShapiro/vite-plugin-request-logger/tree/main/example/solid-ts) | SolidJS + TypeScript (`solid-ts`) signal logging                        |
| [`client-interceptor`](./example/client-interceptor/) | 5173 | [Open](https://stackblitz.com/github/EyalShapiro/vite-plugin-request-logger/tree/main/example/client-interceptor) | Dedicated browser fetch & XHR interceptor demo                          |
| [`advanced`](./example/advanced/)                     | 3001 | [Open](https://stackblitz.com/github/EyalShapiro/vite-plugin-request-logger/tree/main/example/advanced) | All plugin options, Vite 5, mock API, file logging                      |
| [`custom-features`](./example/custom-features/)       | 3002 | [Open](https://stackblitz.com/github/EyalShapiro/vite-plugin-request-logger/tree/main/example/custom-features) | Custom filter, Vite logger bridge, client telemetry & PII redaction demo |
| [`vite-node-server`](./example/vite-node-server/)     | 3003 | [Open](https://stackblitz.com/github/EyalShapiro/vite-plugin-request-logger/tree/main/example/vite-node-server) | Pure Node.js API embedded in Vite (no Express)                          |
| [`react-example`](./example/react-example/)           | 3000 | [Open](https://stackblitz.com/github/EyalShapiro/vite-plugin-request-logger/tree/main/example/react-example) | React + Vite + axios                                                    |
| [`express-standalone`](./example/express-standalone/) | 4000 | [Open](https://stackblitz.com/github/EyalShapiro/vite-plugin-request-logger/tree/main/example/express-standalone) | Standalone Express server (no Vite)                                     |
| [`nextjs-ssr`](./example/nextjs-ssr/)                 | 3005 | [Open](https://stackblitz.com/github/EyalShapiro/vite-plugin-request-logger/tree/main/example/nextjs-ssr) | Next.js 14 App Router: SSR custom server + Edge middleware              |
| [`nginx-proxy`](./example/nginx-proxy/)               | 8080 | [Open](https://stackblitz.com/github/EyalShapiro/vite-plugin-request-logger/tree/main/example/nginx-proxy) | Nginx Reverse Proxy: `$request_id` distributed tracing with Docker      |

### [`example/react-query-axios`](https://github.com/EyalShapiro/vite-plugin-request-logger/tree/main/example/react-query-axios) (React Query + Axios Instance)

Demonstrates capturing requests sent via a custom Axios instance (`axios.create(...)`) integrated with TanStack React Query (`useQuery`, `useMutation`).

```bash
cd example/react-query-axios
npm install
npm run dev
# Open http://localhost:5180
```

### [`example/solid-ts`](https://github.com/EyalShapiro/vite-plugin-request-logger/tree/main/example/solid-ts) (Solid-TS Example)

Demonstrates SolidJS signals and `createResource` fetching data logged by `vite-plugin-request-logger`.

```bash
cd example/solid-ts
npm install
npm run dev
# Open http://localhost:5181
```

### [`example/advanced`](https://github.com/EyalShapiro/vite-plugin-request-logger/tree/main/example/advanced) (All options, Vite 5)

Demonstrates all plugin options with an interactive browser UI using Vite 5.

```bash
cd example/advanced
npm install
npm run dev
# Open http://localhost:3001
```

Features demonstrated: all HTTP methods, body logging, header logging, automatic redaction, file logging, prefix filtering.

### [`example/custom-features`](https://github.com/EyalShapiro/vite-plugin-request-logger/tree/main/example/custom-features) (Filter, Custom Message & Custom Logger)

Demonstrates custom `filter` functions, `customMsg` status annotations, and external `logger` instances (Pino/Winston/Silent).

```bash
cd example/custom-features
npm install
npm run dev
# Open http://localhost:3002
```

### [`example/vite-node-server`](https://github.com/EyalShapiro/vite-plugin-request-logger/tree/main/example/vite-node-server) (Pure Node.js inside Vite)

Shows how to embed a CRUD API using `node:http` primitives inside the Vite middleware chain via `configureServer` with no extra runtime dependencies.

```bash
cd example/vite-node-server
npm install
npm run dev
# Open http://localhost:3003
```

### [`example/react-example`](https://github.com/EyalShapiro/vite-plugin-request-logger/tree/main/example/react-example) (React + Vite)

React 19 app using axios for HTTP calls. The plugin logs every request in the terminal and the client-side interceptor mirrors them in the browser console.

```bash
cd example/react-example
npm install
npm run dev
# Open http://localhost:3000
```

### [`example/express-standalone`](https://github.com/EyalShapiro/vite-plugin-request-logger/tree/main/example/express-standalone) (Express Standalone)

Uses `createRequestLoggerMiddleware` directly in an Express server for production or preview environments.

```bash
cd example/express-standalone
npm install
npm start
# Server on http://localhost:4000
```

Run any example from the project root:

```bash
npm run example:react-query # port 5180
npm run example:solid       # port 5181
npm run example:advanced    # port 3001
npm run example:custom      # port 3002
npm run example:vite-node   # port 3003
npm run example:react       # port 3000
npm run example:express     # port 4000
```

---

## Automated Publishing & Release

Releases are published automatically to [npm](https://www.npmjs.com/package/vite-plugin-request-logger) via GitHub Actions when a new GitHub Release is created.

- Workflow File: [`.github/workflows/publish.yml`](./.github/workflows/publish.yml)
- Changelog & Releases: [github.com/EyalShapiro/vite-plugin-request-logger/releases](https://github.com/EyalShapiro/vite-plugin-request-logger/releases)

---

## Development & Contributing

```bash
# Install dependencies
npm install

# Build the library (watch mode)
npm run dev

# Run tests
npm test

# Type-check only (no emit)
npm run typecheck

# Lint
npm run lint

# Auto-fix formatting
npm run format:fix
```

Source code and issue tracker: [github.com/EyalShapiro/vite-plugin-request-logger](https://github.com/EyalShapiro/vite-plugin-request-logger)

---

## License

[MIT](./LICENSE) © [Eyal Shapiro](https://github.com/EyalShapiro)
