/**
 * Options for generating the client interceptor script.
 */
export interface ClientInterceptorScriptOptions {
  /** If `true`, suppresses console output in browser DevTools while preserving terminal telemetry. */
  disableDevToolsConsole?: boolean;
  /** Relative paths or full external URLs to log. When omitted or empty, logs all non-ignored requests. */
  endpoints?: string | string[];
  /** When `true`, logs only to browser DevTools console without posting to `/__vprl_log`. */
  consoleOnly?: boolean;
  /** Patterns to ignore before reading request bodies. */
  ignorePatterns?: (string | RegExp)[];
  /** Whether to include truncated request bodies in console output. */
  logBody?: boolean;
  /** Maximum characters of request body to display before truncating. */
  maxBodyLength?: number;
  /** Whether to intercept `window.WebSocket` connections and messages. */
  logWebSocket?: boolean;
}

const DEFAULT_IGNORE_PATTERNS: RegExp[] = [
  /\/@vite\//,
  /\/node_modules\//,
  /\.hot-update\./,
  /\/__vprl_log/,
];

/**
 * Generates the self-executing client-side JavaScript snippet injected into the browser document head.
 *
 * Hooks into `window.fetch` and `XMLHttpRequest` to log incoming and outgoing
 * HTTP network calls.
 * Dispatches log reports back to the Vite dev server (`/__vprl_log`) unless `consoleOnly` is enabled.
 *
 * @param {ClientInterceptorScriptOptions} [options] - Configuration options for script behavior.
 * @returns {string} Client-side JavaScript code string.
 */
