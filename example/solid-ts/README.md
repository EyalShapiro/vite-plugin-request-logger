# SolidJS + Vike Example (`solid-ts`)

[![Open in StackBlitz](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/EyalShapiro/vite-plugin-request-logger/tree/main/example/solid-ts)

Example setup combining Vite, SolidJS, Vike (SSR and routing), and `vite-plugin-request-logger`.

## Overview

Demonstrates how `vite-plugin-request-logger` integrates with Vike + SolidJS fullstack applications, capturing request timings, HTTP methods, and JSON payload bodies.

## Getting Started

```bash
cd example/solid-ts
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) (or the Vite-assigned port).

## Vite Configuration (`vite.config.ts`)

```ts
import vike from 'vike/plugin';
import { defineConfig } from 'vite';
import vikeSolid from 'vike-solid/vite';
import { viteRequestLogger } from 'vite-plugin-request-logger';

export default defineConfig({
  plugins: [
    vike(),
    vikeSolid(),
    viteRequestLogger({
      prefix: '/api',
      logBody: true,
    }),
  ],
});
```

---

_Created by Eyal Shapiro_
