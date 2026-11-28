// Motor agronómico y financiero determinístico.
// Regla del proyecto: TODA cuenta de kg y US$ vive acá, nunca en el LLM.

export type Cultivo = "Soja" | "Maíz" | "Trigo" | "Girasol";
export type Nutriente = "N" | "P" | "K" | "S";
export const NUTRIENTES: Nutriente[] = ["N", "P", "K", "S"];

// Extracción en kg por tonelada de grano (brief del equipo, fuente Redalyc).
// Son órdenes de magnitud.
export const EXTRACCION_KG_TN: Record<Cultivo, Record<Nutriente, number>> = {
  Soja: { N: 48.5, P: 5.4, K: 16.8, S: 2.8 },
  Maíz: { N: 13.1, P: 2.6, K: 3.5, S: 1.2 },
  Trigo: { N: 18.1, P: 3.5, K: 3.5, S: 1.5 },
  Girasol: { N: 21.3, P: 6.0, K: 5.0, S: 2.0 },
};

// En soja, ~la mitad del N viene de la fijación biológica: no es faltante del suelo.
export const FRACCION_N_FBN_SOJA = 0.5;

// PROVISORIO, a confirmar por el equipo: precio de reposición por kg de nutriente puro.
// Derivados de precios de fertilizantes: Urea 46% N a US$ 550/t; SPT 20% P a US$ 720/t;
// cloruro de potasio ~50% K a US$ 450/t; yeso agrícola 18% S a US$ 150/t.
export const PRECIO_USD_KG: Record<Nutriente, number> = {
  N: 1.2,
  P: 3.6,
  K: 0.9,
  S: 0.83,
};

// PROVISORIO, decisión del equipo: qué nutrientes cuentan como "deuda" del arrendatario.
// El brief habla de reposición exigida de P y S (el N lo aporta en parte la soja y el K
// abunda en los suelos pampeanos).
export const NUTRIENTES_EN_DEUDA: Nutriente[] = ["P", "S"];

export interface Campania {
  cultivo: Cultivo;
  rindeTnHa: number;
  // kg/ha de nutriente puro repuestos con fertilizante
  repuestoKgHa: Record<Nutriente, number>;
}

export interface LineaBalance {
  nutriente: Nutriente;
  extraidoKgHa: number;
  repuestoKgHa: number;
  faltanteKgHa: number;
  usdHa: number;
  cuentaEnDeuda: boolean;
}

export interface Balance {
  lineas: LineaBalance[];
  usdHa: number; // solo nutrientes en deuda
  usdTotal: number;
  reposicionPct: number; // % repuesto de lo extraído (nutrientes en deuda)
}

export function calcularBalance(c: Campania, hectareas: number): Balance {
  const lineas = NUTRIENTES.map((n): LineaBalance => {
    let extraido = EXTRACCION_KG_TN[c.cultivo][n] * c.rindeTnHa;
    if (n === "N" && c.cultivo === "Soja") extraido *= 1 - FRACCION_N_FBN_SOJA;
    const repuesto = c.repuestoKgHa[n] ?? 0;
    const faltante = Math.max(0, extraido - repuesto);
    return {
      nutriente: n,
      extraidoKgHa: extraido,
      repuestoKgHa: repuesto,
      faltanteKgHa: faltante,
      usdHa: faltante * PRECIO_USD_KG[n],
      cuentaEnDeuda: NUTRIENTES_EN_DEUDA.includes(n),
    };
  });
  const enDeuda = lineas.filter((l) => l.cuentaEnDeuda);
  const usdHa = enDeuda.reduce((s, l) => s + l.usdHa, 0);
  const extraidoUsd = enDeuda.reduce((s, l) => s + l.extraidoKgHa * PRECIO_USD_KG[l.nutriente], 0);
  const repuestoUsd = enDeuda.reduce(
    (s, l) => s + Math.min(l.repuestoKgHa, l.extraidoKgHa) * PRECIO_USD_KG[l.nutriente],
    0,
  );
  return {
    lineas,
    usdHa,
    usdTotal: usdHa * hectareas,
    reposicionPct: extraidoUsd > 0 ? (repuestoUsd / extraidoUsd) * 100 : 100,
  };
}

