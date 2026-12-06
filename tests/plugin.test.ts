/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, afterEach } from 'vitest';
import viteRequestLogger, { PLUGIN_NAME } from '../lib/index';

describe('Vite Plugin Lifecycle & Setup', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should create plugin with correct name, pre enforcement, and default serve apply', () => {
    const plugin = viteRequestLogger();
    expect(plugin.name).toBe(PLUGIN_NAME);
    expect(plugin.enforce).toBe('pre');
    expect(plugin.apply).toBe('serve');
  });

  it('should respect custom apply option', () => {
    const customApply = vi.fn().mockReturnValue(true);
    const plugin = viteRequestLogger({ apply: customApply });
    expect(plugin.apply).toBe(customApply);
  });

  it('should attach middleware in configureServer', () => {
    const plugin = viteRequestLogger();
    const mockUse = vi.fn();
    const mockServer = {
      middlewares: {
        use: mockUse,
      },
    } as any;

    const configureServer = plugin.configureServer as (server: any) => void;
    configureServer(mockServer);
    expect(mockUse).toHaveBeenCalledTimes(1);
  });

  it('should attach middleware in configurePreviewServer', () => {
    const plugin = viteRequestLogger();
    const mockUse = vi.fn();
    const mockPreviewServer = {
      middlewares: {
        use: mockUse,
      },
    } as any;

    const configurePreviewServer = plugin.configurePreviewServer as (server: any) => void;
    configurePreviewServer(mockPreviewServer);
    expect(mockUse).toHaveBeenCalledTimes(1);
  });

  it('should inject client interception script via transformIndexHtml', () => {
    const plugin = viteRequestLogger();
    const transformHtml = plugin.transformIndexHtml as (html: string, ctx?: unknown) => any;
    expect(transformHtml).toBeDefined();

    const result = transformHtml('<html><head></head><body></body></html>', { server: {} });
    expect(result.tags).toBeDefined();
    expect(result.tags.length).toBeGreaterThan(0);
    expect(result.tags[0].tag).toBe('script');
    expect(result.tags[0].injectTo).toBe('head-prepend');
    expect(result.tags[0].children).toContain('window.fetch');
    expect(result.tags[0].children).toContain('XMLHttpRequest');
  });

  it('should inject client interception script with disableConsole set to true when disableClientLogs is enabled', () => {
    const plugin = viteRequestLogger({ disableClientLogs: true });
    const transformHtml = plugin.transformIndexHtml as (html: string, ctx?: unknown) => any;
    const result = transformHtml('<html><head></head><body></body></html>', { server: {} });

    expect(result.tags).toBeDefined();
    expect(result.tags.length).toBe(1);
    expect(result.tags[0].children).toContain('var disableConsole = true');
    expect(result.tags[0].children).toContain('sendServerLog');
  });

  it('should completely deactivate plugin when enabled is false', () => {
    const plugin = viteRequestLogger({ enabled: false });
    expect(typeof plugin.apply).toBe('function');
    expect((plugin.apply as any)({}, {})).toBe(false);

    const mockUse = vi.fn();
    const mockServer = { middlewares: { use: mockUse } } as any;
    plugin.configureServer?.(mockServer);
    plugin.configurePreviewServer?.(mockServer);
    expect(mockUse).not.toHaveBeenCalled();

    const transformHtml = plugin.transformIndexHtml as (html: string) => any;
    const result = transformHtml('<html><head></head></html>');
    expect(result.tags).toEqual([]);
  });

  it('should completely deactivate plugin when disabled is true', () => {
    const plugin = viteRequestLogger({ disabled: true });
    expect(typeof plugin.apply).toBe('function');
    expect((plugin.apply as any)({}, {})).toBe(false);

    const mockUse = vi.fn();
    const mockServer = { middlewares: { use: mockUse } } as any;
    plugin.configureServer?.(mockServer);
    plugin.configurePreviewServer?.(mockServer);
    expect(mockUse).not.toHaveBeenCalled();

    const transformHtml = plugin.transformIndexHtml as (html: string) => any;
    const result = transformHtml('<html><head></head></html>');
    expect(result.tags).toEqual([]);
  });

  it('should not inject client script when injectClientScript is false', () => {
    const plugin = viteRequestLogger({ injectClientScript: false });
    const transformHtml = plugin.transformIndexHtml as (html: string) => any;
    const result = transformHtml('<html><head></head></html>');
    expect(result.tags).toEqual([]);
  });

  it('should not inject client script when disableClientScript is true', () => {
    const plugin = viteRequestLogger({ disableClientScript: true });
    const transformHtml = plugin.transformIndexHtml as (html: string) => any;
    const result = transformHtml('<html><head></head></html>');
    expect(result.tags).toEqual([]);
  });

  it('should not inject script in transformIndexHtml when in build mode context', () => {
    const plugin = viteRequestLogger();
    const transformHtml = plugin.transformIndexHtml as (html: string, ctx?: any) => any;
    // Simulate Vite build context: bundle is defined, server is undefined
    const result = transformHtml('<html><head></head></html>', {
      bundle: {},
      server: undefined,
    });
    expect(result.tags).toEqual([]);
  });
});
