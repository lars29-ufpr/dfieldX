function embedPngDpiDfield(pngBytes, dpi = 300) {
  const ppm = Math.round(dpi / 0.0254);
  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    crcTable[n] = c >>> 0;
  }
  const crc32 = (buf) => {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
      c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    }
    return (c ^ 0xffffffff) >>> 0;
  };

  const physData = new Uint8Array(9);
  const dvData = new DataView(physData.buffer);
  dvData.setUint32(0, ppm, false);
  dvData.setUint32(4, ppm, false);
  physData[8] = 1;

  const typeAndData = new Uint8Array(13);
  typeAndData.set([0x70, 0x48, 0x59, 0x73], 0);
  typeAndData.set(physData, 4);

  const physChunk = new Uint8Array(21);
  const dvChunk = new DataView(physChunk.buffer);
  dvChunk.setUint32(0, 9, false);
  physChunk.set(typeAndData, 4);
  dvChunk.setUint32(17, crc32(typeAndData), false);

  const ihdrEnd = 33;
  if (pngBytes.length < ihdrEnd) return pngBytes;

  const out = new Uint8Array(pngBytes.length + physChunk.length);
  out.set(pngBytes.subarray(0, ihdrEnd), 0);
  out.set(physChunk, ihdrEnd);
  out.set(pngBytes.subarray(ihdrEnd), ihdrEnd + physChunk.length);
  return out;
}

import { compileODEFunction } from "./math-expr.js";
import { integrateTrajectoryDP54 } from "./dp54-solver.js";
const APP_VERSION = '2.0 (2026)';

// js/app.js — Aplicação principal do dfieldX v2.0 · 2.0 (2026)

import { SUPPORTED_LOCALES, I18nManager } from './i18n.js';
import { resolvePresetDisplay } from './presets-i18n.js';
import { ComputeWorkerPool } from './compute-pool.js';
import { isEffectivelyAutonomous } from './analysis-1d.js';

const PREDEFINED_EXAMPLES = [
  ['1', 'Malthus', 'Biomatemática', 't', 'x', 'r * x', 'r=0.5', 0, 10, 0, 10],
  ['2', 'Verhulst', 'Biomatemática', 't', 'x', 'r * x * (1 - x / K)', 'r=0.8, K=5.0', 0, 10, 0, 7],
  ['3', 'Colheita Constante', 'Biomatemática', 't', 'x', 'r * x * (1 - x / K) - h', 'r=1.0, K=8.0, h=1.5', 0, 12, 0, 10],
  ['4', 'Colheita por Esforço', 'Biomatemática', 't', 'x', 'r * x * (1 - x / K) - E * x', 'r=1.0, K=10.0, E=0.3', 0, 15, 0, 12],
  ['5', 'Colheita Sazonal', 'Biomatemática', 't', 'x', 'r * x * (1 - x / K) - h0 * (1 + A * sin(w * t))', 'r=0.8, K=6.0, h0=0.8, A=0.5, w=1.0', 0, 20, 0, 8],
  ['6', 'Efeito Allee', 'Biomatemática', 't', 'x', 'r * x * (1 - x / K) * (x / a - 1)', 'r=0.5, a=1.5, K=6.0', 0, 15, 0, 8],
  ['7', 'Gompertz', 'Biomatemática', 't', 'x', '-a * x * log(b * x)', 'a=0.5, b=0.15', 0, 12, 0, 10],
  ['8', 'Von Bertalanffy', 'Biomatemática', 't', 'x', 'a * cbrt(x)^2 - b * x', 'a=1.5, b=0.5', 0, 15, 0, 35],
  ['9', 'Newton Resfriamento', 'Física', 't', 'T', '-k * (T - Tamb)', 'k=0.4, Tamb=22.0', 0, 12, 0, 100],
  ['10', 'Newton Oscilante', 'Física', 't', 'T', '-k * (T - (T0 + A * sin(w * t)))', 'k=0.5, T0=20.0, A=10.0, w=1.0', 0, 15, 0, 45],
  ['11', 'Arrasto Stokes', 'Física', 't', 'v', 'g - (k / m) * v', 'g=9.8, k=2.0, m=1.0', 0, 6, 0, 10],
  ['12', 'Arrasto Quadrático', 'Física', 't', 'v', 'g - gamma * v^2', 'g=9.8, gamma=0.05', 0, 8, 0, 20],
  ['13', 'Torricelli', 'Física', 't', 'h', '-c * sqrt(h)', 'c=0.8', 0, 8, 0, 5],
  ['14', 'Circuito RL/RC', 'Física', 't', 'I', '-a * I + b * cos(w * t)', 'a=1.0, b=5.0, w=2.0', 0, 15, -6, 6],
  ['15', 'Cadeia de Bateman', 'Física', 't', 'x', 'l1 * N0 * exp(-l1 * t) - l2 * x', 'l1=0.8, l2=0.2, N0=10.0', 0, 10, 0, 8],
  ['16', 'Reação Reversível', 'Química', 't', 'x', 'kf * (A0 - x) - kr * x', 'kf=0.6, kr=0.2, A0=5.0', 0, 8, 0, 6],
  ['17', 'Reação Autocatalítica', 'Química', 't', 'x', 'k * x * (C0 - x)', 'k=0.5, C0=6.0', 0, 6, 0, 8],
  ['18', 'Tanque CSTR', 'Química', 't', 'C', '(q / V) * (Cin - C)', 'q=2.0, V=10.0, Cin=8.0', 0, 20, 0, 10],
  ['19', 'Linear t - x', 'Matemática', 't', 'x', 't - x', '', -4, 4, -4, 4],
  ['20', 'Riccati', 'Matemática', 't', 'x', 'x^2 - t', '', -3, 4, -3, 4],
  ['21', 'Sela-Nó', 'Matemática', 't', 'x', 'r + x^2', 'r=-1.0', -4, 4, -3, 3],
  ['22', 'Blow-up', 'Matemática', 't', 'x', '1 + x^2', '', -2, 2, -6, 6],
];

const i18n = new I18nManager();
const pool = new ComputeWorkerPool({ workerUrl: './js/dfield-worker.js' });

const state = {
  fieldSegments: new Float64Array(0),
  isoclineCoords: new Float64Array(0),
  equilibria: [],
  trajectories: [], // { forward: Float64Array, backward: Float64Array }
  deferredInstallPrompt: null,
};

const els = {
  lobbyView: document.getElementById('lobby-view'),
  appView: document.getElementById('app-view'),
  localeSelects: [document.getElementById('locale-select'), document.getElementById('locale-select-app')],
  installBtns: [document.getElementById('btn-install-pwa'), document.getElementById('btn-install-pwa-app')],
  btnEnterApp: document.getElementById('btn-enter-app'),
  btnBackLobby: document.getElementById('btn-back-lobby'),
  odeInput: document.getElementById('ode-input'),
  paramsInput: document.getElementById('params-input'),
  indepVar: document.getElementById('indep-var'),
  depVar: document.getElementById('dep-var'),
  tMin: document.getElementById('t-min'),
  tMax: document.getElementById('t-max'),
  xMin: document.getElementById('x-min'),
  xMax: document.getElementById('x-max'),
  btnPlot: document.getElementById('btn-plot'),
  btnGallery: document.getElementById('btn-gallery'),
  btnToggleSliders: document.getElementById('btn-toggle-sliders'),
  btnToggleIsoclines: document.getElementById('btn-toggle-isoclines'),
  btnEquilibria: document.getElementById('btn-equilibria'),
  btnClearCurves: document.getElementById('btn-clear-curves'),
  panelSliders: document.getElementById('panel-sliders'),
  slidersBody: document.getElementById('sliders-body'),
  panelIsoclines: document.getElementById('panel-isoclines'),
  chkShowIsocline: document.getElementById('chk-show-isocline'),
  chkLockZero: document.getElementById('chk-lock-zero'),
  isoclineC: document.getElementById('isocline-c'),
  isoclineCVal: document.getElementById('isocline-c-val'),
  heavyBanner: document.getElementById('heavy-load-banner'),
  btnDismissHeavy: document.getElementById('btn-dismiss-heavy'),
  canvas: document.getElementById('field-canvas'),
  statusBar: document.getElementById('status-bar'),
  dialogGuide: document.getElementById('dialog-guide'),
  dialogAbout: document.getElementById('dialog-about'),
  dialogGallery: document.getElementById('dialog-gallery'),
  galleryList: document.getElementById('gallery-list'),
};

function parseParamsString(str) {
  const params = {};
  if (!str || !str.trim()) return params;
  for (const part of str.split(',')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = Number(part.slice(idx + 1).trim());
    if (key && Number.isFinite(val)) {
      params[key] = val;
    }
  }
  return params;
}

function serializeParams(params) {
  return Object.entries(params)
    .map(([k, v]) => `${k}=${Number(v.toFixed(4))}`)
    .join(', ');
}

const TRAJECTORY_COLORS = [
  '#38bdf8', // ciano-celeste
  '#f43f5e', // vermelho-coral
  '#4ade80', // verde-esmeralda
  '#fbbf24', // âmbar-dourado
  '#c084fc', // violeta-lavanda
  '#fb923c', // laranja-vivo
  '#2dd4bf', // turquesa
  '#f472b6', // magenta-rosa
  '#a3e635', // verde-lima
  '#60a5fa', // azul-cobalto
];

function getCurrentConfig() {
  return {
    expression: els.odeInput.value.trim(),
    independentVar: els.indepVar.value.trim() || 't',
    dependentVar: els.depVar.value.trim() || 'x',
    parameters: parseParamsString(els.paramsInput.value),
    bounds: {
      tMin: Number(els.tMin.value),
      tMax: Number(els.tMax.value),
      xMin: Number(els.xMin.value),
      xMax: Number(els.xMax.value),
    },
  };
}

function triggerHeavyLoadBanner(show = true) {
  if (!els.heavyBanner) return;
  els.heavyBanner.hidden = !show;
}

function rebuildSliders() {
  const params = parseParamsString(els.paramsInput.value);
  els.slidersBody.innerHTML = '';
  const entries = Object.entries(params);
  if (entries.length === 0) {
    els.slidersBody.textContent = '—';
    return;
  }

  for (const [name, val] of entries) {
    const span = Math.max(2, Math.abs(val) * 2.5);
    const min = Number((val - span).toFixed(3));
    const max = Number((val + span).toFixed(3));
    const step = Number((span / 100).toFixed(4)) || 0.05;

    const row = document.createElement('div');
    row.className = 'slider-row';

    const label = document.createElement('label');
    const valSpan = document.createElement('strong');
    valSpan.textContent = String(val);
    label.textContent = `${name} = `;
    label.appendChild(valSpan);

    const input = document.createElement('input');
    input.type = 'range';
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.value = String(val);

    input.addEventListener('input', () => {
      const nextVal = Number(input.value);
      valSpan.textContent = String(nextVal);
      const current = parseParamsString(els.paramsInput.value);
      current[name] = nextVal;
      els.paramsInput.value = serializeParams(current);
      recomputeAll(true);
      if (typeof renderPhaseLinePanel === 'function') {
        if (typeof phaseViewRange !== 'undefined' && phaseViewRange) {
        }
        renderPhaseLinePanel({ forceOpen: false });
      }
    });

    row.appendChild(label);
    row.appendChild(input);
    els.slidersBody.appendChild(row);
  }
}

function worldToCanvas(t, x, bounds, width, height) {
  const px = ((t - bounds.tMin) / (bounds.tMax - bounds.tMin)) * width;
  const py = height - ((x - bounds.xMin) / (bounds.xMax - bounds.xMin)) * height;
  return [px, py];
}

function canvasToWorld(px, py, bounds, width, height) {
  const t = bounds.tMin + (px / width) * (bounds.tMax - bounds.tMin);
  const x = bounds.xMin + ((height - py) / height) * (bounds.xMax - bounds.xMin);
  return [t, x];
}


function forEachOrderedTrajectoryPoint(traj, visitor) {
  const bwd = traj.backward;
  const fwd = traj.forward;

  if (bwd && bwd.length >= 2) {
    for (let i = bwd.length - 2; i >= 0; i -= 2) {
      visitor(bwd[i], bwd[i + 1]);
    }
  }

  if (fwd && fwd.length >= 2) {
    const startIdx =
      bwd && bwd.length >= 2 && bwd[0] === fwd[0] && bwd[1] === fwd[1] ? 2 : 0;
    for (let i = startIdx; i + 1 < fwd.length; i += 2) {
      visitor(fwd[i], fwd[i + 1]);
    }
  }
}

