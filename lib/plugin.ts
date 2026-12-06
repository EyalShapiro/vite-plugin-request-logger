import type { LoggerOptions, PluginApply } from './types';
import { createRequestLoggerMiddleware, type ConnectMiddleware } from './middleware';
import { getClientInterceptorScript } from './client-interceptor';

export const PLUGIN_NAME = 'vite-plugin-request-logger';

/**
 * Server instance containing Connect middleware capabilities.
 */
export interface MiddlewareServer {
  middlewares: { use: (middleware: ConnectMiddleware) => void };
}

/**
 * HTML script tag injection descriptor for Vite's `transformIndexHtml` hook.
 */
export interface InjectedHtmlTag {
  tag: string;
  attrs?: Record<string, string | boolean>;
  injectTo?: 'head' | 'body' | 'head-prepend' | 'body-prepend';
  children?: string;
}

/**
 * Context object passed to Vite's `transformIndexHtml` hook.
 */
export interface IndexHtmlTransformContext {
  server?: unknown;
  bundle?: unknown;
  filename?: string;
  path?: string;
  chunk?: unknown;
}

/**
 * Type representing the Vite plugin configuration object returned by `viteRequestLogger`.
 */
export interface VitePluginObject {
  name: string;
  apply?: PluginApply;
  enforce?: 'pre' | 'post';
  configureServer?: (server: MiddlewareServer) => (() => void) | void;
  configurePreviewServer?: (server: MiddlewareServer) => (() => void) | void;
  transformIndexHtml?: (
    html: string,
    ctx?: IndexHtmlTransformContext,
  ) => { html: string; tags: InjectedHtmlTag[] } | string | void;
}

/**
 * A Morgan-like HTTP request logging plugin for Vite.
 *
 * - Intercepts requests in Vite dev and preview servers.
 * - Logs each request with HTTP method, URL, status code, response time, and optional body/headers.
 * - Injects client-side fetch & XHR interceptors into HTML for dev console visibility.
 * - Defaults to `apply: 'serve'` to prevent script injection in production builds.
 * - Supports `enabled` and `disabled` flags for environment-based toggling.
 *
 * @param {LoggerOptions} [userOptions={}] - Configuration options for the logger.
 * @returns {VitePluginObject} A Vite plugin object to include in `vite.config.ts` `plugins: []`.
 *
 * @example
 * ```ts
 * // vite.config.ts
 * import { defineConfig } from 'vite';
 * import viteRequestLogger from 'vite-plugin-request-logger';
 *
 * export default defineConfig({
 *   plugins: [
 *     viteRequestLogger({
 *       enabled: process.env.NODE_ENV !== 'production',
 *       prefix: '/api',
 *       format: 'dev',
 *     }),
 *   ],
 * });
 * ```
 */
export function viteRequestLogger(userOptions: LoggerOptions = {}): VitePluginObject {
  const isEnabled = userOptions.enabled !== false && !userOptions.disabled;
  const applyOption = userOptions.apply ?? 'serve';

  if (!isEnabled) {
    return {
      name: PLUGIN_NAME,
      apply: 'serve',
    };
  }

  const middleware = createRequestLoggerMiddleware(userOptions);
  const shouldInjectClientScript =
    userOptions.injectClientScript !== false && !userOptions.disableClientScript;

  return {
    name: PLUGIN_NAME,
    apply: applyOption,
    // Run before other plugins so the middleware is registered early
    enforce: 'pre',

    configureServer(server: MiddlewareServer) {
      server.middlewares.use(middleware);
    },

    configurePreviewServer(server: MiddlewareServer) {
      server.middlewares.use(middleware);
    },

    transformIndexHtml(html: string, ctx?: IndexHtmlTransformContext) {
      // Guard: do not inject if script is disabled or if no dev server is present
      if (!shouldInjectClientScript || !ctx?.server) {
        return { html, tags: [] };
      }

      const rawEndpoints =
        userOptions.apiUrls ??
        userOptions.endpoints ??
        userOptions.include ??
        userOptions.apiPaths;
      const scriptCode = getClientInterceptorScript({
        disableDevToolsConsole: Boolean(userOptions.disableClientLogs),
        endpoints: rawEndpoints,
        consoleOnly: Boolean(userOptions.consoleOnly),
        ignorePatterns: userOptions.ignorePatterns,
        logBody: userOptions.logBody !== false,
        maxBodyLength: userOptions.maxBodyLength ?? 1000,
        logWebSocket: userOptions.logWebSocket !== false,
      });

      return {
        html,
        tags: [
          {
            tag: 'script',
            attrs: { type: 'module' },
            injectTo: 'head-prepend' as const,
            children: scriptCode,
          },
        ],
      };
    },
  };
}
