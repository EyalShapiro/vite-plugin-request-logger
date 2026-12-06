# Custom Features Example (vite-plugin-request-logger)

[![Open in StackBlitz](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/EyalShapiro/vite-plugin-request-logger/tree/main/example/custom-features)

Demonstrates custom `filter` functions, `customMsg` status annotations, external `logger` instances, and `@vprl/client` browser telemetry with configurable sensitive input types.

## Features Shown

- Custom sensitive types (`@vprl/client`): Redacts custom input types (such as `ssn`, `pin`, `credit-card`) alongside default types (`password`, `email`, `tel`, `card`).
- Custom filter: Dynamically skip or include requests based on headers, method, or path parameters.
- Custom message: Append custom status messages or user context to log lines.
- Custom logger output: Send formatted logs to external log management services.

---

_Created by Eyal Shapiro_
