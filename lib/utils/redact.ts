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
  string | boolean | { value?: string; hidden?: never } | { hidden?: boolean; value?: never };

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
  // Hide the property completely
  if (option === false) return { hidden: true, value: '' } as const;

  if (!option) return { hidden: false, value: DEFAULT_REDACTED_VAL } as const;

  // Handle string replacement
  if (typeof option === 'string') return { hidden: false, value: option };

  // Handle object configuration
  if (typeof option === 'object') {
    if (option.hidden === true) {
      return { hidden: option.hidden, value: '' } as const;
    }

    if (option.value || typeof option.value === 'string') {
      return { hidden: false, value: option.value };
    }
  }

  // Use the default replacement value
  return { hidden: false, value: DEFAULT_REDACTED_VAL } as const;
}

/**
 * Recursively redacts sensitive keys in a plain object or array.
 * Safe against circular references.
 *
 * - Matching is case-insensitive.
 * - Arrays are traversed element-by-element.
 * - Nested objects are redacted recursively.
 * - Circular references are replaced with `'[Circular]'`.
 * - Sensitive keys are replaced with custom string or completely omitted when `hidden: true`.
 *
 * @template T - The input object, array, or primitive type.
 * @template R - The expected return type (defaults to `T`).
 * @param {T} obj - The value to redact.
 * @param {LoggerOptions['redactKeys']} keys - List of sensitive keys.
 * @param {RedactOption} [option] - Custom redaction strategy (value or hidden).
 * @param {WeakSet<object>} [seen=new WeakSet()] - Internal tracker for circular structures.
 * @returns {R} Cleansed object/array. Original object is not mutated.
 */
export function redact<T, R = T>(
  obj: T,
  keys?: LoggerOptions['redactKeys'],
  option?: RedactOption,
  seen: WeakSet<object> = new WeakSet(),
): R {
  if (!obj || obj === null || typeof obj !== 'object') {
    return obj as unknown as R;
  }

  if (seen.has(obj as object)) {
    return '[Circular]' as unknown as R;
  }
  seen.add(obj as object);

  if (!keys || !keys.length) return obj as unknown as R;

  const resolved = resolveRedactConfig(option);
  const lowerKeys = new Set(keys.map((key) => key?.toLowerCase()));

  if (Array.isArray(obj)) {
    return obj.map((item) => redact(item, keys, option, seen)) as unknown as R;
  }

  const copy: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(obj)) {
    if (lowerKeys.has(key.toLowerCase())) {
      if (!resolved.hidden) {
        copy[key] = resolved.value;
      }
    } else if (value !== null && typeof value === 'object') {
      copy[key] = redact(value, keys, option, seen);
    } else {
      copy[key] = value;
    }
  }

  return copy as R;
}

/**
 * Redacts occurrences of sensitive keys from raw strings or malformed JSON using regular expressions.
 * Matches quoted strings, numbers, booleans, and null values, and escapes regex special characters in keys.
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
    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (resolved.hidden) {
      const pattern = `"${escaped}"\\s*:\\s*("(?:[^"\\\\]|\\\\.)*"|-?[\\d.eE+-]+|true|false|null),?\\s*`;
      const hiddenRegex = new RegExp(pattern, 'gi');
      return acc.replace(hiddenRegex, '');
    }
    const pattern = `("${escaped}"\\s*:\\s*)("(?:[^"\\\\]|\\\\.)*"|-?[\\d.eE+-]+|true|false|null)`;
    const replaceRegex = new RegExp(pattern, 'gi');
    return acc.replace(replaceRegex, `$1"${resolved.value}"`);
  }, text);
}
