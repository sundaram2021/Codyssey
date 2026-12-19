import { setTimeout as delay } from "node:timers/promises"

// All calls using this worker's key share backpressure. After an upstream
// limit, stagger the next starts so they don't all retry at the same instant.
export class Cooldown {
  private next = 0
  private staggerUntil = 0

  limit(retryAfter: number, attempt: number, now = Date.now()) {
    const wait = Math.max(retryAfter, Math.min(60000, 6000 * 2 ** attempt))
    this.next = Math.max(this.next, now + wait)
    this.staggerUntil = this.next + 60000
    return wait
  }
  take(now: number) {
    if (this.next > now) return this.next - now
    if (now < this.staggerUntil) this.next = now + 1500
    return 0
  }
  async enter(signal: AbortSignal) {
    for (;;) {
      signal.throwIfAborted()
      const wait = this.take(Date.now())
      if (!wait) return
      await delay(wait, undefined, { signal })
    }
  }
}
export const provider = new Cooldown()
