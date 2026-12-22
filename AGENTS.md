# Repository Instructions

## Type Ownership

- Export the actual API objects from `electron/preload/mod` and derive `Window` types from them in `src/vite-env.d.ts` using `typeof import(...)`.
- Keep request, response, and event types alongside the corresponding preload module; reuse them across processes with `import type`.
- Explicitly type IPC return values in preload methods because `ipcRenderer.invoke` returns `Promise<any>`.
- Derive API and session types from their implementations instead of maintaining duplicate method interfaces.
- Keep `src/types` only for types used exclusively inside the renderer application.

## Logging

Use the project's `electron-log` wrappers; do not import `electron-log` directly or use `console.*` for application logs.

- Every feature must log: when adding or changing a feature, log its entry actions, key state changes, success/failure results and errors through the module's scoped logger (`log.info` for actions/state changes, `log.warn` for recoverable failures, `log.error` for exceptions). Do not ship a feature without logs.

- Renderer (`src/**`): `import {createLogger} from '<relative>/utils/logger'`, then `const log = createLogger('scope')` and `log.info(...)` / `log.warn(...)` / `log.error(...)` / `log.debug(...)`. Use the default `logger` export only for messages without a module scope.
- Main process (`electron/main/**`): `import {createLogger} from '../utils/logger'` and use it the same way. `getLogDirectory()` and `getLogFilePath()` return the log file locations.
- Use a short kebab-case scope matching the module name (e.g. `mqtt`, `home-page`).
- Logs are written under `userData/logs/YYYY-MM-DD.log`. The file transport level is `info`, so `debug` output only appears on the dev console (or when `ELECTRON_LOG_CONSOLE=1`).

## Main ↔ Renderer IPC

Each main-process capability is a pair of modules following the `tcp` / `serial` pattern: `electron/main/mod/<name>.ts` and `electron/preload/mod/<name>.ts`.

1. **Types in preload**: define request/response/event types in `electron/preload/mod/<name>.ts` and export them; main modules import them with `import type` from `../../preload/mod/<name>`.
2. **Preload API**: build a `<name>Api` object using `ipcRenderer.invoke('mod:action', payload)` for requests (declare the explicit `Promise<T>` return type) and expose it with `contextBridge.exposeInMainWorld('<name>', <name>Api)` inside `register<Name>Renderer()`. Call that function from `electron/preload/index.ts`, and add `<name>: typeof import('../electron/preload/mod/<name>').<name>Api` to `Window` in `src/vite-env.d.ts`.
3. **Main handlers**: store module state (`win`, a registration flag, maps of sessions/clients) at module scope. Expose `register<Name>(mainWindow?: BrowserWindow)` that sets `win` and registers `ipcMain.handle('mod:action', ...)`, then call it in `electron/main/index.ts` during window creation. Keep registration idempotent.
4. **Events to renderer**: push with `win.webContents.send('mod:event', payload)` after checking `win && !win.isDestroyed()`. In preload, expose `onXxx(cb)` that subscribes with `ipcRenderer.on` and returns an unsubscribe function `() => ipcRenderer.off(...)`; renderer components collect these disposers and call them in `onUnmounted`.
5. **Session-based APIs** (like `tcp` and `serial`): include a numeric `sessionId` in request and event payloads. Preload keeps a per-session wrapper from `getSessionById(sessionId)` and filters incoming events by `sessionId` before calling the callback.
6. **Boundaries**: renderer code only uses `window.<name>`; never expose `ipcRenderer` or Node APIs directly. Validate/normalize payloads in the main handler rather than trusting renderer input.
