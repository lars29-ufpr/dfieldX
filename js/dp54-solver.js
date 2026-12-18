// js/dp54-solver.js — Integrador Dormand-Prince 5(4) adaptativo + detecção de carga numérica (dfieldX v2.0)

// Coeficientes do Butcher Tableau para Dormand-Prince (DP5/4)
const C2 = 1.0 / 5.0;
const A21 = 1.0 / 5.0;

const C3 = 3.0 / 10.0;
const A31 = 3.0 / 40.0;
const A32 = 9.0 / 40.0;

const C4 = 4.0 / 5.0;
const A41 = 44.0 / 45.0;
const A42 = -56.0 / 15.0;
const A43 = 32.0 / 9.0;

const C5 = 8.0 / 9.0;
const A51 = 19372.0 / 6561.0;
const A52 = -25360.0 / 2187.0;
const A53 = 64448.0 / 6561.0;
const A54 = -212.0 / 729.0;

const A61 = 9017.0 / 3168.0;
const A62 = -355.0 / 33.0;
const A63 = 46732.0 / 5247.0;
const A64 = 49.0 / 176.0;
const A65 = -5103.0 / 18656.0;

// Ordem 5
const B1 = 35.0 / 384.0;
const B3 = 500.0 / 1113.0;
const B4 = 125.0 / 192.0;
const B5 = -2187.0 / 6784.0;
const B6 = 11.0 / 84.0;

// Estimador de erro (Ordem 5 - Ordem 4)
const E1 = 71.0 / 57600.0;
const E3 = -71.0 / 16695.0;
const E4 = 71.0 / 1920.0;
const E5 = -17253.0 / 339200.0;
const E6 = 22.0 / 525.0;
const E7 = -1.0 / 40.0;

export function dp54AdaptiveStep(evalFn, t, x, h, tol, hMin, hMax) {
  const k1 = evalFn(t, x);
  if (!Number.isFinite(k1)) {
    return { nextT: t, nextX: Number.NaN, nextH: h * 0.5, accepted: false, reason: 'NON_FINITE' };
  }

  const k2 = evalFn(t + C2 * h, x + h * (A21 * k1));
  const k3 = evalFn(t + C3 * h, x + h * (A31 * k1 + A32 * k2));
  const k4 = evalFn(t + C4 * h, x + h * (A41 * k1 + A42 * k2 + A43 * k3));
  const k5 = evalFn(t + C5 * h, x + h * (A51 * k1 + A52 * k2 + A53 * k3 + A54 * k4));
  const k6 = evalFn(t + h, x + h * (A61 * k1 + A62 * k2 + A63 * k3 + A64 * k4 + A65 * k5));

  const xNext5 = x + h * (B1 * k1 + B3 * k3 + B4 * k4 + B5 * k5 + B6 * k6);
  const k7 = evalFn(t + h, xNext5);

  if (!Number.isFinite(xNext5) || !Number.isFinite(k7)) {
    return { nextT: t, nextX: Number.NaN, nextH: h * 0.5, accepted: false, reason: 'NON_FINITE' };
  }

  const err = Math.abs(h * (E1 * k1 + E3 * k3 + E4 * k4 + E5 * k5 + E6 * k6 + E7 * k7));
  const scale = tol + tol * Math.abs(xNext5);
  const errorRatio = scale > 0 ? err / scale : Number.POSITIVE_INFINITY;

  let factor = 0.9 * Math.pow(Math.max(1e-4, errorRatio), -0.2);
  if (!Number.isFinite(factor)) factor = 0.2;
  factor = Math.max(0.2, Math.min(5.0, factor));

  const absH = Math.abs(h);
  const clampedAbsH = Math.min(hMax, Math.max(hMin, absH * factor));
  const nextH = h < 0 ? -clampedAbsH : clampedAbsH;

  if (errorRatio <= 1.0 || absH <= hMin * (1.0 + 1e-12)) {
    return {
      nextT: t + h,
      nextX: xNext5,
      nextH,
      accepted: true,
      reason: 'OK',
      atMinH: absH <= hMin * (1.0 + 1e-12),
    };
  }

  return {
    nextT: t,
    nextX: x,
    nextH,
    accepted: false,
    reason: 'REJECTED',
    atMinH: absH <= hMin * (1.0 + 1e-12),
  };
}

/**
 * Integra uma trajetória a partir de (t0, x0) até tTarget (pode ser > t0 ou < t0).
 * Retorna pares [t, x] em Float64Array achatado [t0, x0, t1, x1, ...] e métricas de carga.
 */