function renderCanvas() {
  const canvas = els.canvas;
  const rect = canvas.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) {
    if (!els.appView.hidden) {
      requestAnimationFrame(() => renderCanvas());
    }
    return;
  }

  const dpr = window.devicePixelRatio || 1;
  const targetW = Math.round(rect.width * dpr);
  const targetH = Math.round(rect.height * dpr);
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }

  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.scale(dpr, dpr);

  const w = rect.width;
  const h = rect.height;
  const cfg = getCurrentConfig();
  const { bounds } = cfg;

  if (state.bgMode === 'transparent') state.bgMode = 'transparent';
  const bgMode = state.bgMode || 'black';
  ctx.clearRect(0, 0, w, h);
  if (bgMode === 'black') {
    ctx.fillStyle = '#1c1f24';
    ctx.fillRect(0, 0, w, h);
  } else if (bgMode === 'white') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
  } else {
    const cell = 14;
    for (let y = 0; y < h; y += cell) {
      for (let x = 0; x < w; x += cell) {
        const even = (((x / cell) | 0) + ((y / cell) | 0)) % 2 === 0;
        ctx.fillStyle = even ? '#262b33' : '#1e2229';
        ctx.fillRect(x, y, cell, cell);
      }
    }
  }

  // Grade discreta e marcações numéricas nos eixos
  const drawGridAndTicks = () => {
    const niceStep = (span, targetLines = 7) => {
      const raw = Math.abs(span) / targetLines;
      if (!Number.isFinite(raw) || raw <= 0) return 1;
      const pow10 = Math.pow(10, Math.floor(Math.log10(raw)));
      const norm = raw / pow10;
      const mult = norm < 1.5 ? 1 : norm < 3.5 ? 2 : norm < 7.5 ? 5 : 10;
      return mult * pow10;
    };

    const tStep = niceStep(bounds.tMax - bounds.tMin, 8);
    const xStep = niceStep(bounds.xMax - bounds.xMin, 7);

    ctx.strokeStyle = bgMode === 'white' ? '#e2e8f0' : bgMode === 'transparent' ? 'rgba(100, 116, 139, 0.35)' : '#282c34';
    ctx.lineWidth = 1;
    ctx.fillStyle = bgMode === 'white' ? '#334155' : bgMode === 'transparent' ? '#64748b' : '#8b95a5';
    ctx.font = '11px "JetBrains Mono", monospace';

    const yAxisPy = (bounds.xMin <= 0 && bounds.xMax >= 0)
      ? worldToCanvas(bounds.tMin, 0, bounds, w, h)[1]
      : h - 18;
    const xAxisPx = (bounds.tMin <= 0 && bounds.tMax >= 0)
      ? worldToCanvas(0, bounds.xMin, bounds, w, h)[0]
      : 38;

    const tStart = Math.ceil(bounds.tMin / tStep) * tStep;
    for (let tv = tStart; tv <= bounds.tMax + 1e-9; tv += tStep) {
      const [px] = worldToCanvas(tv, bounds.xMin, bounds, w, h);
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, h);
      ctx.stroke();
      if (Math.abs(tv) > 1e-9) {
        ctx.fillText(tv.toFixed(2), px + 3, Math.min(h - 6, Math.max(14, yAxisPy - 4)));
      }
    }

    const xStart = Math.ceil(bounds.xMin / xStep) * xStep;
    for (let xv = xStart; xv <= bounds.xMax + 1e-9; xv += xStep) {
      const [, py] = worldToCanvas(bounds.tMin, xv, bounds, w, h);
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(w, py);
      ctx.stroke();
      if (Math.abs(xv) > 1e-9) {
        ctx.fillText(xv.toFixed(2), Math.min(w - 42, Math.max(6, xAxisPx + 5)), py - 4);
      }
    }
  };
  drawGridAndTicks();

  // Eixos principais t = 0 e x = 0 em ciano vibrante (#00bcd4 / #0284c7 no claro)
  ctx.strokeStyle = bgMode === 'white' ? '#0284c7' : '#00bcd4';
  ctx.lineWidth = 1.6;
  if (bounds.tMin <= 0 && bounds.tMax >= 0) {
    const [xAxisPx] = worldToCanvas(0, bounds.xMin, bounds, w, h);
    ctx.beginPath();
    ctx.moveTo(xAxisPx, 0);
    ctx.lineTo(xAxisPx, h);
    ctx.stroke();
  }
  if (bounds.xMin <= 0 && bounds.xMax >= 0) {
    const [, yAxisPy] = worldToCanvas(bounds.tMin, 0, bounds, w, h);
    ctx.beginPath();
    ctx.moveTo(0, yAxisPy);
    ctx.lineTo(w, yAxisPy);
    ctx.stroke();
  }

  const segs = state.fieldSegments;
  ctx.strokeStyle = bgMode === 'white' ? 'rgba(30, 41, 59, 0.65)' : 'rgba(203, 213, 225, 0.72)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  for (let i = 0; i + 3 < segs.length; i += 4) {
    const t0 = segs[i];
    const x0 = segs[i + 1];
    const t1 = segs[i + 2];
    const x1 = segs[i + 3];
    if (!Number.isFinite(t0) || !Number.isFinite(x0) || !Number.isFinite(t1) || !Number.isFinite(x1)) {
      continue;
    }
    const [px0, py0] = worldToCanvas(t0, x0, bounds, w, h);
    const [px1, py1] = worldToCanvas(t1, x1, bounds, w, h);
    ctx.moveTo(px0, py0);
    ctx.lineTo(px1, py1);
  }
  ctx.stroke();

  // Isóclina ativa
  if (els.chkShowIsocline.checked && state.isoclineCoords.length >= 4) {
    const iso = state.isoclineCoords;
    ctx.strokeStyle = bgMode === 'white' ? '#d97706' : '#fbbf24';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let i = 0; i + 3 < iso.length; i += 4) {
      const [px0, py0] = worldToCanvas(iso[i], iso[i + 1], bounds, w, h);
      const [px1, py1] = worldToCanvas(iso[i + 2], iso[i + 3], bounds, w, h);
      ctx.moveTo(px0, py0);
      ctx.lineTo(px1, py1);
    }
    ctx.stroke();
  }

  // Soluções constantes / Equilíbrios 1D + valores
  for (const eq of state.equilibria) {
    if (!eq || !Number.isFinite(eq.x)) continue;
    const [, pyEq] = worldToCanvas(bounds.tMin, eq.x, bounds, w, h);
    if (!Number.isFinite(pyEq) || pyEq < -24 || pyEq > h + 24) continue;

    const color =
      eq.stability === 'stable'
        ? '#22c55e'
        : eq.stability === 'unstable'
          ? '#ef4444'
          : '#f59e0b';

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(0, pyEq);
    ctx.lineTo(w, pyEq);
    ctx.stroke();
    ctx.setLineDash([]);

    const xVal = Math.abs(eq.x) < 1e-9 ? 0 : Number(eq.x.toFixed(4));
    const stabTag =
      eq.stability === 'stable' ? ' (est.)' : eq.stability === 'unstable' ? ' (inst.)' : '';
    const label = `x = ${xVal}${stabTag}`;
    ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    const textW = ctx.measureText(label).width;
    const boxX = Math.max(8, w - textW - 18);
    const boxY = Math.max(6, Math.min(h - 22, pyEq - 18));

    ctx.fillStyle = bgMode === 'white' ? 'rgba(255, 255, 255, 0.92)' : 'rgba(24, 27, 32, 0.88)';
    ctx.fillRect(boxX - 4, boxY, textW + 8, 16);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.strokeRect(boxX - 4, boxY, textW + 8, 16);

    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, boxX, boxY + 8);
    ctx.restore();
  }

  // Trajetórias
  ctx.lineWidth = 2.1;
  const yLimitMin = -h * 4.0;
  const yLimitMax = h * 5.0;

  for (let idx = 0; idx < state.trajectories.length; idx += 1) {
    const traj = state.trajectories[idx];
    const color = traj.color || TRAJECTORY_COLORS[idx % TRAJECTORY_COLORS.length];
    ctx.strokeStyle = color;

    ctx.beginPath();
    let penDown = false;
    let hasDrawableSegment = false;

    forEachOrderedTrajectoryPoint(traj, (tv, xv) => {
      const [px, py] = worldToCanvas(tv, xv, bounds, w, h);
      if (!Number.isFinite(px) || !Number.isFinite(py) || py < yLimitMin || py > yLimitMax) {
        penDown = false;
        return;
      }
      if (!penDown) {
        ctx.moveTo(px, py);
        penDown = true;
      } else {
        ctx.lineTo(px, py);
        hasDrawableSegment = true;
      }
    });

    if (hasDrawableSegment) ctx.stroke();

    if (traj.seed && Number.isFinite(traj.seed.t0) && Number.isFinite(traj.seed.x0)) {
      const [sx, sy] = worldToCanvas(traj.seed.t0, traj.seed.x0, bounds, w, h);
      if (Number.isFinite(sx) && Number.isFinite(sy) && sy >= yLimitMin && sy <= yLimitMax) {
        ctx.save();
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(sx, sy, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = "#0f172a";
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  ctx.restore();
}

async function solveTrajectoryForSeed(cfg, t0, x0, generationId) {
  const tSpan = Math.max(1e-3, cfg.bounds.tMax - cfg.bounds.tMin);
  return pool.runJob(
    "trajectory",
    {
      ...cfg,
      t0,
      x0,
      solverOpts: {
        initialStep: Math.min(0.02, Math.max(1e-4, tSpan * 0.002)),
        tol: 1e-7,
        hMin: 1e-6,
        hMax: Math.min(2.0, Math.max(0.05, tSpan * 0.015)),
        maxSteps: 50000,
      },
    },
    { generationId }
  );
}

// Chamado por Zoom/Pan/Resize/Isóclina: NÃO toca em state.trajectories nem state.equilibria

let _dfieldMathMod = null;
async function evalODEDirect(cfg, t, x) {
  const fn = getCompiledODE(cfg);
  return fn(t, x);
}

let _compiledOdeCache = { key: "", fn: null };
function getCompiledODE(cfg) {
  const indep = cfg.independentVar || "t";
  const dep = cfg.dependentVar || "x";
  const params = cfg.parameters || {};
  const key = JSON.stringify([cfg.expression, indep, dep, params]);
  if (_compiledOdeCache.key === key && typeof _compiledOdeCache.fn === "function") {
    return _compiledOdeCache.fn;
  }
  const fn = compileODEFunction(cfg.expression, {
    independentVar: indep,
    dependentVar: dep,
    parameters: params,
  });
  _compiledOdeCache = { key, fn };
  return fn;
}

async function computeFieldDirect(cfg, cols = 32, rows = 24, segmentScale = 0.42) {
  const fn = getCompiledODE(cfg);
  const { tMin, tMax, xMin, xMax } = cfg.bounds;
  const tSpan = Math.max(1e-9, tMax - tMin);
  const xSpan = Math.max(1e-9, xMax - xMin);
  const dt = tSpan / Math.max(1, cols);
  const dx = xSpan / Math.max(1, rows);
  const baseScale = Math.max(segmentScale * 0.5, 0.24);
  const halfT = dt * baseScale;
  const halfX = dx * baseScale;
  const aspect = (tSpan / xSpan) || 1;
  const segs = [];
  for (let r = 0; r <= rows; r += 1) {
    const x = xMin + (r / Math.max(1, rows)) * xSpan;
    for (let c = 0; c <= cols; c += 1) {
      const t = tMin + (c / Math.max(1, cols)) * tSpan;
      let slope;
      try { slope = fn(t, x); } catch { continue; }
      if (!Number.isFinite(slope)) continue;
      const sx = slope * aspect;
      const norm = Math.hypot(1, sx);
      if (!Number.isFinite(norm) || norm === 0) continue;
      segs.push(t - (1 / norm) * halfT, x - (sx / norm) * halfX, t + (1 / norm) * halfT, x + (sx / norm) * halfX);
    }
  }
  return new Float64Array(segs);
}

async function solveTrajectoryDirect(cfg, t0, x0) {
  const fn = getCompiledODE(cfg);
  const { tMin, tMax, xMin, xMax } = cfg.bounds;
  const tSpan = Math.max(1e-3, tMax - tMin);
  const xSpan = Math.max(1e-3, xMax - xMin);
  const xMargin = xSpan * 1.5;
  const opts = {
    initialStep: Math.min(0.02, Math.max(1e-4, tSpan * 0.002)),
    tol: 1e-7,
    hMin: 1e-6,
    hMax: Math.min(1.5, Math.max(0.04, tSpan * 0.012)),
    maxSteps: 50000,
    xBounds: { min: xMin - xMargin, max: xMax + xMargin },
  };
  const fwd = integrateTrajectoryDP54(fn, t0, x0, tMax, opts);
  const bwd = integrateTrajectoryDP54(fn, t0, x0, tMin, opts);
  return {
    forwardCoords: fwd.coords,
    backwardCoords: bwd.coords,
    forwardReason: fwd.metrics?.reason ?? 'COMPLETED',
    backwardReason: bwd.metrics?.reason ?? 'COMPLETED',
    ptsCount: Math.floor((fwd.coords.length + bwd.coords.length) / 2),
  };
}

function computeIsoclineSegments(cfg, cVal, nx = 80, ny = 80) {
  const b = cfg && cfg.bounds;
  if (!b) return new Float64Array(0);
  if (typeof getCompiledODE !== 'function') return new Float64Array(0);

  let fn;
  try {
    fn = getCompiledODE(cfg);
  } catch {
    return new Float64Array(0);
  }
  if (typeof fn !== 'function') return new Float64Array(0);

  const tMin = Number(b.tMin), tMax = Number(b.tMax);
  const xMin = Number(b.xMin), xMax = Number(b.xMax);
  if (![tMin, tMax, xMin, xMax].every(Number.isFinite) || tMax <= tMin || xMax <= xMin) {
    return new Float64Array(0);
  }

  const dt = (tMax - tMin) / nx;
  const dx = (xMax - xMin) / ny;
  const grid = Array.from({ length: nx + 1 }, () => new Float64Array(ny + 1));

  for (let i = 0; i <= nx; i++) {
    const t = tMin + i * dt;
    for (let j = 0; j <= ny; j++) {
      const x = xMin + j * dx;
      let v = NaN;
      try {
        const slope = fn(t, x);
        if (Number.isFinite(slope)) v = slope - cVal;
      } catch {
        v = NaN;
      }
      grid[i][j] = v;
    }
  }

  // Interpolação linear na aresta entre (p1, v1) e (p2, v2)
  const interp = (t1, x1, v1, t2, x2, v2) => {
    const denom = v2 - v1;
    const alpha = Math.abs(denom) > 1e-15 ? Math.min(1, Math.max(0, -v1 / denom)) : 0.5;
    return [t1 + alpha * (t2 - t1), x1 + alpha * (x2 - x1)];
  };

  const coords = [];
  for (let i = 0; i < nx; i++) {
    const ta = tMin + i * dt;
    const tb = ta + dt;
    for (let j = 0; j < ny; j++) {
      const xa = xMin + j * dx;
      const xb = xa + dx;

      // 4 cantos: 0=(ta,xa), 1=(tb,xa), 2=(tb,xb), 3=(ta,xb)
      const v0 = grid[i][j];
      const v1 = grid[i + 1][j];
      const v2 = grid[i + 1][j + 1];
      const v3 = grid[i][j + 1];
      if (![v0, v1, v2, v3].every(Number.isFinite)) continue;

      const pts = [];
      const edges = [
        [ta, xa, v0, tb, xa, v1], // bottom
        [tb, xa, v1, tb, xb, v2], // right
        [tb, xb, v2, ta, xb, v3], // top
        [ta, xb, v3, ta, xa, v0], // left
      ];
      for (const [p1t, p1x, a, p2t, p2x, bVal] of edges) {
        if ((a <= 0 && bVal >= 0) || (a >= 0 && bVal <= 0)) {
          if (a === 0 && bVal === 0) continue;
          pts.push(interp(p1t, p1x, a, p2t, p2x, bVal));
        }
      }

      if (pts.length >= 2) {
        coords.push(pts[0][0], pts[0][1], pts[1][0], pts[1][1]);
        if (pts.length === 4) {
          coords.push(pts[2][0], pts[2][1], pts[3][0], pts[3][1]);
        }
      }
    }
  }

  return new Float64Array(coords);
}

async function updateFieldAndIsocline() {
  const cfg = getCurrentConfig();
  const tStart = performance.now();
  try {
    state.fieldSegments = await computeFieldDirect(cfg, 32, 24, 0.42);
    if (els.chkShowIsocline?.checked) {
      const cVal = Number(els.isoclineC?.value ?? 0);
      state.isoclineCoords = computeIsoclineSegments(cfg, Number.isFinite(cVal) ? cVal : 0);
    } else {
      state.isoclineCoords = new Float64Array(0);
    }
    const ms = performance.now() - tStart;
    if (els.statusBar) {
      els.statusBar.textContent = i18n.t("status.field_updated", {
        ms: ms.toFixed(1),
        ver: APP_VERSION,
      });
    }
    renderCanvas();
  } catch (err) {
    if (els.statusBar) els.statusBar.textContent = i18n.t('status.error', { msg: err.message });
  }
}

// Chamado quando EDO ou parâmetros mudam (btnPlot ou Sliders)
async function recomputeAll(keepTrajectories = false) {
  const savedSeeds = keepTrajectories
    ? state.trajectories.map((tr) => ({ seed: tr.seed, color: tr.color }))
    : [];
  const hadEquilibria = keepTrajectories && Array.isArray(state.equilibria) && state.equilibria.length > 0;
  if (!keepTrajectories) state.trajectories = [];
  if (!hadEquilibria) state.equilibria = [];
  triggerHeavyLoadBanner(false);
  await updateFieldAndIsocline();
  if (hadEquilibria && typeof pool !== 'undefined' && typeof getCurrentConfig === 'function') {
    const cfgEq = getCurrentConfig();
    const genEq = pool.generationId;
    try {
      const resEq = await pool.runJob(
        'equilibria',
        {
          ...cfgEq,
          tRef: 0.5 * (cfgEq.bounds.tMin + cfgEq.bounds.tMax),
          samples: 400,
        },
        { generationId: genEq }
      );
      if (!resEq.stale && resEq.data) {
        state.equilibria = resEq.data.autonomous === false
          ? []
          : (Array.isArray(resEq.data.roots) ? resEq.data.roots : []);
      }
    } catch {}
  }

  if (!keepTrajectories || savedSeeds.length === 0) {
    renderCanvas();
    return;
  }
  const cfg = getCurrentConfig();
  const nextTrajs = [];
  for (const item of savedSeeds) {
    const res = await solveTrajectoryDirect(cfg, item.seed.t0, item.seed.x0);
    nextTrajs.push({
      seed: item.seed,
      color: item.color,
      forward: res.forwardCoords,
      backward: res.backwardCoords,
      forwardReason: res.forwardReason,
      backwardReason: res.backwardReason,
    });
  }
  state.trajectories = nextTrajs;
  renderCanvas();
}


function enableFloatingDrag(panel) {
  if (!panel) return;
  panel.style.cursor = '';
}

async function addTrajectory(t0, x0) {
  if (!Number.isFinite(t0) || !Number.isFinite(x0)) return;
  const color = TRAJECTORY_COLORS[state.trajectories.length % TRAJECTORY_COLORS.length];
  const cfg = getCurrentConfig();
  try {
    const res = await solveTrajectoryDirect(cfg, t0, x0);
    state.trajectories.push({
      seed: { t0, x0 },
      color,
      forward: res.forwardCoords,
      backward: res.backwardCoords,
      forwardReason: res.forwardReason,
      backwardReason: res.backwardReason,
    });
    if (els.statusBar) {
      els.statusBar.textContent = i18n.t('status.curve', {
        t0: t0.toFixed(2),
        x0: x0.toFixed(2),
        count: res.ptsCount,
      });
    }
    renderCanvas();
  } catch (err) {
    if (els.statusBar) els.statusBar.textContent = i18n.t('status.traj_error', { msg: err.message });
  }
}

const BG_MODE_KEYS = [
  { id: 'black', key: 'bg.black' },
  { id: 'white', key: 'bg.white' },
  { id: 'neutral', key: 'bg.transparent' },
];

function updateBgModeButton() {
  const btnBgMode = document.getElementById('btn-bg-mode');
  if (!btnBgMode) return;
  const cur = BG_MODE_KEYS.find((m) => m.id === (state.bgMode || 'black')) || BG_MODE_KEYS[0];
  btnBgMode.textContent = i18n.t(cur.key);
}

function applyLocale(locale, { persist = true } = {}) {
  const active = i18n.setLocale(locale, { persist });
  document.documentElement.lang = active;
  document.title = i18n.t('app.title');
  syncGuideLanguage(active);
  syncAboutLanguage(active);
  for (const sel of els.localeSelects) {
    if (sel) sel.value = active;
  }
  document.querySelectorAll('[data-i18n]').forEach((node) => {
    const key = node.getAttribute('data-i18n');
    node.textContent = i18n.t(key);
  });
  document.querySelectorAll('[data-i18n-title]').forEach((node) => {
    const key = node.getAttribute('data-i18n-title');
    node.setAttribute('title', i18n.t(key));
  });
  document.querySelectorAll('[data-i18n-aria]').forEach((node) => {
    const key = node.getAttribute('data-i18n-aria');
    node.setAttribute('aria-label', i18n.t(key));
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach((node) => {
    const key = node.getAttribute('data-i18n-placeholder');
    node.setAttribute('placeholder', i18n.t(key));
  });
  updateBgModeButton();
  if (typeof populateGallery === 'function') {
    populateGallery();
  setupGalleryControls();
  }
}

let gallerySelectedArea = 'all';
let gallerySearchQuery = '';

function normalizeGalleryText(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

const USER_MODELS_STORAGE_KEY = 'dfieldx_user_models_v1';

function loadUserModels() {
  try {
    const raw = localStorage.getItem(USER_MODELS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

function saveUserModels(list) {
  try {
    localStorage.setItem(USER_MODELS_STORAGE_KEY, JSON.stringify(list));
  } catch (_) {}
}

function getGalleryModels() {
  const builtin = Array.isArray(PREDEFINED_EXAMPLES) ? PREDEFINED_EXAMPLES : [];
  const custom = loadUserModels().map((m, idx) => {
    const arr = [
      `user_${idx}`,
      m.name || `Modelo ${idx + 1}`,
      (i18n?.t ? i18n.t('gallery.cat.custom') : 'Meus Modelos'),
      m.tVar || 't',
      m.xVar || 'x',
      m.expr || '',
      m.paramsStr || '',
      Number.isFinite(m.t0) ? m.t0 : -2,
      Number.isFinite(m.t1) ? m.t1 : 4,
      Number.isFinite(m.x0) ? m.x0 : -2,
      Number.isFinite(m.x1) ? m.x1 : 4,
    ];
    arr.__userIndex = idx;
    return arr;
  });
  return [...custom, ...builtin];
}

function populateGallery() {
  if (!els.galleryList) return;
  els.galleryList.innerHTML = '';

  const qNorm = normalizeGalleryText(gallerySearchQuery);
  const areaNorm = normalizeGalleryText(gallerySelectedArea);
  let shown = 0;

  for (const ex of getGalleryModels()) {
    const [, name, cat, tVar, xVar, expr, paramsStr, t0, t1, x0, x1] = ex;
    const isCustom = typeof ex.__userIndex === 'number';
    const { name: displayName, category: displayCat } = isCustom
      ? { name, category: cat }
      : resolvePresetDisplay(ex, i18n);
    const catNorm = normalizeGalleryText(displayCat);

    if (areaNorm !== 'all') {
      const catTokens = catNorm.split(/[^a-z0-9]+/).filter(Boolean);
      const areaTokens = areaNorm.split(/[^a-z0-9]+/).filter(Boolean);
      const exactAreaMatch =
        catNorm === areaNorm ||
        (areaTokens.length === 1 && catTokens.includes(areaTokens[0])) ||
        (areaTokens.length > 1 && ` ${catNorm} `.includes(` ${areaNorm} `));
      if (!exactAreaMatch) continue;
    }

    if (qNorm) {
      const hay = normalizeGalleryText(`${displayName} ${displayCat} d${xVar}/d${tVar} ${expr} ${paramsStr || ''}`);
      if (!hay.includes(qNorm)) continue;
    }

    shown += 1;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'gallery-card';
    btn.setAttribute('data-area', displayCat);
    const isUserModel = typeof ex.__userIndex === 'number';
    btn.innerHTML = `<strong>${displayName}</strong><code>d${xVar}/d${tVar} = ${expr}</code><small>${displayCat}${paramsStr ? ` · ${paramsStr}` : ''}${isUserModel ? ' · Botão direito para apagar' : ''}</small>`;
    if (isUserModel) {
      btn.addEventListener('contextmenu', (ev) => {
        ev.preventDefault();
        const cur = loadUserModels();
        cur.splice(ex.__userIndex, 1);
        saveUserModels(cur);
        populateGallery();
      });
    }
    btn.addEventListener('click', () => {
      els.odeInput.value = expr;
      els.paramsInput.value = paramsStr;
      els.indepVar.value = tVar;
      els.depVar.value = xVar;
      els.tMin.value = String(t0);
      els.tMax.value = String(t1);
      els.xMin.value = String(x0);
      els.xMax.value = String(x1);

      // Apaga soluções, equilíbrios e isóclinas do modelo anterior
      state.trajectories = [];
      state.equilibria = [];
      state.isoclineCoords = null;

      // Fecha painéis e desativa botões/estados ativos de análise
      const chkIso = document.getElementById('chk-show-isocline');
      if (chkIso) chkIso.checked = false;
      if (els.panelIsoclines) els.panelIsoclines.hidden = true;
      if (els.panelSliders) els.panelSliders.hidden = true;
      const pPhase = document.getElementById('panel-phase');
      if (pPhase) pPhase.hidden = true;

      document
        .querySelectorAll('#btn-isoclines, #btn-equilibria, #btn-phase-line, #btn-toggle-sliders, [data-tool-btn]')
        .forEach((b) => {
          b.classList.remove('active', 'is-active', 'selected');
          if (b.hasAttribute('aria-pressed')) b.setAttribute('aria-pressed', 'false');
        });

      els.dialogGallery.close();
      rebuildSliders();
      recomputeAll(false);
    });
    els.galleryList.appendChild(btn);
  }

  if (shown === 0) {
    const empty = document.createElement('div');
    empty.className = 'gallery-empty';
    empty.textContent = i18n.t('gallery.empty');
    els.galleryList.appendChild(empty);
  }
}

function setupGalleryControls() {
  const filterBtns = document.querySelectorAll('#gallery-filters .gallery-filter-btn, .gallery-filters .gallery-filter-btn');
  const searchInput = document.getElementById('gallery-search');

  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      gallerySelectedArea = btn.getAttribute('data-area') || 'all';
      filterBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
      populateGallery();
    });
  });

  searchInput?.addEventListener('input', (ev) => {
    gallerySearchQuery = ev.target.value || '';
    populateGallery();
  });

  els.btnGallery?.addEventListener('click', () => {
    if (searchInput && !searchInput.value) {
      populateGallery();
    } else if (searchInput) {
      searchInput.focus();
    }
  });

  const nameInputKey = document.getElementById('user-model-name');
  nameInputKey?.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') {
      ev.preventDefault();
      document.getElementById('btn-save-user-model')?.click();
    }
  });
  const exportBtn = document.getElementById('btn-export-user-models');
  const importBtn = document.getElementById('btn-import-user-models');
  const importFile = document.getElementById('file-import-user-models');

  if (exportBtn && !exportBtn.dataset.bound) {
    exportBtn.dataset.bound = '1';
    exportBtn.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const models = loadUserModels();
      const payload = JSON.stringify({
        app: 'dfieldX',
        version: '2.0',
        exportedAt: new Date().toISOString(),
        models,
      }, null, 2);
      const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'dfieldx-meus-modelos.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  }

  if (importBtn && importFile && !importBtn.dataset.bound) {
    importBtn.dataset.bound = '1';
    importBtn.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      importFile.value = '';
      importFile.click();
    });

    importFile.addEventListener('change', async () => {
      const file = importFile.files && importFile.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        const rawList = Array.isArray(parsed)
          ? parsed
          : (Array.isArray(parsed?.models) ? parsed.models : []);
        const valid = rawList
          .filter((m) => m && typeof m.expr === 'string' && m.expr.trim().length > 0)
          .map((m, i) => ({
            name: String(m.name || `Modelo Importado ${i + 1}`).trim(),
            category: 'Meus Modelos',
            tVar: String(m.tVar || 't').trim() || 't',
            xVar: String(m.xVar || 'x').trim() || 'x',
            expr: m.expr.trim(),
            paramsStr: String(m.paramsStr || '').trim(),
            t0: Number.isFinite(Number(m.t0)) ? Number(m.t0) : -2,
            t1: Number.isFinite(Number(m.t1)) ? Number(m.t1) : 4,
            x0: Number.isFinite(Number(m.x0)) ? Number(m.x0) : -2,
            x1: Number.isFinite(Number(m.x1)) ? Number(m.x1) : 4,
          }));
        if (!valid.length) return;
        const cur = loadUserModels();
        const existingKeys = new Set(cur.map((x) => `${x.name}|${x.tVar}|${x.xVar}|${x.expr}|${x.paramsStr}`));
        const merged = [...cur];
        for (const item of valid) {
          const key = `${item.name}|${item.tVar}|${item.xVar}|${item.expr}|${item.paramsStr}`;
          if (!existingKeys.has(key)) {
            existingKeys.add(key);
            merged.unshift(item);
          }
        }
        saveUserModels(merged);
        gallerySelectedArea = 'Meus Modelos';
        document.querySelectorAll('#gallery-filters .gallery-filter-btn, .gallery-filters .gallery-filter-btn').forEach((b) => {
          b.classList.toggle('is-active', (b.getAttribute('data-area') || '') === 'Meus Modelos');
        });
        populateGallery();
      } catch (_) {}
    });
  }

  const saveBtn = document.getElementById('btn-save-user-model');
  const nameInput = document.getElementById('user-model-name');
  if (saveBtn && saveBtn.dataset.bound !== '2') {
    saveBtn.dataset.bound = '2';
    saveBtn.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const exprEl = document.getElementById('ode-input');
      const paramsEl = document.getElementById('params-input');
      const indepEl = document.getElementById('indep-var');
      const depEl = document.getElementById('dep-var');
      const tMinEl = document.getElementById('t-min');
      const tMaxEl = document.getElementById('t-max');
      const xMinEl = document.getElementById('x-min');
      const xMaxEl = document.getElementById('x-max');

      const expr = ((exprEl && exprEl.value) || (els.odeInput && els.odeInput.value) || '').trim();
      if (!expr) return;

      const typed = ((nameInput && nameInput.value) || '').trim();
      if (!typed) {
        if (nameInput) {
          nameInput.focus();
          nameInput.placeholder = i18n.t('gallery.name_required');
        }
        return;
      }
      if (nameInput) nameInput.placeholder = i18n.t('gallery.model_name_placeholder');
      const name = typed;
      const cur = loadUserModels();

      const newModel = {
        name,
        category: 'Meus Modelos',
        tVar: ((indepEl && indepEl.value) || 't').trim() || 't',
        xVar: ((depEl && depEl.value) || 'x').trim() || 'x',
        expr,
        paramsStr: ((paramsEl && paramsEl.value) || '').trim(),
        t0: Number((tMinEl && tMinEl.value) ?? -2),
        t1: Number((tMaxEl && tMaxEl.value) ?? 4),
        x0: Number((xMinEl && xMinEl.value) ?? -2),
        x1: Number((xMaxEl && xMaxEl.value) ?? 4),
      };

      cur.unshift(newModel);
      saveUserModels(cur);
      if (nameInput) nameInput.value = '';

      gallerySelectedArea = 'Meus Modelos';
      document.querySelectorAll('#gallery-filters .gallery-filter-btn, .gallery-filters .gallery-filter-btn').forEach((b) => {
        b.classList.toggle('is-active', (b.getAttribute('data-area') || '') === 'Meus Modelos');
      });
      populateGallery();
    });
  }
}

