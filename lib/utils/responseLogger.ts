import type { IncomingMessage, ServerResponse } from 'http';
import type { LoggerOptions } from '../types';
import type { ReturnLogger } from './resolveLogger';
import { formatMessage } from '../formatMessage';
import { safeExec } from './safe-exec';
import { safeJsonStringify } from './json.utils';
import { redact } from './redact';
import { writeLogToFile } from './file.utils';
import { extractRequestBody, formatRequestBody, type RequestWithBody } from './body.utils';

export interface InterceptResponseOptions {
  options: LoggerOptions;
  logger: ReturnLogger;
  req: IncomingMessage;
  res: ServerResponse;
  url: string;
  method: string;
  startTime: number;
  getRawBody: () => string;
}

const PATCHED_END = Symbol('vprlPatchedEnd');

/**
 * Monkey-patches `res.end` to capture response status, calculate duration,
 * assemble formatted log message (with headers and body), and dispatch to logger/transports.
 */
export function interceptResponseEnd({
  options,
  logger,
  req,
  res,
  url,
  method,
  startTime,
  getRawBody,
}: InterceptResponseOptions) {
  if ((res.end as unknown as Record<symbol, boolean>)[PATCHED_END]) {
    return;
  }

  const originalEnd = res.end;
  let completed = false;

  function handlerError(contextMessage: string) {
    return (error: unknown) => {
      if (!options?.silentOnError) {
        logger.error(`[vite-plugin-request-logger] ${contextMessage}`, error);
      }
    };
  }

  const onClose = () => {
    if (!completed) {
      completed = true;
      res.end = originalEnd;
    }
  };
  if (typeof res.once === 'function') {
    res.once('close', onClose);
  }

  const interceptedEnd = function interceptedEnd(this: ServerResponse, ...args: unknown[]) {
    if (!completed) {
      completed = true;
      if (typeof res.off === 'function') {
        res.off('close', onClose);
      }
    }

    const logTask = () => {
      const duration = (performance.now() - startTime).toFixed(2);
      const status = res.statusCode;

      let logMessage = formatMessage({
        format: options.format,
        method,
        url,
        status,
        responseTimeMs: duration,
        colors: options.colors,
        timezone: options.timezone,
      });

      // Append custom message suffix if customMsg callback is provided
      if (options.customMsg) {
        safeExec(
          () => {
            const custom = options.customMsg?.(req, res, parseFloat(duration));
            if (custom && typeof custom === 'string') {
              const trimmedCustom = custom.trim();
              if (!trimmedCustom) return;
              logMessage += ` ${trimmedCustom}`;
            }
          },
          undefined,
          handlerError('customMsg callback threw an error:'),
        );
      }

      // Append redacted headers if enabled
      if (options.logHeaders) {
        const headers = redact(req.headers, options.redactKeys, options.redactValue);
        logMessage += `\n  Headers: ${safeJsonStringify(headers, '{}')}`;
      }

      // Append redacted and formatted body if enabled
      if (options.logBody) {
        const candidate = extractRequestBody(req as RequestWithBody, getRawBody());
        const formattedBody = formatRequestBody(candidate, options);
        if (formattedBody) {
          logMessage += `\n  Body: ${formattedBody}`;
        }
      }

      // Print the final log message using resolved logger
      logger.info(logMessage);

      // Optionally persist to a log file (async, non-blocking)
      if (options.logToFile) {
        void writeLogToFile(options.logToFile, logMessage, logger.error);
      }
    };

    safeExec(logTask, undefined, handlerError('Logging failed:'));

    // Invoke the original res.end to complete the HTTP response
    return originalEnd.apply(this, args as never);
  };
  (interceptedEnd as unknown as Record<symbol, boolean>)[PATCHED_END] = true;
  res.end = interceptedEnd as typeof res.end;
}
