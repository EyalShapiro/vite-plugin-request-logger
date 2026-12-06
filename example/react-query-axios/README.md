# React Query + Axios Example

[![Open in StackBlitz](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/EyalShapiro/vite-plugin-request-logger/tree/main/example/react-query-axios)

`vite-plugin-request-logger` integration with React 19, `@tanstack/react-query`, Axios, React Router, and Tailwind CSS v4.

## Overview

This example demonstrates how `vite-plugin-request-logger` captures and formats HTTP requests sent using:

- Axios custom instance (`axiosInstance = axios.create(...)`)
- TanStack React Query v5 (`useQuery`, `useMutation`, `QueryClient`)
- React Router (`createBrowserRouter` with data routers, split pages, and an error boundary)
- Tailwind CSS v4 with dark mode support
- In-memory `Map` backend (`server/mock-server.ts`)
- Vite dev server middleware (logs status, duration, and body payload in the terminal)

## Features Showcased

- Todos Page: Demonstrates `useQuery`, `useMutation`, and optimistic updates (toggle completion, add todo, clear completed).
- Dogs Page & Breed Details: Split routing (`/dogs` and `/dogs/:breed`) using `useGetDocs` and `useGetDogImage` via Axios.
- Cute Chat Page: Simulated dog bot chat application with optimistic updates and simulated latency.
- Unified Error Handling: `ErrorPage` using `isRouteErrorResponse` and `axios.isAxiosError` for 404 and runtime error states.
- Tailwind Dark Mode: Theme switching via Tailwind CSS.

## Getting Started

Run from root directory:

```bash
npm run example:react-query
```

Or inside `example/react-query-axios`:

```bash
npm install
npm run dev
```

Open [http://localhost:5180](http://localhost:5180) in your browser.

## Vite Configuration (`vite.config.ts`)

```ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteRequestLogger } from 'vite-plugin-request-logger';
import { mockApiPlugin } from './server/mock-server';

export default defineConfig({
  plugins: [
    react(),
    mockApiPlugin(),
    viteRequestLogger({
      prefix: '/api',
      logBody: true,
      logHeaders: true,
      redactKeys: ['token', 'password'],
      disableClientLogs: true,
    }),
  ],
});
```

---

_Created by Eyal Shapiro_