// ---------- Puntaje de salud del suelo ----------

export interface FactoresSuelo {
  reposicionPct: number; // 0-100
  mesesConCobertura: number; // de los últimos 12
  rotaGraminea: boolean; // hubo maíz o trigo en las últimas 2 campañas
  riesgoArroyo: "Bajo" | "Medio" | "Alto";
}

// 50% reposición + 30% cobertura verde + 20% rotación, con penalidad por arroyo sin rotación.
export function puntajeSuelo(f: FactoresSuelo): number {
  const rep = Math.min(100, f.reposicionPct) * 0.5;
  const cob = (Math.min(12, f.mesesConCobertura) / 12) * 30;
  const rot = f.rotaGraminea ? 20 : 0;
  const penal = !f.rotaGraminea && f.riesgoArroyo === "Alto" ? 8 : !f.rotaGraminea && f.riesgoArroyo === "Medio" ? 4 : 0;
  return Math.round(Math.max(0, Math.min(100, rep + cob + rot - penal)));
}

export type Semaforo = "VERDE" | "AMARILLO" | "ROJO";
export const semaforo = (score: number): Semaforo => (score >= 70 ? "VERDE" : score >= 45 ? "AMARILLO" : "ROJO");

// ---------- Simulador de condiciones del contrato ----------

export interface VariablesContrato {
  rotacionGraminea: boolean; // una gramínea cada dos campañas
  coberturaInvierno: boolean;
  reposicionExigidaPct: number; // % de P y S que debe reponer
  penalidadQqHa: number; // quintales de soja por ha si incumple
  plazoCampanias: number;
  puntajeMinimoArrendatario: number;
}

export interface ResultadoSimulacion {
  usdHaPerdidos: number;
  usdHaRecuperados: number; // vs. situación actual
  usdRecuperadosContrato: number; // total lote × plazo
  puntajeProyectado: number;
  semaforo: Semaforo;
}

export function simularContrato(
  c: Campania,
  hectareas: number,
  actual: FactoresSuelo,
  v: VariablesContrato,
): ResultadoSimulacion {
  const base = calcularBalance(c, hectareas);
  // Con el contrato nuevo, el arrendatario repone al menos el % exigido de los nutrientes en deuda.
  const repuestoKgHa = { ...c.repuestoKgHa };
  for (const l of base.lineas) {
    if (l.cuentaEnDeuda) repuestoKgHa[l.nutriente] = Math.max(l.repuestoKgHa, (l.extraidoKgHa * v.reposicionExigidaPct) / 100);
  }
  const nuevo = calcularBalance({ ...c, repuestoKgHa }, hectareas);
  const puntaje = puntajeSuelo({
    reposicionPct: nuevo.reposicionPct,
    mesesConCobertura: v.coberturaInvierno ? Math.max(actual.mesesConCobertura, 9) : actual.mesesConCobertura,
    rotaGraminea: v.rotacionGraminea || actual.rotaGraminea,
    riesgoArroyo: actual.riesgoArroyo,
  });
  const recuperadosHa = base.usdHa - nuevo.usdHa;
  return {
    usdHaPerdidos: nuevo.usdHa,
    usdHaRecuperados: recuperadosHa,
    usdRecuperadosContrato: recuperadosHa * hectareas * v.plazoCampanias,
    puntajeProyectado: puntaje,
    semaforo: semaforo(puntaje),
  };
}

// ---------- Formato es-AR ----------
export const fmtUsd = (n: number, dec = 0) =>
  "US$ " + n.toLocaleString("es-AR", { minimumFractionDigits: dec, maximumFractionDigits: dec });
export const fmtNum = (n: number, dec = 1) =>
  n.toLocaleString("es-AR", { minimumFractionDigits: dec, maximumFractionDigits: dec });
