import { ServiceUnavailableException } from '@nestjs/common';

export interface PdfRenderGuardOptions {
  maxConcurrent?: number;
  maxQueue?: number;
}

/**
 * Protects Node.js event loop and CPU during PDF generation:
 * 1. Single-Flight Deduplication: simultaneous requests for the same document key share ONE render Promise.
 * 2. Bounded Concurrency Semaphore: limits simultaneous PDFKit renders so heavy traffic cannot stall the API.
 * 3. Fast Backpressure: rejects excess queued requests with 503 instead of exhausting RAM/CPU.
 * 4. Event-Loop Yield: yields via setImmediate before starting a render so healthchecks/JSON APIs stay snappy.
 */
export class PdfRenderGuard {
  private activeCount = 0;
  private readonly waitQueue: Array<() => void> = [];
  private readonly inFlight = new Map<string, Promise<unknown>>();
  private readonly maxConcurrent: number;
  private readonly maxQueue: number;

  constructor(options?: PdfRenderGuardOptions) {
    this.maxConcurrent = Math.max(1, options?.maxConcurrent ?? 4);
    this.maxQueue = Math.max(1, options?.maxQueue ?? 20);
  }

  getStats() {
    return {
      activeCount: this.activeCount,
      queuedCount: this.waitQueue.length,
      inFlightKeys: this.inFlight.size,
      maxConcurrent: this.maxConcurrent,
      maxQueue: this.maxQueue,
    };
  }

  run<T>(dedupeKey: string, task: () => Promise<T>): Promise<T> {
    const existing = this.inFlight.get(dedupeKey);
    if (existing) {
      return existing as Promise<T>;
    }

    const promise = this.executeWithLimit(task).finally(() => {
      this.inFlight.delete(dedupeKey);
    });
    this.inFlight.set(dedupeKey, promise);
    return promise;
  }

  private async executeWithLimit<T>(task: () => Promise<T>): Promise<T> {
    if (this.activeCount >= this.maxConcurrent) {
      if (this.waitQueue.length >= this.maxQueue) {
        throw new ServiceUnavailableException('PDF_RENDER_BUSY_RETRY_LATER');
      }
      await new Promise<void>(resolve => {
        this.waitQueue.push(resolve);
      });
    }

    this.activeCount++;
    try {
      // Yield once to keep normal HTTP/JSON traffic responsive under burst PDF load
      await new Promise<void>(resolve => setImmediate(resolve));
      return await task();
    } finally {
      this.activeCount--;
      const next = this.waitQueue.shift();
      if (next) next();
    }
  }
}

const DEFAULT_PDF_MAX_CONCURRENT = Math.max(1, Number(process.env.PDF_MAX_CONCURRENT ?? 2) || 2);
const DEFAULT_PDF_MAX_QUEUE = Math.max(1, Number(process.env.PDF_MAX_QUEUE ?? 15) || 15);

export const sharedPdfRenderGuard = new PdfRenderGuard({
  maxConcurrent: DEFAULT_PDF_MAX_CONCURRENT,
  maxQueue: DEFAULT_PDF_MAX_QUEUE,
});
