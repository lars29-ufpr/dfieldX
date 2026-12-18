// js/analysis-1d.js — Campo de direções, isóclinas e análise de equilíbrios 1D (dfieldX v2.0)

/**
 * Calcula segmentos de campo de direções em uma grade (cols x rows).
 * Retorna Float64Array empacotado em blocos de 4 valores: [t0, x0, t1, x1].
 * Quando o segmento não é válido (ex: f(t,x) é NaN), grava NaN nas 4 posições.
 */
export function computeDirectionField(
  evalFn,
  {
    tMin,
    tMax,
    xMin,
    xMax,
    cols = 28,
    rows = 22,
    segmentScale = 0.42,
    shouldCancel = null,
  }
) {
  const safeCols = Math.max(4, Math.min(120, Math.floor(cols)));
  const safeRows = Math.max(4, Math.min(120, Math.floor(rows)));
  const total = safeCols * safeRows;
  const segments = new Float64Array(total * 4);

  const spanT = tMax - tMin;
  const spanX = xMax - xMin;
  if (!Number.isFinite(spanT) || !Number.isFinite(spanX) || spanT === 0 || spanX === 0) {
    segments.fill(Number.NaN);
    return { segments, count: total, cancelled: false };
  }

  const cellW = spanT / safeCols;
  const cellH = spanX / safeRows;
  // Escala adimensional para que a seta caiba bem na célula em coordenadas normalizadas
  const halfLen = Math.min(cellW, cellH) * Math.max(0.1, Math.min(0.85, segmentScale));

  let cancelled = false;
  let idx = 0;

  for (let r = 0; r < safeRows; r += 1) {
    if (shouldCancel && shouldCancel()) {
      cancelled = true;
      break;
    }
    const xCenter = xMin + (r + 0.5) * cellH;

    for (let c = 0; c < safeCols; c += 1) {
      const tCenter = tMin + (c + 0.5) * cellW;
      const slope = evalFn(tCenter, xCenter);

      if (!Number.isFinite(slope)) {
        segments[idx] = Number.NaN;
        segments[idx + 1] = Number.NaN;
        segments[idx + 2] = Number.NaN;
        segments[idx + 3] = Number.NaN;
        idx += 4;
        continue;
      }

      // Vetor (1, slope) normalizado no espaço (t, x)
      const norm = Math.hypot(1.0, slope);
      const ut = 1.0 / norm;
      const ux = slope / norm;

      const dt = ut * halfLen;
      const dx = ux * halfLen;

      segments[idx] = tCenter - dt;
      segments[idx + 1] = xCenter - dx;
      segments[idx + 2] = tCenter + dt;
      segments[idx + 3] = xCenter + dx;
      idx += 4;
    }
  }

  return { segments, count: safeCols * safeRows, cancelled };
}

/**
 * Aproxima trechos da isóclina f(t, x) = c usando detecção de mudança de sinal
 * de g(t, x) = f(t, x) - c em malha fina.
 * Retorna Float64Array com segmentos [t0, x0, t1, x1, ...].
 */
export function computeIsoclineSegments(
  evalFn,
  cSlope,
  {
    tMin,
    tMax,
    xMin,
    xMax,
    gridT = 90,
    gridX = 90,
    shouldCancel = null,
  }
) {
  const cVal = Number(cSlope);
  if (!Number.isFinite(cVal)) {
    return { coords: new Float64Array(0), cancelled: false };
  }

  const nt = Math.max(12, Math.min(240, Math.floor(gridT)));
  const nx = Math.max(12, Math.min(240, Math.floor(gridX)));
  const dt = (tMax - tMin) / nt;
  const dx = (xMax - xMin) / nx;

  const gGrid = new Float64Array((nt + 1) * (nx + 1));
  let cancelled = false;

  for (let j = 0; j <= nx; j += 1) {
    if (shouldCancel && shouldCancel()) {
      cancelled = true;
      break;
    }
    const x = xMin + j * dx;
    for (let i = 0; i <= nt; i += 1) {
      const t = tMin + i * dt;
      const fVal = evalFn(t, x);
      gGrid[j * (nt + 1) + i] = Number.isFinite(fVal) ? fVal - cVal : Number.NaN;
    }
  }

  if (cancelled) {
    return { coords: new Float64Array(0), cancelled: true };
  }

  const rawCoords = [];

  function interp(p1t, p1x, g1, p2t, p2x, g2) {
    if (!Number.isFinite(g1) || !Number.isFinite(g2)) return null;
    if (g1 === 0) return [p1t, p1x];
    if (g2 === 0) return [p2t, p2x];
    if ((g1 < 0 && g2 > 0) || (g1 > 0 && g2 < 0)) {
      const alpha = Math.abs(g1) / (Math.abs(g1) + Math.abs(g2));
      return [p1t + alpha * (p2t - p1t), p1x + alpha * (p2x - p1x)];
    }
    return null;
  }

  // Varredura por célula (marching squares simplificado)
  for (let j = 0; j < nx; j += 1) {
    const x0 = xMin + j * dx;
    const x1 = x0 + dx;
    for (let i = 0; i < nt; i += 1) {
      const t0 = tMin + i * dt;
      const t1 = t0 + dt;

      const g00 = gGrid[j * (nt + 1) + i];
      const g10 = gGrid[j * (nt + 1) + (i + 1)];
      const g11 = gGrid[(j + 1) * (nt + 1) + (i + 1)];
      const g01 = gGrid[(j + 1) * (nt + 1) + i];

      const pts = [];
      const eBottom = interp(t0, x0, g00, t1, x0, g10);
      const eRight = interp(t1, x0, g10, t1, x1, g11);
      const eTop = interp(t1, x1, g11, t0, x1, g01);
      const eLeft = interp(t0, x1, g01, t0, x0, g00);

      if (eBottom) pts.push(eBottom);
      if (eRight) pts.push(eRight);
      if (eTop) pts.push(eTop);
      if (eLeft) pts.push(eLeft);

      if (pts.length >= 2) {
        rawCoords.push(pts[0][0], pts[0][1], pts[1][0], pts[1][1]);
      }
      if (pts.length === 4) {
        rawCoords.push(pts[2][0], pts[2][1], pts[3][0], pts[3][1]);
      }
    }
  }

  return { coords: new Float64Array(rawCoords), cancelled: false };
}

