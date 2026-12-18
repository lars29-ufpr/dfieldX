// js/compute-pool.js — Pool dinâmico de Web Workers com generationId e fallback seguro (dfieldX v2.0)

export class ComputeWorkerPool {
  constructor({ workerUrl = './js/dfield-worker.js', maxWorkers = null } = {}) {
    this.workerUrl = workerUrl;
    const hw = typeof navigator !== 'undefined' && navigator.hardwareConcurrency
      ? navigator.hardwareConcurrency
      : 4;
    this.poolSize = Math.max(1, Math.min(8, maxWorkers || Math.max(2, hw - 1)));
    this.workers = [];
    this.nextWorkerIdx = 0;
    this.nextJobId = 1;
    this.generationId = 1;
    this.pending = new Map();
    this.supported = typeof Worker !== 'undefined';

    if (this.supported) {
      this._initWorkers();
    }
  }

  _initWorkers() {
    for (let i = 0; i < this.poolSize; i += 1) {
      try {
        const w = new Worker(this.workerUrl, { type: 'module' });
        w.addEventListener('message', (ev) => this._handleMessage(ev.data));
        w.addEventListener('error', (ev) => this._handleWorkerError(ev));
        this.workers.push(w);
      } catch {
        this.supported = false;
        this.workers = [];
        break;
      }
    }
  }

  _handleMessage(data) {
    if (!data || typeof data.jobId !== 'number') return;
    const entry = this.pending.get(data.jobId);
    if (!entry) return;
    this.pending.delete(data.jobId);

    if (data.generationId < this.generationId) {
      entry.resolve({ stale: true });
      return;
    }

    if (data.type === 'error') {
      entry.reject(new Error(data.error || 'WORKER_ERROR'));
      return;
    }

    entry.resolve({ stale: false, data });
  }

  _handleWorkerError(ev) {
    const errMsg = ev && ev.message ? ev.message : 'WORKER_RUNTIME_ERROR';
    for (const [jobId, entry] of this.pending.entries()) {
      this.pending.delete(jobId);
      entry.reject(new Error(errMsg));
    }
  }

  bumpGeneration() {
    this.generationId += 1;
    for (const w of this.workers) {
      try {
        w.postMessage({ type: 'cancel', generationId: this.generationId });
      } catch {
        // Ignora worker encerrado
      }
    }
    return this.generationId;
  }

  runJob(type, payload, { generationId = null } = {}) {
    const gen = generationId ?? this.generationId;
    const jobId = this.nextJobId;
    this.nextJobId += 1;

    if (!this.supported || this.workers.length === 0) {
      return Promise.reject(new Error('WORKERS_UNAVAILABLE'));
    }

    return new Promise((resolve, reject) => {
      this.pending.set(jobId, { resolve, reject, generationId: gen });
      const worker = this.workers[this.nextWorkerIdx % this.workers.length];
      this.nextWorkerIdx += 1;

      try {
        worker.postMessage({
          type,
          generationId: gen,
          jobId,
          payload,
        });
      } catch (err) {
        this.pending.delete(jobId);
        reject(err);
      }
    });
  }

  destroy() {
    for (const w of this.workers) {
      try {
        w.terminate();
      } catch {
        // Ignora erro ao encerrar
      }
    }
    this.workers = [];
    this.pending.clear();
  }
}
