import type { IncomingMessage, ServerResponse } from 'http';

/**
 * Supported log format presets, similar to Morgan.
 *
 * | Format     | Example output                                      |
 * |------------|-----------------------------------------------------|
 * | `dev`      | `[12:00:00] POST   /api/users 201 +12.34ms`         |
 * | `tiny`     | `POST /api/users 201 - 12.34 ms`                    |
 * | `short`    | `POST /api/users 201 12.34 ms`                      |
 * | `combined` | `POST /api/users 201 12.34 ms` _(alias for short)_  |
 */
export type LoggerFormat = 'dev' | 'tiny' | 'combined' | 'short';

export type LogFunction = (typeof console)['log' | 'info' | 'error' | 'warn' | 'debug'];

/**
 * Custom logger interface compatible with Winston, Pino, Bunyan, or custom objects.
 */
export interface CustomLogger {
  info?: LogFunction;
  error?: LogFunction;
  warn?: LogFunction;
  debug?: LogFunction;
  log?: LogFunction;
}

/**
 * Logger option accepted by the plugin.
 * Can be a `CustomLogger` instance, or built-in presets `'console'` / `'silent'`.
 */
export type LoggerOption = CustomLogger | 'console' | 'silent';

/**
 * Vite command scope or predicate function for plugin execution.
 *
 * - `'serve'`: Active during development and preview server (`vite`, `vite preview`).
 * - `'build'`: Active during production build (`vite build`).
 * - function: Custom predicate receiving Vite config & env returning boolean.
 *
 * @default 'serve'
 */
export type PluginApply = 'serve' | 'build' | ((config: unknown, env: unknown) => boolean);

/**
 * Custom redaction option or replacement strategy.
 *
 * - `string`: custom replacement text (e.g. `'***'`).
 * - `boolean`: `false` omits the key; `true` uses default placeholder.
 * - `{ value?: string; hidden?: never }`: explicit mask replacement value.
 * - `{ hidden?: boolean; value?: never }`: when `hidden: true`, omits the key.
 */
export type RedactOption =
  | string
  | boolean
  | { value?: string; hidden?: never }
  | { hidden?: boolean; value?: never };

/**
 * Configuration options for `vite-plugin-request-logger`.
 *
 * All fields are optional; the plugin works out of the box with zero config.
 *
 * @example
 * ```ts
 * viteRequestLogger({
 *   enabled: process.env.NODE_ENV !== 'production',
 *   prefix: '/api',
 *   format: 'dev',
 *   logBody: true,
 *   redactKeys: ['password', 'token', 'authorization'],
 *   redactValue: '***',
 *   logToFile: 'logs/requests.log',
 * })
 * ```
 */
export interface LoggerOptions {
  /**
   * Whether the request logger plugin is enabled.
   * When `false`, the plugin is inactive (no hooks, no middleware, no HTML injection).
   *
   * @default true
   * @example enabled: process.env.NODE_ENV !== 'production'
   * @example enabled: process.env.ENABLE_LOGGER !== 'false'
   */
  enabled?: boolean;

  /**
   * Whether to disable the logger plugin.
   * Inverse toggle for `enabled`.
   *
   * @default false
   * @example disabled: process.env.NODE_ENV === 'production'
   */
  disabled?: boolean;

  /**
   * Vite command scope for plugin execution.
   *
   * Defaults to `'serve'`, scoping the plugin to dev and preview servers
   * and excluding it from production builds (`vite build`).
   *
   * @default 'serve'
   */
  apply?: PluginApply;

  /**
   * URL prefix filter: only requests whose URL starts with this string are logged.
   * Set to `'/'` to log all requests.
   *
   * When `filter` is provided, `filter` takes precedence over `prefix`.
   *
   * @default '/api'
   * @example '/api'
   */
  prefix?: string;

  /**
   * Custom filter function: returns `true` to log the request, or `false` to ignore it.
   *
   * When provided, this option takes precedence over `prefix`.
   *
   * @example filter: (req) => req.url?.startsWith('/api') || req.url?.startsWith('/trpc')
   */
  filter?: (req: IncomingMessage) => boolean;

  /**
   * Optional custom callback to compute a message suffix for each logged line.
   *
   * @example customMsg: (req, res, responseTimeMs) => responseTimeMs > 500 ? '⚠️ SLOW' : undefined
   */
  customMsg?: (
    req: IncomingMessage,
    res: ServerResponse,
    responseTimeMs: number,
  ) => string | undefined;

