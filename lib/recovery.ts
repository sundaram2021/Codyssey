import { AsyncLocalStorage } from "node:async_hooks"

// Only send the reason for retrying. No model output or prompt is exposed.
const listeners = new AsyncLocalStorage<(detail: string) => void>()
export function monitorRecovery<T>(listener: (detail: string) => void, work: () => Promise<T>) {
  return listeners.run(listener, work)
}
export function recovering(detail: string) {
  listeners.getStore()?.(detail)
}