function setupFloatingPanels() {
  document.querySelectorAll('[data-close-panel]').forEach((btn) => {
    if (btn.dataset.closeBound === '1') return;
    btn.dataset.closeBound = '1';
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-close-panel');
      const panel = document.getElementById(id);
      if (panel) panel.hidden = true;
    });
  });

  document.querySelectorAll('[data-drag-target]').forEach((header) => {
    if (header.dataset.dragBound === '1') return;
    header.dataset.dragBound = '1';
    header.style.cursor = 'grab';
    header.style.touchAction = 'none';

    let dragging = false;
    let activePointerId = null;
    let offsetX = 0;
    let offsetY = 0;
    let currentPanel = null;

    const finishDrag = (ev) => {
      if (!dragging) return;
      if (ev && activePointerId !== null && ev.pointerId !== undefined && ev.pointerId !== activePointerId) {
        return;
      }
      dragging = false;
      header.style.cursor = 'grab';
      if (currentPanel) currentPanel.style.cursor = '';
      if (activePointerId !== null) {
        try {
          if (header.hasPointerCapture?.(activePointerId)) {
            header.releasePointerCapture(activePointerId);
          }
        } catch {}
      }
      activePointerId = null;
      currentPanel = null;
    };

    header.addEventListener('pointerdown', (ev) => {
      if (ev.button !== 0) return;
      if (ev.target && ev.target.closest('button, input, select, textarea, a')) return;
      const panel = document.getElementById(header.getAttribute('data-drag-target'));
      if (!panel) return;

      const rect = panel.getBoundingClientRect();
      dragging = true;
      activePointerId = ev.pointerId;
      currentPanel = panel;
      offsetX = ev.clientX - rect.left;
      offsetY = ev.clientY - rect.top;

      panel.style.position = 'fixed';
      panel.style.left = `${rect.left}px`;
      panel.style.top = `${rect.top}px`;
      panel.style.right = 'auto';
      panel.style.bottom = 'auto';
      panel.style.zIndex = '45';
      header.style.cursor = 'grabbing';

      try { header.setPointerCapture?.(ev.pointerId); } catch {}
    });

    header.addEventListener('pointermove', (ev) => {
      if (!dragging || !currentPanel) return;
      if (activePointerId !== null && ev.pointerId !== activePointerId) return;
      const maxX = Math.max(8, window.innerWidth - currentPanel.offsetWidth - 8);
      const maxY = Math.max(8, window.innerHeight - currentPanel.offsetHeight - 8);
      const nextX = Math.min(maxX, Math.max(8, ev.clientX - offsetX));
      const nextY = Math.min(maxY, Math.max(8, ev.clientY - offsetY));
      currentPanel.style.left = `${nextX}px`;
      currentPanel.style.top = `${nextY}px`;
    });

    header.addEventListener('pointerup', finishDrag);
    header.addEventListener('pointercancel', finishDrag);
    header.addEventListener('lostpointercapture', finishDrag);
  });
}



