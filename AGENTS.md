# AGENTS.md: Repository Guidelines & Rules

This document outlines the architectural patterns, coding standards, and conventions enforced across this repository.

---

## 1. Safe Execution & Parsing
- Never use raw `JSON.stringify()` or `JSON.parse()` directly in runtime logic.
  - Use `safeJsonStringify()` and `safeJsonParse()` from `lib/utils/json.utils.ts`.
  - Provide sensible fallback defaults (`'{}'`, `undefined`, or typed fallbacks).
- Safe Execution Wrapping:
  - Wrap user-provided callbacks (such as `filter`, `customMsg`, `customSanitizer`, and `beforeSend`) with `safeExec()` or `try/catch`.
  - Logging or telemetry failures must never crash the host server or break the browser application.

---

## 2. File Size & Modular Structure
- Keep files small and focused:
  - Aim for files under 150 lines (maximum 200 lines).
  - Split large components into sub-modules (e.g., `lib/client/`, `lib/trace/`, `lib/transports/`, `lib/utils/`).
  - Keep single-responsibility per file: separate types, constants, listeners, state machines, and middleware logic.

---

## 3. Strict Typing & JSDoc Standards
- Every function, interface, type, and exported constant must have JSDoc comments in English.
- Include `@example`, `@param`, `@returns`, and `@default` tags.
- Avoid `any` wherever possible. Use precise generics (`T`, `RequestContext`, `VPRLEvent`).

---

## 4. Constants & State Machines over Magic Strings
- Avoid hardcoded magic strings for states, colors, or options.
- Use `const` objects or union types (e.g., `CircuitBreakerState = { CLOSED: 'CLOSED', OPEN: 'OPEN' } as const`).

---

## 5. Examples & Production Patterns
- Every core feature should have a working example under `example/`:
  - `example/custom-features`: Custom filters, sensitive input types, Vite logger integration.
  - `example/nextjs-ssr`: Next.js 14 App Router, custom server & middleware.
  - `example/express-standalone`: Standalone Connect / Express server logging.
  - `example/nginx-proxy`: Nginx reverse proxy with `$request_id` distributed tracing.
- Keep `README.md` up to date with configuration tables and CLI usage.

---

## 6. Verification & Builds
- Run `npm test` (`vitest`) and `npm run build` (`tsup`) before finishing tasks.
- Confirm all tests pass and compilation succeeds with zero errors across ESM, CJS, and TypeScript declaration files (`.d.ts`, `.d.cts`).
