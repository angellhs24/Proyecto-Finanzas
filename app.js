/* ==========================================================================
   PROYECTO DE FINANZAS — MOTOR FINANCIERO E INTERFAZ INTERACTIVA (app.js)
   Cálculos: Inversión Neta, Flujos de Efectivo Incrementales, VAN (VPN) y TIR
   ========================================================================== */

'use strict';

// ============================================================================
// 1. CASOS DE ESTUDIO PRECARGADOS
// ============================================================================
const PRESETS = {
  manoDeDios: {
    empresa: 'La Mano de Dios, S.A.',
    tasaISR: 30,
    costoCapital: 18,
    rendimientoMinimo: 28,
    horizonteAnios: 7,
    maquinaActual: {
      compra: 6900000,
      instalacion: 400000,
      valorDesecho: 300000,
      vidaUtil: 14,
      aniosUso: 7
    },
    proveedores: [
      {
        nombre: 'PELUSA',
        compra: 9300000,
        instalacion: 200000,
        valorDesecho: 400000,
        vidaUtil: 7,
        ventaUsada: 3500000,
        tipoDisposicion: 'toma_a_cuenta',
        cvPorcentaje: 40,
        unidadesPorAnio: [14000, 14000, 16000, 16000, 16000, 15000, 15000],
        preciosPorAnio: [400, 410, 420, 430, 440, 450, 460],
        costosFijosPorAnio: [1000000, 1100000, 1200000, 1300000, 1400000, 1500000, 1600000],
        ahorrosPorAnio: [0, 0, 0, 0, 0, 0, 0]
      },
      {
        nombre: 'DIEGUITO',
        compra: 11800000,
        instalacion: 400000,
        valorDesecho: 300000,
        vidaUtil: 7,
        ventaUsada: 4000000,
        tipoDisposicion: 'venta',
        cvPorcentaje: 40,
        unidadesPorAnio: [19000, 19000, 19000, 22000, 22000, 22000, 22000],
        preciosPorAnio: [400, 410, 420, 430, 440, 450, 460],
        costosFijosPorAnio: [1300000, 1400000, 1500000, 1600000, 1700000, 1800000, 1900000],
        ahorrosPorAnio: [0, 0, 0, 0, 0, 0, 0]
      }
    ]
  },
  elAlbanil: {
    empresa: 'El Albañil, S.A.',
    tasaISR: 30,
    costoCapital: 18,
    rendimientoMinimo: 35,
    horizonteAnios: 6,
    maquinaActual: {
      compra: 5100000,
      instalacion: 500000,
      valorDesecho: 320000,
      vidaUtil: 11,
      aniosUso: 5
    },
    proveedores: [
      {
        nombre: 'EL ARQUI',
        compra: 9900000,
        instalacion: 200000,
        valorDesecho: 500000,
        vidaUtil: 6,
        ventaUsada: 3300000,
        tipoDisposicion: 'toma_a_cuenta',
        cvPorcentaje: 38,
        unidadesPorAnio: [10000, 10000, 11000, 11000, 12000, 12000],
        preciosPorAnio: [650, 650, 680, 700, 730, 730],
        costosFijosPorAnio: [0, 0, 0, 0, 0, 0],
        ahorrosPorAnio: [0, 0, 0, 0, 0, 0]
      },
      {
        nombre: 'EL INGE',
        compra: 10800000,
        instalacion: 400000,
        valorDesecho: 400000,
        vidaUtil: 6,
        ventaUsada: 0,
        tipoDisposicion: 'donativo',
        cvPorcentaje: 30,
        unidadesPorAnio: [13000, 14000, 15000, 16000, 17000, 18000],
        preciosPorAnio: [650, 650, 680, 700, 730, 730],
        costosFijosPorAnio: [0, 0, 0, 0, 0, 0],
        ahorrosPorAnio: [500000, 500000, 500000, 500000, 500000, 500000]
      }
    ]
  }
};

const HISTORY_KEY = 'proyecto_finanzas_history_v1';
const THEME_KEY = 'proyecto_finanzas_theme_v1';

let appState = clone(PRESETS.manoDeDios);
let includeSalvage = true;
let lastComputed = null;
let chartFlowsInstance = null;
let chartProfileInstance = null;
let toastTimer = null;

// ============================================================================
// 2. UTILIDADES DE FORMATO Y NORMALIZACIÓN
// ============================================================================
function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function numVal(v) {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : 0;
}

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtMoney(val, dec = 2) {
  if (val === null || val === undefined || Number.isNaN(val)) return '—';
  const abs = Math.abs(val).toLocaleString('en-US', {
    minimumFractionDigits: dec,
    maximumFractionDigits: dec
  });
  return val < 0 ? `-$${abs}` : `$${abs}`;
}

function fmtSignedMoney(val, dec = 0) {
  if (val === null || val === undefined || Number.isNaN(val)) return '—';
  const abs = Math.abs(val).toLocaleString('en-US', {
    minimumFractionDigits: dec,
    maximumFractionDigits: dec
  });
  if (val > 0) return `+$${abs}`;
  if (val < 0) return `-$${abs}`;
  return '$0';
}

function fmtSmart(val) {
  if (val === null || val === undefined || Number.isNaN(val)) return '—';
  const rounded = Math.round(val * 100) / 100;
  const hasDecimals = Math.abs(rounded - Math.round(rounded)) > 0.001;
  return fmtMoney(rounded, hasDecimals ? 2 : 0);
}

function fmtInt(val) {
  if (val === null || val === undefined || Number.isNaN(val)) return '—';
  return Math.round(val).toLocaleString('en-US');
}

function fmtPct(val) {
  if (val === null || val === undefined || Number.isNaN(val)) return 'N/A';
  return `${(val * 100).toFixed(2)}%`;
}

function fmtPaybackDecimal(yearsFloat) {
  if (yearsFloat === null || yearsFloat === undefined || !Number.isFinite(yearsFloat)) {
    return 'No recupera';
  }
  return `${yearsFloat.toFixed(2)} años`;
}

function fmtPaybackFull(yearsFloat) {
  if (yearsFloat === null || yearsFloat === undefined || !Number.isFinite(yearsFloat)) {
    return 'No recupera en el horizonte';
  }
  const yrs = Math.floor(yearsFloat);
  const months = ((yearsFloat - yrs) * 12).toFixed(1);
  return `${yearsFloat.toFixed(2)} años (${yrs} a, ${months} m)`;
}

function normalizeState(raw) {
  const s = clone(raw);
  s.empresa = (s.empresa || 'Empresa, S.A.').trim();
  s.tasaISR = Math.max(0, numVal(s.tasaISR));
  s.costoCapital = Math.max(0, numVal(s.costoCapital));
  s.rendimientoMinimo = Math.max(0, numVal(s.rendimientoMinimo));
  s.horizonteAnios = Math.min(15, Math.max(1, Math.round(numVal(s.horizonteAnios) || 5)));

  s.maquinaActual = {
    compra: numVal(s.maquinaActual?.compra),
    instalacion: numVal(s.maquinaActual?.instalacion),
    valorDesecho: numVal(s.maquinaActual?.valorDesecho),
    vidaUtil: Math.max(1, numVal(s.maquinaActual?.vidaUtil) || 1),
    aniosUso: Math.max(0, numVal(s.maquinaActual?.aniosUso))
  };

  const padArray = (arr, len) => {
    const out = Array.isArray(arr) ? arr.map(numVal) : [];
    const fill = out.length > 0 ? out[out.length - 1] : 0;
    while (out.length < len) out.push(fill);
    return out.slice(0, len);
  };

  if (!Array.isArray(s.proveedores) || s.proveedores.length === 0) {
    s.proveedores = [{
      nombre: 'OPCIÓN A',
      compra: 0,
      instalacion: 0,
      valorDesecho: 0,
      vidaUtil: s.horizonteAnios,
      ventaUsada: 0,
      tipoDisposicion: 'venta',
      cvPorcentaje: 0,
      unidadesPorAnio: [],
      preciosPorAnio: [],
      costosFijosPorAnio: [],
      ahorrosPorAnio: []
    }];
  }

  s.proveedores = s.proveedores.slice(0, 2).map((p, i) => {
    const tipo = p.tipoDisposicion || 'venta';
    return {
      nombre: (p.nombre || (i === 0 ? 'OPCIÓN A' : 'OPCIÓN B')).trim(),
      compra: numVal(p.compra),
      instalacion: numVal(p.instalacion),
      valorDesecho: numVal(p.valorDesecho),
      vidaUtil: Math.max(1, numVal(p.vidaUtil) || s.horizonteAnios),
      tipoDisposicion: tipo,
      ventaUsada: tipo === 'donativo' ? 0 : numVal(p.ventaUsada),
      cvPorcentaje: Math.max(0, numVal(p.cvPorcentaje)),
      unidadesPorAnio: padArray(p.unidadesPorAnio, s.horizonteAnios),
      preciosPorAnio: padArray(p.preciosPorAnio, s.horizonteAnios),
      costosFijosPorAnio: padArray(p.costosFijosPorAnio, s.horizonteAnios),
      ahorrosPorAnio: padArray(p.ahorrosPorAnio, s.horizonteAnios)
    };
  });

  return s;
}