export function integrateTrajectoryDP54(
  evalFn,
  t0,
  x0,
  tTarget,
  {
    initialStep = 0.05,
    tol = 1e-6,
    hMin = 1e-6,
    hMax = 1.0,
    maxSteps = 4000,
    xBounds = null, // { min: number, max: number } opcional para parar fora da janela
    shouldCancel = null, // () => boolean
  } = {}
) {
  if (!Number.isFinite(t0) || !Number.isFinite(x0) || !Number.isFinite(tTarget)) {
    return {
      coords: new Float64Array(0),
      pointCount: 0,
      metrics: {
        stepsAccepted: 0,
        stepsRejected: 0,
        stepsAtMinH: 0,
        maxStepsReached: false,
        nonFiniteHit: true,
        cancelled: false,
        heavyLoad: false,
        reason: 'INVALID_INPUT',
      },
    };
  }

  const direction = tTarget >= t0 ? 1 : -1;
  if (tTarget === t0) {
    return {
      coords: new Float64Array([t0, x0]),
      pointCount: 1,
      metrics: {
        stepsAccepted: 0,
        stepsRejected: 0,
        stepsAtMinH: 0,
        maxStepsReached: false,
        nonFiniteHit: false,
        cancelled: false,
        heavyLoad: false,
        reason: 'ZERO_SPAN',
      },
    };
  }

  const safeHMin = Math.max(1e-12, Math.abs(hMin));
  const safeHMax = Math.max(safeHMin, Math.abs(hMax));
  let h = direction * Math.min(safeHMax, Math.max(safeHMin, Math.abs(initialStep)));

  let t = t0;
  let x = x0;

  // Buffer dinâmico de Float64 (pares t, x)
  let capacity = 256;
  let coords = new Float64Array(capacity * 2);
  let pointCount = 0;

  function pushPoint(tv, xv) {
    if (pointCount >= capacity) {
      capacity *= 2;
      const nextBuf = new Float64Array(capacity * 2);
      nextBuf.set(coords);
      coords = nextBuf;
    }
    const idx = pointCount * 2;
    coords[idx] = tv;
    coords[idx + 1] = xv;
    pointCount += 1;
  }

  pushPoint(t, x);

  const hasXBounds = xBounds && Number.isFinite(xBounds.min) && Number.isFinite(xBounds.max);
  const blowUpLimit = hasXBounds
    ? Math.max(1e5, Math.max(1e-3, xBounds.max - xBounds.min) * 500.0)
    : Number.POSITIVE_INFINITY;

  let stepsAccepted = 0;
  let stepsRejected = 0;
  let stepsAtMinH = 0;
  let maxStepsReached = false;
  let nonFiniteHit = false;
  let blowUpHit = false;
  let cancelled = false;
  let totalAttempts = 0;

  while (direction * (tTarget - t) > 1e-13) {
    if (shouldCancel && shouldCancel()) {
      cancelled = true;
      break;
    }

    if (totalAttempts >= maxSteps) {
      maxStepsReached = true;
      break;
    }
    totalAttempts += 1;

    const remaining = tTarget - t;
    if (Math.abs(h) > Math.abs(remaining)) {
      h = remaining;
    }

    const stepRes = dp54AdaptiveStep(evalFn, t, x, h, tol, safeHMin, safeHMax);

    if (stepRes.reason === 'NON_FINITE') {
      if (Math.abs(h) > safeHMin * 2.0) {
        h *= 0.5;
        stepsRejected += 1;
        continue;
      }
      nonFiniteHit = true;
      break;
    }

    if (stepRes.accepted) {
      if (hasXBounds && (!Number.isFinite(stepRes.nextX) || Math.abs(stepRes.nextX) > blowUpLimit)) {
        if (Math.abs(h) > safeHMin * 2.0) {
          h *= 0.5;
          stepsRejected += 1;
          continue;
        }
        blowUpHit = true;
        break;
      }

      t = stepRes.nextT;
      x = stepRes.nextX;
      h = stepRes.nextH;
      stepsAccepted += 1;
      if (stepRes.atMinH) stepsAtMinH += 1;
      pushPoint(t, x);
    } else {
      stepsRejected += 1;
      if (stepRes.atMinH) stepsAtMinH += 1;
      h = stepRes.nextH;
    }
  }

  const trimmedCoords = coords.slice(0, pointCount * 2);

  const heavyLoad =
    maxStepsReached ||
    stepsRejected >= Math.max(80, Math.floor(maxSteps * 0.15)) ||
    stepsAtMinH >= Math.max(120, Math.floor(maxSteps * 0.25));

  let reason = 'COMPLETED';
  if (cancelled) reason = 'CANCELLED';
  else if (blowUpHit) reason = 'BLOW_UP';
  else if (nonFiniteHit) reason = 'NON_FINITE';
  else if (maxStepsReached) reason = 'MAX_STEPS';
  else if (heavyLoad) reason = 'HEAVY_LOAD';

  return {
    coords: trimmedCoords,
    pointCount,
    metrics: {
      stepsAccepted,
      stepsRejected,
      stepsAtMinH,
      totalAttempts,
      maxStepsReached,
      nonFiniteHit,
      blowUpHit,
      cancelled,
      heavyLoad,
      reason,
    },
  };
}
