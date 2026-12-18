// js/dfield-worker.js — Worker ES Module para cálculos paralelos do dfieldX v2.0

import { compileODEFunction } from './math-expr.js';
import { integrateTrajectoryDP54 } from './dp54-solver.js';
import {
  computeDirectionField,
  computeIsoclineSegments,
  findEquilibria1D,
} from './analysis-1d.js';

let cancelledGeneration = 0;

self.addEventListener('message', (event) => {
  const msg = event.data || {};
  const { type, generationId = 0, jobId = 0, payload = {} } = msg;

  if (type === 'cancel') {
    if (generationId >= cancelledGeneration) {
      cancelledGeneration = generationId;
    }
    return;
  }

  if (generationId < cancelledGeneration) {
    return;
  }

  const shouldCancel = () => generationId < cancelledGeneration;
  const startedAt = performance.now();

  try {
    const evalFn = compileODEFunction(payload.expression, {
      independentVar: payload.independentVar || 't',
      dependentVar: payload.dependentVar || 'x',
      parameters: payload.parameters || {},
    });

    if (type === 'directionField') {
      const res = computeDirectionField(evalFn, {
        ...payload.bounds,
        cols: payload.cols,
        rows: payload.rows,
        segmentScale: payload.segmentScale,
        shouldCancel,
      });

      if (shouldCancel() || res.cancelled) return;

      const elapsedMs = performance.now() - startedAt;
      const buf = res.segments.buffer;
      self.postMessage(
        {
          type: 'directionFieldResult',
          generationId,
          jobId,
          segments: res.segments,
          count: res.count,
          elapsedMs,
        },
        [buf]
      );
      return;
    }

    if (type === 'isocline') {
      const res = computeIsoclineSegments(evalFn, payload.cSlope, {
        ...payload.bounds,
        gridT: payload.gridT,
        gridX: payload.gridX,
        shouldCancel,
      });

      if (shouldCancel() || res.cancelled) return;

      const elapsedMs = performance.now() - startedAt;
      const buf = res.coords.buffer;
      self.postMessage(
        {
          type: 'isoclineResult',
          generationId,
          jobId,
          coords: res.coords,
          elapsedMs,
        },
        [buf]
      );
      return;
    }

    if (type === 'trajectory') {
      const bounds = payload.bounds || {};
      const tMin = Number.isFinite(bounds.tMin) ? Math.min(bounds.tMin, payload.t0) : payload.t0;
      const tMax = Number.isFinite(bounds.tMax) ? Math.max(bounds.tMax, payload.t0) : payload.t0;
      const xBounds =
        Number.isFinite(bounds.xMin) && Number.isFinite(bounds.xMax)
          ? { min: bounds.xMin, max: bounds.xMax }
          : null;

      const fwd = integrateTrajectoryDP54(evalFn, payload.t0, payload.x0, tMax, {
        ...payload.solverOpts,
        xBounds,
        shouldCancel,
      });

      if (shouldCancel() || fwd.metrics.cancelled) return;

      const bwd = integrateTrajectoryDP54(evalFn, payload.t0, payload.x0, tMin, {
        ...payload.solverOpts,
        xBounds,
        shouldCancel,
      });

      if (shouldCancel() || bwd.metrics.cancelled) return;

      const elapsedMs = performance.now() - startedAt;
      const combinedMetrics = {
        stepsAccepted: fwd.metrics.stepsAccepted + bwd.metrics.stepsAccepted,
        stepsRejected: fwd.metrics.stepsRejected + bwd.metrics.stepsRejected,
        stepsAtMinH: fwd.metrics.stepsAtMinH + bwd.metrics.stepsAtMinH,
        totalAttempts: fwd.metrics.totalAttempts + bwd.metrics.totalAttempts,
        maxStepsReached: fwd.metrics.maxStepsReached || bwd.metrics.maxStepsReached,
        nonFiniteHit: fwd.metrics.nonFiniteHit || bwd.metrics.nonFiniteHit,
        blowUpHit: fwd.metrics.blowUpHit || bwd.metrics.blowUpHit,
        heavyLoad: fwd.metrics.heavyLoad || bwd.metrics.heavyLoad || elapsedMs > 350,
        forwardReason: fwd.metrics.reason,
        backwardReason: bwd.metrics.reason,
        reason: fwd.metrics.heavyLoad || bwd.metrics.heavyLoad ? 'HEAVY_LOAD' : fwd.metrics.reason,
        elapsedMs,
      };

      const fwdBuf = fwd.coords.buffer;
      const bwdBuf = bwd.coords.buffer;

      self.postMessage(
        {
          type: 'trajectoryResult',
          generationId,
          jobId,
          forwardCoords: fwd.coords,
          forwardCount: fwd.pointCount,
          backwardCoords: bwd.coords,
          backwardCount: bwd.pointCount,
          metrics: combinedMetrics,
        },
        [fwdBuf, bwdBuf]
      );
      return;
    }

    if (type === 'equilibria') {
      const roots = findEquilibria1D(evalFn, {
        tRef: payload.tRef ?? 0.0,
        tMin: payload.bounds.tMin,
        tMax: payload.bounds.tMax,
        xMin: payload.bounds.xMin,
        xMax: payload.bounds.xMax,
        samples: payload.samples ?? 400,
      });

      if (shouldCancel()) return;

      self.postMessage({
        type: 'equilibriaResult',
        generationId,
        jobId,
        autonomous: roots.autonomous !== false,
        roots: Array.from(roots),
        elapsedMs: performance.now() - startedAt,
      });
    }
  } catch (err) {
    if (shouldCancel()) return;
    self.postMessage({
      type: 'error',
      generationId,
      jobId,
      error: err && err.message ? err.message : 'WORKER_ERROR',
    });
  }
});
