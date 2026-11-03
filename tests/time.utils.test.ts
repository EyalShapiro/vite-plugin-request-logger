import { describe, it, expect } from 'vitest';
import { getTime, isBeforeNow, hasElapsed, getFutureTime } from '../lib/utils/time.utils';

describe('time.utils unit tests', () => {
  describe('getTime', () => {
    it('should parse ISO date string to milliseconds', () => {
      const iso = '2026-01-01T00:00:00.000Z';
      const expected = new Date(iso).getTime();
      expect(getTime(iso)).toBe(expected);
    });

    it('should return number timestamps as is', () => {
      const timestamp = 1770000000000;
      expect(getTime(timestamp)).toBe(timestamp);
    });

    it('should extract milliseconds from Date instance', () => {
      const date = new Date(2026, 5, 15, 12, 0, 0);
      expect(getTime(date)).toBe(date.getTime());
    });

    it('should safely return 0 for null, undefined, or empty string', () => {
      expect(getTime(null)).toBe(0);
      expect(getTime(undefined)).toBe(0);
      expect(getTime('')).toBe(0);
    });

    it('should return 0 for invalid date strings', () => {
      expect(getTime('not-a-valid-date')).toBe(0);
      expect(getTime('completely invalid string')).toBe(0);
    });

    it('should return 0 for negative or non-finite numbers', () => {
      expect(getTime(-100)).toBe(0);
      expect(getTime(NaN)).toBe(0);
      expect(getTime(Infinity)).toBe(0);
    });
  });

  describe('isBeforeNow', () => {
    it('should return true for past timestamps', () => {
      const pastTime = Date.now() - 10000;
      expect(isBeforeNow(pastTime)).toBe(true);
      expect(isBeforeNow(new Date(pastTime))).toBe(true);
    });

    it('should return false for future timestamps', () => {
      const futureTime = Date.now() + 10000;
      expect(isBeforeNow(futureTime)).toBe(false);
      expect(isBeforeNow(new Date(futureTime))).toBe(false);
    });

    it('should return false for invalid or empty inputs', () => {
      expect(isBeforeNow(null)).toBe(false);
      expect(isBeforeNow(undefined)).toBe(false);
      expect(isBeforeNow('not-a-date')).toBe(false);
    });
  });

  describe('hasElapsed', () => {
    it('should return true when target time has passed', () => {
      expect(hasElapsed(Date.now() - 500)).toBe(true);
      expect(hasElapsed(0)).toBe(true);
    });

    it('should return false when target time is in the future', () => {
      expect(hasElapsed(Date.now() + 5000)).toBe(false);
    });
  });

  describe('getFutureTime', () => {
    it('should compute future timestamp based on current time', () => {
      const before = Date.now();
      const future = getFutureTime(5000);
      const after = Date.now();

      expect(future).toBeGreaterThanOrEqual(before + 5000);
      expect(future).toBeLessThanOrEqual(after + 5000);
    });

    it('should compute future timestamp using custom base time', () => {
      const base = 1000000;
      expect(getFutureTime(30000, base)).toBe(1030000);
    });

    it('should clamp negative duration to zero', () => {
      const base = 1000000;
      expect(getFutureTime(-5000, base)).toBe(base);
    });
  });
});
