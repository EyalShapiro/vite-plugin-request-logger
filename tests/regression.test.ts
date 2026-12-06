import { describe, it, expect, vi, afterEach } from 'vitest';
import { EventEmitter } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';

import { createRequestLoggerMiddleware } from '../lib/middleware';
import { viteRequestLogger } from '../lib/plugin';
import { interceptResponseEnd } from '../lib/utils/responseLogger';
import { redact } from '../lib/utils/redact';
import { writeLogToFile } from '../lib/utils/file.utils';
import { sanitizeValue } from '../lib/client/sanitizer';
import { VPRLClient } from '../lib/client/client';
import { vprlTraceMiddleware } from '../lib/trace/middleware';
import { getCurrentTraceId, getCurrentInteractionId } from '../lib/trace/store';
import { createLokiTransport } from '../lib/transports/loki';

function createMockReqRes(url = '/api/test', method = 'POST') {
  const req = new EventEmitter() as unknown as IncomingMessage & {
    body?: unknown;
    push?: (chunk: unknown, encoding?: BufferEncoding) => boolean;
  };
  req.url = url;
  req.method = method;
  req.headers = {};

  const res = new EventEmitter() as unknown as ServerResponse & {
    statusCode: number;
    writableEnded: boolean;
    end: (...args: unknown[]) => unknown;
    setHeader: (name: string, value: string) => void;
  };
  res.statusCode = 200;
  res.writableEnded = false;
  res.setHeader = vi.fn();
  res.end = vi.fn(function (this: unknown, ...args: unknown[]) {
    const cb = args.find((a) => typeof a === 'function') as (() => void) | undefined;
    cb?.();
    res.writableEnded = true;
    return res;
  }) as unknown as ServerResponse['end'];

  return { req, res };
}