  /**
   * Custom logger instance or preset (`'console'` | `'silent'`).
   *
   * @default 'console'
   */
  logger?: LoggerOption;

  /**
   * Log format preset.
   *
   * @default 'dev'
   */
  format?: LoggerFormat;

  /**
   * Whether to log the request body for mutating requests (POST, PUT, PATCH, DELETE).
   *
   * @default true
   */
  logBody?: boolean;

  /**
   * Maximum number of characters of the request body to display before truncating.
   *
   * @default 1000
   */
  maxBodyLength?: number;

  /**
   * Whether to capture and log incoming request headers.
   *
   * @default false
   */
  logHeaders?: boolean;

  /**
   * Keys whose values will be replaced in logged bodies and headers.
   * Matching is case-insensitive.
   *
   * @default ["token", "password", "secret", "authorization", "cookie", "apiKey", "api_key", "authorization_token"]
   */
  redactKeys?: readonly string[];

  /**
   * Custom replacement value or strategy for sensitive keys.
   *
   * - String: custom replacement text (e.g. `'***'`).
   * - Boolean `false`: omits sensitive keys from the output.
   * - `{ value: string }`: custom replacement string.
   * - `{ hidden: true }`: omits the property from output.
   *
   * @default '[REDACTED]'
   * @example '***'
   * @example false
   * @example { hidden: true }
   * @example { value: '[HIDDEN]' }
   */
  redactValue?: RedactOption;

  /**
   * Path to a log file where each request line will be appended.
   *
   * @default undefined
   */
  logToFile?: string;

  /**
   * Whether to use ANSI colors in terminal output.
   *
   * @default true
   */
  colors?: boolean;

  /**
   * BCP 47 locale tag or custom `(d: Date) => string` formatter function used to format log timestamps.
   *
   * @default 'he-IL'
   */
  timezone?: Intl.LocalesArgument | ((d: Date) => string);

  /**
   * Paths or patterns to ignore and skip from logging.
   *
   * @example ['/health', /^\/assets\//]
   */
  ignorePaths?: (string | RegExp)[];

  /**
   * If `true`, skips static asset requests (.js, .css, images, fonts, etc.).
   *
   * @default false
   */
  skipAssets?: boolean;

  /**
   * If `true`, internal plugin errors will not crash the server.
   *
   * @default true
   */
  silentOnError?: boolean;

  /**
   * Whether to inject the client-side fetch & XHR network interceptor script into `index.html`.
   * Set to `false` to disable HTML script tag injection.
   *
   * @default true
   */
  injectClientScript?: boolean;

  /**
   * Whether to disable client-side script injection.
   * Inverse toggle for `injectClientScript`.
   *
   * @default false
   */
  disableClientScript?: boolean;

  /**
   * If `true`, suppresses `console.log` messages in the browser DevTools console
   * while preserving client-to-server terminal logging telemetry.
   *
   * @default false
   */
  disableClientLogs?: boolean;

  /**
   * Client-side URL filter for `fetch`, `XMLHttpRequest`, and `WebSocket`.
   * Matches both relative paths (e.g. `'/api/v1'`) and full external URLs
   * (e.g. `'https://api.external.com/v1'` or `'wss://ws.example.com'`).
   * When omitted or empty, all non-ignored requests are logged.
   */
  apiUrls?: string | string[];

  /**
   * Alias for `apiUrls`.
   */
  endpoints?: string | string[];

  /**
   * Alias for `apiUrls`.
   */
  include?: string | string[];

  /**
   * Alias for `apiUrls`.
   */
  apiPaths?: string | string[];

  /**
   * Whether to intercept `window.WebSocket` connections and messages in the browser.
   *
   * @default true
   */
  logWebSocket?: boolean;

  /**
   * When `true`, logs requests only to the browser DevTools console (`console.group`)
   * without sending `POST /__vprl_log` beacons to the server.
   *
   * @default false
   */
  consoleOnly?: boolean;

  /**
   * Patterns to ignore in the client-side interceptor before reading request bodies.
   *
   * @default [/\/@vite\//, /\/node_modules\//, /\.hot-update\./, /\/__vprl_log/]
   */
  ignorePatterns?: (string | RegExp)[];
}