function syncAboutLanguage(langCode) {
  const dlg = document.getElementById('dialog-about');
  if (!dlg) return;
  const body = dlg.querySelector('.modal-body');
  if (!body) return;
  const active = String(langCode || document.documentElement.lang || 'en').toLowerCase().split(/[-_]/)[0];
  const tpl = document.getElementById('about-tpl-' + active) || document.getElementById('about-tpl-en') || document.getElementById('about-tpl-pt');
  if (!tpl) return;
  body.innerHTML = '';
  body.appendChild(tpl.content.cloneNode(true));
  if (typeof renderSimpleLatexInGuide === 'function') {
    renderSimpleLatexInGuide(dlg);
  }
}

function syncGuideLanguage(langCode) {
  const dlg = document.getElementById('dialog-guide');
  if (!dlg) return;
  const body = dlg.querySelector('.guide-scroll-body');
  const hdr = dlg.querySelector('.modal-header h3');
  if (!body) return;
  const active = String(langCode || document.documentElement.lang || 'en').toLowerCase().split(/[-_]/)[0];
  const tpl = document.getElementById('guide-tpl-' + active) || document.getElementById('guide-tpl-en') || document.getElementById('guide-tpl-pt');
  if (!tpl) return;
  if (hdr && tpl.dataset && tpl.dataset.guideTitle) {
    hdr.textContent = tpl.dataset.guideTitle;
  }
  body.innerHTML = '';
  body.appendChild(tpl.content.cloneNode(true));
  if (typeof renderSimpleLatexInGuide === 'function') {
    renderSimpleLatexInGuide(dlg);
  }
}

