type Entry = { start: () => void; cancel: () => void }
export class Overloaded extends Error {}
export class Gate {
  private active = 0
  private waiting = new Set<Entry>()
  constructor(
    readonly limit: number,
    readonly backlog: number,
  ) {}
  get queued() {
    return this.waiting.size
  }
  get running() {
    return this.active
  }
  async run<T>(signal: AbortSignal, task: () => Promise<T>, queued?: (n: number) => void): Promise<T> {
    signal.throwIfAborted()
    if (this.active < this.limit) this.active++
    else {
      if (this.queued >= this.backlog) throw new Overloaded()
      queued?.(this.queued + 1)
      await new Promise<void>((resolve, reject) => {
        const entry: Entry = {
          start: () => {
            signal.removeEventListener("abort", entry.cancel)
            resolve()
          },
          cancel: () => {
            this.waiting.delete(entry)
            reject(signal.reason)
          },
        }
        this.waiting.add(entry)
        signal.addEventListener("abort", entry.cancel, { once: true })
      })
    }
    try {
      signal.throwIfAborted()
      return await task()
    } finally {
      const first = this.waiting.values().next().value
      if (first) {
        this.waiting.delete(first)
        first.start()
      } else this.active--
    }
  }
}
function gates() {
  return { jobs: new Gate(2, 24), ai: new Gate(process.env.CODYSSEY_WORKER === "1" ? 7 : 4, 16), media: new Gate(1, 3) }
}
const host = globalThis as typeof globalThis & { codyssey?: ReturnType<typeof gates> }
export const capacity = (host.codyssey ??= gates())
