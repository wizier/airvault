// A Resource keeps its last good value across refreshes so the UI never flickers
// to empty; it fetches once per idle→active transition and SSE keeps it fresh.

import { errMsg, isOffline } from './api/client';
import type { ErrorTextKey } from './error-text';

export class Resource<T> {
  data = $state.raw<T | null>(null);
  loading = $state(false);
  error = $state<unknown | null>(null);

  #fetcher: (signal?: AbortSignal) => Promise<T>;
  #subscribers = 0;
  #inflight: AbortController | null = null;
  #work: Promise<void> | null = null;
  #requested = 0;
  #settled = 0;

  constructor(fetcher: (signal?: AbortSignal) => Promise<T>) {
    this.#fetcher = fetcher;
  }

  get ready(): boolean {
    return this.data !== null;
  }

  get offline(): boolean {
    return isOffline(this.error);
  }

  /** Message for a failed first load; null while offline, which the nav says. */
  loadError(fallback: ErrorTextKey): string | null {
    return !this.ready && this.error !== null && !this.offline ? errMsg(this.error, fallback) : null;
  }

  /** The SSE client skips refreshes of inactive resources; a mount refetches
   *  anyway. */
  get active(): boolean {
    return this.#subscribers > 0;
  }

  /** Concurrent HTTP/SSE refreshes share one request; if state changes during
   * that request, exactly one follow-up fetch closes the race instead of
   * cancel/restart thrashing. */
  async refresh(): Promise<void> {
    this.#requested += 1;
    return this.#drain();
  }

  #drain(): Promise<void> {
    if (this.#work !== null) return this.#work;
    this.#work = this.#run().finally(() => {
      this.#work = null;
      if (this.#settled < this.#requested && this.#subscribers > 0) void this.#drain();
    });
    return this.#work;
  }

  async #run(): Promise<void> {
    while (this.#settled < this.#requested) {
      const target = this.#requested;
      const ctrl = new AbortController();
      this.#inflight = ctrl;
      this.loading = true;
      this.error = null;
      try {
        const next = await this.#fetcher(ctrl.signal);
        if (!ctrl.signal.aborted) this.data = next;
      } catch (err) {
        if (!ctrl.signal.aborted) this.error = err;
        // Deliberately keep this.data (last good value) on failure.
      } finally {
        this.#settled = target;
        if (this.#inflight === ctrl) this.#inflight = null;
      }
      if (ctrl.signal.aborted && this.#subscribers === 0) break;
    }
    this.loading = false;
  }

  /** Refreshes only while mounted; the next mount fetches anyway. */
  invalidate(): void {
    if (this.active) void this.refresh();
  }

  /** For an already-confirmed projection; the SSE invalidation remains the
   *  canonical refresh. No-op until the first successful load. */
  mutate(updater: (current: T) => T): void {
    if (this.data === null) return;
    this.data = updater(this.data);
  }

  /** Returns a stop function for an $effect. */
  start(): () => void {
    const wasIdle = this.#subscribers === 0;
    this.#subscribers += 1;
    if (wasIdle) void this.refresh();

    let stopped = false;
    return () => {
      if (stopped) return;
      stopped = true;
      this.#subscribers = Math.max(0, this.#subscribers - 1);
      if (this.#subscribers === 0) this.#inflight?.abort();
    };
  }
}

export class KeyedResources<T> {
  #entries = new Map<string, Resource<T>>();
  #fetcher: (key: string, signal?: AbortSignal) => Promise<T>;

  constructor(fetcher: (key: string, signal?: AbortSignal) => Promise<T>) {
    this.#fetcher = fetcher;
  }

  for(key: string): Resource<T> {
    let resource = this.#entries.get(key);
    if (!resource) {
      resource = new Resource((signal) => this.#fetcher(key, signal));
      this.#entries.set(key, resource);
    }
    return resource;
  }

  invalidate(key: string): void {
    this.#entries.get(key)?.invalidate();
  }

  invalidateActive(): void {
    for (const resource of this.#entries.values()) resource.invalidate();
  }
}