// ============================================================================
// 3. MOTOR FINANCIERO: INVERSIÓN NETA, FLUJOS DE EFECTIVO, VAN Y TIR
// ============================================================================

/**
 * Calcula la Tasa Interna de Retorno (TIR) mediante bisección + Newton-Raphson.
 * cashFlows[0] debe ser negativo (-Inversión Inicial Neta).
 */
function calculateIRR(cashFlows) {
  if (!cashFlows || cashFlows.length < 2) return null;
  if (!cashFlows.some(cf => cf < 0) || !cashFlows.some(cf => cf > 0)) return null;

  const npvAt = (r) => cashFlows.reduce((acc, cf, t) => acc + cf / Math.pow(1 + r, t), 0);
  const dNpvAt = (r) => cashFlows.reduce((acc, cf, t) => (t === 0 ? acc : acc - (t * cf) / Math.pow(1 + r, t + 1)), 0);

  let low = -0.95;
  let high = 1.0;
  let fLow = npvAt(low);
  let fHigh = npvAt(high);
  let guard = 0;

  while (fLow * fHigh > 0 && high < 50 && guard < 80) {
    high *= 1.5;
    fHigh = npvAt(high);
    guard++;
  }
  if (fLow * fHigh > 0) return null;

  let mid = 0;
  for (let i = 0; i < 60; i++) {
    mid = (low + high) / 2;
    const fMid = npvAt(mid);
    if (Math.abs(fMid) < 1e-9) break;
    if (fLow * fMid < 0) {
      high = mid;
      fHigh = fMid;
    } else {
      low = mid;
      fLow = fMid;
    }
  }

  let r = mid;
  for (let i = 0; i < 15; i++) {
    const f = npvAt(r);
    const df = dNpvAt(r);
    if (Math.abs(df) < 1e-12) break;
    const next = r - f / df;
    if (Math.abs(next - r) < 1e-11) {
      r = next;
      break;
    }
    r = next;
  }

  return Number.isFinite(r) ? r : mid;
}

/**
 * Calcula el Periodo de Recuperación (Payback) exacto por interpolación lineal.
 */
function calculatePayback(invInicial, flows) {
  if (invInicial <= 0) return 0;
  let acumulado = 0;
  for (let i = 0; i < flows.length; i++) {
    const cf = flows[i];
    if (acumulado + cf >= invInicial && cf > 0) {
      return i + (invInicial - acumulado) / cf;
    }
    acumulado += cf;
  }
  return null;
}

/**
 * Ejecuta todos los cálculos del estudio de reemplazo:
 * 1) Depreciación en línea recta y valor en libros
 * 2) Inversión inicial neta (Año 0)
 * 3) Flujos de efectivo incrementales (Años 1..N)
 * 4) VAN (VPN), TIR, Índice de Rentabilidad (PI) y Periodo de Recuperación
 */
function computeModel(state, useSalvage) {
  const isr = state.tasaISR / 100;
  const wacc = state.costoCapital / 100;
  const minRend = state.rendimientoMinimo / 100;
  const n = state.horizonteAnios;

  // 1. Maquinaria actual
  const cur = state.maquinaActual;
  const curTotal = cur.compra + cur.instalacion;
  const curADeprec = curTotal - cur.valorDesecho;
  const curDepAnual = curADeprec / cur.vidaUtil;
  const curDepAcum = curDepAnual * cur.aniosUso;
  const curVLibros = curTotal - curDepAcum;

  const actual = {
    ...cur,
    total: curTotal,
    aDeprec: curADeprec,
    depAnual: curDepAnual,
    depAcum: curDepAcum,
    vLibros: curVLibros
  };

  // 2. Evaluación de cada alternativa de reemplazo
  const results = state.proveedores.map((p) => {
    const total = p.compra + p.instalacion;
    const aDeprec = total - p.valorDesecho;
    const depAnual = aDeprec / p.vidaUtil;
    const difDep = depAnual - actual.depAnual;

    // Efecto fiscal por disposición de la máquina actual
    const ventaEfectiva = p.tipoDisposicion === 'donativo' ? 0 : p.ventaUsada;
    const gananciaPerdida = ventaEfectiva - actual.vLibros;
    const efectoFiscal = gananciaPerdida * isr; // > 0 impuesto a pagar (+inv), < 0 ahorro fiscal (-inv)
    const inversionInicial = total - ventaEfectiva + efectoFiscal;

    let notaFiscal = '';
    if (p.tipoDisposicion === 'donativo') {
      notaFiscal = `Donativo deducible ($0 ingreso vs. ${fmtSmart(actual.vLibros)} en libros) → Ahorro fiscal de ${fmtSmart(Math.abs(efectoFiscal))} que reduce la inversión neta.`;
    } else if (gananciaPerdida > 0) {
      notaFiscal = `Utilidad fiscal en venta de ${fmtSmart(gananciaPerdida)} → Genera impuesto ISR de ${fmtSmart(efectoFiscal)} que aumenta el desembolso inicial.`;
    } else if (gananciaPerdida < 0) {
      notaFiscal = `Pérdida fiscal en venta/toma de ${fmtSmart(Math.abs(gananciaPerdida))} → Genera ahorro fiscal ISR de ${fmtSmart(Math.abs(efectoFiscal))} que disminuye la inversión neta.`;
    } else {
      notaFiscal = 'Venta igual al valor contable en libros → Sin utilidad ni pérdida fiscal ($0 ISR).';
    }

    // Flujos de efectivo incrementales año por año
    const difDesecho = p.valorDesecho - actual.valorDesecho;
    const flujos = [];
    let hasCF = false;
    let hasAhorros = false;

    for (let t = 0; t < n; t++) {
      const unidades = p.unidadesPorAnio[t] || 0;
      const precio = p.preciosPorAnio[t] || 0;
      const ventas = unidades * precio;
      const cv = ventas * (p.cvPorcentaje / 100);
      const cf = p.costosFijosPorAnio[t] || 0;
      const ahorros = p.ahorrosPorAnio[t] || 0;

      if (cf !== 0) hasCF = true;
      if (ahorros !== 0) hasAhorros = true;

      const utilBruta = ventas - cv - cf + ahorros;
      const baseImp = utilBruta - difDep;
      const impuestos = baseImp * isr;
      const utilNeta = baseImp - impuestos;
      const desechoAnio = useSalvage && t === n - 1 ? difDesecho : 0;
      const flujoEfectivo = utilNeta + difDep + desechoAnio;

      const anio = t + 1;
      const factor = Math.pow(1 + wacc, anio);
      const vp = flujoEfectivo / factor;

      flujos.push({
        anio,
        unidades,
        precio,
        ventas,
        cv,
        cf,
        ahorros,
        utilBruta,
        dep: difDep,
        baseImp,
        impuestos,
        utilNeta,
        desechoAnio,
        flujoEfectivo,
        factor,
        vp
      });
    }

    // VAN (VPN), TIR, PI y Recuperación
    const sumaVP = flujos.reduce((acc, row) => acc + row.vp, 0);
    const van = sumaVP - inversionInicial;
    const tir = calculateIRR([-inversionInicial, ...flujos.map(r => r.flujoEfectivo)]);
    const pi = inversionInicial > 0 ? sumaVP / inversionInicial : null;
    const paybackSimple = calculatePayback(inversionInicial, flujos.map(r => r.flujoEfectivo));
    const paybackDesc = calculatePayback(inversionInicial, flujos.map(r => r.vp));

    return {
      ...p,
      total,
      aDeprec,
      depAnual,
      difDep,
      ventaEfectiva,
      gananciaPerdida,
      efectoFiscal,
      inversionInicial,
      notaFiscal,
      difDesecho,
      hasCF,
      hasAhorros,
      flujos,
      sumaVP,
      van,
      tir,
      pi,
      paybackSimple,
      paybackDesc,
      cumpleWacc: van > 0,
      cumpleSocios: tir !== null && tir >= minRend
    };
  });

  return { state, actual, results, isr, wacc, minRend, useSalvage };
}

