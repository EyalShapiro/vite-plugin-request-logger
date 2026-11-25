import { AsyncLocalStorage } from 'async_hooks';
import type { RequestContext } from './types';

/**
 * Node.js `AsyncLocalStorage` instance that holds the {@link RequestContext}
 * for the current request. This allows any code in the async call chain
 * to access trace/interaction IDs without explicitly passing them through
 * function parameters.
 */
export const requestStore = new AsyncLocalStorage<RequestContext>();

/**
 * Returns the Trace ID for the current request, or `undefined` if called
 * outside of a request context.
 *
 * @returns {string | undefined} The current trace ID, or undefined.
 */
export function getCurrentTraceId(): string | undefined {
  const context = requestStore.getStore();
  return context?.traceId;
}

/**
 * Returns the Interaction ID sent by the browser's VPRL client for the
 * current request, or `undefined` if not present.
 *
 * @returns {string | undefined} The current interaction ID, or undefined.
 */
export function getCurrentInteractionId(): string | undefined {
  const context = requestStore.getStore();
  return context?.interactionId;
}

/**
 * Returns the full {@link RequestContext} for the current request,
 * or `undefined` if called outside of a request context.
 *
 * @returns {RequestContext | undefined} The current request context, or undefined.
 */
export function getCurrentContext(): RequestContext | undefined {
  const context = requestStore.getStore();
  return context;
}
