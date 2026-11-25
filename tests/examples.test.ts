/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { viteRequestLogger, createRequestLoggerMiddleware } from '../lib/index';
import { vprlTraceMiddleware, getCurrentTraceId, getCurrentInteractionId } from '../lib/trace';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { EventEmitter } from 'node:events';

describe('Examples & Framework Integrations Test Suite', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should format and log React Query / Axios GET request correctly (example/react-query-axios)', async () => {
    const infoSpy = vi.spyOn(console, 'info').mockImplementation(() => {});
    const plugin = viteRequestLogger({ prefix: '/api', logBody: true });

    const req = Object.assign(new EventEmitter(), {
      method: 'GET',
      url: '/api/todos',
      headers: { 'user-agent': 'Axios/1.19.0' },
    }) as unknown as IncomingMessage;

    const res = Object.assign(new EventEmitter(), {
      statusCode: 200,
      getHeader: () => 'application/json',
      end: vi.fn(function (this: any) {
        this.emit('finish');
      }),
    }) as unknown as ServerResponse;

    let middleware: any;
    const mockServer = {
      middlewares: {
        use: (fn: any) => {
          middleware = fn;
        },
      },
    };

    plugin.configureServer!(mockServer as any);
    middleware(req, res, () => {});
    res.end(JSON.stringify([{ id: 1, title: 'Test Todo' }]));

    expect(infoSpy).toHaveBeenCalled();
    expect(infoSpy.mock.calls[0][0]).toContain('GET');
    expect(infoSpy.mock.calls[0][0]).toContain('/api/todos');
  });

  it('should format and log Solid-TS POST request with body payload (example/solid-ts)', async () => {
    const infoSpy = vi.spyOn(console, 'info').mockImplementation(() => {});
    const plugin = viteRequestLogger({ prefix: '/api', logBody: true });

    const req = Object.assign(new EventEmitter(), {
      method: 'POST',
      url: '/api/posts',
      headers: { 'content-type': 'application/json' },
    }) as unknown as IncomingMessage;

    const res = Object.assign(new EventEmitter(), {
      statusCode: 201,
      getHeader: () => 'application/json',
      end: vi.fn(function (this: any) {
        this.emit('finish');
      }),
    }) as unknown as ServerResponse;

    let middleware: any;
    const mockServer = {
      middlewares: {
        use: (fn: any) => {
          middleware = fn;
        },
      },
    };

    plugin.configureServer!(mockServer as any);
    middleware(req, res, () => {});

    req.emit('data', Buffer.from(JSON.stringify({ title: 'Solid Signal Post' })));
    req.emit('end');

    res.end(JSON.stringify({ success: true }));

    expect(infoSpy).toHaveBeenCalled();
    expect(infoSpy.mock.calls[0][0]).toContain('POST');
    expect(infoSpy.mock.calls[0][0]).toContain('/api/posts');
  });

  it('should support custom filter, customMsg, and Vite logger bridge (example/custom-features)', async () => {
    const customInfo = vi.fn();
    const plugin = viteRequestLogger({
      filter: (req) => Boolean(req.url?.startsWith('/api') || req.url?.startsWith('/trpc')),
      customMsg: (_req, _res, responseTimeMs) =>
        responseTimeMs >= 0 ? '⚡ [FAST]' : undefined,
      logger: {
        info: customInfo,
        error: vi.fn(),
      },
      format: 'dev',
      colors: false,
      logBody: true,
    });

    const req = Object.assign(new EventEmitter(), {
      method: 'POST',
      url: '/trpc/users.getProfile',
      headers: { 'content-type': 'application/json' },
    }) as unknown as IncomingMessage;

    const res = Object.assign(new EventEmitter(), {
      statusCode: 200,
      getHeader: () => 'application/json',
      end: vi.fn(),
    }) as unknown as ServerResponse;

    let middleware: any;
    const mockServer = {
      middlewares: {
        use: (fn: any) => {
          middleware = fn;
        },
      },
    };

    plugin.configureServer!(mockServer as any);
    middleware(req, res, () => {});
    res.end('{"profile":"ok"}');

    expect(customInfo).toHaveBeenCalledTimes(1);
    expect(customInfo.mock.calls[0][0]).toContain('POST   /trpc/users.getProfile');
    expect(customInfo.mock.calls[0][0]).toContain('⚡ [FAST]');
  });

  it('should work as standalone middleware with Express patterns (example/express-standalone)', async () => {
    const infoSpy = vi.spyOn(console, 'info').mockImplementation(() => {});
    const middleware = createRequestLoggerMiddleware({
      prefix: '/api',
      format: 'dev',
      colors: false,
      logBody: true,
      redactKeys: ['password', 'token', 'secret'],
      skipAssets: true,
      ignorePaths: ['/health'],
    });

    // 1. Regular API call with body and sensitive field
    const req1 = {
      method: 'POST',
      url: '/api/login',
      headers: { 'content-type': 'application/json' },
      body: { username: 'eyal', password: 'superSecretPassword', token: 'auth-999' },
    } as any;
    const res1 = { statusCode: 200, end: vi.fn() } as any;

    middleware(req1, res1, vi.fn());
    res1.end();

    expect(infoSpy).toHaveBeenCalledTimes(1);
    expect(infoSpy.mock.calls[0][0]).toContain('POST   /api/login');
    expect(infoSpy.mock.calls[0][0]).toContain('[REDACTED]');
    expect(infoSpy.mock.calls[0][0]).not.toContain('superSecretPassword');

    // 2. Health check endpoint (ignored)
    const req2 = { method: 'GET', url: '/health' } as any;
    const res2 = { statusCode: 200, end: vi.fn() } as any;
    middleware(req2, res2, vi.fn());
    res2.end();
    expect(infoSpy).toHaveBeenCalledTimes(1);

    // 3. Asset route (skipped)
    const req3 = { method: 'GET', url: '/static/style.css?v=1' } as any;
    const res3 = { statusCode: 200, end: vi.fn() } as any;
    middleware(req3, res3, vi.fn());
    res3.end();
    expect(infoSpy).toHaveBeenCalledTimes(1);
  });

  it('should propagate trace IDs and interaction IDs across Next.js SSR & Nginx proxy (example/nextjs-ssr & example/nginx-proxy)', async () => {
    const infoSpy = vi.spyOn(console, 'info').mockImplementation(() => {});
    const traceMw = vprlTraceMiddleware();
    const loggerMw = createRequestLoggerMiddleware({
      prefix: '/api',
      format: 'dev',
      colors: false,
      customMsg: () => {
        const traceId = getCurrentTraceId();
        const interactionId = getCurrentInteractionId();
        return `[trace:${traceId?.slice(0, 8)}]` + (interactionId ? ` [interaction:${interactionId}]` : '');
      },
    });

    const incomingHeaders: Record<string, string> = {
      'x-request-id': 'req-nginx-uuid-12345678',
      'x-vprl-interaction-id': 'interact-click-8888',
    };
    const outgoingHeaders: Record<string, string> = {};

    const req = {
      method: 'POST',
      url: '/api/checkout',
      headers: incomingHeaders,
    } as any;

    const res = {
      statusCode: 200,
      setHeader: (name: string, val: string) => {
        outgoingHeaders[name.toLowerCase()] = val;
      },
      end: vi.fn(),
    } as any;

    // Run request through trace middleware and logger middleware
    traceMw(req, res, () => {
      loggerMw(req, res, () => {
        // Inside request lifecycle
        expect(getCurrentTraceId()).toBe('req-nginx-uuid-12345678');
        expect(getCurrentInteractionId()).toBe('interact-click-8888');
        res.end();
      });
    });

    expect(outgoingHeaders['x-trace-id']).toBe('req-nginx-uuid-12345678');
    expect(infoSpy).toHaveBeenCalledTimes(1);
    expect(infoSpy.mock.calls[0][0]).toContain('[trace:req-ngin]');
    expect(infoSpy.mock.calls[0][0]).toContain('[interaction:interact-click-8888]');
  });

  it('should truncate large bodies and format headers according to advanced options (example/advanced)', async () => {
    const infoSpy = vi.spyOn(console, 'info').mockImplementation(() => {});
    const plugin = viteRequestLogger({
      prefix: '/api',
      maxBodyLength: 50,
      logHeaders: true,
      colors: false,
      timezone: 'en-US',
    });

    const largePayload = JSON.stringify({ description: 'A'.repeat(200) });
    const req = {
      method: 'POST',
      url: '/api/upload',
      headers: { 'x-custom-header': 'advanced-demo', 'content-type': 'application/json' },
      body: largePayload,
    } as any;

    const res = { statusCode: 201, end: vi.fn() } as any;

    let middleware: any;
    const mockServer = {
      middlewares: {
        use: (fn: any) => {
          middleware = fn;
        },
      },
    };

    plugin.configureServer!(mockServer as any);
    middleware(req, res, () => {});
    res.end();

    expect(infoSpy).toHaveBeenCalledTimes(1);
    const logLine = infoSpy.mock.calls[0][0] as string;
    expect(logLine).toContain('POST   /api/upload');
    expect(logLine).toContain('Headers:');
    expect(logLine).toContain('x-custom-header');
    expect(logLine).toContain('...'); // body truncated
  });
});