// ============================================================================
// 4. RENDERIZADO DEL EDITOR DE ENTRADA
// ============================================================================
function renderEditor() {
  document.getElementById('edEmpresa').value = appState.empresa;
  document.getElementById('edAnios').value = appState.horizonteAnios;
  document.getElementById('edIsr').value = appState.tasaISR;
  document.getElementById('edWacc').value = appState.costoCapital;
  document.getElementById('edMinRend').value = appState.rendimientoMinimo;

  const cur = appState.maquinaActual;
  let cardsHtml = `
    <div class="machine-card">
      <div class="machine-card-head">
        <span class="machine-title">Maquinaria Actual</span>
        <span class="machine-badge">Línea Base</span>
      </div>
      <div class="machine-fields">
        <div class="field span-2">
          <label>Costo de Compra ($)</label>
          <input type="number" value="${cur.compra}" data-actual="compra" class="num" />
        </div>
        <div class="field">
          <label>Instalación ($)</label>
          <input type="number" value="${cur.instalacion}" data-actual="instalacion" class="num" />
        </div>
        <div class="field">
          <label>Valor Desecho ($)</label>
          <input type="number" value="${cur.valorDesecho}" data-actual="valorDesecho" class="num" />
        </div>
        <div class="field">
          <label>Vida Útil (años)</label>
          <input type="number" min="1" value="${cur.vidaUtil}" data-actual="vidaUtil" class="num" />
        </div>
        <div class="field">
          <label>Años de Uso Actual</label>
          <input type="number" min="0" value="${cur.aniosUso}" data-actual="aniosUso" class="num" />
        </div>
      </div>
    </div>
  `;

  appState.proveedores.forEach((p, idx) => {
    const optClass = idx === 0 ? 'opt-a' : 'opt-b';
    const optLabel = idx === 0 ? 'Opción A' : 'Opción B';
    cardsHtml += `
      <div class="machine-card ${optClass}">
        <div class="machine-card-head">
          <input type="text" value="${esc(p.nombre)}" data-prov="${idx}" data-field="nombre" aria-label="Nombre ${optLabel}" />
          <span class="machine-badge">${optLabel}</span>
        </div>
        <div class="machine-fields">
          <div class="field">
            <label>Compra ($)</label>
            <input type="number" value="${p.compra}" data-prov="${idx}" data-field="compra" class="num" />
          </div>
          <div class="field">
            <label>Instalación ($)</label>
            <input type="number" value="${p.instalacion}" data-prov="${idx}" data-field="instalacion" class="num" />
          </div>
          <div class="field">
            <label>Valor Desecho ($)</label>
            <input type="number" value="${p.valorDesecho}" data-prov="${idx}" data-field="valorDesecho" class="num" />
          </div>
          <div class="field">
            <label>Vida Útil (años)</label>
            <input type="number" min="1" value="${p.vidaUtil}" data-prov="${idx}" data-field="vidaUtil" class="num" />
          </div>
          <div class="field">
            <label>Disposición Usada</label>
            <select data-prov="${idx}" data-field="tipoDisposicion">
              <option value="venta" ${p.tipoDisposicion === 'venta' ? 'selected' : ''}>Venta directa</option>
              <option value="toma_a_cuenta" ${p.tipoDisposicion === 'toma_a_cuenta' ? 'selected' : ''}>Toma a cuenta</option>
              <option value="donativo" ${p.tipoDisposicion === 'donativo' ? 'selected' : ''}>Donativo ($0)</option>
            </select>
          </div>
          <div class="field">
            <label>Monto Usada ($)</label>
            <input type="number" value="${p.ventaUsada}" ${p.tipoDisposicion === 'donativo' ? 'disabled' : ''} data-prov="${idx}" data-field="ventaUsada" class="num" />
          </div>
          <div class="field span-2">
            <label>Costo Variable (% sobre Ventas)</label>
            <input type="number" step="0.1" value="${p.cvPorcentaje}" data-prov="${idx}" data-field="cvPorcentaje" class="num" />
          </div>
        </div>
      </div>
    `;
  });

  document.getElementById('machinesEditorGrid').innerHTML = cardsHtml;
  document.getElementById('btnToggleOptionB').textContent =
    appState.proveedores.length === 1 ? '+ Activar Opción B' : 'Desactivar Opción B';

  renderAnnualEditorTable();
}

function renderAnnualEditorTable() {
  const n = appState.horizonteAnios;
  const provs = appState.proveedores;

  let thead = '<thead><tr><th style="text-align:center">Año</th>';
  provs.forEach((p, idx) => {
    thead += `
      <th><span class="annual-col-name-${idx}">${esc(p.nombre)}</span> Unid.</th>
      <th>Precio ($)</th>
      <th>Costos Fijos ($)</th>
      <th>Ahorros ($)</th>
    `;
  });
  thead += '</tr></thead>';

  let tbody = '<tbody>';
  for (let t = 0; t < n; t++) {
    tbody += `<tr><td style="text-align:center;font-weight:700">${t + 1}</td>`;
    provs.forEach((p, idx) => {
      tbody += `
        <td><input type="number" value="${p.unidadesPorAnio[t]}" data-annual-prov="${idx}" data-annual-key="unidadesPorAnio" data-year="${t}" class="num" /></td>
        <td><input type="number" value="${p.preciosPorAnio[t]}" data-annual-prov="${idx}" data-annual-key="preciosPorAnio" data-year="${t}" class="num" /></td>
        <td><input type="number" value="${p.costosFijosPorAnio[t]}" data-annual-prov="${idx}" data-annual-key="costosFijosPorAnio" data-year="${t}" class="num" /></td>
        <td><input type="number" value="${p.ahorrosPorAnio[t]}" data-annual-prov="${idx}" data-annual-key="ahorrosPorAnio" data-year="${t}" class="num" /></td>
      `;
    });
    tbody += '</tr>';
  }
  tbody += '</tbody>';

  document.getElementById('annualEditorTable').innerHTML = thead + tbody;
}

// ============================================================================
// 5. RENDERIZADO DE RESULTADOS, RESÚMENES, CÉDULAS Y GRÁFICAS
// ============================================================================
function renderAll() {
  appState = normalizeState(appState);
  renderEditor();
  renderOutputsOnly();
}

function renderOutputsOnly() {
  const model = computeModel(appState, includeSalvage);
  lastComputed = model;
  const { state, results } = model;

  // Actualizar encabezados superiores
  const namesTitle = results.map(r => r.nombre.toUpperCase()).join(' vs. ');
  document.getElementById('bannerTitle').textContent = `${state.empresa.toUpperCase()} — ${namesTitle}`;
  document.getElementById('bannerParams').textContent =
    `Costo de capital ${state.costoCapital}% | Mínimo socios ${state.rendimientoMinimo}% | ISR ${state.tasaISR}% | Horizonte ${state.horizonteAnios} años`;

  document.getElementById('editorBadge').textContent = `${state.empresa} • ${state.horizonteAnios} años`;
  document.getElementById('activeCompanySubtitle').textContent =
    `${state.empresa} • ${state.horizonteAnios} años • ISR ${state.tasaISR}% • Costo de Capital ${state.costoCapital}% • Mínimo Socios ${state.rendimientoMinimo}%`;

  // Sincronizar encabezados de tabla anual si cambió el nombre del proveedor
  results.forEach((r, idx) => {
    document.querySelectorAll(`.annual-col-name-${idx}`).forEach(el => {
      el.textContent = r.nombre;
    });
  });

  renderVerdict(model);
  renderExecutiveSummaries(model);
  renderTable1(model);
  renderTable2(model);
  renderTables3and4(model);
  renderTable5(model);
  renderSteps(model);
  renderCharts(model);
}

function renderVerdict(model) {
  const { state, results } = model;
  const viables = results.filter(r => r.cumpleWacc && r.cumpleSocios);
  const card = document.getElementById('verdictCard');

  let badgeText = '';
  let titleText = '';
  let paragraph = '';

  if (viables.length === 0) {
    card.className = 'verdict-card rejected print-break';
    badgeText = 'PROYECTO RECHAZADO';
    titleText = 'RECOMENDACIÓN: NO ACEPTAR NINGUNA ALTERNATIVA';
    paragraph = `Con base en el análisis financiero para ${state.empresa}, ninguna opción cumple simultáneamente con un VAN positivo al ${state.costoCapital}% y una TIR superior o igual al rendimiento mínimo exigido por los socios (${state.rendimientoMinimo}%).`;
  } else {
    card.className = 'verdict-card print-break';
    const winner = [...viables].sort((a, b) => b.van - a.van)[0];
    const other = results.find(r => r !== winner);
    badgeText = 'PROYECTO ACEPTADO';
    titleText = `RECOMENDACIÓN: ELEGIR ${winner.nombre.toUpperCase()}`;

    if (other) {
      const diffVan = winner.van - other.van;
      const bothViable = other.cumpleWacc && other.cumpleSocios;
      let liquidityNote = '';
      if (bothViable && other.inversionInicial < winner.inversionInicial) {
        const diffInv = winner.inversionInicial - other.inversionInicial;
        liquidityNote = ` Ambas opciones se aceptan; si existe poca liquidez inicial, se puede elegir ${other.nombre} (requiere ${fmtSmart(diffInv)} menos de inversión neta).`;
      }
      paragraph = `${winner.nombre} genera ${fmtMoney(diffVan, 0)} más de VAN que ${other.nombre} (${fmtMoney(winner.van, 0)} vs. ${fmtMoney(other.van, 0)}) y alcanza una TIR de ${fmtPct(winner.tir)}, superando el ${state.rendimientoMinimo}% mínimo exigido por los socios y el ${state.costoCapital}% de costo de capital.${liquidityNote}`;
    } else {
      paragraph = `Se recomienda elegir ${winner.nombre} para ${state.empresa}: obtiene un VAN de ${fmtMoney(winner.van)} al ${state.costoCapital}%, una TIR de ${fmtPct(winner.tir)} (mayor al ${state.rendimientoMinimo}% exigido por los socios) y un Índice de Rentabilidad (PI) de ${winner.pi ? winner.pi.toFixed(2) : 'N/A'}.`;
    }
  }

  const pillsHtml = results.map(r => `
    <span class="kpi-pill num">
      ${esc(r.nombre)}: Inv. Neta ${fmtSmart(r.inversionInicial)} | VAN ${fmtMoney(r.van, 0)} | TIR ${fmtPct(r.tir)}
    </span>
  `).join('');

  card.innerHTML = `
    <div class="verdict-top">
      <div class="verdict-title-group">
        <span class="verdict-badge">${esc(badgeText)}</span>
        <h3 class="verdict-title">${esc(titleText)}</h3>
      </div>
      <div class="verdict-pills">${pillsHtml}</div>
    </div>
    <div class="verdict-box">
      <p id="verdictParagraph">${esc(paragraph)}</p>
      <button type="button" class="btn btn-dark no-print" id="btnCopyVerdict">Copiar dictamen</button>
    </div>
  `;

  document.getElementById('btnCopyVerdict').addEventListener('click', function () {
    copyText(document.getElementById('verdictParagraph').innerText, this, 'Dictamen copiado');
  });
}