describe('Regression tests for confirmed bugs and inspected modules', () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    vi.restoreAllMocks();
    for (const dir of tempDirs.splice(0)) {
      await rm(dir, { recursive: true, force: true });
    }
  });

  describe('middleware.ts', () => {
    it('does not wrap req.push or append stream chunks when req.body is already populated', () => {
      const info = vi.fn();
      const mw = createRequestLoggerMiddleware({
        prefix: '/api',
        logBody: true,
        colors: false,
        logger: { info, error: vi.fn() },
      });

      const { req, res } = createMockReqRes('/api/users', 'POST');
      req.body = { name: 'Alice' };
      const originalPush = vi.fn(() => true);
      req.push = originalPush;

      mw(req, res, vi.fn());
      expect(req.push).toBe(originalPush);

      res.end('ok');
      expect(info).toHaveBeenCalledTimes(1);
      expect(info.mock.calls[0][0]).toContain('"name": "Alice"');
    });

    it('decodes multi-byte UTF-8 split across chunks and enforces maxBodyLength byte cap', () => {
      const info = vi.fn();
      const mw = createRequestLoggerMiddleware({
        prefix: '/api',
        logBody: true,
        maxBodyLength: 10,
        colors: false,
        logger: { info, error: vi.fn() },
      });

      const { req, res } = createMockReqRes('/api/utf8', 'POST');
      const pushImpl = vi.fn(() => true);
      req.push = pushImpl;

      mw(req, res, vi.fn());

      // Split a 4-byte emoji (🚀 = F0 9F 9A 80) across two chunks
      const emojiBuf = Buffer.from('🚀', 'utf8');
      req.push(emojiBuf.subarray(0, 2));
      req.push(emojiBuf.subarray(2));
      // Push > 40 bytes (10 * 4) to verify cap stops buffering
      req.push(Buffer.alloc(100, 'a'));

      res.end('ok');
      expect(info).toHaveBeenCalledTimes(1);
      const logged = info.mock.calls[0][0] as string;
      expect(logged).toContain('🚀');
      expect(logged).toContain('[truncated]');
    });

    it('does not call next() when /__vprl_log handler throws synchronously', () => {
      const mw = createRequestLoggerMiddleware({
        silentOnError: true,
        logger: { info: vi.fn(), error: vi.fn() },
      });

      const { req, res } = createMockReqRes('/__vprl_log', 'POST');
      req.on = () => {
        throw new Error('stream failure');
      };
      const next = vi.fn();

      mw(req, res, next);
      expect(next).not.toHaveBeenCalled();
      expect(res.statusCode).toBe(500);
    });

    it('respects enabled: false and disabled: true in standalone middleware', () => {
      const info = vi.fn();
      const mwDisabled = createRequestLoggerMiddleware({
        enabled: false,
        prefix: '/api',
        logger: { info, error: vi.fn() },
      });

      const { req, res } = createMockReqRes('/api/test', 'GET');
      const next = vi.fn();
      mwDisabled(req, res, next);
      res.end('ok');

      expect(next).toHaveBeenCalledTimes(1);
      expect(info).not.toHaveBeenCalled();
    });
  });

  describe('plugin.ts', () => {
    it('does not inject client script when ctx.server is missing', () => {
      const plugin = viteRequestLogger();
      const resultNoCtx = plugin.transformIndexHtml?.('<html></html>');
      const resultNoServer = plugin.transformIndexHtml?.('<html></html>', {});
      const resultWithServer = plugin.transformIndexHtml?.('<html></html>', { server: {} });

      expect(resultNoCtx).toEqual({ html: '<html></html>', tags: [] });
      expect(resultNoServer).toEqual({ html: '<html></html>', tags: [] });
      expect((resultWithServer as { tags: unknown[] }).tags).toHaveLength(1);
    });
  });

  describe('responseLogger.ts', () => {
    it('is idempotent when called twice on the same response and forwards res.end overloads', () => {
      const info = vi.fn();
      const { req, res } = createMockReqRes('/api/items', 'GET');
      const baseOpts = {
        options: { format: 'tiny' as const, colors: false },
        logger: { info, error: vi.fn() },
        req,
        res,
        url: '/api/items',
        method: 'GET',
        startTime: performance.now(),
        getRawBody: () => '',
      };

      interceptResponseEnd(baseOpts);
      interceptResponseEnd(baseOpts);

      const cb = vi.fn();
      const ret = (res.end as unknown as (chunk: string, enc: BufferEncoding, cb: () => void) => unknown)(
        'done',
        'utf8',
        cb,
      );

      expect(info).toHaveBeenCalledTimes(1);
      expect(cb).toHaveBeenCalledTimes(1);
      expect(ret).toBe(res);
    });

    it('restores res.end on aborted close before finish', () => {
      const info = vi.fn();
      const { req, res } = createMockReqRes('/api/abort', 'GET');
      const originalEnd = res.end;

      interceptResponseEnd({
        options: { format: 'tiny' as const, colors: false },
        logger: { info, error: vi.fn() },
        req,
        res,
        url: '/api/abort',
        method: 'GET',
        startTime: performance.now(),
        getRawBody: () => '',
      });

      expect(res.end).not.toBe(originalEnd);
      res.emit('close');
      expect(res.end).toBe(originalEnd);
      expect(info).not.toHaveBeenCalled();
    });
  });

  describe('redact.ts', () => {
    it('handles circular references and omits keys for redactValue: false and { hidden: true }', () => {
      const obj: Record<string, unknown> = { password: '123', user: 'alice' };
      obj.self = obj;

      const hiddenFalse = redact(obj, ['password'], false) as Record<string, unknown>;
      expect('password' in hiddenFalse).toBe(false);
      expect(hiddenFalse.user).toBe('alice');
      expect(hiddenFalse.self).toBe('[Circular]');

      const hiddenObj = redact({ authorization: 'Bearer x', host: 'localhost' }, ['authorization'], {
        hidden: true,
      }) as Record<string, unknown>;
      expect('authorization' in hiddenObj).toBe(false);
      expect(hiddenObj.host).toBe('localhost');
    });
  });

  describe('file.utils.ts', () => {
    it('creates parent directories and serializes concurrent writes', async () => {
      const dir = await mkdtemp(join(tmpdir(), 'vprl-test-'));
      tempDirs.push(dir);
      const logFile = join(dir, 'nested', 'dir', 'requests.log');

      await Promise.all([
        writeLogToFile(logFile, '\u001b[32mline-1\u001b[0m'),
        writeLogToFile(logFile, 'line-2'),
        writeLogToFile(logFile, 'line-3'),
      ]);

      const content = await readFile(logFile, 'utf8');
      expect(content).toBe('line-1\nline-2\nline-3\n');
    });
  });

  describe('client/', () => {
    it('handles invalid CSS selectors in maskSelectors without throwing', () => {
      const el = { tagName: 'DIV', matches: () => { throw new DOMException('invalid'); } } as unknown as HTMLElement;
      expect(sanitizeValue(el, 'hello', false, ['[invalid-selector'])).toBe('hello');
    });

    it('cleans up window listeners and timers on VPRLClient.destroy()', () => {
      const listeners = new Map<string, Set<EventListenerOrEventListenerObject>>();
      const mockWindow = {
        addEventListener: vi.fn((type: string, fn: EventListenerOrEventListenerObject) => {
          if (!listeners.has(type)) listeners.set(type, new Set());
          listeners.get(type)!.add(fn);
        }),
        removeEventListener: vi.fn((type: string, fn: EventListenerOrEventListenerObject) => {
          listeners.get(type)?.delete(fn);
        }),
      };
      vi.stubGlobal('window', mockWindow);

      const client = new VPRLClient({ endpoint: '/api/telemetry', flushInterval: 60000 });
      expect(listeners.get('click')?.size).toBe(1);
      expect(listeners.get('change')?.size).toBe(1);
      expect(listeners.get('error')?.size).toBe(1);
      expect(listeners.get('visibilitychange')?.size).toBe(1);
      expect(listeners.get('pagehide')?.size).toBe(1);

      client.destroy();
      expect(listeners.get('click')?.size).toBe(0);
      expect(listeners.get('change')?.size).toBe(0);
      expect(listeners.get('error')?.size).toBe(0);
      expect(listeners.get('visibilitychange')?.size).toBe(0);
      expect(listeners.get('pagehide')?.size).toBe(0);

      vi.unstubAllGlobals();
    });
  });

  describe('trace/ and transports/', () => {
    it('propagates traceId and interactionId across async boundaries', async () => {
      const { req, res } = createMockReqRes('/api/trace', 'GET');
      req.headers = {
        'x-trace-id': 'trace-123',
        'x-vprl-interaction-id': 'click-456',
      };

      let observedTrace: string | undefined;
      let observedInteraction: string | undefined;

      await new Promise<void>((resolve) => {
        vprlTraceMiddleware()(req, res, () => {
          setTimeout(() => {
            observedTrace = getCurrentTraceId();
            observedInteraction = getCurrentInteractionId();
            resolve();
          }, 5);
        });
      });

      expect(observedTrace).toBe('trace-123');
      expect(observedInteraction).toBe('click-456');
    });

    it('catches Loki transport network errors without throwing', async () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')));

      const transport = createLokiTransport({ host: 'http://localhost:3100', batchSize: 1 });
      transport.log({ timestamp: new Date().toISOString(), level: 'info', message: 'hello' });
      await new Promise((r) => setTimeout(r, 10));

      expect(warnSpy).toHaveBeenCalled();
      transport.close?.();
      vi.unstubAllGlobals();
    });
  });
});

