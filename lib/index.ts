import { viteRequestLogger } from './plugin';

// Main Vite plugin and client interceptor exports
export { viteRequestLogger, PLUGIN_NAME } from './plugin';
export type {
  VitePluginObject,
  InjectedHtmlTag,
  MiddlewareServer,
  IndexHtmlTransformContext,
} from './plugin';

// Standalone Connect / Express middleware export
export { createRequestLoggerMiddleware, getShouldLog, shouldSkip } from './middleware';
export type { ConnectMiddleware } from './middleware';

// Body extraction and formatting utilities
export { extractRequestBody, formatRequestBody } from './utils/body.utils';
export type { RequestWithBody } from './utils/body.utils';

// Helper utilities
export { isEmpty, truncateBody, normalizePrefix, noop } from './utils/helpers';
export { getTime, isBeforeNow, hasElapsed, getFutureTime } from './utils/time.utils';
export type { InputTimeType } from './utils/time.utils';

// Format message utility and options
export { formatMessage } from './formatMessage';
export type { FormatMessageOptions } from './formatMessage';

// Redaction utilities & defaults
export { redact, redactWithRegex, DEFAULT_REDACTED_VAL, resolveRedactConfig } from './utils/redact';

// Constants & HTTP types
export { DEFAULT_OPTIONS } from './constants/default-options';
export { METHODS_WITH_BODY } from './http-method';
export type { HttpMethodType, HttpMethodWithBody, StatusType } from './http-method';

// General Types
export type {
  LoggerOptions,
  LoggerFormat,
  LoggerOption,
  LogFunction,
  CustomLogger,
  PluginApply,
  RedactOption,
} from './types';

// Default export
export default viteRequestLogger;
