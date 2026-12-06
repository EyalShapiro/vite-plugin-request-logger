import type { ResolvedConfig, VPRLEvent } from './types';
import { sanitizeValue } from './sanitizer';
import { runWhenIdle } from './utils';

export interface ListenerHandlers {
  trackEvent: (event: VPRLEvent) => void;
  isPaused: () => boolean;
}

/**
 * Sets up global DOM listeners (click, change, error) and registers handlers
 * that sanitize payloads and dispatch VPRLEvents to the client queue.
 *
 * @returns Cleanup function that removes all registered DOM listeners.
 */
export function setupClientListeners(
  config: ResolvedConfig,
  handlers: ListenerHandlers,
): () => void {
  if (typeof window === 'undefined') return () => {};

  const cleanups: Array<() => void> = [];

  if (config.enableClickTracking) {
    const onClick = (e: Event) =>
      runWhenIdle(() => {
        if (handlers.isPaused()) return;
        const target = e.target as HTMLElement;
        if (!target) return;

        const interactiveEl =
          (target.closest('button, a, input, [role="button"]') as HTMLElement) || target;
        const testId = interactiveEl.getAttribute('data-testid');
        let targetIdentifier = interactiveEl.tagName.toLowerCase();
        if (interactiveEl.id) targetIdentifier += `#${interactiveEl.id}`;
        else if (testId) targetIdentifier += `[data-testid="${testId}"]`;

        handlers.trackEvent({
          id: crypto.randomUUID(),
          timestamp: Date.now(),
          type: 'click',
          target: targetIdentifier,
          payload: {
            text: sanitizeValue(
              interactiveEl,
              interactiveEl.innerText || (interactiveEl as HTMLInputElement).value || '',
              config.maskInputValues,
              config.maskSelectors,
              config.customSanitizer,
              config.sensitiveInputTypes,
            ),
            classes:
              typeof interactiveEl.className === 'string' ? interactiveEl.className : undefined,
          },
        });
      });

    window.addEventListener('click', onClick, true);
    cleanups.push(() => window.removeEventListener('click', onClick, true));
  }

  if (config.enableInputTracking) {
    const onChange = (event: Event) =>
      runWhenIdle(() => {
        if (handlers.isPaused()) return;
        const target = event.target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
        if (!target || !['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName)) return;

        const testId = target.getAttribute('data-testid');
        let targetIdentifier = target.tagName.toLowerCase();
        if (target.name) targetIdentifier += `[name="${target.name}"]`;
        else if (target.id) targetIdentifier += `#${target.id}`;
        else if (testId) targetIdentifier += `[data-testid="${testId}"]`;

        const safeValue = sanitizeValue(
          target,
          target.value,
          config.maskInputValues,
          config.maskSelectors,
          config.customSanitizer,
          config.sensitiveInputTypes,
        );

        handlers.trackEvent({
          id: crypto.randomUUID(),
          timestamp: Date.now(),
          type: 'input',
          target: targetIdentifier,
          payload: { inputType: target.type, value: safeValue },
        });
      });

    window.addEventListener('change', onChange, true);
    cleanups.push(() => window.removeEventListener('change', onChange, true));
  }

  if (config.enableErrorTracking) {
    const onError = (e: ErrorEvent) => {
      runWhenIdle(() => {
        handlers.trackEvent({
          id: crypto.randomUUID(),
          timestamp: Date.now(),
          type: 'error',
          payload: { message: e.message, filename: e.filename, lineno: e.lineno },
        });
      });
    };

    window.addEventListener('error', onError);
    cleanups.push(() => window.removeEventListener('error', onError));
  }

  return () => {
    for (const cleanup of cleanups) {
      cleanup();
    }
  };
}
