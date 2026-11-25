/**
 * Utility functions for date, timestamp, and duration computations.
 */

/**
 * Valid input representations for timestamps and dates.
 */
export type InputTimeType = string | number | Date | null | undefined;

/**
 * Safely converts a timestamp value (string, number, Date, null, undefined) into
 * a millisecond Unix timestamp number.
 *
 * Returns `0` if the timestamp is missing, null, or invalid.
 *
 * @param {InputTimeType} [timestamp] - The input date or timestamp representation.
 * @returns {number} The timestamp in milliseconds, or `0` if invalid.
 *
 * @example
 * getTime('2026-01-01T00:00:00Z'); // => 1767225600000
 * getTime(1700000000000);           // => 1700000000000
 * getTime(null);                    // => 0
 * getTime('invalid');               // => 0
 */
export function getTime(timestamp?: InputTimeType): number {
  if (!timestamp) return 0;

  if (typeof timestamp === 'number') {
    if (!Number.isFinite(timestamp) || timestamp < 0) return 0;
    return timestamp;
  }

  const parsed = new Date(timestamp).getTime();
  if (Number.isNaN(parsed)) return 0;
  return parsed;
}

/**
 * Checks whether a given timestamp has already elapsed (i.e. is before `Date.now()`).
 *
 * Returns `true` if the timestamp is a valid positive time and is strictly less than current time.
 * Returns `false` for invalid, zero, or future timestamps.
 *
 * @param {InputTimeType} [timestamp] - The target timestamp to check.
 * @returns {boolean} `true` if the timestamp is in the past, `false` otherwise.
 *
 * @example
 * isBeforeNow(Date.now() - 5000); // => true
 * isBeforeNow(Date.now() + 5000); // => false
 * isBeforeNow(null);              // => false
 */
export function isBeforeNow(timestamp?: InputTimeType): boolean {
  const time = getTime(timestamp);
  return time > 0 && time < Date.now();
}

/**
 * Checks whether a future target time has elapsed (equivalent to `Date.now() > targetTime`).
 *
 * If targetTime is 0 or uninitialized, returns `true` (ready / elapsed).
 *
 * @param {InputTimeType} targetTime - The target timestamp representation.
 * @returns {boolean} `true` if current time has passed targetTime, `false` otherwise.
 *
 * @example
 * hasElapsed(Date.now() - 1000); // => true
 * hasElapsed(Date.now() + 1000); // => false
 * hasElapsed(0);                 // => true
 */
export function hasElapsed(targetTime: InputTimeType): boolean {
  return Date.now() > getTime(targetTime);
}

/**
 * Calculates a future Unix timestamp by adding a duration (e.g. cooldown period)
 * in milliseconds to the current time or a specified base time.
 *
 * @param {InputTimeType} durationMs - The duration in milliseconds to add.
 * @param {InputTimeType} [baseTime=Date.now()] - Optional base time (defaults to current time).
 * @returns {number} The future timestamp in milliseconds.
 *
 * @example
 * const retryAt = getFutureTime(30000); // Date.now() + 30_000
 */
export function getFutureTime(
  durationMs: InputTimeType,
  baseTime: InputTimeType = Date.now(),
): number {
  return getTime(baseTime) + Math.max(0, getTime(durationMs));
}