function renderExecutiveSummaries(model) {
  const { state, results, useSalvage } = model;

  // 1. Resumen Inversión Neta (Año 0)
  const ths = results.map(r => `<th>${esc(r.nombre)}</th>`).join('');
  document.getElementById('tableInvSummary').innerHTML = `
    <thead>
      <tr>
        <th>Concepto</th>
        ${ths}
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>Costo nuevo (Compra + Instalación)</td>
        ${results.map(r => `<td>${fmtSmart(r.total)}</td>`).join('')}
      </tr>
      <tr>
        <td>Venta / Toma de máquina usada</td>
        ${results.map(r => `<td class="text-pos">${r.tipoDisposicion === 'donativo' ? '$0 (Donativo)' : fmtSmart(-r.ventaEfectiva)}</td>`).join('')}
      </tr>
      <tr>
        <td>Efecto ISR (${state.tasaISR}%)</td>
        ${results.map(r => `<td class="${r.efectoFiscal < 0 ? 'text-pos' : r.efectoFiscal > 0 ? 'text-neg' : ''}">${fmtSignedMoney(r.efectoFiscal, 0)}</td>`).join('')}
      </tr>
      <tr class="row-total">
        <td>INVERSIÓN NETA</td>
        ${results.map(r => `<td>${fmtSmart(r.inversionInicial)}</td>`).join('')}
      </tr>
    </tbody>
  `;

  // 2. Resumen Evaluación (VAN, TIR, PI, Recuperación)
  document.getElementById('summaryEvalSub').textContent =
    `Costo de capital: ${state.costoCapital}% | Mínimo socios: ${state.rendimientoMinimo}%`;

  document.getElementById('tableEvalSummary').innerHTML = `
    <thead>
      <tr>
        <th>Indicador</th>
        ${ths}
      </tr>
    </thead>
    <tbody>
      <tr class="row-total">
        <td>VAN / VPN (${state.costoCapital}%)</td>
        ${results.map(r => `<td>${fmtMoney(r.van, 0)}</td>`).join('')}
      </tr>
      <tr class="row-highlight">
        <td>TIR (Tasa Interna de Retorno)</td>
        ${results.map(r => `<td>${fmtPct(r.tir)}</td>`).join('')}
      </tr>
      <tr>
        <td>PI (Índice de Rentabilidad)</td>
        ${results.map(r => `<td>${r.pi !== null ? r.pi.toFixed(2) : 'N/A'}</td>`).join('')}
      </tr>
      <tr>
        <td>Recuperación (Payback)</td>
        ${results.map(r => `<td>${fmtPaybackDecimal(r.paybackSimple)}</td>`).join('')}
      </tr>
    </tbody>
  `;

  // 3. Resumen Comparativo de Flujos Incrementales (estilo lámina)
  const samePrices = results.length === 2 &&
    results[0].flujos.every((f, idx) => f.precio === results[1].flujos[idx].precio);

  let flowHead = '<thead><tr><th>Año</th>';
  if (samePrices || results.length === 1) {
    flowHead += '<th>Precio</th>';
    results.forEach(r => {
      flowHead += `<th>Unid. ${esc(r.nombre)}</th><th>Flujo ${esc(r.nombre)}</th>`;
    });
  } else {
    results.forEach(r => {
      flowHead += `<th>Precio ${esc(r.nombre)}</th><th>Unid. ${esc(r.nombre)}</th><th>Flujo ${esc(r.nombre)}</th>`;
    });
  }
  flowHead += '</tr></thead>';

  let flowBody = '<tbody>';
  const salvageNotes = [];

  for (let t = 0; t < state.horizonteAnios; t++) {
    flowBody += `<tr><td><strong>${t + 1}</strong></td>`;
    if (samePrices || results.length === 1) {
      flowBody += `<td>${fmtSmart(results[0].flujos[t].precio)}</td>`;
      results.forEach(r => {
        const f = r.flujos[t];
        const hasStar = useSalvage && t === state.horizonteAnios - 1 && f.desechoAnio !== 0;
        if (hasStar) {
          salvageNotes.push(`* ${r.nombre} año ${f.anio} incluye ${fmtSmart(f.desechoAnio)} de valor de desecho incremental.`);
        }
        flowBody += `
          <td>${fmtInt(f.unidades)}</td>
          <td><strong>${fmtSmart(f.flujoEfectivo)}${hasStar ? '*' : ''}</strong></td>
        `;
      });
    } else {
      results.forEach(r => {
        const f = r.flujos[t];
        const hasStar = useSalvage && t === state.horizonteAnios - 1 && f.desechoAnio !== 0;
        if (hasStar) {
          salvageNotes.push(`* ${r.nombre} año ${f.anio} incluye ${fmtSmart(f.desechoAnio)} de valor de desecho incremental.`);
        }
        flowBody += `
          <td>${fmtSmart(f.precio)}</td>
          <td>${fmtInt(f.unidades)}</td>
          <td><strong>${fmtSmart(f.flujoEfectivo)}${hasStar ? '*' : ''}</strong></td>
        `;
      });
    }
    flowBody += '</tr>';
  }
  flowBody += '</tbody>';

  document.getElementById('tableFlowsSummary').innerHTML = flowHead + flowBody;
  const noteBox = document.getElementById('flowsSummaryNote');
  if (salvageNotes.length > 0) {
    noteBox.classList.remove('hidden');
    noteBox.innerHTML = salvageNotes.map(n => `<span>${esc(n)}</span>`).join('');
  } else {
    noteBox.classList.add('hidden');
    noteBox.innerHTML = '';
  }
}

function renderTable1(model) {
  const { actual, results } = model;
  const ths = results.map(r => `<th>${esc(r.nombre)}</th>`).join('');
  const row = (lbl, act, fn, cls = '') =>
    `<tr class="${cls}"><td>${lbl}</td><td>${act}</td>${results.map(r => `<td>${fn(r)}</td>`).join('')}</tr>`;

  document.getElementById('tableDep').innerHTML = `
    <thead>
      <tr>
        <th>Concepto</th>
        <th>Actual</th>
        ${ths}
      </tr>
    </thead>
    <tbody>
      ${row('Compra', fmtSmart(actual.compra), r => fmtSmart(r.compra))}
      ${row('Instalación', fmtSmart(actual.instalacion), r => fmtSmart(r.instalacion))}
      ${row('Total Activo', fmtSmart(actual.total), r => fmtSmart(r.total), 'row-sub')}
      ${row('(-) Valor de Desecho', fmtSmart(actual.valorDesecho), r => fmtSmart(r.valorDesecho))}
      ${row('(=) Base a Depreciar', fmtSmart(actual.aDeprec), r => fmtSmart(r.aDeprec), 'row-sub')}
      ${row('Vida Útil', `${actual.vidaUtil} años`, r => `${r.vidaUtil} años`)}
      ${row('Depreciación Anual', fmtSmart(actual.depAnual), r => fmtSmart(r.depAnual), 'row-highlight')}
      ${row('Años de Uso Actual', `${actual.aniosUso} años`, () => '—')}
      ${row('Depreciación Acumulada', fmtSmart(actual.depAcum), () => '—')}
      ${row('Valor en Libros Actual', fmtSmart(actual.vLibros), () => '—', 'row-sub')}
    </tbody>
  `;

  document.getElementById('difDepFooter').innerHTML = results.map(r =>
    `<div><strong>Depreciación Incremental (${esc(r.nombre)}):</strong> ${fmtSmart(r.depAnual)} &minus; ${fmtSmart(actual.depAnual)} = <strong class="num">${fmtSmart(r.difDep)}</strong></div>`
  ).join('');
}

