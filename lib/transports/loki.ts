import type { Transport, LogEntry } from './types';
import { safeJsonStringify } from '../utils/json.utils';
import { getTime } from '../utils/time.utils';

const NODE_ENV = process.env.NODE_ENV || 'development';

/**
 * Configuration options for the Grafana Loki push transport.
 */
export interface LokiPresetOptions {
  /**
   * Base URL of the Grafana Loki instance.
   */
  host: string;

  /**
   * Static labels attached to every log stream pushed to Loki.
   */
  labels?: Record<string, string>;

  /**
   * Number of log entries to buffer before flushing to Loki.
   * @default 20
   */
  batchSize?: number;

  /**
   * Interval in milliseconds for automatic periodic flushes.
   * @default 3000
   */
  flushInterval?: number;
}

/**
 * Creates a Grafana Loki push transport that batches and streams structured logs
 * using Loki's HTTP `/loki/api/v1/push` API.
 *
 * @param {LokiPresetOptions} options - Transport options.
 * @returns {Transport} A Transport object ready for use in `transports: []`.
 */
export function createLokiTransport(options: LokiPresetOptions): Transport {
  const {
    host,
    labels = { app: 'vprl-server', env: NODE_ENV },
    batchSize = 20,
    flushInterval = 3000,
  } = options;

  const buffer: LogEntry[] = [];
  let timer: NodeJS.Timeout | null = null;

  async function flush(): Promise<void> {
    if (buffer.length === 0) return;
    const batch = buffer.splice(0, buffer.length);

    const values: [string, string][] = batch.map((entry) => {
      const timestampMs = getTime(entry.timestamp);
      const nanoTimestamp = String(timestampMs * 1_000_000);
      const line =
        safeJsonStringify(
          {
            level: entry.level,
            message: entry.message,
            traceId: entry.traceId,
            interactionId: entry.interactionId,
            context: entry.context,
          },
          '{}',
        ) ?? '{}';
      return [nanoTimestamp, line];
    });

    const payload = {
      streams: [{ stream: labels, values }],
    };

    try {
      const url = `${host.replace(/\/+$/, '')}/loki/api/v1/push`;
      const body = safeJsonStringify(payload, '{}') ?? '{}';
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
      });

      if (!res.ok) {
        console.warn(`[vprl:loki] Push failed with status ${res.status}`);
      }
    } catch (err) {
      console.warn('[vprl:loki] Network error pushing logs:', err);
    }
  }

  function startTimer(): void {
    if (!timer) {
      timer = setInterval(() => {
        void flush();
      }, flushInterval);
      if (typeof timer.unref === 'function') timer.unref();
    }
  }

  startTimer();

  return {
    name: 'grafana-loki',
    async log(entry: LogEntry): Promise<void> {
      buffer.push(entry);
      if (buffer.length >= batchSize) {
        await flush();
      }
    },
    async close(): Promise<void> {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
      await flush();
    },
  };
}