export function getClientInterceptorScript(options: ClientInterceptorScriptOptions = {}): string {
  const disableConsole = Boolean(options.disableDevToolsConsole);
  const consoleOnly = Boolean(options.consoleOnly);
  const logBody = options.logBody !== false;
  const logWebSocket = options.logWebSocket !== false;
  const maxBodyLength = typeof options.maxBodyLength === 'number' ? options.maxBodyLength : 1000;

  const endpointsList = Array.isArray(options.endpoints)
    ? options.endpoints.filter(Boolean)
    : options.endpoints
      ? [options.endpoints]
      : [];

  const ignorePatterns =
    options.ignorePatterns && options.ignorePatterns.length > 0
      ? options.ignorePatterns
      : DEFAULT_IGNORE_PATTERNS;

  const serializedIgnores = `[${ignorePatterns
    .map((p) => (p instanceof RegExp ? p.toString() : JSON.stringify(String(p))))
    .join(', ')}]`;

  return `(function () {
  if (typeof window === 'undefined' || window.__VPRL_LOADED__ || window.__REQUEST_LOGGER_INITIALIZED__) return;
  window.__VPRL_LOADED__ = true;
  window.__REQUEST_LOGGER_INITIALIZED__ = true;

  var disableConsole = ${disableConsole};
  var consoleOnly = ${consoleOnly};
  var logBody = ${logBody};
  var logWebSocket = ${logWebSocket};
  var maxBodyLength = ${maxBodyLength};
  var endpoints = ${JSON.stringify(endpointsList)};
  var ignorePatterns = ${serializedIgnores};
  var originalFetch = window.fetch;

  function shouldLogUrl(rawUrl) {
    if (!rawUrl || typeof rawUrl !== 'string') return false;
    for (var i = 0; i < ignorePatterns.length; i++) {
      var pat = ignorePatterns[i];
      if (pat instanceof RegExp ? pat.test(rawUrl) : rawUrl.indexOf(pat) !== -1) {
        return false;
      }
    }
    if (!endpoints || endpoints.length === 0) return true;
    var resolvedHref = rawUrl;
    var resolvedPath = rawUrl;
    try {
      var origin = (window.location && window.location.origin) || 'http://localhost';
      var parsed = new URL(rawUrl, origin);
      resolvedHref = parsed.href;
      resolvedPath = parsed.pathname + parsed.search;
    } catch (e) {}
    for (var j = 0; j < endpoints.length; j++) {
      var ep = endpoints[j];
      if (!ep) continue;
      if (ep.indexOf('http://') === 0 || ep.indexOf('https://') === 0 || ep.indexOf('ws://') === 0 || ep.indexOf('wss://') === 0) {
        if (resolvedHref.indexOf(ep) === 0) return true;
      } else {
        if (resolvedPath.indexOf(ep) === 0 || rawUrl.indexOf(ep) === 0) return true;
      }
    }
    return false;
  }

  function formatPayload(body) {
    if (!logBody || body === undefined || body === null) return '';
    try {
      var out = '';
      if (typeof body === 'string') {
        out = body;
      } else if (typeof FormData !== 'undefined' && body instanceof FormData) {
        var entries = [];
        body.forEach(function (v, k) { entries.push(k + '=' + (typeof v === 'string' ? v : '[File]')); });
        out = '[FormData] ' + entries.join('&');
      } else if (typeof URLSearchParams !== 'undefined' && body instanceof URLSearchParams) {
        out = body.toString();
      } else if (typeof Blob !== 'undefined' && body instanceof Blob) {
        out = '[Blob ' + body.size + 'B ' + (body.type || 'application/octet-stream') + ']';
      } else {
        out = JSON.stringify(body);
      }
      if (out.length > maxBodyLength) {
        return out.slice(0, maxBodyLength) + '... [truncated]';
      }
      return out;
    } catch (e) {
      return '[Unserializable Body]';
    }
  }

  function logToConsole(tag, method, url, status, duration, bodyText, err) {
    if (disableConsole) return;
    var summary = tag + ' ' + method + ' ' + url + ' ' + (status || 'ERR') + ' (' + duration + 'ms)';
    if (typeof console.groupCollapsed === 'function') {
      console.groupCollapsed('%c' + summary, 'color: #38bdf8; font-weight: bold;');
      if (bodyText) console.log('Body:', bodyText);
      if (err) console.error('Error:', err);
      console.groupEnd();
    } else if (err) {
      console.error(summary, err);
    } else {
      console.log(summary);
    }
  }

  function sendServerLog(method, url, status, duration) {
    if (consoleOnly || !url || typeof url !== 'string' || url.indexOf('/__vprl_log') !== -1) return;
    try {
      var data = JSON.stringify({ method: method, url: url, status: status, duration: duration });
      if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
        navigator.sendBeacon('/__vprl_log', data);
      } else if (typeof originalFetch === 'function') {
        originalFetch('/__vprl_log', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: data,
          keepalive: true
        }).catch(function(){});
      }
    } catch (e) {}
  }

  if (originalFetch) {
    window.fetch = async function () {
      var resource = arguments[0];
      var config = arguments[1];
      var url = typeof resource === 'string' ? resource : (resource && resource.url) || '';
      if (!shouldLogUrl(url)) {
        return originalFetch.apply(this, arguments);
      }
      var start = performance.now();
      var method = ((config && config.method) || (resource && resource.method) || 'GET').toUpperCase();
      var bodyText = formatPayload(config && config.body);

      try {
        var res = await originalFetch.apply(this, arguments);
        var duration = (performance.now() - start).toFixed(1);
        logToConsole('[VPRL-Fetch]', method, url, res.status, duration, bodyText);
        sendServerLog(method, url, res.status, duration);
        return res;
      } catch (err) {
        var failDuration = (performance.now() - start).toFixed(1);
        logToConsole('[VPRL-Fetch]', method, url, 0, failDuration, bodyText, err);
        sendServerLog(method, url, 0, failDuration);
        throw err;
      }
    };
  }

  if (typeof window.XMLHttpRequest !== 'undefined') {
    var originalXOpen = window.XMLHttpRequest.prototype.open;
    var originalXSend = window.XMLHttpRequest.prototype.send;

    window.XMLHttpRequest.prototype.open = function (method, url) {
      var urlStr = typeof url === 'string' ? url : String(url || '');
      this._logMeta = shouldLogUrl(urlStr) ? { method: String(method || 'GET').toUpperCase(), url: urlStr } : null;
      return originalXOpen.apply(this, arguments);
    };

    window.XMLHttpRequest.prototype.send = function (body) {
      if (this._logMeta) {
        var self = this;
        var meta = this._logMeta;
        var start = performance.now();
        var bodyText = formatPayload(body);
        this.addEventListener('load', function () {
          var duration = (performance.now() - start).toFixed(1);
          logToConsole('[VPRL-XHR]', meta.method, meta.url, self.status, duration, bodyText);
          sendServerLog(meta.method, meta.url, self.status, duration);
        });
        this.addEventListener('error', function () {
          var duration = (performance.now() - start).toFixed(1);
          logToConsole('[VPRL-XHR]', meta.method, meta.url, 0, duration, bodyText);
          sendServerLog(meta.method, meta.url, 0, duration);
        });
      }
      return originalXSend.apply(this, arguments);
    };
  }

  if (logWebSocket && typeof window.WebSocket !== 'undefined') {
    var OriginalWebSocket = window.WebSocket;

    var WrappedWebSocket = function (url, protocols) {
      var ws = protocols !== undefined ? new OriginalWebSocket(url, protocols) : new OriginalWebSocket(url);
      var wsUrl = typeof url === 'string' ? url : String(url || '');
      if (!shouldLogUrl(wsUrl)) return ws;

      var connectStart = performance.now();
      ws.addEventListener('open', function () {
        var duration = (performance.now() - connectStart).toFixed(1);
        logToConsole('[VPRL-WS]', 'OPEN', wsUrl, 101, duration, '');
        sendServerLog('WS OPEN', wsUrl, 101, duration);
      });
      ws.addEventListener('message', function (event) {
        var payload = formatPayload(event && event.data);
        logToConsole('[VPRL-WS]', 'RECV', wsUrl, 200, '0.0', payload);
      });
      ws.addEventListener('close', function (event) {
        var code = (event && event.code) || 1000;
        logToConsole('[VPRL-WS]', 'CLOSE', wsUrl, code, '0.0', '');
      });
      ws.addEventListener('error', function () {
        logToConsole('[VPRL-WS]', 'ERROR', wsUrl, 0, '0.0', '');
      });

      var originalWsSend = ws.send.bind(ws);
      ws.send = function (data) {
        var payload = formatPayload(data);
        logToConsole('[VPRL-WS]', 'SEND', wsUrl, 200, '0.0', payload);
        return originalWsSend(data);
      };

      return ws;
    };

    WrappedWebSocket.prototype = OriginalWebSocket.prototype;
    WrappedWebSocket.CONNECTING = OriginalWebSocket.CONNECTING;
    WrappedWebSocket.OPEN = OriginalWebSocket.OPEN;
    WrappedWebSocket.CLOSING = OriginalWebSocket.CLOSING;
    WrappedWebSocket.CLOSED = OriginalWebSocket.CLOSED;
    window.WebSocket = WrappedWebSocket;
  }
})();`;
}