function renderTable2(model) {
  const { state, results } = model;
  const ths = results.map(r => `<th>${esc(r.nombre)}</th>`).join('');

  document.getElementById('tableInv').innerHTML = `
    <thead>
      <tr>
        <th>Concepto (Año 0)</th>
        ${ths}
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>Compra de maquinaria nueva</td>
        ${results.map(r => `<td>${fmtSmart(r.compra)}</td>`).join('')}
      </tr>
      <tr>
        <td>(+) Gastos de instalación</td>
        ${results.map(r => `<td>${fmtSmart(r.instalacion)}</td>`).join('')}
      </tr>
      <tr class="row-sub">
        <td>(=) Costo total máquina nueva</td>
        ${results.map(r => `<td>${fmtSmart(r.total)}</td>`).join('')}
      </tr>
      <tr>
        <td>(-) Ingreso por venta / toma de máquina usada</td>
        ${results.map(r => `<td class="text-pos">${r.tipoDisposicion === 'donativo' ? '$0 (Donativo)' : fmtSmart(-r.ventaEfectiva)}</td>`).join('')}
      </tr>
      <tr>
        <td class="text-muted-italic">Utilidad / (Pérdida) fiscal vs. Valor en Libros</td>
        ${results.map(r => `<td class="text-muted-italic">${fmtSmart(r.gananciaPerdida)}</td>`).join('')}
      </tr>
      <tr>
        <td>(+/-) Efecto ISR (${state.tasaISR}%)</td>
        ${results.map(r => `<td class="${r.efectoFiscal < 0 ? 'text-pos' : r.efectoFiscal > 0 ? 'text-neg' : ''}">${fmtSignedMoney(r.efectoFiscal, 0)}</td>`).join('')}
      </tr>
      <tr class="row-total">
        <td>(=) INVERSIÓN INICIAL NETA</td>
        ${results.map(r => `<td>${fmtSmart(r.inversionInicial)}</td>`).join('')}
      </tr>
    </tbody>
  `;

  document.getElementById('invNoteFooter').innerHTML = results.map(r =>
    `<div><strong>${esc(r.nombre)}:</strong> ${esc(r.notaFiscal)}</div>`
  ).join('');
}

function renderTables3and4(model) {
  const { state, results, useSalvage } = model;

  document.getElementById('flowsContainer').innerHTML = results.map((r, idx) => {
    const tableId = `tableFlow_${idx}`;
    const mkRow = (lbl, fn, cls = '') =>
      `<tr class="${cls}"><td>${lbl}</td>${r.flujos.map(f => `<td>${fmtSmart(fn(f))}</td>`).join('')}</tr>`;

    let body = '';
    body += `<tr class="text-muted-italic"><td>Unidades vendidas</td>${r.flujos.map(f => `<td class="text-muted-italic">${fmtInt(f.unidades)}</td>`).join('')}</tr>`;
    body += `<tr class="text-muted-italic"><td>Precio unitario</td>${r.flujos.map(f => `<td class="text-muted-italic">${fmtSmart(f.precio)}</td>`).join('')}</tr>`;
    body += mkRow('Ingresos por Ventas', f => f.ventas);
    body += mkRow(`(-) Costos Variables (${r.cvPorcentaje}%)`, f => f.cv);
    if (r.hasCF) body += mkRow('(-) Costos Fijos', f => f.cf);
    if (r.hasAhorros) body += mkRow('(+) Ahorros Operativos', f => f.ahorros, 'text-pos');
    body += mkRow('(=) Utilidad Bruta Antes de Depreciación', f => f.utilBruta, 'row-sub');
    body += mkRow('(-) Depreciación Incremental', f => f.dep);
    body += mkRow('(=) Utilidad Antes de Impuestos (Base ISR)', f => f.baseImp, 'row-sub');
    body += mkRow(`(-) Impuestos ISR (${state.tasaISR}%)`, f => f.impuestos);
    body += mkRow('(=) Utilidad Neta', f => f.utilNeta, 'row-sub');
    body += mkRow('(+) Depreciación Incremental (partida virtual)', f => f.dep);
    if (useSalvage) {
      body += mkRow('(+) Valor de Desecho Incremental', f => f.desechoAnio);
    }
    body += mkRow('(=) FLUJO DE EFECTIVO NETO', f => f.flujoEfectivo, 'row-total');

    return `
      <div class="card print-break">
        <div class="card-header">
          <div>
            <h3>Cédula ${idx + 3}: Estado de Flujos de Efectivo &mdash; ${esc(r.nombre)}</h3>
            <p>Desglose contable y fiscal del Año 1 al Año ${state.horizonteAnios}</p>
          </div>
          <button type="button" class="btn btn-copy no-print" data-copy-table="${tableId}">
            Copiar para Excel
          </button>
        </div>
        <div class="table-wrap">
          <table id="${tableId}" class="data-table sticky-col">
            <thead>
              <tr>
                <th>Concepto &mdash; ${esc(r.nombre)}</th>
                ${r.flujos.map(f => `<th>Año ${f.anio}</th>`).join('')}
              </tr>
            </thead>
            <tbody>${body}</tbody>
          </table>
        </div>
      </div>
    `;
  }).join('');
}

function renderTable5(model) {
  const { state, results } = model;
  document.getElementById('evalSubtitle').textContent =
    `Tasa de descuento (Costo de Capital): ${state.costoCapital}% | Rendimiento mínimo socios: ${state.rendimientoMinimo}%`;

  const ths = results.map(r => `<th>${esc(r.nombre)}</th>`).join('');
  const row = (lbl, fn, cls = '') =>
    `<tr class="${cls}"><td>${lbl}</td>${results.map(r => `<td>${fn(r)}</td>`).join('')}</tr>`;

  document.getElementById('tableEval').innerHTML = `
    <thead>
      <tr>
        <th>Indicador Financiero</th>
        ${ths}
      </tr>
    </thead>
    <tbody>
      ${row(`Suma de Flujos Descontados (VP al ${state.costoCapital}%)`, r => fmtMoney(r.sumaVP))}
      ${row('(-) Inversión Inicial Neta (Año 0)', r => fmtMoney(-r.inversionInicial), 'text-neg')}
      ${row(`(=) Valor Actual Neto — VAN (VPN al ${state.costoCapital}%)`, r => fmtMoney(r.van), 'row-total')}
      ${row('Tasa Interna de Retorno (TIR)', r => fmtPct(r.tir), 'row-highlight')}
      ${row('Índice de Rentabilidad (PI = Suma VP / Inv. Neta)', r => (r.pi !== null ? r.pi.toFixed(4) : 'N/A'))}
      ${row('Periodo de Recuperación Simple (Payback)', r => fmtPaybackFull(r.paybackSimple))}
      ${row('Periodo de Recuperación Descontado', r => fmtPaybackFull(r.paybackDesc))}
      ${row(`¿Supera Costo de Capital (${state.costoCapital}%)? (VAN > 0)`, r => (r.cumpleWacc ? '<span class="status-yes">SÍ SE ACEPTA</span>' : '<span class="status-no">NO</span>'))}
      ${row(`¿Supera Mínimo de Socios (${state.rendimientoMinimo}%)? (TIR ≥ Mín.)`, r => (r.cumpleSocios ? '<span class="status-yes">SÍ CUMPLE</span>' : '<span class="status-no">NO</span>'))}
    </tbody>
  `;
}

function renderSteps(model) {
  const { state, results } = model;
  const base = (1 + state.costoCapital / 100).toFixed(2);

  document.getElementById('stepsBody').innerHTML = results.map((r, idx) => `
    <div class="step-card num">
      <div class="step-card-head">
        <span class="step-tag ${idx === 1 ? 'alt' : ''}">${esc(r.nombre)}</span>
        <span>Tasa i = ${state.costoCapital}%</span>
      </div>
      <div class="step-list">
        ${r.flujos.map(f => `
          <div class="step-line">
            <span>Año ${f.anio}: <span class="mono">${fmtSmart(f.flujoEfectivo)} / (${base})<sup>${f.anio}</sup></span> = ${fmtSmart(f.flujoEfectivo)} / ${f.factor.toFixed(6)}</span>
            <strong>${fmtMoney(f.vp)}</strong>
          </div>
        `).join('')}
      </div>
      <div class="step-totals">
        <div class="step-line"><span>Suma de Valores Presentes:</span><strong>${fmtMoney(r.sumaVP)}</strong></div>
        <div class="step-line text-neg"><span>(-) Inversión Inicial Neta:</span><span>${fmtMoney(-r.inversionInicial)}</span></div>
        <div class="step-line step-total-final"><span>(=) VAN Final:</span><span>${fmtMoney(r.van)}</span></div>
      </div>
    </div>
  `).join('');
}

