// Motor agronómico y financiero determinístico.
// Regla del proyecto: TODA cuenta de kg y US$ vive acá, nunca en el LLM.

// El cultivo es texto libre: se busca en la tabla y, si no está, se usan coeficientes genéricos.
export type Cultivo = string;
export type Nutriente = "N" | "P" | "K" | "S";
export const NUTRIENTES: Nutriente[] = ["N", "P", "K", "S"];

// Extracción en kg por tonelada de grano. Soja, maíz, trigo y girasol: brief del equipo
// (fuente Redalyc). El resto: PROVISORIO, valores de referencia de tablas de extracción
// para la región pampeana (orden de magnitud), a validar por un agrónomo.
export const EXTRACCION_KG_TN: Record<string, Record<Nutriente, number>> = {
  Soja: { N: 48.5, P: 5.4, K: 16.8, S: 2.8 },
  Maíz: { N: 13.1, P: 2.6, K: 3.5, S: 1.2 },
  Trigo: { N: 18.1, P: 3.5, K: 3.5, S: 1.5 },
  Girasol: { N: 21.3, P: 6.0, K: 5.0, S: 2.0 },
  Sorgo: { N: 15.0, P: 3.0, K: 4.0, S: 1.6 },
  Cebada: { N: 17.0, P: 3.5, K: 5.0, S: 1.6 },
  Avena: { N: 18.0, P: 3.3, K: 5.0, S: 2.0 },
  Centeno: { N: 17.0, P: 3.3, K: 5.0, S: 1.8 },
  Colza: { N: 32.0, P: 7.0, K: 9.0, S: 6.0 },
  Maní: { N: 40.0, P: 3.5, K: 6.0, S: 2.5 },
  Arveja: { N: 38.0, P: 4.0, K: 10.0, S: 2.0 },
  Poroto: { N: 35.0, P: 4.0, K: 12.0, S: 2.0 },
  Garbanzo: { N: 36.0, P: 4.0, K: 9.0, S: 2.0 },
  Algodón: { N: 25.0, P: 5.0, K: 10.0, S: 3.0 },
  Arroz: { N: 15.0, P: 3.0, K: 4.0, S: 1.0 },
};

// Cultivo sin coeficientes en la tabla: se usa un cereal promedio y se avisa.
export const EXTRACCION_GENERICA: Record<Nutriente, number> = { N: 17.0, P: 3.3, K: 4.5, S: 1.6 };

// Leguminosas: ~la mitad del N viene de la fijación biológica, no es faltante del suelo.
export const LEGUMINOSAS = new Set(["Soja", "Maní", "Arveja", "Poroto", "Garbanzo"]);
export const FRACCION_N_FBN_SOJA = 0.5;

export const CULTIVOS_CONOCIDOS = Object.keys(EXTRACCION_KG_TN);
const sinTildes = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();
const SINONIMOS: Record<string, string> = { maiz: "Maíz", soya: "Soja", "soja 1ra": "Soja", "soja 2da": "Soja", "soja de primera": "Soja", "soja de segunda": "Soja", mani: "Maní", algodon: "Algodón", "trigo candeal": "Trigo", canola: "Colza", frijol: "Poroto" };

// Devuelve el nombre normalizado del cultivo (si está en la tabla) o el texto tal cual.
export function normalizarCultivo(texto: string): string {
  const t = sinTildes(texto);
  if (!t) return "Soja";
  if (SINONIMOS[t]) return SINONIMOS[t];
  return CULTIVOS_CONOCIDOS.find((c) => sinTildes(c) === t || t.startsWith(sinTildes(c))) ?? texto.trim().replace(/^./, (c) => c.toUpperCase());
}

export function coeficientes(cultivo: string): { valores: Record<Nutriente, number>; generico: boolean } {
  const c = normalizarCultivo(cultivo);
  return EXTRACCION_KG_TN[c] ? { valores: EXTRACCION_KG_TN[c], generico: false } : { valores: EXTRACCION_GENERICA, generico: true };
}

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
    let extraido = coeficientes(c.cultivo).valores[n] * c.rindeTnHa;
    if (n === "N" && LEGUMINOSAS.has(normalizarCultivo(c.cultivo))) extraido *= 1 - FRACCION_N_FBN_SOJA;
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
