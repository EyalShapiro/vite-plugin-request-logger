/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, afterEach } from 'vitest';
import viteRequestLogger from '../lib/index';
import { redact, redactWithRegex, DEFAULT_REDACTED_VAL } from '../lib/utils/redact';

describe('Redaction & Body / Header Processing', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('unit tests for redact function', () => {
    it('should redact sensitive keys case-insensitively with default placeholder', () => {
      const input = {
        password: '123',
        TOKEN: 'secret-token',
        nested: {
          Secret: 'nested-secret',
          safeField: 'hello',
        },
        arr: [{ token: 'abc' }, { safe: 'world' }],
      };

      const result = redact(input, ['password', 'token', 'secret']);
      expect(result).toEqual({
        password: DEFAULT_REDACTED_VAL,
        TOKEN: DEFAULT_REDACTED_VAL,
        nested: {
          Secret: DEFAULT_REDACTED_VAL,
          safeField: 'hello',
        },
        arr: [{ token: DEFAULT_REDACTED_VAL }, { safe: 'world' }],
      });
    });

    it('should allow custom replacement string', () => {
      const input = { password: 'secret', safe: 'ok' };
      const result = redact(input, ['password'], '***');
      expect(result).toEqual({
        password: '***',
        safe: 'ok',
      });
    });

    it('should allow custom replacement object with value', () => {
      const input = { token: 'xyz', safe: 'ok' };
      const result = redact(input, ['token'], { value: '[MASKED]' });
      expect(result).toEqual({
        token: '[MASKED]',
        safe: 'ok',
      });
    });

    it('should omit sensitive keys completely when option is false or hidden', () => {
      const input = { password: '123', token: '456', user: 'eyal' };
      const resultHiddenBool = redact(input, ['password'], false);
      expect(resultHiddenBool).toEqual({
        token: '456',
        user: 'eyal',
      });
      expect(resultHiddenBool).not.toHaveProperty('password');

      const resultHiddenObj = redact(input, ['token'], { hidden: true });
      expect(resultHiddenObj).toEqual({
        password: '123',
        user: 'eyal',
      });
      expect(resultHiddenObj).not.toHaveProperty('token');
    });

    it('should safely return primitive and null inputs', () => {
      expect(redact(null, ['key'])).toBeNull();
      expect(redact('string', ['key'])).toBe('string');
      expect(redact(123, ['key'])).toBe(123);
    });

    it('should redact malformed JSON using redactWithRegex', () => {
      const rawText = '{"secret": "my-secret-key", "token":"abc", malformed}';
      const result = redactWithRegex(rawText, ['secret', 'token']);
      expect(result).toContain('"secret": "[REDACTED]"');
      expect(result).toContain('"token":"[REDACTED]"');
      expect(result).not.toContain('my-secret-key');
      expect(result).not.toContain('abc');
    });

    it('should support custom string and hidden in redactWithRegex', () => {
      const rawText = '{"secret": "my-secret-key", "visible": "yes"}';
      const resultCustom = redactWithRegex(rawText, ['secret'], '***');
      expect(resultCustom).toContain('"secret": "***"');

      const resultHidden = redactWithRegex(rawText, ['secret'], false);
      expect(resultHidden).not.toContain('secret');
      expect(resultHidden).toContain('"visible": "yes"');
    });

    it('should redact non-string values like numbers, booleans, and null in redactWithRegex', () => {
      const rawText = '{"pin": 1234, "isAdmin": true, "secret": false, "token": null, "safe": "val"}';
      const result = redactWithRegex(rawText, ['pin', 'isAdmin', 'secret', 'token']);
      expect(result).toContain('"pin": "[REDACTED]"');
      expect(result).toContain('"isAdmin": "[REDACTED]"');
      expect(result).toContain('"secret": "[REDACTED]"');
      expect(result).toContain('"token": "[REDACTED]"');
      expect(result).toContain('"safe": "val"');
      expect(result).not.toContain('1234');
      expect(result).not.toContain('true');
      expect(result).not.toContain('false');
    });

    it('should properly escape special regex characters in redactKeys', () => {
      const rawText = '{"api.key": "val1", "apiXkey": "val2", "user(id)": 999, "auth[token]": "secret3"}';
      const result = redactWithRegex(rawText, ['api.key', 'user(id)', 'auth[token]']);
      expect(result).toContain('"api.key": "[REDACTED]"');
      expect(result).toContain('"apiXkey": "val2"');
      expect(result).toContain('"user(id)": "[REDACTED]"');
      expect(result).toContain('"auth[token]": "[REDACTED]"');
      expect(result).not.toContain('val1');
      expect(result).not.toContain('999');
      expect(result).not.toContain('secret3');
    });

    it('should safely handle circular references without stack overflow', () => {
      const circular: any = { name: 'safe', token: 'secret123' };
      circular.self = circular;
      circular.nested = { parent: circular, password: 'mypassword' };

      const result = redact(circular, ['token', 'password']);
      expect(result.token).toBe(DEFAULT_REDACTED_VAL);
      expect(result.self).toBe('[Circular]');
      expect(result.nested.password).toBe(DEFAULT_REDACTED_VAL);
      expect(result.nested.parent).toBe('[Circular]');
    });

    it('should redact exotic numbers like scientific notation, negative numbers and zero in redactWithRegex', () => {
      const rawText = '{"pin": -0, "code": +42, "rate": -1.25e-3, "limit": 1000000}';
      const result = redactWithRegex(rawText, ['pin', 'code', 'rate', 'limit']);
      expect(result).toContain('"pin": "[REDACTED]"');
      expect(result).toContain('"code": "[REDACTED]"');
      expect(result).toContain('"rate": "[REDACTED]"');
      expect(result).toContain('"limit": "[REDACTED]"');
      expect(result).not.toContain('-1.25e-3');
    });
  });

  describe('integration tests with request logger', () => {
    it('should redact sensitive keys in request body', () => {
      const infoSpy = vi.spyOn(console, 'info').mockImplementation(() => {});

      const plugin = viteRequestLogger({
        prefix: '/api',
        logBody: true,
        redactKeys: ['password', 'secret', 'token'],
        colors: false,
      });
      let middleware: any;
      const mockServer = {
        middlewares: {
          use: (fn: any) => {
            middleware = fn;
          },
        },
      } as any;

      (plugin.configureServer as (server: any) => void)(mockServer);

      const bodyData = JSON.stringify({ password: '123', token: 'xyz', safe: 'hello' });
      const req = {
        url: '/api/login',
        method: 'POST',
        on: (event: string, callback: (chunk: Buffer) => void) => {
          if (event === 'data') {
            callback(Buffer.from(bodyData));
          }
        },
      } as any;
      const next = vi.fn();
      const originalEnd = vi.fn();
      const res = { statusCode: 200, end: originalEnd } as any;

      middleware(req, res, next);
      res.end();

      expect(infoSpy).toHaveBeenCalled();
      const logOutput = infoSpy.mock.calls[0][0] as string;
      expect(logOutput).toContain('[REDACTED]');
      expect(logOutput).toContain('hello');
      expect(logOutput).not.toContain('123');
      expect(logOutput).not.toContain('xyz');
    });

    it('should respect custom redactValue in request logger integration', () => {
      const infoSpy = vi.spyOn(console, 'info').mockImplementation(() => {});

      const plugin = viteRequestLogger({
        prefix: '/api',
        logBody: true,
        redactKeys: ['password'],
        redactValue: '***CUSTOM***',
        colors: false,
      });
      let middleware: any;
      const mockServer = {
        middlewares: {
          use: (fn: any) => {
            middleware = fn;
          },
        },
      } as any;

      (plugin.configureServer as (server: any) => void)(mockServer);

      const bodyData = JSON.stringify({ password: 'my-password', username: 'eyal' });
      const req = {
        url: '/api/login',
        method: 'POST',
        on: (event: string, callback: (chunk: Buffer) => void) => {
          if (event === 'data') {
            callback(Buffer.from(bodyData));
          }
        },
      } as any;
      const res = { statusCode: 200, end: vi.fn() } as any;

      middleware(req, res, vi.fn());
      res.end();

      expect(infoSpy).toHaveBeenCalled();
      const logOutput = infoSpy.mock.calls[0][0] as string;
      expect(logOutput).toContain('***CUSTOM***');
      expect(logOutput).not.toContain('[REDACTED]');
      expect(logOutput).not.toContain('my-password');
    });

    it('should omit sensitive keys when redactValue is false', () => {
      const infoSpy = vi.spyOn(console, 'info').mockImplementation(() => {});

      const plugin = viteRequestLogger({
        prefix: '/api',
        logBody: true,
        redactKeys: ['password'],
        redactValue: false,
        colors: false,
      });
      let middleware: any;
      const mockServer = {
        middlewares: {
          use: (fn: any) => {
            middleware = fn;
          },
        },
      } as any;

      (plugin.configureServer as (server: any) => void)(mockServer);

      const bodyData = JSON.stringify({ password: 'my-password', username: 'eyal' });
      const req = {
        url: '/api/login',
        method: 'POST',
        on: (event: string, callback: (chunk: Buffer) => void) => {
          if (event === 'data') {
            callback(Buffer.from(bodyData));
          }
        },
      } as any;
      const res = { statusCode: 200, end: vi.fn() } as any;

      middleware(req, res, vi.fn());
      res.end();

      expect(infoSpy).toHaveBeenCalled();
      const logOutput = infoSpy.mock.calls[0][0] as string;
      expect(logOutput).toContain('username');
      expect(logOutput).not.toContain('password');
      expect(logOutput).not.toContain('my-password');
    });

    it('should redact sensitive keys even in malformed JSON or fallback format', () => {
      const infoSpy = vi.spyOn(console, 'info').mockImplementation(() => {});

      const plugin = viteRequestLogger({
        prefix: '/api',
        logBody: true,
        redactKeys: ['secret'],
        colors: false,
      });
      let middleware: any;
      const mockServer = {
        middlewares: {
          use: (fn: any) => {
            middleware = fn;
          },
        },
      } as any;

      (plugin.configureServer as (server: any) => void)(mockServer);

      const req = {
        url: '/api/login',
        method: 'POST',
        on: (event: string, callback: (chunk: Buffer) => void) => {
          if (event === 'data') {
            callback(Buffer.from('{"secret":"unparsed_val", malformed}'));
          }
        },
      } as any;
      const next = vi.fn();
      const originalEnd = vi.fn();
      const res = { statusCode: 200, end: originalEnd } as any;

      middleware(req, res, next);
      res.end();

      expect(infoSpy).toHaveBeenCalled();
      const logOutput = infoSpy.mock.calls[0][0] as string;
      expect(logOutput).toContain('[REDACTED]');
      expect(logOutput).not.toContain('unparsed_val');
    });

    it('should truncate request body exceeding maxBodyLength', () => {
      const infoSpy = vi.spyOn(console, 'info').mockImplementation(() => {});

      const plugin = viteRequestLogger({
        prefix: '/api',
        logBody: true,
        maxBodyLength: 20,
        colors: false,
      });
      let middleware: any;
      const mockServer = {
        middlewares: {
          use: (fn: any) => {
            middleware = fn;
          },
        },
      } as any;

      (plugin.configureServer as (server: any) => void)(mockServer);

      const req = {
        url: '/api/long',
        method: 'POST',
        on: (event: string, callback: (chunk: Buffer) => void) => {
          if (event === 'data') {
            callback(
              Buffer.from(JSON.stringify({ longField: 'this is a very long string field value' })),
            );
          }
        },
      } as any;
      const next = vi.fn();
      const originalEnd = vi.fn();
      const res = { statusCode: 200, end: originalEnd } as any;

      middleware(req, res, next);
      res.end();

      expect(infoSpy).toHaveBeenCalled();
      const logOutput = infoSpy.mock.calls[0][0] as string;
      expect(logOutput).toContain('[truncated]');
    });

    it('should log body when req.body object is set by downstream middleware or body-parser', () => {
      const infoSpy = vi.spyOn(console, 'info').mockImplementation(() => {});

      const plugin = viteRequestLogger({
        prefix: '/api',
        logBody: true,
        redactKeys: ['secretToken'],
        colors: false,
      });
      let middleware: any;
      const mockServer = {
        middlewares: {
          use: (fn: any) => {
            middleware = fn;
          },
        },
      } as any;

      (plugin.configureServer as (server: any) => void)(mockServer);

      const req = {
        url: '/api/todos',
        method: 'POST',
      } as any;
      const next = vi.fn(() => {
        req.body = {
          title: 'Learn Vite Request Logger',
          secretToken: 'super-secret-123',
        };
      });
      const originalEnd = vi.fn();
      const res = { statusCode: 200, end: originalEnd } as any;

      middleware(req, res, next);
      res.end();

      expect(infoSpy).toHaveBeenCalled();
      const logOutput = infoSpy.mock.calls[0][0] as string;
      expect(logOutput).toContain('Body:');
      expect(logOutput).toContain('Learn Vite Request Logger');
      expect(logOutput).toContain('[REDACTED]');
      expect(logOutput).not.toContain('super-secret-123');
    });
  });
});