// ============================================================================
// 6. GRÁFICOS INTERACTIVOS (CHART.JS)
// ============================================================================
function renderCharts(model) {
  if (typeof Chart === 'undefined') return;

  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  const gridClr = isDark ? 'rgba(148, 163, 184, 0.16)' : 'rgba(148, 163, 184, 0.28)';
  const textClr = isDark ? '#cbd5e1' : '#475569';
  const colorA = isDark ? '#e11d74' : '#6d1d3a';
  const colorB = isDark ? '#14b8a6' : '#0f766e';

  const { state, results } = model;

  // Gráfico 1: Flujos de efectivo anuales
  if (chartFlowsInstance) chartFlowsInstance.destroy();
  const labelsYears = Array.from({ length: state.horizonteAnios }, (_, i) => `Año ${i + 1}`);
  const datasetsFlows = results.map((r, i) => ({
    label: r.nombre,
    data: r.flujos.map(f => Math.round(f.flujoEfectivo)),
    backgroundColor: i === 0 ? colorA : colorB,
    borderRadius: 6
  }));

  chartFlowsInstance = new Chart(document.getElementById('chartFlows'), {
    type: 'bar',
    data: { labels: labelsYears, datasets: datasetsFlows },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { labels: { color: textClr, font: { family: 'Inter', size: 12 } } },
        tooltip: {
          callbacks: {
            label: (ctx) => `${ctx.dataset.label}: ${fmtMoney(ctx.parsed.y, 0)}`
          }
        }
      },
      scales: {
        x: { ticks: { color: textClr }, grid: { display: false } },
        y: {
          ticks: {
            color: textClr,
            callback: (v) => '$' + (v / 1e6).toFixed(1) + 'M'
          },
          grid: { color: gridClr }
        }
      }
    }
  });

  // Gráfico 2: Perfil del VAN (0% a 60%)
  if (chartProfileInstance) chartProfileInstance.destroy();
  const rates = [];
  for (let r = 0; r <= 60; r += 5) rates.push(r);

  const datasetsProfile = results.map((res, i) => ({
    label: `VAN ${res.nombre}`,
    data: rates.map(ratePct => {
      const rDec = ratePct / 100;
      const sumVP = res.flujos.reduce((acc, f) => acc + f.flujoEfectivo / Math.pow(1 + rDec, f.anio), 0);
      return Math.round(sumVP - res.inversionInicial);
    }),
    borderColor: i === 0 ? colorA : colorB,
    backgroundColor: i === 0 ? 'rgba(109, 29, 58, 0.12)' : 'rgba(15, 118, 110, 0.12)',
    borderWidth: 2.5,
    tension: 0.25,
    pointRadius: 3
  }));

  datasetsProfile.push({
    label: 'VAN = $0 (Cruce TIR)',
    data: rates.map(() => 0),
    borderColor: isDark ? '#94a3b8' : '#64748b',
    borderDash: [5, 5],
    borderWidth: 1.5,
    pointRadius: 0
  });

  chartProfileInstance = new Chart(document.getElementById('chartNpvProfile'), {
    type: 'line',
    data: { labels: rates.map(r => `${r}%`), datasets: datasetsProfile },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { labels: { color: textClr, font: { family: 'Inter', size: 12 } } },
        tooltip: {
          callbacks: {
            label: (ctx) => `${ctx.dataset.label}: ${fmtMoney(ctx.parsed.y, 0)}`
          }
        }
      },
      scales: {
        x: { ticks: { color: textClr }, grid: { color: gridClr } },
        y: {
          ticks: {
            color: textClr,
            callback: (v) => '$' + (v / 1e6).toFixed(1) + 'M'
          },
          grid: { color: gridClr }
        }
      }
    }
  });
}

// ============================================================================
// 7. COPIAR TABLAS Y EXPORTAR A EXCEL (.XLSX) / CSV
// ============================================================================
function copyText(text, btn, msg = '¡Copiado!') {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => {
      flashButton(btn);
      showToast(msg);
    }).catch(() => fallbackCopy(text, btn, msg));
  } else {
    fallbackCopy(text, btn, msg);
  }
}

function fallbackCopy(text, btn, msg) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
    flashButton(btn);
    showToast(msg);
  } finally {
    document.body.removeChild(ta);
  }
}

function flashButton(btn) {
  if (!btn) return;
  const orig = btn.textContent;
  btn.textContent = '¡Copiado!';
  setTimeout(() => { btn.textContent = orig; }, 1400);
}

function copyTableTSV(tableId, btn) {
  const table = document.getElementById(tableId);
  if (!table) return;
  const lines = Array.from(table.querySelectorAll('tr')).map(tr =>
    Array.from(tr.querySelectorAll('th, td'))
      .map(c => c.innerText.replace(/\s+/g, ' ').trim())
      .join('\t')
  );
  copyText(lines.join('\n'), btn, 'Tabla copiada para pegar en Excel');
}

function copyStepsText(btn) {
  if (!lastComputed) return;
  const { state, results } = lastComputed;
  const base = (1 + state.costoCapital / 100).toFixed(2);
  const txt = results.map(r => {
    const ls = r.flujos.map(f => `Año ${f.anio}: ${fmtSmart(f.flujoEfectivo)} / (${base})^${f.anio} = ${fmtMoney(f.vp)}`).join('\n');
    return `=== ${r.nombre} ===\n${ls}\nSuma VP: ${fmtMoney(r.sumaVP)}\n(-) Inversión Neta: ${fmtMoney(-r.inversionInicial)}\nVAN: ${fmtMoney(r.van)} | TIR: ${fmtPct(r.tir)}`;
  }).join('\n\n');
  copyText(txt, btn, 'Sustituciones copiadas');
}

function cleanFilename(empresa, ext) {
  const base = String(empresa || 'Evaluacion')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
  return `ProyectoFinanzas_${base || 'Caso'}.${ext}`;
}

function setCellFormat(ws, r, c, fmt) {
  const ref = XLSX.utils.encode_cell({ r, c });
  if (ws[ref] && typeof ws[ref].v === 'number') ws[ref].z = fmt;
}

