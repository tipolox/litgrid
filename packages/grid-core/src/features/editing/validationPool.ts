type Start<T> = (target: T, index: number, signal: AbortSignal) => unknown
type Complete<T> = (target: T, index: number, result: unknown, failed: boolean) => void
type Job = { target?: unknown; index: number; start?: Start<unknown>; complete?: Complete<unknown>; abort?: AbortController }

const liveLimit = 8
const queuedLimit = 20_000

/** One pool per grid. Retired jobs keep their live slot until the callback settles. */
export function createGridValidationPool() {
  const queued = new Set<Job>()
  let live = 0
  let scheduled = false

  function schedule() {
    if (scheduled || live >= liveLimit || queued.size === 0) return
    scheduled = true
    queueMicrotask(drain)
  }

  function settle(job: Job, result: unknown, failed: boolean) {
    live--
    const complete = job.complete
    const target = job.target
    job.complete = undefined
    job.target = undefined
    job.abort = undefined
    try { complete?.(target, job.index, result, failed) }
    catch { /* A retired consumer or notification cannot stall the pool. */ }
    finally { schedule() }
  }

  function drain() {
    scheduled = false
    while (live < liveLimit && queued.size) {
      const job = queued.values().next().value!
      queued.delete(job)
      const start = job.start!
      job.start = undefined
      const abort = job.abort = new AbortController()
      live++
      try {
        void Promise.resolve(start(job.target, job.index, abort.signal)).then(
          value => settle(job, value, false),
          error => settle(job, error, true)
        )
      } catch (error) { settle(job, error, true) }
    }
  }

  return {
    enqueue<T>(target: T, index: number, start: Start<T>, complete: Complete<T>): Job | undefined {
      if (queued.size >= queuedLimit) return undefined
      const job: Job = { target, index, start: start as Start<unknown>, complete: complete as Complete<unknown> }
      queued.add(job)
      schedule()
      return job
    },
    cancel(job: Job) {
      queued.delete(job)
      job.target = undefined
      job.start = undefined
      job.complete = undefined
      const abort = job.abort
      job.abort = undefined
      abort?.abort()
    },
    counts: () => ({ live, queued: queued.size })
  }
}

export type GridValidationPool = ReturnType<typeof createGridValidationPool>