/**
 * Verifica se f(t, x) é praticamente independente de t na janela informada.
 */
export function isEffectivelyAutonomous(evalFn, tMin, tMax, xSample = 0.5) {
  const samples = [tMin, tMin + (tMax - tMin) * 0.37, tMax];
  const vals = samples.map((t) => evalFn(t, xSample)).filter((v) => Number.isFinite(v));
  if (vals.length < 2) return false;
  const maxDiff = Math.max(...vals) - Math.min(...vals);
  return maxDiff <= 1e-9;
}

/**
 * Busca pontos de equilíbrio x* onde f(x*) = 0 em [xMin, xMax] para EDOs autônomas
 * e estima estabilidade local via derivada numérica f'(x*).
 */
export function isAutonomous1D(evalFn, { tMin = 0, tMax = 1, xMin = -1, xMax = 1 } = {}) {
  const tVals = [
    tMin,
    tMin + 0.25 * (tMax - tMin),
    tMin + 0.5 * (tMax - tMin),
    tMin + 0.75 * (tMax - tMin),
    tMax,
  ];
  const xSamples = 12;
  for (let i = 0; i <= xSamples; i += 1) {
    const x = xMin + (i / xSamples) * (xMax - xMin);
    let baseVal = null;
    for (const t of tVals) {
      const v = evalFn(t, x);
      if (!Number.isFinite(v)) continue;
      if (baseVal === null) {
        baseVal = v;
      } else {
        const tol = 1e-8 * (1 + Math.abs(baseVal) + Math.abs(v));
        if (Math.abs(v - baseVal) > tol) return false;
      }
    }
  }
  return true;
}

export function findEquilibria1D(
  evalFn,
  {
    tRef = 0.0,
    tMin = null,
    tMax = null,
    xMin,
    xMax,
    samples = 400,
  }
) {
  const checkTMin = Number.isFinite(tMin) ? tMin : tRef - 1;
  const checkTMax = Number.isFinite(tMax) ? tMax : tRef + 1;
  if (!isAutonomous1D(evalFn, { tMin: checkTMin, tMax: checkTMax, xMin, xMax })) {
    const nonAuto = [];
    nonAuto.autonomous = false;
    return nonAuto;
  }
  const n = Math.max(40, Math.min(2000, Math.floor(samples)));
  const dx = (xMax - xMin) / n;
  if (!Number.isFinite(dx) || dx === 0) return [];

  const roots = [];

  function refineBisection(a, b, fa, fb) {
    let lo = a;
    let hi = b;
    let flo = fa;
    let fhi = fb;
    for (let k = 0; k < 60; k += 1) {
      const mid = 0.5 * (lo + hi);
      const fmid = evalFn(tRef, mid);
      if (!Number.isFinite(fmid)) break;
      if (Math.abs(fmid) < 1e-12 || Math.abs(hi - lo) < 1e-12) {
        return mid;
      }
      if ((flo <= 0 && fmid <= 0) || (flo >= 0 && fmid >= 0)) {
        lo = mid;
        flo = fmid;
      } else {
        hi = mid;
        fhi = fmid;
      }
    }
    return 0.5 * (lo + hi);
  }

  let prevX = xMin;
  let prevF = evalFn(tRef, prevX);

  for (let i = 1; i <= n; i += 1) {
    const currX = xMin + i * dx;
    const currF = evalFn(tRef, currX);

    if (Number.isFinite(prevF) && Number.isFinite(currF)) {
      if (prevF === 0 || currF === 0 || (prevF < 0 && currF > 0) || (prevF > 0 && currF < 0)) {
        const xStar = prevF === 0 ? prevX : currF === 0 ? currX : refineBisection(prevX, currX, prevF, currF);
        const alreadyExists = roots.some((r) => Math.abs(r.x - xStar) < Math.max(1e-5, dx * 0.25));
        if (!alreadyExists && Number.isFinite(xStar)) {
          const hDeriv = Math.max(1e-6, (xMax - xMin) * 1e-5);
          const fPlus = evalFn(tRef, xStar + hDeriv);
          const fMinus = evalFn(tRef, xStar - hDeriv);
          const deriv =
            Number.isFinite(fPlus) && Number.isFinite(fMinus)
              ? (fPlus - fMinus) / (2 * hDeriv)
              : Number.NaN;

          let stability = 'degenerate';
          if (Number.isFinite(deriv)) {
            if (deriv < -1e-6) stability = 'stable';
            else if (deriv > 1e-6) stability = 'unstable';
            else stability = 'semistable';
          }

          roots.push({ x: xStar, derivative: deriv, stability });
        }
      }
    }

    prevX = currX;
    prevF = currF;
  }

  return roots;
}