function exportAllToExcel() {
  if (!lastComputed || typeof XLSX === 'undefined') {
    showToast('Cargando librería Excel, intenta en un segundo...');
    return;
  }

  const { state, actual, results, useSalvage } = lastComputed;
  const wb = XLSX.utils.book_new();
  const M = '$#,##0.00';
  const P = '0.00%';
  const F = '0.000000';

  // Hoja 1: Inversión Neta y Depreciación
  const aoa1 = [
    ['EVALUACIÓN DE REEMPLAZO DE MAQUINARIA', state.empresa],
    ['Horizonte (años)', state.horizonteAnios, 'ISR', state.tasaISR / 100, 'Costo Capital', state.costoCapital / 100, 'Mín. Socios', state.rendimientoMinimo / 100],
    [],
    ['CÉDULA 1: DEPRECIACIÓN Y VALOR EN LIBROS'],
    ['CONCEPTO', 'ACTUAL', ...results.map(r => r.nombre)],
    ['Compra', actual.compra, ...results.map(r => r.compra)],
    ['Instalación', actual.instalacion, ...results.map(r => r.instalacion)],
    ['Total Activo', actual.total, ...results.map(r => r.total)],
    ['Valor de Desecho', actual.valorDesecho, ...results.map(r => r.valorDesecho)],
    ['Base a Depreciar', actual.aDeprec, ...results.map(r => r.aDeprec)],
    ['Vida Útil (años)', actual.vidaUtil, ...results.map(r => r.vidaUtil)],
    ['Depreciación Anual', actual.depAnual, ...results.map(r => r.depAnual)],
    ['Años de Uso', actual.aniosUso, ...results.map(() => '')],
    ['Depreciación Acumulada', actual.depAcum, ...results.map(() => '')],
    ['Valor en Libros', actual.vLibros, ...results.map(() => '')],
    ['Depreciación Incremental Anual', 0, ...results.map(r => r.difDep)],
    [],
    ['CÉDULA 2: INVERSIÓN INICIAL NETA (AÑO 0)'],
    ['CONCEPTO', ...results.map(r => r.nombre)],
    ['Compra maquinaria nueva', ...results.map(r => r.compra)],
    ['(+) Instalación', ...results.map(r => r.instalacion)],
    ['(=) Costo nuevo total', ...results.map(r => r.total)],
    ['(-) Venta / Toma usada', ...results.map(r => -r.ventaEfectiva)],
    ['Utilidad / (Pérdida) fiscal', ...results.map(r => r.gananciaPerdida)],
    [`(+/-) Efecto ISR (${state.tasaISR}%)`, ...results.map(r => r.efectoFiscal)],
    ['(=) INVERSIÓN NETA', ...results.map(r => r.inversionInicial)]
  ];
  const ws1 = XLSX.utils.aoa_to_sheet(aoa1);
  setCellFormat(ws1, 1, 3, P);
  setCellFormat(ws1, 1, 5, P);
  setCellFormat(ws1, 1, 7, P);
  [5, 6, 7, 8, 9, 11, 13, 14, 15].forEach(r => {
    for (let c = 1; c <= results.length + 1; c++) setCellFormat(ws1, r, c, M);
  });
  for (let r = 19; r <= 25; r++) {
    for (let c = 1; c <= results.length; c++) setCellFormat(ws1, r, c, M);
  }
  ws1['!cols'] = [{ wch: 34 }, { wch: 18 }, { wch: 18 }, { wch: 18 }, { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 14 }];
  XLSX.utils.book_append_sheet(wb, ws1, 'Inversion_Neta');

  // Hojas 2 y 3: Flujos de Efectivo por opción
  results.forEach((r, idx) => {
    const aoaF = [
      [`FLUJOS DE EFECTIVO INCREMENTALES - ${r.nombre.toUpperCase()}`],
      ['Concepto', ...r.flujos.map(f => `Año ${f.anio}`)],
      ['Unidades', ...r.flujos.map(f => f.unidades)],
      ['Precio Unitario', ...r.flujos.map(f => f.precio)],
      ['Ventas', ...r.flujos.map(f => f.ventas)],
      [`(-) Costo Variable (${r.cvPorcentaje}%)`, ...r.flujos.map(f => f.cv)]
    ];
    if (r.hasCF) aoaF.push(['(-) Costos Fijos', ...r.flujos.map(f => f.cf)]);
    if (r.hasAhorros) aoaF.push(['(+) Ahorros', ...r.flujos.map(f => f.ahorros)]);
    aoaF.push(
      ['(=) Utilidad Bruta', ...r.flujos.map(f => f.utilBruta)],
      ['(-) Depreciación Incremental', ...r.flujos.map(f => f.dep)],
      ['(=) Base Impuestos', ...r.flujos.map(f => f.baseImp)],
      [`(-) ISR (${state.tasaISR}%)`, ...r.flujos.map(f => f.impuestos)],
      ['(=) Utilidad Neta', ...r.flujos.map(f => f.utilNeta)],
      ['(+) Depreciación Incremental', ...r.flujos.map(f => f.dep)]
    );
    if (useSalvage) aoaF.push(['(+) Valor Desecho Incremental', ...r.flujos.map(f => f.desechoAnio)]);
    aoaF.push(['(=) FLUJO DE EFECTIVO', ...r.flujos.map(f => f.flujoEfectivo)]);

    const wsF = XLSX.utils.aoa_to_sheet(aoaF);
    for (let row = 3; row < aoaF.length; row++) {
      for (let c = 1; c <= r.flujos.length; c++) setCellFormat(wsF, row, c, M);
    }
    wsF['!cols'] = [{ wch: 30 }, ...r.flujos.map(() => ({ wch: 16 }))];
    XLSX.utils.book_append_sheet(wb, wsF, idx === 0 ? 'Flujos_Opcion_A' : 'Flujos_Opcion_B');
  });

  // Hoja 4: Evaluación VAN y TIR
  const aoaE = [
    ['EVALUACIÓN FINANCIERA (VAN Y TIR)', state.empresa],
    ['INDICADOR', ...results.map(r => r.nombre)],
    [`Suma de VP (${state.costoCapital}%)`, ...results.map(r => r.sumaVP)],
    ['(-) Inversión Neta', ...results.map(r => -r.inversionInicial)],
    [`(=) VAN / VPN (${state.costoCapital}%)`, ...results.map(r => r.van)],
    ['TIR', ...results.map(r => (r.tir !== null ? r.tir : 'N/A'))],
    ['Índice de Rentabilidad (PI)', ...results.map(r => (r.pi !== null ? Number(r.pi.toFixed(4)) : 'N/A'))],
    ['Recuperación (Payback Simple)', ...results.map(r => fmtPaybackFull(r.paybackSimple))],
    ['Recuperación Descontada', ...results.map(r => fmtPaybackFull(r.paybackDesc))],
    [`Cumple Costo Capital (${state.costoCapital}%)`, ...results.map(r => (r.cumpleWacc ? 'SÍ' : 'NO'))],
    [`Cumple Mínimo Socios (${state.rendimientoMinimo}%)`, ...results.map(r => (r.cumpleSocios ? 'SÍ' : 'NO'))],
    [],
    ['RECOMENDACIÓN'],
    [document.getElementById('verdictParagraph')?.innerText || '']
  ];
  const wsE = XLSX.utils.aoa_to_sheet(aoaE);
  for (let c = 1; c <= results.length; c++) {
    setCellFormat(wsE, 2, c, M);
    setCellFormat(wsE, 3, c, M);
    setCellFormat(wsE, 4, c, M);
    setCellFormat(wsE, 5, c, P);
  }
  wsE['!cols'] = [{ wch: 36 }, { wch: 24 }, { wch: 24 }];
  XLSX.utils.book_append_sheet(wb, wsE, 'Evaluacion_VAN_TIR');

  // Hoja 5: Sustituciones VAN
  const aoaS = [['SUSTITUCIONES PASO A PASO DE VAN', `Tasa i = ${state.costoCapital}%`], []];
  results.forEach(r => {
    aoaS.push([`OPCIÓN: ${r.nombre}`]);
    aoaS.push(['Año', 'Flujo de Efectivo', `Factor (1+${(state.costoCapital / 100).toFixed(2)})^n`, 'Valor Presente (VP)']);
    r.flujos.forEach(f => aoaS.push([f.anio, f.flujoEfectivo, f.factor, f.vp]));
    aoaS.push(['Suma de VP', '', '', r.sumaVP]);
    aoaS.push(['(-) Inversión Neta', '', '', -r.inversionInicial]);
    aoaS.push(['(=) VAN', '', '', r.van]);
    aoaS.push([]);
  });
  const wsS = XLSX.utils.aoa_to_sheet(aoaS);
  aoaS.forEach((row, rIdx) => {
    if (typeof row[0] === 'number') {
      setCellFormat(wsS, rIdx, 1, M);
      setCellFormat(wsS, rIdx, 2, F);
      setCellFormat(wsS, rIdx, 3, M);
    }
    if (['Suma de VP', '(-) Inversión Neta', '(=) VAN'].includes(row[0])) {
      setCellFormat(wsS, rIdx, 3, M);
    }
  });
  wsS['!cols'] = [{ wch: 24 }, { wch: 20 }, { wch: 22 }, { wch: 22 }];
  XLSX.utils.book_append_sheet(wb, wsS, 'Sustituciones_VAN');

  const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([wbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const fileName = cleanFilename(state.empresa, 'xlsx');
  triggerDownload(blob, fileName);
  showToast(`Excel descargado: ${fileName}`);
}

function exportAllToCSV() {
  if (!lastComputed) return;
  const { state } = lastComputed;
  const ids = [
    'tableInvSummary',
    'tableEvalSummary',
    'tableFlowsSummary',
    'tableDep',
    'tableInv',
    ...state.proveedores.map((_, i) => `tableFlow_${i}`),
    'tableEval'
  ];
  const escCsv = v => `"${String(v).replace(/"/g, '""')}"`;
  const lines = [escCsv(`Proyecto de Finanzas - ${state.empresa}`), ''];

  ids.forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.querySelectorAll('tr').forEach(tr => {
      lines.push(
        Array.from(tr.querySelectorAll('th, td'))
          .map(c => escCsv(c.innerText.replace(/\s+/g, ' ').trim()))
          .join(',')
      );
    });
    lines.push('');
  });

  const blob = new Blob(['\ufeff', lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const fileName = cleanFilename(state.empresa, 'csv');
  triggerDownload(blob, fileName);
  showToast(`CSV descargado: ${fileName}`);
}

function triggerDownload(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ============================================================================
// 8. HISTORIAL LOCAL, TEMA CLARO/OSCURO Y EVENTOS DE INTERFAZ
// ============================================================================
function getHistory() {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
  } catch {
    return [];
  }
}

function saveHistory(list) {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
  } catch {}
  document.getElementById('historyCountBadge').textContent = list.length;
}

function saveCurrentToHistory() {
  const list = getHistory();
  list.unshift({
    id: Date.now().toString(),
    date: new Date().toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' }),
    empresa: appState.empresa,
    state: clone(appState)
  });
  saveHistory(list.slice(0, 20));
  showToast(`Caso guardado: ${appState.empresa}`);
}

function openHistoryModal() {
  const list = getHistory();
  const box = document.getElementById('historyList');

  if (list.length === 0) {
    box.innerHTML = '<p style="text-align:center;color:var(--text-muted);font-size:0.8rem;padding:1.2rem 0">Aún no has guardado casos. Usa el botón "Guardar caso" en la barra superior.</p>';
  } else {
    box.innerHTML = list.map(item => `
      <div class="history-item">
        <div>
          <div class="history-item-title">${esc(item.empresa)}</div>
          <div class="history-item-sub">${esc(item.date)} &bull; ${item.state.horizonteAnios} años</div>
        </div>
        <div style="display:flex;gap:0.4rem">
          <button type="button" class="btn btn-preset-primary" data-load-history="${item.id}">Abrir</button>
          <button type="button" class="btn btn-outline" data-del-history="${item.id}" title="Eliminar">&times;</button>
        </div>
      </div>
    `).join('');
  }

  document.getElementById('historyModal').classList.remove('hidden');
}

function closeHistoryModal() {
  document.getElementById('historyModal').classList.add('hidden');
}

function applyTheme(dark) {
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  document.getElementById('sunIcon').classList.toggle('hidden', !dark);
  document.getElementById('moonIcon').classList.toggle('hidden', dark);
  try {
    localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light');
  } catch {}
  if (lastComputed) renderCharts(lastComputed);
}

function showToast(msg) {
  const toast = document.getElementById('toast');
  document.getElementById('toastMsg').textContent = msg;
  toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.add('hidden'), 2400);
}

