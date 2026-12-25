// =========================================================================
// CONFIGURA AQUÍ TUS ENLACES DE GUMROAD ANTES DE PUBLICAR LA WEB
// =========================================================================
const GUMROAD_PRO_URL = 'https://ordentools.gumroad.com/l/pack-autonomos-2027-pro?wanted=true&utm_source=web&utm_medium=cta&utm_campaign=autonomos';
const GUMROAD_LITE_URL = 'https://ordentools.gumroad.com/l/calculadora-autonomos-2027-lite?utm_source=web&utm_medium=cta&utm_campaign=autonomos&utm_content=lite';

// Tramos oficiales RETA (Tipo 2027 = 31,6% incluyendo MEI 1,0%)
const RETA_TIPO_2027 = 0.316;
const RETA_TRAMOS = [
  { name: 'Tramo 1 (Reducida)', max: 670.00, baseMin: 653.59 },
  { name: 'Tramo 2 (Reducida)', max: 900.00, baseMin: 718.95 },
  { name: 'Tramo 3 (Reducida)', max: 1166.70, baseMin: 849.67 },
  { name: 'Tramo 1 (General)', max: 1300.00, baseMin: 950.98 },
  { name: 'Tramo 2 (General)', max: 1500.00, baseMin: 960.78 },
  { name: 'Tramo 3 (General)', max: 1700.00, baseMin: 960.78 },
  { name: 'Tramo 4 (General)', max: 1850.00, baseMin: 1143.79 },
  { name: 'Tramo 5 (General)', max: 2030.00, baseMin: 1209.15 },
  { name: 'Tramo 6 (General)', max: 2330.00, baseMin: 1274.51 },
  { name: 'Tramo 7 (General)', max: 2760.00, baseMin: 1356.21 },
  { name: 'Tramo 8 (General)', max: 3190.00, baseMin: 1437.91 },
  { name: 'Tramo 9 (General)', max: 3620.00, baseMin: 1519.61 },
  { name: 'Tramo 10 (General)', max: 4050.00, baseMin: 1601.31 },
  { name: 'Tramo 11 (General)', max: 6000.00, baseMin: 1730.20 },
  { name: 'Tramo 12 (General)', max: Infinity, baseMin: 1945.00 },
];

const fmtEUR = (n) =>
  new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency: 'EUR',
    useGrouping: true,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);

const $ = (id) => document.getElementById(id);

function getRetaBracket(netoMensualComputable) {
  for (const t of RETA_TRAMOS) {
    if (netoMensualComputable <= t.max) {
      return {
        name: t.name,
        cuota: Math.round(t.baseMin * RETA_TIPO_2027 * 100) / 100,
      };
    }
  }
  const last = RETA_TRAMOS[RETA_TRAMOS.length - 1];
  return { name: last.name, cuota: Math.round(last.baseMin * RETA_TIPO_2027 * 100) / 100 };
}

function computeAutonomoTaxes({
  ingMes = 0,
  gasMes = 0,
  ivaVentas = 0.21,
  ivaGastos = 0.21,
  retTipo = 0.15,
  pctConRet = 0.75,
  cuotaModo = 'tramo',
  cuotaManual = 350,
  dificilJustifModo = '5',
  exentoMod130 = false,
}) {
  const safeIngMes = Math.max(0, Number(ingMes) || 0);
  const safeGasMes = Math.max(0, Number(gasMes) || 0);
  const safeRetTipo = Math.max(0, Number(retTipo) || 0);
  const effectivePctConRet = safeRetTipo > 0 ? Math.min(1, Math.max(0, Number(pctConRet) || 0)) : 0;

  // 1. RETA calculation (Income - Deductible Expenses excl. RETA, minus 7% generic deduction)
  const netoPrevioSinRetaMes = Math.max(0, safeIngMes - safeGasMes);
  const netoComputableRetaMes = netoPrevioSinRetaMes * (1 - 0.07);
  const tramoOficial = getRetaBracket(netoComputableRetaMes);

  let cuotaRetaMes = tramoOficial.cuota;
  let retaLabel = `${tramoOficial.name} · Base mín.`;
  if (cuotaModo === 'tarifa_plana') {
    cuotaRetaMes = 89.51;
    retaLabel = `Tarifa Plana 2027 (80 € + MEI 1 % · Tu tramo real sería ${fmtEUR(tramoOficial.cuota)}/mes)`;
  } else if (cuotaModo === 'manual') {
    cuotaRetaMes = Math.max(0, Number(cuotaManual) || 0);
    retaLabel = `Manual (Tramo oficial 2027: ${fmtEUR(tramoOficial.cuota)}/mes)`;
  }

  // 2. Quarterly VAT (Modelo 303)
  const ingTrim = safeIngMes * 3;
  const gasTrim = safeGasMes * 3;
  const ivaDevTrim = ingTrim * (Number(ivaVentas) || 0);
  const ivaSopTrim = gasTrim * (Number(ivaGastos) || 0);
  const mod303Trim = ivaDevTrim - ivaSopTrim;

  // 3. Quarterly IRPF (Modelo 130 — Estimación Directa Simplificada)
  const ingAnual = safeIngMes * 12;
  const gastosTotalesAnual = (safeGasMes + cuotaRetaMes) * 12;
  const rendPrevioAnual = Math.max(0, ingAnual - gastosTotalesAnual);
  const djPct = String(dificilJustifModo) === '10' ? 0.10 : 0.05;
  const djTope = String(dificilJustifModo) === '10' ? 3000 : 2000;
  const dificilJustifAnual = Math.min(rendPrevioAnual * djPct, djTope);
  const rendNetoAnual = Math.max(0, rendPrevioAnual - dificilJustifAnual);

  const pagoCuenta20Anual = rendNetoAnual * 0.20;
  const retencionesAnual = ingAnual * effectivePctConRet * safeRetTipo;
  const cumpleRegla70 = safeRetTipo > 0 && effectivePctConRet >= 0.7;
  const aplicaExencion130 = cumpleRegla70 && Boolean(exentoMod130);

  const mod130Anual = aplicaExencion130 ? 0 : Math.max(0, pagoCuenta20Anual - retencionesAnual);
  const mod130Trim = mod130Anual / 4;

  // 4. Hucha Fiscal & Real Net Income
  const huchaTrim = Math.max(0, mod303Trim) + mod130Trim;
  const irpfTotalAdelantadoAnual = mod130Anual + retencionesAnual;
  const limpioAnual = ingAnual - gastosTotalesAnual - irpfTotalAdelantadoAnual;
  const limpioMes = limpioAnual / 12;

  return {
    ingMes: safeIngMes,
    gasMes: safeGasMes,
    retTipo: safeRetTipo,
    effectivePctConRet,
    tramoOficial,
    cuotaRetaMes,
    retaLabel,
    mod303Trim,
    dificilJustifAnual,
    mod130Anual,
    mod130Trim,
    huchaTrim,
    irpfTotalAdelantadoAnual,
    limpioAnual,
    limpioMes,
    cumpleRegla70,
    aplicaExencion130,
  };
}