function renderSimpleLatexInGuide(container) {
  if (!container) return;

  const applyKatex = () => {
    const katex = window.katex;
    if (!katex) return false;

    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
    const nodes = [];
    let n;
    while ((n = walker.nextNode())) {
      const parentTag = n.parentElement && n.parentElement.tagName;
      if (parentTag && (parentTag === 'SCRIPT' || parentTag === 'STYLE' || parentTag === 'TEXTAREA' || n.parentElement.closest('.katex'))) {
        continue;
      }
      if (n.nodeValue && (n.nodeValue.includes('\\(') || n.nodeValue.includes('\\[') || n.nodeValue.includes('$'))) {
        nodes.push(n);
      }
    }

    for (const textNode of nodes) {
      const txt = textNode.nodeValue.replace(/\\\\([(\[$])/g, '\\$1');
      const parts = txt.split(/(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\))/g);
      if (parts.length <= 1) continue;

      const frag = document.createDocumentFragment();
      for (const part of parts) {
        if (!part) continue;
        let tex = null;
        let displayMode = false;

        if (part.startsWith('$$') && part.endsWith('$$') && part.length > 4) {
          tex = part.slice(2, -2);
          displayMode = true;
        } else if (part.startsWith('\\[') && part.endsWith('\\]') && part.length > 4) {
          tex = part.slice(2, -2);
          displayMode = true;
        } else if (part.startsWith('\\(') && part.endsWith('\\)') && part.length > 4) {
          tex = part.slice(2, -2);
          displayMode = false;
        } else if (part.startsWith('$') && part.endsWith('$') && part.length > 2) {
          tex = part.slice(1, -1);
          displayMode = false;
        }

        if (tex !== null) {
          const el = document.createElement(displayMode ? 'div' : 'span');
          if (displayMode) el.className = 'math-block katex-block-wrap';
          el.style.overflow = 'visible';
          try {
            katex.render(tex.trim(), el, {
              displayMode,
              throwOnError: false,
              strict: false
            });
            frag.appendChild(el);
            continue;
          } catch (_err) {
            // Se falhar, cai no texto original
          }
        }
        frag.appendChild(document.createTextNode(part));
      }
      textNode.parentNode.replaceChild(frag, textNode);
    }
    return true;
  };

  if (applyKatex()) return;

  if (!window.__katexLoadingPromise) {
    window.__katexLoadingPromise = new Promise((resolve) => {
      const existing = document.querySelector('script[data-katex-local="1"]');
      if (existing) {
        existing.addEventListener('load', () => resolve(true), { once: true });
        existing.addEventListener('error', () => resolve(false), { once: true });
        return;
      }
      const s = document.createElement('script');
      s.src = './vendor/katex/katex.min.js';
      s.async = true;
      s.dataset.katexLocal = '1';
      s.onload = () => resolve(true);
      s.onerror = () => resolve(false);
      document.head.appendChild(s);
    });
  }

  window.__katexLoadingPromise.then((ok) => {
    if (ok) applyKatex();
  });
  // Converte *texto* simples em <em> fora de blocos matemáticos
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  const nodes = [];
  let n;
  while ((n = walker.nextNode())) {
    const tag = n.parentElement?.tagName;
    if (!tag || ['SCRIPT','STYLE','CODE','PRE','TEXTAREA'].includes(tag)) continue;
    if (/\*[^*\n]+\*/.test(n.nodeValue)) nodes.push(n);
  }
  for (const t of nodes) {
    const span = document.createElement('span');
    span.innerHTML = t.nodeValue.replace(/\*([^ *][^*\n]*?[^ *])\*/g, '<em>$1</em>');
    t.replaceWith(...span.childNodes);
  }
}
function init() {
  for (const sel of els.localeSelects) {
    if (!sel) continue;
    for (const loc of SUPPORTED_LOCALES) {
      const opt = document.createElement('option');
      opt.value = loc.code;
      opt.textContent = loc.label;
      sel.appendChild(opt);
    }
    sel.addEventListener('change', () => applyLocale(sel.value, { persist: true }));
  }

  applyLocale(i18n.locale, { persist: false });
  populateGallery();
  setupFloatingPanels();
  rebuildSliders();

  els.btnEnterApp.addEventListener('click', async () => {
    els.lobbyView.hidden = true;
    els.appView.hidden = false;
    await recomputeAll(true);
    requestAnimationFrame(() => renderCanvas());
    setTimeout(() => renderCanvas(), 150);
  });

  els.btnBackLobby.addEventListener('click', () => {
    els.appView.hidden = true;
    els.lobbyView.hidden = false;
  });

  els.btnPlot.addEventListener('click', () => {
    rebuildSliders();
    recomputeAll(true);
  });

  els.btnGallery.addEventListener('click', () => els.dialogGallery.showModal());
  document.getElementById('btn-open-guide')?.addEventListener('click', () => { syncGuideLanguage(document.documentElement.lang); els.dialogGuide.showModal(); });
  document.getElementById('btn-open-guide-lobby')?.addEventListener('click', () => { syncGuideLanguage(document.documentElement.lang); els.dialogGuide.showModal(); });
  document.getElementById('btn-open-about')?.addEventListener('click', () => { syncAboutLanguage(document.documentElement.lang); els.dialogAbout.showModal(); });
  document.getElementById('btn-open-about-lobby')?.addEventListener('click', () => { syncAboutLanguage(document.documentElement.lang); els.dialogAbout.showModal(); });

  document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dlg = document.getElementById(btn.getAttribute('data-close-dialog'));
      if (dlg) dlg.close();
    });
  });

  els.btnToggleSliders.addEventListener('click', () => {
    rebuildSliders();
    enableFloatingDrag(els.panelSliders);
    els.panelSliders.hidden = !els.panelSliders.hidden;
  });

  els.panelSliders?.addEventListener('dblclick', (ev) => {
    const input = ev.target?.closest('input[type="range"]');
    if (!input) return;
    const key = input.dataset.param || input.name || '';
  });

  const syncIsoclinePanelVisibility = () => {
    const isOpen = !els.panelIsoclines.hidden;
    if (els.chkShowIsocline) els.chkShowIsocline.checked = isOpen;
    if (!isOpen) {
      state.isoclineCoords = new Float64Array(0);
      renderCanvas();
    } else {
      updateFieldAndIsocline();
    }
  };

  els.btnToggleIsoclines.addEventListener('click', () => {
    els.panelIsoclines.hidden = !els.panelIsoclines.hidden;
    syncIsoclinePanelVisibility();
  });

  els.panelIsoclines?.querySelector('[data-close-panel]')?.addEventListener('click', () => {
    requestAnimationFrame(() => syncIsoclinePanelVisibility());
  });

  els.isoclineC.addEventListener('input', () => {
    els.isoclineCVal.textContent = Number(els.isoclineC.value).toFixed(2);
    if (els.chkShowIsocline.checked) updateFieldAndIsocline();
  });

  els.chkShowIsocline.addEventListener('change', () => updateFieldAndIsocline());
  els.chkLockZero.addEventListener('change', () => {
    if (els.chkLockZero.checked) {
      els.isoclineC.value = '0';
      els.isoclineCVal.textContent = '0.00';
      els.isoclineC.disabled = true;
      els.chkShowIsocline.checked = true;
    } else {
      els.isoclineC.disabled = false;
    }
    updateFieldAndIsocline();
  });

  els.btnEquilibria.addEventListener('click', async () => {
    const cfg = getCurrentConfig();
    const gen = pool.generationId;
    try {
      const res = await pool.runJob(
        'equilibria',
        {
          ...cfg,
          tRef: 0.5 * (cfg.bounds.tMin + cfg.bounds.tMax),
          samples: 400,
        },
        { generationId: gen }
      );
      if (!res.stale && res.data) {
        if (res.data.autonomous === false) {
          state.equilibria = [];
          els.statusBar.textContent = i18n.t('status.non_autonomous_eq');
          renderCanvas();
          return;
        }
        const roots = Array.isArray(res.data.roots) ? res.data.roots : [];
        state.equilibria = roots;
        const listText = roots.length
          ? roots
              .filter((r) => r && Number.isFinite(r.x))
              .map((r) => `x = ${Math.abs(r.x) < 1e-9 ? 0 : Number(r.x.toFixed(4))}`)
              .join(', ')
          : '—';
        els.statusBar.textContent = i18n.t('status.equilibria_found', { count: roots.length, list: listText });
        renderCanvas();
      }
    } catch (err) {
      els.statusBar.textContent = i18n.t('status.error', { msg: err.message });
    }
  });

  els.btnClearCurves.addEventListener('click', () => {
    state.trajectories = [];
    state.equilibria = [];
    renderCanvas();
  });

  els.btnDismissHeavy.addEventListener('click', () => triggerHeavyLoadBanner(false));

  els.canvas.addEventListener('click', (ev) => {
    const rect = els.canvas.getBoundingClientRect();
    const px = ev.clientX - rect.left;
    const py = ev.clientY - rect.top;
    const { bounds } = getCurrentConfig();
    const [t0, x0] = canvasToWorld(px, py, bounds, rect.width, rect.height);
    addTrajectory(t0, x0);
  });

  window.addEventListener('resize', () => renderCanvas());
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => {
      if (!els.appView.hidden) renderCanvas();
    });
    ro.observe(els.canvas);
  }

  window.addEventListener('beforeinstallprompt', (ev) => {
    ev.preventDefault();
    state.deferredInstallPrompt = ev;
    for (const btn of els.installBtns) {
      if (btn) btn.hidden = false;
    }
  });

  for (const btn of els.installBtns) {
    if (!btn) continue;
    btn.addEventListener('click', async () => {
      if (!state.deferredInstallPrompt) return;
      state.deferredInstallPrompt.prompt();
      await state.deferredInstallPrompt.userChoice;
      state.deferredInstallPrompt = null;
      for (const b of els.installBtns) {
        if (b) b.hidden = true;
      }
    });
  }

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

init();