function toggleCollapsible(btn, contentId, chevronId) {
  const content = document.getElementById(contentId);
  const chevron = document.getElementById(chevronId);
  const isHidden = content.classList.toggle('hidden');
  chevron.classList.toggle('rotated', !isHidden);
  btn.setAttribute('aria-expanded', String(!isHidden));
}

function bindEvents() {
  // Parámetros globales
  document.getElementById('edEmpresa').addEventListener('input', (e) => {
    appState.empresa = e.target.value || 'Empresa, S.A.';
    renderOutputsOnly();
  });

  document.getElementById('edAnios').addEventListener('input', (e) => {
    appState.horizonteAnios = Math.min(15, Math.max(1, Math.round(numVal(e.target.value) || 1)));
    appState = normalizeState(appState);
    renderAnnualEditorTable();
    renderOutputsOnly();
  });

  document.getElementById('edIsr').addEventListener('input', (e) => {
    appState.tasaISR = Math.max(0, numVal(e.target.value));
    renderOutputsOnly();
  });

  document.getElementById('edWacc').addEventListener('input', (e) => {
    appState.costoCapital = Math.max(0, numVal(e.target.value));
    renderOutputsOnly();
  });

  document.getElementById('edMinRend').addEventListener('input', (e) => {
    appState.rendimientoMinimo = Math.max(0, numVal(e.target.value));
    renderOutputsOnly();
  });

  document.getElementById('toggleSalvage').addEventListener('change', (e) => {
    includeSalvage = e.target.checked;
    renderOutputsOnly();
  });

  // Delegación de eventos para tarjetas de maquinaria
  const machinesGrid = document.getElementById('machinesEditorGrid');
  machinesGrid.addEventListener('input', (e) => {
    const target = e.target;
    if (target.dataset.actual) {
      const f = target.dataset.actual;
      appState.maquinaActual[f] = f === 'vidaUtil' ? Math.max(1, numVal(target.value)) : numVal(target.value);
      renderOutputsOnly();
    } else if (target.dataset.prov !== undefined && target.tagName !== 'SELECT') {
      const idx = Number(target.dataset.prov);
      const field = target.dataset.field;
      const p = appState.proveedores[idx];
      if (!p) return;
      if (field === 'nombre') p.nombre = target.value || `OPCIÓN ${idx === 0 ? 'A' : 'B'}`;
      else if (field === 'vidaUtil') p.vidaUtil = Math.max(1, numVal(target.value));
      else p[field] = numVal(target.value);
      renderOutputsOnly();
    }
  });

  machinesGrid.addEventListener('change', (e) => {
    const target = e.target;
    if (target.tagName === 'SELECT' && target.dataset.prov !== undefined) {
      const idx = Number(target.dataset.prov);
      const p = appState.proveedores[idx];
      if (!p) return;
      p.tipoDisposicion = target.value;
      if (target.value === 'donativo') p.ventaUsada = 0;
      renderEditor();
      renderOutputsOnly();
    }
  });

  // Delegación de eventos para tabla anual
  document.getElementById('annualEditorTable').addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset.annualProv !== undefined) {
      const pIdx = Number(t.dataset.annualProv);
      const key = t.dataset.annualKey;
      const yr = Number(t.dataset.year);
      appState.proveedores[pIdx][key][yr] = numVal(t.value);
      renderOutputsOnly();
    }
  });

  // Activar / Desactivar Opción B
  document.getElementById('btnToggleOptionB').addEventListener('click', () => {
    if (appState.proveedores.length === 1) {
      const copy = clone(appState.proveedores[0]);
      copy.nombre = 'OPCIÓN B';
      appState.proveedores.push(copy);
    } else {
      appState.proveedores = [appState.proveedores[0]];
    }
    renderAll();
  });

  // Presets, Guardar, Limpiar, Exportar, Imprimir y Tema
  document.querySelectorAll('[data-preset]').forEach(btn => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.preset;
      appState = normalizeState(PRESETS[key]);
      renderAll();
      showToast(`Cargado: ${appState.empresa}`);
    });
  });

  document.getElementById('btnSaveCase').addEventListener('click', saveCurrentToHistory);
  document.getElementById('btnClearAll').addEventListener('click', () => {
    appState = normalizeState({
      empresa: 'Nuevo Proyecto, S.A.',
      tasaISR: 30,
      costoCapital: 18,
      rendimientoMinimo: 25,
      horizonteAnios: 5,
      maquinaActual: { compra: 0, instalacion: 0, valorDesecho: 0, vidaUtil: 10, aniosUso: 0 },
      proveedores: [
        {
          nombre: 'OPCIÓN A',
          compra: 0, instalacion: 0, valorDesecho: 0, vidaUtil: 5, ventaUsada: 0, tipoDisposicion: 'venta', cvPorcentaje: 0,
          unidadesPorAnio: [0, 0, 0, 0, 0], preciosPorAnio: [0, 0, 0, 0, 0], costosFijosPorAnio: [0, 0, 0, 0, 0], ahorrosPorAnio: [0, 0, 0, 0, 0]
        },
        {
          nombre: 'OPCIÓN B',
          compra: 0, instalacion: 0, valorDesecho: 0, vidaUtil: 5, ventaUsada: 0, tipoDisposicion: 'venta', cvPorcentaje: 0,
          unidadesPorAnio: [0, 0, 0, 0, 0], preciosPorAnio: [0, 0, 0, 0, 0], costosFijosPorAnio: [0, 0, 0, 0, 0], ahorrosPorAnio: [0, 0, 0, 0, 0]
        }
      ]
    });
    renderAll();
    showToast('Formulario limpio para capturar un nuevo ejercicio');
  });

  document.getElementById('btnExportExcel').addEventListener('click', exportAllToExcel);
  document.getElementById('btnExportCSV').addEventListener('click', exportAllToCSV);
  document.getElementById('btnPrint').addEventListener('click', () => window.print());
  document.getElementById('themeToggleBtn').addEventListener('click', () => {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    applyTheme(!isDark);
  });

  // Paneles colapsables
  document.getElementById('btnToggleEditor').addEventListener('click', function () {
    toggleCollapsible(this, 'editorContent', 'editorChevron');
  });
  document.getElementById('btnToggleSteps').addEventListener('click', function () {
    toggleCollapsible(this, 'stepsContent', 'stepsChevron');
  });
  document.getElementById('btnCopySteps').addEventListener('click', function () {
    copyStepsText(this);
  });

  // Botones de copiar tabla (delegación global)
  document.addEventListener('click', (e) => {
    const copyBtn = e.target.closest('[data-copy-table]');
    if (copyBtn) {
      copyTableTSV(copyBtn.dataset.copyTable, copyBtn);
    }
  });

  // Modal de historial
  document.getElementById('btnOpenHistory').addEventListener('click', openHistoryModal);
  document.getElementById('btnCloseHistory').addEventListener('click', closeHistoryModal);
  document.getElementById('historyModal').addEventListener('click', (e) => {
    if (e.target.id === 'historyModal') closeHistoryModal();
    const loadBtn = e.target.closest('[data-load-history]');
    if (loadBtn) {
      const item = getHistory().find(x => x.id === loadBtn.dataset.loadHistory);
      if (item) {
        appState = normalizeState(item.state);
        renderAll();
        closeHistoryModal();
        showToast(`Cargado: ${appState.empresa}`);
      }
    }
    const delBtn = e.target.closest('[data-del-history]');
    if (delBtn) {
      saveHistory(getHistory().filter(x => x.id !== delBtn.dataset.delHistory));
      openHistoryModal();
    }
  });
}

// Inicialización al cargar el DOM
window.addEventListener('DOMContentLoaded', () => {
  let savedTheme = 'light';
  try {
    savedTheme = localStorage.getItem(THEME_KEY) || 'light';
  } catch {}
  applyTheme(savedTheme === 'dark');
  document.getElementById('historyCountBadge').textContent = getHistory().length;
  bindEvents();
  renderAll();
});
