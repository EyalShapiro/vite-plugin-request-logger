import type { LoggerOptions } from '../types';
import { DEFAULT_REDACTED_VAL } from '../utils/redact';

const REDACT_KEYS = [
  // Authentication
  'token',
  'accessToken',
  'access_token',
  'refreshToken',
  'refresh_token',
  'idToken',
  'id_token',
  'authorization',
  'authorization_token',
  'bearer',

  // Passwords & secrets
  'password',
  'passwd',
  'pass',
  'secret',
  'clientSecret',
  'client_secret',
  'clientKey',
  'privateKey',
  'private_key',
  'apiKey',
  'api_key',
  'appKey',
  'app_secret',

  // Cookies & sessions
  'cookie',
  'set-cookie',
  'session',
  'sessionId',
  'session_id',
  'sesId',
  'csrf',
  'xsrf',

  // Verification
  'otp',
  'verificationCode',
  'verification_code',
  'mfaCode',
  'pin',

  // Payment information
  'creditCard',
  'credit_card',
  'cardNumber',
  'card_number',
  'cvv',
  'cvc',
  'iban',
  'accountNumber',
  'bankAccount',
] as const satisfies LoggerOptions['redactKeys'];

export const DEFAULT_OPTIONS = {
  /** Whether the logger plugin is active. */
  enabled: true,
  /** Whether the logger plugin is disabled. */
  disabled: false,
  /** Vite command scope ('serve' scopes execution exclusively to dev/preview). */
  apply: 'serve',
  /** Whether to inject the client-side network interceptor script into index.html. */
  injectClientScript: true,
  /** Whether to disable injecting the client interceptor script into index.html. */
  disableClientScript: false,
  /** URL prefix: only requests starting with this path will be logged (when filter is not provided). */
  prefix: '/api',
  /** Custom filter function. If provided, overrides prefix filtering. */
  filter: undefined,
  /** Custom message callback appended to log lines. */
  customMsg: undefined,
  /** Custom logger instance or preset ('console' | 'silent'). */
  logger: 'console',
  /** Log format preset. */
  format: 'dev',
  /** Log request bodies for POST/PUT/PATCH/DELETE. */
  logBody: true,
  /** Log request headers. */
  logHeaders: false,
  /** Maximum body characters before truncation. */
  maxBodyLength: 1000,
  /** Keys whose values are replaced with [REDACTED] in body and headers. */
  redactKeys: REDACT_KEYS,
  /** Default redaction placeholder. */
  redactValue: DEFAULT_REDACTED_VAL,
  /** File path to append logs into. Undefined means no file logging. */
  logToFile: undefined,
  /** Enable ANSI colors in terminal output. */
  colors: true,
  /** Locale for timestamp formatting. */
  timezone: 'he-IL',
  /** Paths to ignore. */
  ignorePaths: undefined,
  /** Skip asset requests. */
  skipAssets: false,
  /** Catch internal errors silently so they do not crash the dev server. */
  silentOnError: true,
  /** Disable client-side DevTools logging */
  disableClientLogs: false,
} satisfies LoggerOptions;