// Controles adicionais da interface clássica do dfieldX
(function setupClassicControls() {
  const icT0 = document.getElementById('ic-t0');
  const icX0 = document.getElementById('ic-x0');
  const btnTraceIc = document.getElementById('btn-trace-ic');
  const btnExportPng = document.getElementById('btn-export-png');
  const btnExportSvg = document.getElementById('btn-export-svg');
  const btnExportCsv = document.getElementById('btn-export-csv');
  const btnExportJson = document.getElementById('btn-export-json');

  function collectTrajectoryRows() {
    const rows = [];
    const list = Array.isArray(state.trajectories) ? state.trajectories : [];
    list.forEach((tr, idx) => {
      const seedT = tr && tr.seed ? tr.seed.t0 : '';
      const seedX = tr && tr.seed ? tr.seed.x0 : '';
      for (const branch of ['backward', 'forward']) {
        const arr = tr && tr[branch];
        const reason = branch === 'forward' ? (tr?.forwardReason || '') : (tr?.backwardReason || '');
        if (!arr || !arr.length) continue;
        for (let i = 0; i + 1 < arr.length; i += 2) {
          rows.push({
            curve_id: idx + 1,
            branch,
            seed_t0: seedT,
            seed_x0: seedX,
            t: arr[i],
            x: arr[i + 1],
            stop_reason: reason,
          });
        }
      }
    });
    return rows;
  }

  function triggerDownload(content, mime, filename) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  if (btnExportCsv) {
    btnExportCsv.addEventListener('click', () => {
      const rows = collectTrajectoryRows();
      if (!rows.length) {
        if (els.statusBar) els.statusBar.textContent = i18n.t('status.no_trajectories_export');
        return;
      }
      const header = 'curve_id,branch,seed_t0,seed_x0,t,x,stop_reason';
      const lines = rows.map((r) =>
        [r.curve_id, r.branch, r.seed_t0, r.seed_x0, r.t, r.x, JSON.stringify(String(r.stop_reason))].join(',')
      );
      triggerDownload('\uFEFF' + [header, ...lines].join('\n'), 'text/csv;charset=utf-8;', 'dfieldx-trajectories.csv');
    });
  }

  if (btnExportJson) {
    btnExportJson.addEventListener('click', () => {
      const list = Array.isArray(state.trajectories) ? state.trajectories : [];
      const rows = collectTrajectoryRows();
      if (!rows.length) {
        if (els.statusBar) els.statusBar.textContent = i18n.t('status.no_trajectories_export');
        return;
      }
      const payload = {
        app: 'dfieldX',
        version: '2.0',
        exported_at: new Date().toISOString(),
        trajectory_count: list.length,
        trajectories: list.map((tr, idx) => ({
          curve_id: idx + 1,
          seed: tr?.seed || null,
          color: tr?.color || null,
          forwardReason: tr?.forwardReason || null,
          backwardReason: tr?.backwardReason || null,
        })),
        points: rows,
      };
      triggerDownload(JSON.stringify(payload, null, 2), 'application/json;charset=utf-8;', 'dfieldx-trajectories.json');
    });
  }
  const btnBgMode = document.getElementById('btn-bg-mode');
  const syncBgButton = () => {
    updateBgModeButton();
  };
  syncBgButton();
  btnBgMode?.addEventListener('click', () => {
    const idx = BG_MODE_KEYS.findIndex((m) => m.id === (state.bgMode || 'black'));
    const next = BG_MODE_KEYS[(idx + 1) % BG_MODE_KEYS.length];
    state.bgMode = next.id;
    syncBgButton();
    if (typeof renderCanvas === 'function') renderCanvas();
    else if (typeof scheduleRecompute === 'function') scheduleRecompute(true);
  });

  // Alternador de tema Claro / Escuro compartilhado com o portal Suíte EDO
  const SUITE_THEME_KEY = 'suite-edo-theme';
  const applyUiTheme = (theme, { syncCanvas = true, persist = true } = {}) => {
    const nextTheme = theme === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', nextTheme);
    if (persist) {
      try {
        localStorage.setItem(SUITE_THEME_KEY, nextTheme);
      } catch (_) {}
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', nextTheme === 'light' ? '#f8fafc' : '#25282e');
    }
    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      btn.setAttribute('aria-pressed', nextTheme === 'light' ? 'true' : 'false');
      const icon = btn.querySelector('.theme-icon');
      if (icon) icon.textContent = nextTheme === 'light' ? '☾' : '☀';
    });
    if (syncCanvas) {
      state.bgMode = nextTheme === 'light' ? 'white' : 'black';
      syncBgButton();
      if (typeof renderCanvas === 'function') renderCanvas();
      else if (typeof scheduleRecompute === 'function') scheduleRecompute(true);
    }
    const phasePanelEl = document.getElementById('panel-phase');
    try {
      if (typeof renderPhaseLinePanel === 'function' && phasePanelEl && !phasePanelEl.hidden) {
        renderPhaseLinePanel({ forceOpen: false });
      }
    } catch (_) {}
  };

  let initialUiTheme = document.documentElement.getAttribute('data-theme') || 'dark';
  try {
    const savedTheme = localStorage.getItem(SUITE_THEME_KEY);
    if (savedTheme === 'light' || savedTheme === 'dark') initialUiTheme = savedTheme;
  } catch (_) {}
  applyUiTheme(initialUiTheme, { syncCanvas: true, persist: false });

  document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
      applyUiTheme(current === 'light' ? 'dark' : 'light', { syncCanvas: true, persist: true });
    });
  });
  const btnPhaseLine = document.getElementById('btn-phase-line');
  const panelPhase = document.getElementById('panel-phase');
  const cursorCoords = document.getElementById('cursor-coords');
  const btnFontDec = document.getElementById('btn-font-dec');
  const btnFontReset = document.getElementById('btn-font-reset');
  const btnFontInc = document.getElementById('btn-font-inc');
  const fontZoomLabel = document.getElementById('font-zoom-label');
  const UI_SCALE_KEY = 'dfieldx_web_ui_scale';
  const UI_SCALE_MIN = 0.8;
  const UI_SCALE_MAX = 1.4;
  const clampScale = (val) => Math.min(UI_SCALE_MAX, Math.max(UI_SCALE_MIN, Math.round(val * 100) / 100));

  let uiScale = 1.0;
  try {
    const saved = parseFloat(localStorage.getItem(UI_SCALE_KEY));
    if (Number.isFinite(saved)) uiScale = clampScale(saved);
  } catch (_) {}

  const applyScale = (shouldRender = true) => {
    uiScale = clampScale(uiScale);
    document.documentElement.style.setProperty('--ui-scale', uiScale.toFixed(2));
    if (fontZoomLabel) fontZoomLabel.textContent = `${Math.round(uiScale * 100)}%`;
    if (btnFontDec) btnFontDec.disabled = uiScale <= UI_SCALE_MIN + 1e-6;
    if (btnFontInc) btnFontInc.disabled = uiScale >= UI_SCALE_MAX - 1e-6;
    try {
      localStorage.setItem(UI_SCALE_KEY, uiScale.toFixed(2));
    } catch (_) {}
    if (shouldRender && typeof renderCanvas === 'function') renderCanvas();
  };


  btnFontDec?.addEventListener('click', () => {
    uiScale = Math.max(0.8, uiScale - 0.1);
    applyScale(false);
  });
  btnFontReset?.addEventListener('click', () => {
    uiScale = 1.0;
    applyScale();
  });
  btnFontInc?.addEventListener('click', () => {
    uiScale = Math.min(1.4, uiScale + 0.1);
    applyScale();
  });


  document.querySelectorAll('dialog [data-close-modal], dialog .btn-close-modal, dialog button[aria-label*="Fechar" i], dialog button[aria-label*="Close" i]').forEach((el) => {
    el.addEventListener('click', (ev) => {
      const dlg = ev.currentTarget.closest('dialog');
      if (dlg && typeof dlg.close === 'function') dlg.close();
    });
  });

  // Coordenadas do cursor em tempo real
  els.canvas?.addEventListener('mousemove', (ev) => {
    if (!cursorCoords) return;
    const rect = els.canvas.getBoundingClientRect();
    const cfg = getCurrentConfig();
    const [t, x] = canvasToWorld(ev.clientX - rect.left, ev.clientY - rect.top, cfg.bounds, rect.width, rect.height);
    const iv = cfg.independentVar || 't';
    const dv = cfg.dependentVar || 'x';
    cursorCoords.textContent = `${iv}: ${t.toFixed(3)} | ${dv}: ${x.toFixed(3)}`;
  });

  els.canvas?.addEventListener('click', (ev) => {
    const rect = els.canvas.getBoundingClientRect();
    const cfg = getCurrentConfig();
    const [t, x] = canvasToWorld(ev.clientX - rect.left, ev.clientY - rect.top, cfg.bounds, rect.width, rect.height);
    if (icT0) icT0.value = t.toFixed(3);
    if (icX0) icX0.value = x.toFixed(3);
  });

  // Traçar curva a partir da condição inicial (t0, x0)
  btnTraceIc?.addEventListener('click', () => {
    const t0 = Number(icT0?.value);
    const x0 = Number(icX0?.value);
    if (Number.isFinite(t0) && Number.isFinite(x0)) {
      addTrajectory(t0, x0);
    }
  });

  // Exportar PNG
  btnExportPng?.addEventListener('click', async () => {
    if (!els.canvas) return;
    const scale = 3;
    const baseW = els.canvas.width;
    const baseH = els.canvas.height;
    const curBg = state.bgMode || 'black';

    const off = document.createElement('canvas');
    off.width = Math.max(1, Math.round(baseW * scale));
    off.height = Math.max(1, Math.round(baseH * scale));
    const octx = off.getContext('2d');

    if (curBg === 'transparent') {
      octx.clearRect(0, 0, off.width, off.height);
    }
    octx.save();
    octx.scale(scale, scale);
    octx.drawImage(els.canvas, 0, 0, baseW, baseH);
    octx.restore();

    if (curBg === 'transparent') {
      const imgData = octx.getImageData(0, 0, off.width, off.height);
      const d = imgData.data;
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i], g = d[i + 1], b = d[i + 2];
        if ((r === 38 && g === 43 && b === 51) || (r === 30 && g === 34 && b === 41)) {
          d[i + 3] = 0;
        }
      }
      octx.putImageData(imgData, 0, 0);
    }

    const link = document.createElement('a');
    link.download = 'dfieldX-campo-300dpi.png';

    const blob = await new Promise((resolve) => off.toBlob(resolve, 'image/png'));
    if (blob) {
      const rawBuf = new Uint8Array(await blob.arrayBuffer());
      const dpiBuf = embedPngDpiDfield(rawBuf, 300);
      const finalBlob = new Blob([dpiBuf], { type: 'image/png' });
      const url = URL.createObjectURL(finalBlob);
      link.href = url;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } else {
      link.href = off.toDataURL('image/png');
      link.click();
    }
  });

  // Exportar SVG vetorial do campo e trajetórias
  btnExportSvg?.addEventListener('click', () => {
    const cfg = getCurrentConfig();
    const { bounds } = cfg;
    const W = 960;
    const H = 640;
    const mapX = (t) => ((t - bounds.tMin) / (bounds.tMax - bounds.tMin)) * W;
    const mapY = (x) => H - ((x - bounds.xMin) / (bounds.xMax - bounds.xMin)) * H;

    const lines = [];
    const segs = state.fieldSegments;
    for (let i = 0; i + 3 < segs.length; i += 4) {
      lines.push(`<line x1="${mapX(segs[i]).toFixed(2)}" y1="${mapY(segs[i + 1]).toFixed(2)}" x2="${mapX(segs[i + 2]).toFixed(2)}" y2="${mapY(segs[i + 3]).toFixed(2)}" />`);
    }

    const curves = [];
    for (let idx = 0; idx < state.trajectories.length; idx += 1) {
      const tr = state.trajectories[idx];
      const strokeColor = tr.color || TRAJECTORY_COLORS[idx % TRAJECTORY_COLORS.length];
      const pts = [];
      forEachOrderedTrajectoryPoint(tr, (tv, xv) => {
        if (!Number.isFinite(tv) || !Number.isFinite(xv)) return;
        pts.push(`${mapX(tv).toFixed(2)},${mapY(xv).toFixed(2)}`);
      });
      if (pts.length >= 2) {
        curves.push(`<polyline fill="none" stroke="${strokeColor}" stroke-width="2" points="${pts.join(" ")}" />`);
      }
    }

    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
${(state.bgMode || 'black') === 'black'
  ? '  <rect width="100%" height="100%" fill="#1c1f24" />\n'
  : (state.bgMode === 'white'
      ? '  <rect width="100%" height="100%" fill="#ffffff" />\n'
      : '')}  <g stroke="${(state.bgMode || 'black') === 'white' ? '#1e293b' : (state.bgMode === 'transparent' ? '#475569' : '#cbd5e1')}" stroke-opacity="0.75" stroke-width="1.3">${lines.join('')}</g>
  <g>${curves.join('')}</g>
</svg>`;
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = 'dfieldX-campo.svg';
    link.href = url;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  // Painel x' vs x (Retrato de Fase 1D)
  // phaseViewRange guarda { xMin, xMax, yMin, yMax, lockY } quando há zoom/pan no mini-gráfico
  let phaseViewRange = null;
  let lastPhaseExprKey = '';

  const fmtRootLabel = (val) => {
    if (!Number.isFinite(val)) return '';
    const clean = Math.abs(val) < 1e-7 ? 0 : Number(val.toFixed(2));
    return String(clean);
  };

  const getExprKey = (cfg) =>
    `${cfg.independentVar || 't'}|${cfg.dependentVar || 'x'}|${cfg.expression || ''}`;

  const computeAutoYRange = (fn, tMin, xMin, xMax, samples = 220) => {
    let minV = Infinity;
    let maxV = -Infinity;
    for (let i = 0; i <= samples; i++) {
      const xv = xMin + (i / samples) * (xMax - xMin);
      const yv = fn(tMin, xv);
      if (Number.isFinite(yv)) {
        if (yv < minV) minV = yv;
        if (yv > maxV) maxV = yv;
      }
    }
    if (!Number.isFinite(minV) || !Number.isFinite(maxV) || minV === maxV) {
      minV = -1;
      maxV = 1;
    }
    const pad = (maxV - minV) * 0.16;
    return { yMin: minV - pad, yMax: maxV + pad };
  };

  const renderPhaseLinePanel = async ({ forceOpen = false, resetRange = false, autoY = true } = {}) => {
    if (!panelPhase) return;
    if (!forceOpen && panelPhase.hidden) return;

    try {
      const mod = await import('./math-expr.js');
      const mod1d = await import('./analysis-1d.js');
      const cfg = getCurrentConfig();
      const fn = mod.compileODEFunction(cfg.expression, {
        independentVar: cfg.independentVar || 't',
        dependentVar: cfg.dependentVar || 'x',
        parameters: cfg.parameters || {},
      });
      const { tMin, tMax, xMin: cfgXMin, xMax: cfgXMax } = cfg.bounds;

      if (typeof mod1d.isAutonomous1D === 'function' && !mod1d.isAutonomous1D(fn, { tMin, tMax, xMin: cfgXMin, xMax: cfgXMax })) {
        panelPhase.hidden = true;
        phaseViewRange = null;
        if (els.statusBar) {
          els.statusBar.textContent = i18n.t('status.non_autonomous_phase');
        }
        return;
      }

      const exprKey = getExprKey(cfg);
      if (resetRange || exprKey !== lastPhaseExprKey) {
        phaseViewRange = null;
        lastPhaseExprKey = exprKey;
      }

      const wasHidden = panelPhase.hidden;
      panelPhase.hidden = false;

      const leftCol =
        document.querySelector('.sidebar, .controls-panel, .left-panel, aside') ||
        document.querySelector('#btn-equilibria')?.closest('div[class*="panel"], aside, section');
      const leftW = leftCol ? leftCol.getBoundingClientRect().width : 280;
      const targetW = Math.max(170, Math.min(265, Math.floor(leftW - 24)));

      panelPhase.style.width = `${targetW}px`;
      panelPhase.style.maxWidth = `${targetW}px`;

      if (forceOpen && (wasHidden || (!panelPhase.style.left && !panelPhase.style.top))) {
        panelPhase.style.left = 'auto';
        panelPhase.style.top = 'auto';
        panelPhase.style.right = '16px';
        panelPhase.style.bottom = '42px';
      }

      const noteEl = panelPhase.querySelector('.panel-note, p, small');
      if (noteEl && /corte instantâneo|t\s*=\s*t/i.test(noteEl.textContent || '')) {
        noteEl.textContent = 'EDO autônoma: eixos x=0 e f(x)=0; scroll e arraste dir. 2D no gráfico.';
      }

      const phaseCanvas = document.getElementById('phase-canvas');
      if (!phaseCanvas) return;
      const innerW = Math.max(146, targetW - 24);
      const innerH = Math.max(115, Math.round(innerW * 0.62));
      phaseCanvas.style.width = `${innerW}px`;
      phaseCanvas.style.height = `${innerH}px`;
      phaseCanvas.style.touchAction = 'none';
      phaseCanvas.style.userSelect = 'none';
      phaseCanvas.width = innerW;
      phaseCanvas.height = innerH;

      const viewXMin = phaseViewRange ? phaseViewRange.xMin : cfgXMin;
      const viewXMax = phaseViewRange ? phaseViewRange.xMax : cfgXMax;

      let viewYMin;
      let viewYMax;
      if (phaseViewRange && phaseViewRange.lockY && Number.isFinite(phaseViewRange.yMin) && Number.isFinite(phaseViewRange.yMax)) {
        viewYMin = phaseViewRange.yMin;
        viewYMax = phaseViewRange.yMax;
      } else {
        const yRange = computeAutoYRange(fn, tMin, viewXMin, viewXMax, 220);
        viewYMin = yRange.yMin;
        viewYMax = yRange.yMax;
        if (phaseViewRange) {
          phaseViewRange.yMin = viewYMin;
          phaseViewRange.yMax = viewYMax;
          phaseViewRange.lockY = true;
        } else {
          phaseViewRange = { xMin: viewXMin, xMax: viewXMax, yMin: viewYMin, yMax: viewYMax, lockY: true };
        }
      }

      const ctx = phaseCanvas.getContext('2d');
      const pw = phaseCanvas.width;
      const ph = phaseCanvas.height;
      const isLightUi = document.documentElement.getAttribute('data-theme') === 'light';
      ctx.fillStyle = isLightUi ? '#ffffff' : '#181b20';
      ctx.fillRect(0, 0, pw, ph);

      const samples = 220;
      const ys = [];
      for (let i = 0; i <= samples; i++) {
        const xv = viewXMin + (i / samples) * (viewXMax - viewXMin);
        ys.push([xv, fn(tMin, xv)]);
      }

      const mapX = (xv) => ((xv - viewXMin) / (viewXMax - viewXMin)) * pw;
      const mapY = (yv) => ph - ((yv - viewYMin) / (viewYMax - viewYMin)) * ph;

      // Eixo vertical x = 0
      if (viewXMin <= 0 && viewXMax >= 0) {
        const x0 = mapX(0);
        if (Number.isFinite(x0)) {
          ctx.strokeStyle = isLightUi ? 'rgba(51, 65, 85, 0.45)' : 'rgba(203, 213, 225, 0.55)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(x0, 0);
          ctx.lineTo(x0, ph);
          ctx.stroke();
        }
      }

      // Eixo horizontal f(x) = 0 em ciano
      let y0 = null;
      if (viewYMin <= 0 && viewYMax >= 0) {
        y0 = mapY(0);
        ctx.strokeStyle = isLightUi ? '#0284c7' : '#00bcd4';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, y0);
        ctx.lineTo(pw, y0);
        ctx.stroke();
      }

      // Curva x' = f(x)
      ctx.strokeStyle = isLightUi ? '#15803d' : '#4ade80';
      ctx.lineWidth = 2;
      ctx.beginPath();
      let started = false;
      for (const [xv, yv] of ys) {
        if (!Number.isFinite(yv)) {
          started = false;
          continue;
        }
        const px = mapX(xv);
        const py = mapY(yv);
        if (!started) {
          ctx.moveTo(px, py);
          started = true;
        } else {
          ctx.lineTo(px, py);
        }
      }
      ctx.stroke();

      // Raízes / Equilíbrios marcados sobre o eixo f(x) = 0
      if (y0 !== null && typeof mod1d.findEquilibria1D === 'function') {
        const roots = mod1d.findEquilibria1D(fn, {
          tRef: 0.5 * (tMin + tMax),
          tMin,
          tMax,
          xMin: viewXMin,
          xMax: viewXMax,
          samples: 600,
        });

        ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'center';
        for (const eq of roots) {
          if (!eq || !Number.isFinite(eq.x)) continue;
          const px = mapX(eq.x);
          const color =
            eq.stability === 'stable'
              ? '#22c55e'
              : eq.stability === 'unstable'
                ? '#ef4444'
                : '#f59e0b';

          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(px, y0, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#181b20';
          ctx.lineWidth = 1.2;
          ctx.stroke();

          const label = fmtRootLabel(eq.x);
          const labelY = y0 > 22 ? y0 - 9 : Math.min(ph - 5, y0 + 13);
          const clampedX = Math.max(16, Math.min(pw - 16, px));
          ctx.fillStyle = color;
          ctx.fillText(label, clampedX, labelY);
        }
      }
    } catch (e) {
      panelPhase.hidden = false;
      const phaseCanvas = document.getElementById('phase-canvas');
      if (phaseCanvas) {
        const ctx = phaseCanvas.getContext('2d');
        ctx.fillStyle = '#181b20';
        ctx.fillRect(0, 0, phaseCanvas.width, phaseCanvas.height);
        ctx.fillStyle = '#f87171';
        ctx.font = '12px sans-serif';
        ctx.fillText(String(e.message || e), 10, 24);
      }
    }
  };

  const attachPhasePanZoom = () => {
    const phaseCanvas = document.getElementById('phase-canvas');
    if (!phaseCanvas || phaseCanvas.dataset.phasePanZoomBound === '1') return;
    phaseCanvas.dataset.phasePanZoomBound = '1';
    phaseCanvas.addEventListener('contextmenu', (ev) => ev.preventDefault());

    const ensureRange = () => {
      if (!phaseViewRange) {
        const cfg = getCurrentConfig();
        const { xMin, xMax } = cfg.bounds;
        const mod = null;
        phaseViewRange = { xMin, xMax, yMin: -1, yMax: 1, lockY: false };
      }
      return phaseViewRange;
    };

    phaseCanvas.addEventListener('wheel', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const rect = phaseCanvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const r = ensureRange();
      const rx = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
      const ry = Math.max(0, Math.min(1, (ev.clientY - rect.top) / rect.height));
      const xCursor = r.xMin + rx * (r.xMax - r.xMin);
      const yCursor = r.yMax - ry * (r.yMax - r.yMin);
      const factor = ev.deltaY < 0 ? 0.82 : 1 / 0.82;
      const newXSpan = (r.xMax - r.xMin) * factor;
      const newYSpan = (r.yMax - r.yMin) * factor;
      if (!Number.isFinite(newXSpan) || newXSpan < 1e-4 || newXSpan > 1e5) return;
      phaseViewRange = {
        xMin: xCursor - rx * newXSpan,
        xMax: xCursor + (1 - rx) * newXSpan,
        yMin: yCursor - (1 - ry) * newYSpan,
        yMax: yCursor + ry * newYSpan,
        lockY: true,
      };
      renderPhaseLinePanel({ forceOpen: false });
    }, { passive: false });

    let dragging = false;
    let startX = 0;
    let startY = 0;
    let startR = null;

    const stopDrag = () => {
      if (!dragging) return;
      dragging = false;
      startR = null;
      document.body.style.userSelect = '';
    };

    phaseCanvas.addEventListener('pointerdown', (ev) => {
      if (ev.button !== 2) return;
      ev.preventDefault();
      ev.stopPropagation();
      // Garante que startR tenha yMin/yMax atuais antes do arraste
      if (!phaseViewRange || !phaseViewRange.lockY) {
        const cfg = getCurrentConfig();
        const xMin = phaseViewRange ? phaseViewRange.xMin : cfg.bounds.xMin;
        const xMax = phaseViewRange ? phaseViewRange.xMax : cfg.bounds.xMax;
        import('./math-expr.js').then((mod) => {
          const fn = mod.compileODEFunction(cfg.expression, {
            independentVar: cfg.independentVar || 't',
            dependentVar: cfg.dependentVar || 'x',
            parameters: cfg.parameters || {},
          });
          const yr = computeAutoYRange(fn, cfg.bounds.tMin, xMin, xMax, 220);
          phaseViewRange = { xMin, xMax, yMin: yr.yMin, yMax: yr.yMax, lockY: true };
          startR = { ...phaseViewRange };
        }).catch(() => {});
      }
      dragging = true;
      startX = ev.clientX;
      startY = ev.clientY;
      startR = { ...ensureRange() };
      document.body.style.userSelect = 'none';
    });

    window.addEventListener('pointermove', (ev) => {
      if (!dragging || !startR) return;
      if ((ev.buttons & 2) === 0) {
        stopDrag();
        return;
      }
      const rect = phaseCanvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      const xSpan = startR.xMax - startR.xMin;
      const ySpan = startR.yMax - startR.yMin;
      const shiftX = -(dx / rect.width) * xSpan;
      const shiftY = (dy / rect.height) * ySpan;
      phaseViewRange = {
        xMin: startR.xMin + shiftX,
        xMax: startR.xMax + shiftX,
        yMin: startR.yMin + shiftY,
        yMax: startR.yMax + shiftY,
        lockY: true,
      };
      renderPhaseLinePanel({ forceOpen: false });
    });

    window.addEventListener('pointerup', stopDrag);
    window.addEventListener('pointercancel', stopDrag);
    window.addEventListener('blur', stopDrag);
  };

  btnPhaseLine?.addEventListener('click', async () => {
    if (!panelPhase) return;
    if (!panelPhase.hidden) {
      panelPhase.hidden = true;
      return;
    }
    await renderPhaseLinePanel({ forceOpen: true, resetRange: true });
    attachPhasePanZoom();
  });

  const sliderContainer =
    document.getElementById('panel-sliders') ||
    document.querySelector('[id*="slider"]') ||
    document;
  const onParamOrSliderChange = (ev) => {
    if (!panelPhase || panelPhase.hidden) return;
    const t = ev?.target;
    if (!t) return;
    const isSliderOrParam =
      t.type === 'range' ||
      /slider|param|ode|t-min|t-max|x-min|x-max/i.test(`${t.id || ''} ${t.name || ''} ${t.className || ''}`);
    if (isSliderOrParam) {
      requestAnimationFrame(() => renderPhaseLinePanel({ forceOpen: false }));
    }
  };
  sliderContainer.addEventListener('input', onParamOrSliderChange, true);
  sliderContainer.addEventListener('change', onParamOrSliderChange, true);
})();


// === Galeria v2.0: conexão garantida de filtros por área e busca rápida ===

(function setupCanvasPanZoom() {
  function wire() {
    const canvas = document.getElementById('field-canvas');
    if (!canvas || canvas.dataset.panZoomBound === '1') return;
    canvas.dataset.panZoomBound = '1';
    canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());
    if (canvas.dataset.dfieldxTouchBound !== '1') {
      canvas.dataset.dfieldxTouchBound = '1';
      canvas.style.touchAction = 'none';
      let tMode = null;
      let tOriginX = 0;
      let tOriginY = 0;
      let tLastMidX = 0;
      let tLastMidY = 0;
      let tLastDist = 0;
      let tDidDrag = false;

      const touchDist = (a, b) => Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY);

      const clampBounds = (next) => {
        const spanT = next.tMax - next.tMin;
        const spanX = next.xMax - next.xMin;
        if (!Number.isFinite(spanT) || !Number.isFinite(spanX)) return;
        if (spanT < 1e-4 || spanX < 1e-4 || spanT > 1e5 || spanX > 1e5) return;
        setBounds(next);
      };

      const armTouchSwallow = () => {
        const swallowClick = (clickEv) => {
          clickEv.stopImmediatePropagation();
          clickEv.preventDefault();
        };
        canvas.addEventListener('click', swallowClick, { capture: true, once: true });
        setTimeout(() => canvas.removeEventListener('click', swallowClick, { capture: true }), 180);
      };

      canvas.addEventListener('touchstart', (ev) => {
        if (!ev.touches || !ev.touches.length) return;
        if (ev.touches.length >= 2) ev.preventDefault();
        tDidDrag = false;
        if (ev.touches.length === 1) {
          tMode = 'pan';
          tOriginX = ev.touches[0].clientX;
          tOriginY = ev.touches[0].clientY;
          tLastMidX = tOriginX;
          tLastMidY = tOriginY;
        } else if (ev.touches.length >= 2) {
          tMode = 'pinch';
          tDidDrag = true;
          tLastMidX = 0.5 * (ev.touches[0].clientX + ev.touches[1].clientX);
          tLastMidY = 0.5 * (ev.touches[0].clientY + ev.touches[1].clientY);
          tLastDist = Math.max(1, touchDist(ev.touches[0], ev.touches[1]));
        }
      }, { passive: false });

      canvas.addEventListener('touchmove', (ev) => {
        if (!ev.touches || !ev.touches.length) return;
        ev.preventDefault();
        const rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const b = getBounds();
        const spanT = b.tMax - b.tMin;
        const spanX = b.xMax - b.xMin;

        if (ev.touches.length === 1 && tMode === 'pan') {
          const curX = ev.touches[0].clientX;
          const curY = ev.touches[0].clientY;
          if (!tDidDrag && Math.hypot(curX - tOriginX, curY - tOriginY) < 12) return;
          tDidDrag = true;
          const dx = curX - tLastMidX;
          const dy = curY - tLastMidY;
          tLastMidX = curX;
          tLastMidY = curY;
          const dT = -(dx / rect.width) * spanT;
          const dX = (dy / rect.height) * spanX;
          clampBounds({ tMin: b.tMin + dT, tMax: b.tMax + dT, xMin: b.xMin + dX, xMax: b.xMax + dX });
          scheduleRecompute(false);
        } else if (ev.touches.length >= 2) {
          tDidDrag = true;
          const midX = 0.5 * (ev.touches[0].clientX + ev.touches[1].clientX);
          const midY = 0.5 * (ev.touches[0].clientY + ev.touches[1].clientY);
          const dist = Math.max(1, touchDist(ev.touches[0], ev.touches[1]));
          const factor = tLastDist > 0 ? (tLastDist / dist) : 1;
          const rx = (midX - rect.left) / rect.width;
          const ry = (midY - rect.top) / rect.height;
          const tAnchor = b.tMin + rx * spanT;
          const xAnchor = b.xMax - ry * spanX;
          const dT = -((midX - tLastMidX) / rect.width) * spanT;
          const dX = ((midY - tLastMidY) / rect.height) * spanX;
          const nextSpanT = spanT * factor;
          const nextSpanX = spanX * factor;
          clampBounds({
            tMin: tAnchor - rx * nextSpanT + dT,
            tMax: tAnchor + (1 - rx) * nextSpanT + dT,
            xMin: xAnchor - (1 - ry) * nextSpanX + dX,
            xMax: xAnchor + ry * nextSpanX + dX,
          });
          tLastDist = dist;
          tLastMidX = midX;
          tLastMidY = midY;
          scheduleRecompute(false);
        }
      }, { passive: false });

      const finishTouch = (ev) => {
        if (!ev.touches || !ev.touches.length) {
          const hadDrag = tDidDrag;
          tMode = null;
          tLastDist = 0;
          tDidDrag = false;
          if (hadDrag) {
            armTouchSwallow();
            refreshViewImmediate(true);
          }
        } else if (ev.touches.length === 1) {
          tMode = 'pan';
          tOriginX = ev.touches[0].clientX;
          tOriginY = ev.touches[0].clientY;
          tLastMidX = tOriginX;
          tLastMidY = tOriginY;
        }
      };
      canvas.addEventListener('touchend', finishTouch, { passive: false });
      canvas.addEventListener('touchcancel', finishTouch, { passive: false });
    }

    let isPanning = false;
    let moved = false;
    let startX = 0;
    let startY = 0;
    let startBounds = null;
    let wheelTimer = null;

    const getBounds = () => ({
      tMin: Number(document.getElementById('t-min')?.value ?? -2),
      tMax: Number(document.getElementById('t-max')?.value ?? 4),
      xMin: Number(document.getElementById('x-min')?.value ?? -2),
      xMax: Number(document.getElementById('x-max')?.value ?? 4),
    });

    const setBounds = (b) => {
      const elTMin = document.getElementById('t-min');
      const elTMax = document.getElementById('t-max');
      const elXMin = document.getElementById('x-min');
      const elXMax = document.getElementById('x-max');
      if (elTMin) elTMin.value = b.tMin.toFixed(4).replace(/\.?0+$/, '');
      if (elTMax) elTMax.value = b.tMax.toFixed(4).replace(/\.?0+$/, '');
      if (elXMin) elXMin.value = b.xMin.toFixed(4).replace(/\.?0+$/, '');
      if (elXMax) elXMax.value = b.xMax.toFixed(4).replace(/\.?0+$/, '');
    };

    let _panZoomRaf = null;
    let _recomputeTimer = null;
    let _isComputingField = false;
    let _pendingFieldOpts = null;

    const runFieldAndRender = async (withTrajectories = false, cols = 32, rows = 24) => {
      if (_isComputingField) {
        _pendingFieldOpts = {
          withTrajectories: _pendingFieldOpts?.withTrajectories || withTrajectories,
          cols: Math.max(_pendingFieldOpts?.cols || 0, cols),
          rows: Math.max(_pendingFieldOpts?.rows || 0, rows),
        };
        return;
      }
      _isComputingField = true;
      try {
        const cfg = getCurrentConfig();
        if (typeof computeFieldDirect === 'function') {
          state.fieldSegments = await computeFieldDirect(cfg, cols, rows, 0.42);
        }
        const chkIso = document.getElementById('chk-show-isocline');
        if (chkIso?.checked && typeof computeIsoclineSegments === 'function') {
          const cVal = Number(document.getElementById('isocline-c')?.value ?? 0);
          state.isoclineCoords = computeIsoclineSegments(cfg, Number.isFinite(cVal) ? cVal : 0);
        }
        if (Array.isArray(state.equilibria) && state.equilibria.length > 0 && typeof getCompiledODE === 'function') {
          try {
            const evalFn = getCompiledODE(cfg);
            if (typeof evalFn === 'function') {
              const mod1d = await import('./analysis-1d.js');
              if (typeof mod1d.findEquilibria1D === 'function') {
                const roots = mod1d.findEquilibria1D(evalFn, {
                  tRef: 0.5 * (cfg.bounds.tMin + cfg.bounds.tMax),
                  tMin: cfg.bounds.tMin,
                  tMax: cfg.bounds.tMax,
                  xMin: cfg.bounds.xMin,
                  xMax: cfg.bounds.xMax,
                  samples: 300,
                });
                state.equilibria = roots.autonomous === false ? [] : Array.from(roots);
              }
            }
          } catch {}
        }
        if (withTrajectories && typeof solveTrajectoryDirect === 'function' && state.trajectories?.length) {
          state.trajectories = await Promise.all(
            state.trajectories.map(async (tr) => {
              const res = await solveTrajectoryDirect(cfg, tr.seed.t0, tr.seed.x0);
              return {
                ...tr,
                forward: res.forwardCoords,
                backward: res.backwardCoords,
                forwardReason: res.forwardReason,
                backwardReason: res.backwardReason,
              };
            })
          );
        }
        if (typeof renderCanvas === 'function') renderCanvas();
      } catch {} finally {
        _isComputingField = false;
        if (_pendingFieldOpts) {
          const next = _pendingFieldOpts;
          _pendingFieldOpts = null;
          runFieldAndRender(next.withTrajectories, next.cols, next.rows);
        }
      }
    };

    const refreshViewImmediate = (withTrajectories = false) => {
      if (_panZoomRaf) cancelAnimationFrame(_panZoomRaf);
      _panZoomRaf = requestAnimationFrame(() => {
        _panZoomRaf = null;
        runFieldAndRender(withTrajectories, 32, 24);
      });
    };

    const scheduleRecompute = (withTrajectories = false) => {
      if (_recomputeTimer) clearTimeout(_recomputeTimer);
      _recomputeTimer = setTimeout(() => {
        if (!_panZoomRaf) {
          _panZoomRaf = requestAnimationFrame(() => {
            _panZoomRaf = null;
            runFieldAndRender(withTrajectories, 24, 18);
          });
        }
      }, 0);
    };

    // ZOOM com a roda do mouse centrado no cursor
    canvas.addEventListener('wheel', (ev) => {
      ev.preventDefault();
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const b = getBounds();
      const rx = (ev.clientX - rect.left) / rect.width;
      const ry = (ev.clientY - rect.top) / rect.height;

      const tCursor = b.tMin + rx * (b.tMax - b.tMin);
      const xCursor = b.xMax - ry * (b.xMax - b.xMin);

      const zoomFactor = ev.deltaY < 0 ? 0.85 : 1 / 0.85;
      const newTSpan = (b.tMax - b.tMin) * zoomFactor;
      const newXSpan = (b.xMax - b.xMin) * zoomFactor;

      if (!Number.isFinite(newTSpan) || !Number.isFinite(newXSpan)) return;
      if (newTSpan < 1e-4 || newXSpan < 1e-4 || newTSpan > 1e5 || newXSpan > 1e5) return;

      setBounds({
        tMin: tCursor - rx * newTSpan,
        tMax: tCursor + (1 - rx) * newTSpan,
        xMin: xCursor - (1 - ry) * newXSpan,
        xMax: xCursor + ry * newXSpan,
      });

      scheduleRecompute(true);
    }, { passive: false });

    // PAN ao arrastar (distingue clique simples de arraste)
    canvas.addEventListener('pointerdown', (ev) => {
      if (ev.button !== 2) return;
      isPanning = true;
      moved = false;
      startX = ev.clientX;
      startY = ev.clientY;
      startBounds = getBounds();
      canvas.setPointerCapture?.(ev.pointerId);
    });

    canvas.addEventListener('pointermove', (ev) => {
      if (!isPanning || !startBounds) return;
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (!moved && Math.hypot(dx, dy) < 5) return;
      moved = true;
      canvas.style.cursor = 'grabbing';

      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const dt = (dx / rect.width) * (startBounds.tMax - startBounds.tMin);
      const dxWorld = (dy / rect.height) * (startBounds.xMax - startBounds.xMin);

      setBounds({
        tMin: startBounds.tMin - dt,
        tMax: startBounds.tMax - dt,
        xMin: startBounds.xMin + dxWorld,
        xMax: startBounds.xMax + dxWorld,
      });

      scheduleRecompute(true);
    });

    const endPan = (ev) => {
      if (!isPanning) return;
      isPanning = false;
      canvas.style.cursor = '';
      try { canvas.releasePointerCapture?.(ev.pointerId); } catch {}
      if (moved) {
        // Evita disparar o clique de traçar trajetória logo após arrastar
        const swallowClick = (clickEv) => {
          clickEv.stopImmediatePropagation();
          clickEv.preventDefault();
        };
        canvas.addEventListener('click', swallowClick, { capture: true, once: true });
        setTimeout(() => canvas.removeEventListener('click', swallowClick, { capture: true }), 80);
        if (typeof recomputeAll === 'function') {
          recomputeAll(true);
        } else {
          scheduleRecompute(true);
        }
      }
      startBounds = null;
    };

    canvas.addEventListener('pointerup', endPan);
    canvas.addEventListener('pointercancel', endPan);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', wire, { once: true });
  } else {
    wire();
  }
})()
