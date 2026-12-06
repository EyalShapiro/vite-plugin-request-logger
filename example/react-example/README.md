# React Sandbox Example (Vite Request Logger)

[![Open in StackBlitz](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/EyalShapiro/vite-plugin-request-logger/tree/main/example/react-example)

This directory contains a React + TypeScript application demonstrating `vite-plugin-request-logger`.

## Features Demonstrated

1. Native Fetch POST request: Sends a JSON body with sensitive data (`password`) to demonstrate JSON body formatting and automatic redaction of credentials.
2. Axios POST request: Demonstrates logging of requests sent via Axios.

## How to Run

1. Build the parent plugin package first:

   ```bash
   npm run build
   ```

2. From the root directory, run:

   ```bash
   npm run example:npm
   # or example:pnpm or example:yarn depending on your workspace setup
   ```

   This command starts the React app development server.

3. Open `http://localhost:3000` in your browser. Click the buttons to trigger network requests and check your terminal for request logs.