function calculate() {
  const ingMes = Math.max(0, parseFloat($('ingresosMes').value) || 0);
  const gasMes = Math.max(0, parseFloat($('gastosMes').value) || 0);
  const ivaVentas = parseFloat($('ivaVentas').value) || 0;
  const ivaGastos = parseFloat($('ivaGastos').value) || 0;
  const retTipo = parseFloat($('retencionTipo').value) || 0;
  const rawPctConRet = (parseFloat($('pctConRetencion').value) || 0) / 100;
  const cuotaModo = $('cuotaModo').value;
  const cuotaManual = Math.max(0, parseFloat($('cuotaManual').value) || 0);
  const dificilJustifModo = $('dificilJustifModo') ? $('dificilJustifModo').value : '5';
  const exentoMod130El = $('exentoMod130');

  // Toggle retention slider state when retention is 0%
  const pctRetWrap = $('pctRetWrap');
  const pctSlider = $('pctConRetencion');
  if (retTipo === 0) {
    pctSlider.disabled = true;
    if (pctRetWrap) pctRetWrap.classList.add('is-disabled');
    $('pctRetLabel').textContent = '0% (sin retención)';
  } else {
    pctSlider.disabled = false;
    if (pctRetWrap) pctRetWrap.classList.remove('is-disabled');
    $('pctRetLabel').textContent = `${Math.round(rawPctConRet * 100)}%`;
  }

  $('manualCuotaWrap').style.display = cuotaModo === 'manual' ? 'block' : 'none';

  const cumple70 = retTipo > 0 && rawPctConRet >= 0.7;
  const exentoWrap = $('exento130Wrap');
  if (exentoWrap) {
    exentoWrap.style.display = cumple70 ? 'block' : 'none';
  }
  if (!cumple70 && exentoMod130El) {
    exentoMod130El.checked = false;
  }

  const r = computeAutonomoTaxes({
    ingMes,
    gasMes,
    ivaVentas,
    ivaGastos,
    retTipo,
    pctConRet: rawPctConRet,
    cuotaModo,
    cuotaManual,
    dificilJustifModo,
    exentoMod130: exentoMod130El ? exentoMod130El.checked : false,
  });

  // Update DOM
  $('resNetoMes').textContent = fmtEUR(r.limpioMes);
  $('resAnualNeto').textContent = r.aplicaExencion130
    ? `Equivale a ${fmtEUR(r.limpioAnual)}/año antes de la regularización de la Renta anual`
    : `Equivale a ${fmtEUR(r.limpioAnual)} limpios al año tras gastos, RETA e IRPF adelantado`;
  $('resIvaTrim').textContent = r.mod303Trim < 0
    ? `${fmtEUR(r.mod303Trim)} (a compensar)`
    : fmtEUR(r.mod303Trim);
  $('resIrpf130Trim').textContent = fmtEUR(r.mod130Trim);
  $('resHuchaTrim').textContent = fmtEUR(r.huchaTrim);
  $('resRetaMes').textContent = `${fmtEUR(r.cuotaRetaMes)}/mes`;
  $('resRetaTramo').textContent = r.retaLabel;

  const ictaTitle = $('ictaTitle');
  if (ictaTitle) {
    const huchaMes = r.huchaTrim / 3;
    ictaTitle.textContent = huchaMes > 0
      ? `Controla tus ${fmtEUR(huchaMes)}/mes de hucha fiscal factura a factura todo 2027`
      : '¿Quieres llevar el control real factura a factura todo 2027?';
  }

  // Split bar percentages relative to monthly base billing
  if (r.ingMes > 0) {
    const pGas = Math.min(100, Math.max(0, (r.gasMes / r.ingMes) * 100));
    const pImp = Math.min(100 - pGas, Math.max(0, ((r.cuotaRetaMes + r.irpfTotalAdelantadoAnual / 12) / r.ingMes) * 100));
    const pNet = Math.max(0, 100 - pGas - pImp);
    $('barNeto').style.width = `${pNet.toFixed(1)}%`;
    $('barImp').style.width = `${pImp.toFixed(1)}%`;
    $('barGas').style.width = `${pGas.toFixed(1)}%`;
    $('legNeto').textContent = `${pNet.toFixed(0)}%`;
    $('legImp').textContent = `${pImp.toFixed(0)}%`;
    $('legGas').textContent = `${pGas.toFixed(0)}%`;
  } else {
    $('barNeto').style.width = '0%';
    $('barImp').style.width = '0%';
    $('barGas').style.width = '0%';
    $('legNeto').textContent = '0%';
    $('legImp').textContent = '0%';
    $('legGas').textContent = '0%';
  }

  // Smart Alert (Regla del 70%)
  const alerta = $('alerta130');
  if (r.cumpleRegla70) {
    alerta.className = 'alert-box ok';
    if (r.aplicaExencion130) {
      alerta.innerHTML = `<strong>Exención Modelo 130 aplicada (${Math.round(r.effectivePctConRet * 100)}% con retención):</strong> Tu Modelo 130 trimestral figura a <strong>0,00 €</strong>. Recuerda que la diferencia de IRPF según tu tramo anual se liquidará en la Declaración de la Renta.`;
    } else {
      alerta.innerHTML = `<strong>Regla del 70% detectada (${Math.round(r.effectivePctConRet * 100)}% con retención):</strong> Si eres autónomo profesional y más del 70% de tus ingresos llevan retención, podrías estar <strong>exento de presentar el Modelo 130</strong> (marca la casilla de exención arriba para simularlo sin pago trimestral).`;
    }
  } else if (r.retTipo === 0) {
    alerta.className = 'alert-box';
    alerta.innerHTML = `<strong>Previsión Modelo 130 (Sin retención):</strong> Al facturar sin retención de IRPF, debes presentar el <strong>Modelo 130 cada trimestre</strong> (20 abr, 20 jul, 20 oct y 30 ene). Recuerda apartar <strong>${fmtEUR(r.huchaTrim / 3)}/mes</strong> para el trimestre.`;
  } else {
    alerta.className = 'alert-box';
    alerta.innerHTML = `<strong>Previsión Modelo 130:</strong> Con el ${Math.round(r.effectivePctConRet * 100)}% de facturas con retención, debes presentar el <strong>Modelo 130 cada trimestre</strong> (20 abr, 20 jul, 20 oct y 30 ene). Recuerda apartar <strong>${fmtEUR(r.huchaTrim / 3)}/mes</strong> para el trimestre.`;
  }
}

