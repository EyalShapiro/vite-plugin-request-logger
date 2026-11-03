import type { LoggerOptions } from '../types';

/**
 * Default fallback placeholder value for redacted keys.
 */
export const DEFAULT_REDACTED_VAL = '[REDACTED]';

/**
 * Custom redaction option or replacement strategy.
 *
 * - `string`: custom replacement string (e.g. `'***'`).
 * - `boolean`: `false` completely removes the key; `true` uses default placeholder.
 * - `{ value?: string; hidden?: never }`: explicit mask replacement value.
 * - `{ hidden?: boolean; value?: never }`: when `hidden: true`, completely omits the key.
 */
export type RedactOption =
  | string
  | boolean
  | { value?: string; hidden?: never }
  | { hidden?: boolean; value?: never };

/**
 * Normalized redaction instructions.
 */
export interface ResolvedRedactConfig {
  /** Whether the sensitive property should be completely omitted from the output. */
  hidden: boolean;
  /** Replacement text used when `hidden` is `false`. */
  value: string;
}

/**
 * Resolves any supported `RedactOption` format into normalized instructions.
 *
 * @param {RedactOption} [option] - User-supplied redaction option.
 * @returns {ResolvedRedactConfig} Normalized config object.
 */
export function resolveRedactConfig(option?: RedactOption): ResolvedRedactConfig {
  if (
    option === false ||
    (typeof option === 'object' && option !== null && option.hidden === true)
  ) {
    return { hidden: true, value: '' };
  }

  if (typeof option === 'string') {
    return { hidden: false, value: option };
  }

  if (typeof option === 'object' && option !== null && typeof option.value === 'string') {
    return { hidden: false, value: option.value };
  }

  return { hidden: false, value: DEFAULT_REDACTED_VAL };
}

/**
 * Recursively redacts sensitive keys in a plain object or array.
 *
 * - Matching is case-insensitive.
 * - Arrays are traversed element-by-element.
 * - Nested objects are redacted recursively.
 * - Sensitive keys are replaced with custom string or completely omitted when `hidden: true`.
 *
 * @template T - The input object, array, or primitive type.
 * @template R - The expected return type (defaults to `T`).
 * @param {T} obj - The value to redact.
 * @param {LoggerOptions['redactKeys']} keys - List of sensitive keys.
 * @param {RedactOption} [option] - Custom redaction strategy (value or hidden).
 * @returns {R} Cleansed object/array. Original object is not mutated.
 */
export function redact<T, R = T>(
  obj: T,
  keys?: LoggerOptions['redactKeys'],
  option?: RedactOption,
): R {
  if (!obj || obj === null || typeof obj !== 'object') {
    return obj as unknown as R;
  }

  if (!keys || !keys.length) return obj as unknown as R;

  const resolved = resolveRedactConfig(option);
  const lowerKeys = new Set(keys.map((key) => key?.toLowerCase()));

  if (Array.isArray(obj)) {
    return obj.map((item) => redact(item, keys, option)) as R;
  }

  const copy: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(obj)) {
    if (lowerKeys.has(key.toLowerCase())) {
      if (!resolved.hidden) {
        copy[key] = resolved.value;
      }
    } else if (value !== null && typeof value === 'object') {
      copy[key] = redact(value, keys, option);
    } else {
      copy[key] = value;
    }
  }

  return copy as R;
}

/**
 * Redacts occurrences of sensitive keys from raw strings or malformed JSON using regular expressions.
 *
 * @param {string} text - The input raw text or malformed JSON string.
 * @param {LoggerOptions['redactKeys']} keys - List of sensitive keys to redact.
 * @param {RedactOption} [option] - Custom redaction strategy (value or hidden).
 * @returns {string} The cleansed text with matching patterns redacted.
 */
export function redactWithRegex(
  text: string,
  keys?: LoggerOptions['redactKeys'],
  option?: RedactOption,
): string {
  if (!text || !keys?.length) return text;

  const resolved = resolveRedactConfig(option);

  return keys.reduce((acc, key) => {
    if (!key) return acc;
    if (resolved.hidden) {
      const hiddenRegex = new RegExp(`"${key}"\\s*:\\s*"[^"]*",?\\s*`, 'gi');
      return acc.replace(hiddenRegex, '');
    }
    const regex = new RegExp(`("${key}"\\s*:\\s*")[^"]*(")`, 'gi');
    return acc.replace(regex, `$1${resolved.value}$2`);
  }, text);
}
