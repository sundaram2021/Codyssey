import { isIP } from "node:net"
import { createHmac, randomBytes } from "node:crypto"

// Enable only behind an ingress that replaces this header and blocks direct access.
export class Quota {
  private readonly key = randomBytes(32)
  private readonly records = new Map<string, number[]>()
  constructor(
    private readonly limit = 6,
    private readonly interval = 3600000,
    private readonly max = 10000,
  ) {}
  take(ip: string, now = Date.now()) {
    if (!isIP(ip)) return false
    const id = createHmac("sha256", this.key).update(ip).digest("hex")
    const times = (this.records.get(id) ?? []).filter((t) => t > now - this.interval)
    if (times.length >= this.limit) return false
    if (!this.records.has(id) && this.records.size >= this.max) {
      for (const [k, v] of this.records) if (v[v.length - 1] <= now - this.interval) this.records.delete(k)
      if (this.records.size >= this.max) return false
    }
    this.records.set(id, [...times, now])
    return true
  }
}
export const quota = new Quota()