// Wire sliders <-> inputs
function bindPair(inputId, rangeId) {
  const inp = $(inputId);
  const rng = $(rangeId);
  if (!inp || !rng) return;
  inp.addEventListener('input', () => {
    if (inp.value !== '') rng.value = inp.value;
    calculate();
  });
  rng.addEventListener('input', () => {
    inp.value = rng.value;
    calculate();
  });
}

if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', () => {
    // Preserve HTML hrefs (with ?wanted=true and per-placement UTMs); only fallback if empty
    ['btnProTop', 'btnProMain'].forEach((id) => {
      const el = $(id);
      if (el && !el.getAttribute('href')) el.href = GUMROAD_PRO_URL;
    });
    ['btnLiteTop', 'btnLiteMain'].forEach((id) => {
      const el = $(id);
      if (el && !el.getAttribute('href')) el.href = GUMROAD_LITE_URL;
    });

    bindPair('ingresosMes', 'ingresosRange');
    bindPair('gastosMes', 'gastosRange');
    ['ivaVentas', 'ivaGastos', 'retencionTipo', 'cuotaModo', 'cuotaManual', 'dificilJustifModo', 'pctConRetencion', 'exentoMod130'].forEach((id) => {
      const el = $(id);
      if (el) {
        el.addEventListener('input', calculate);
        el.addEventListener('change', calculate);
      }
    });

    calculate();
  });
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { RETA_TIPO_2027, RETA_TRAMOS, getRetaBracket, computeAutonomoTaxes };
}
