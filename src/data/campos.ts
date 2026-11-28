// Datos de ejemplo para la demo (todo ficticio). Sin base de datos: estático en memoria.
import { coeficientes, normalizarCultivo, type Campania, type FactoresSuelo } from "@/lib/agronomy";

export interface PuntoNdvi {
  mes: string;
  ndvi: number;
  cultivo: string;
}

export interface Campo {
  id: string;
  nombre: string;
  localidad: string;
  partidaInmobiliaria: string;
  hectareas: number;
  coordenadas: { lat: number; lng: number };
  riesgoArroyo: "Bajo" | "Medio" | "Alto";
  arrendatarioId: string;
  campaniaActual: string;
  campania: Campania;
  factores: FactoresSuelo;
  rotacion: string;
  ndviHistory: PuntoNdvi[];
  // polígono en coordenadas 0-100 para la silueta del lote (no depende de tiles externos)
  poligono: string;
  arroyo?: string;
}

export interface CampaniaArrendatario {
  campania: string;
  campo: string;
  cultivo: string;
  reposicionPct: number;
  delta: number; // puntos que sumó o restó
}

export interface Arrendatario {
  id: string;
  nombre: string;
  cuit: string;
  contacto: string;
  puntaje: number;
  campos: number;
  historial: CampaniaArrendatario[];
}

export interface Contrato {
  id: string;
  campoId: string;
  arrendatarioId: string;
  inicio: string;
  vencimiento: string;
  plazoCampanias: number;
  precioQqHa: number;
  estado: "Vigente" | "Por renovar" | "Borrador";
  anexoSuelo: boolean;
}

export const propietaria = {
  nombre: "María Inés Gorosito",
  iniciales: "MG",
  plan: "Plan Campo",
};

const MESES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

// 36 meses: dic-2022 a nov-2025
function serie(fn: (mesIdx: number, anio: number) => [number, string]): PuntoNdvi[] {
  const out: PuntoNdvi[] = [];
  for (let i = 0; i < 36; i++) {
    const m = (11 + i) % 12;
    const anio = 2022 + Math.floor((11 + i) / 12);
    const [ndvi, cultivo] = fn(m, anio);
    out.push({ mes: `${MESES[m]} ${String(anio).slice(2)}`, ndvi: Math.round(ndvi * 100) / 100, cultivo });
  }
  return out;
}

// Monocultivo de soja: pico corto en verano y suelo pelado de mayo a octubre.
const sojaSobreSoja = serie((m, a) => {
  const ruido = ((a * 7 + m * 13) % 5) / 100;
  const v = [0.62, 0.81, 0.73, 0.38, 0.22, 0.2, 0.19, 0.2, 0.21, 0.23, 0.28, 0.36][m];
  return [v + ruido, m <= 3 || m >= 10 ? "Soja" : "Barbecho"];
});

// Rotación trigo/soja de segunda + maíz: cobertura casi todo el año.
const rotacion = serie((m, a) => {
  const ruido = ((a * 5 + m * 11) % 4) / 100;
  if (a % 2 === 0) {
    const v = [0.78, 0.84, 0.8, 0.6, 0.42, 0.48, 0.55, 0.64, 0.72, 0.7, 0.58, 0.66][m];
    return [v + ruido, m <= 3 ? "Maíz" : m <= 10 ? "Trigo" : "Soja 2ª"];
  }
  const v = [0.74, 0.8, 0.72, 0.5, 0.4, 0.5, 0.58, 0.66, 0.7, 0.64, 0.5, 0.62][m];
  return [v + ruido, m <= 3 ? "Soja 2ª" : m <= 10 ? "Trigo" : "Maíz"];
});

// Rotación parcial: trigo/soja algunos años, invierno a veces pelado.
const mixto = serie((m, a) => {
  const ruido = ((a * 3 + m * 7) % 5) / 100;
  const invierno = a === 2024 ? [0.5, 0.58, 0.62, 0.55] : [0.28, 0.27, 0.3, 0.33];
  const v = [0.66, 0.79, 0.7, 0.4, 0.3, ...invierno, 0.36, 0.4, 0.5][m];
  return [v + ruido, m <= 3 ? "Soja" : a === 2024 && m <= 8 ? "Trigo" : "Barbecho"];
});

export const campos: Campo[] = [
  {
    id: "el-ombu",
    nombre: "El Ombú",
    localidad: "Corral de Bustos, Córdoba (límite con Santa Fe)",
    partidaInmobiliaria: "36-03-1184520/7",
    hectareas: 200,
    coordenadas: { lat: -33.255, lng: -62.245 },
    riesgoArroyo: "Alto",
    arrendatarioId: "los-talas",
    campaniaActual: "2024/25",
    campania: { cultivo: "Soja", rindeTnHa: 3.8, repuestoKgHa: { N: 0, P: 3.1, K: 0, S: 0 } },
    factores: { reposicionPct: 15, mesesConCobertura: 4, rotaGraminea: false, riesgoArroyo: "Alto" },
    rotacion: "Soja sobre soja · 3 campañas",
    ndviHistory: sojaSobreSoja,
    poligono: "18,14 78,8 86,62 50,76 10,66",
    arroyo: "M0,90 C20,80 34,96 54,86 S84,74 100,82",
  },
  {
    id: "la-esperanza",
    nombre: "La Esperanza",
    localidad: "Zavalla, Santa Fe",
    partidaInmobiliaria: "19-07-00-218830/0002",
    hectareas: 120,
    coordenadas: { lat: -33.045, lng: -60.925 },
    riesgoArroyo: "Bajo",
    arrendatarioId: "bertolotti",
    campaniaActual: "2024/25",
    campania: { cultivo: "Maíz", rindeTnHa: 9.5, repuestoKgHa: { N: 110, P: 24, K: 0, S: 10 } },
    factores: { reposicionPct: 92, mesesConCobertura: 11, rotaGraminea: true, riesgoArroyo: "Bajo" },
    rotacion: "Trigo/soja 2ª → maíz",
    ndviHistory: rotacion,
    poligono: "12,10 88,12 86,84 14,82",
  },
  {
    id: "san-ramon",
    nombre: "San Ramón",
    localidad: "Casilda, Santa Fe",
    partidaInmobiliaria: "19-11-00-374512/0004",
    hectareas: 85,
    coordenadas: { lat: -33.085, lng: -61.215 },
    riesgoArroyo: "Medio",
    arrendatarioId: "mansilla",
    campaniaActual: "2024/25",
    campania: { cultivo: "Trigo", rindeTnHa: 3.6, repuestoKgHa: { N: 60, P: 7, K: 0, S: 2 } },
    factores: { reposicionPct: 52, mesesConCobertura: 7, rotaGraminea: true, riesgoArroyo: "Medio" },
    rotacion: "Soja / trigo intermitente",
    ndviHistory: mixto,
    poligono: "20,20 70,12 90,40 80,80 30,86 12,52",
    arroyo: "M100,10 C86,30 96,50 84,70 S90,92 80,100",
  },
];

export const arrendatarios: Arrendatario[] = [
  {
    id: "los-talas",
    nombre: "Agropecuaria Los Talas S.A.",
    cuit: "30-71458210-3",
    contacto: "Ing. Martín Ferraro",
    puntaje: 41,
    campos: 3,
    historial: [
      { campania: "2024/25", campo: "El Ombú", cultivo: "Soja", reposicionPct: 15, delta: -7 },
      { campania: "2023/24", campo: "El Ombú", cultivo: "Soja", reposicionPct: 10, delta: -9 },
      { campania: "2022/23", campo: "El Ombú", cultivo: "Soja", reposicionPct: 20, delta: -6 },
    ],
  },
  {
    id: "bertolotti",
    nombre: "Hnos. Bertolotti",
    cuit: "30-70982347-1",
    contacto: "Lucas Bertolotti",
    puntaje: 86,
    campos: 2,
    historial: [
      { campania: "2024/25", campo: "La Esperanza", cultivo: "Maíz", reposicionPct: 92, delta: 5 },
      { campania: "2023/24", campo: "La Esperanza", cultivo: "Trigo/Soja 2ª", reposicionPct: 88, delta: 4 },
      { campania: "2022/23", campo: "La Esperanza", cultivo: "Maíz", reposicionPct: 95, delta: 6 },
    ],
  },
  {
    id: "mansilla",
    nombre: "Carlos Mansilla",
    cuit: "20-24518962-8",
    contacto: "Carlos Mansilla",
    puntaje: 63,
    campos: 1,
    historial: [
      { campania: "2024/25", campo: "San Ramón", cultivo: "Trigo", reposicionPct: 52, delta: 1 },
      { campania: "2023/24", campo: "San Ramón", cultivo: "Soja", reposicionPct: 30, delta: -4 },
      { campania: "2022/23", campo: "San Ramón", cultivo: "Soja", reposicionPct: 45, delta: -2 },
    ],
  },
];

export const contratos: Contrato[] = [
  { id: "c-ombu", campoId: "el-ombu", arrendatarioId: "los-talas", inicio: "01/07/2024", vencimiento: "30/06/2026", plazoCampanias: 2, precioQqHa: 12, estado: "Por renovar", anexoSuelo: false },
  { id: "c-esperanza", campoId: "la-esperanza", arrendatarioId: "bertolotti", inicio: "01/07/2023", vencimiento: "30/06/2027", plazoCampanias: 4, precioQqHa: 14, estado: "Vigente", anexoSuelo: true },
  { id: "c-sanramon", campoId: "san-ramon", arrendatarioId: "mansilla", inicio: "01/07/2025", vencimiento: "30/06/2026", plazoCampanias: 1, precioQqHa: 11, estado: "Vigente", anexoSuelo: false },
];

export interface Conversacion {
  id: string;
  titulo: string;
  campoId?: string;
  hace: string;
}

export const conversaciones: Conversacion[] = [
  { id: "1", titulo: "¿Cuánto perdió El Ombú esta campaña?", campoId: "el-ombu", hace: "Hace 2 h" },
  { id: "2", titulo: "Condiciones para renovar con Los Talas", campoId: "el-ombu", hace: "Hace 1 d" },
  { id: "3", titulo: "Comparar La Esperanza vs. San Ramón", campoId: "la-esperanza", hace: "Hace 3 d" },
  { id: "4", titulo: "¿Conviene exigir cobertura de invierno?", campoId: "san-ramon", hace: "Hace 5 d" },
  { id: "5", titulo: "Qué dice la Ley 13.246 sobre el suelo", hace: "Hace 8 d" },
  { id: "6", titulo: "Penalidad en quintales a precio pizarra", hace: "Hace 12 d" },
];

export const getCampo = (id: string) => campos.find((c) => c.id === id) ?? campos[0];
export const getArrendatario = (id: string) => arrendatarios.find((a) => a.id === id) ?? arrendatarios[0];

// ---------- Campos creados por el usuario ----------
// Las listas de arriba funcionan como registro vivo: en el navegador se les suman los
// campos creados (guardados en localStorage) y todos los componentes los ven igual.

export interface CamposCreados {
  campos: Campo[];
  arrendatarios: Arrendatario[];
  contratos: Contrato[];
}

export const IDS_BASE = new Set(campos.map((c) => c.id));

export function registrarCreados(extra: CamposCreados) {
  for (const a of extra.arrendatarios) if (!arrendatarios.some((x) => x.id === a.id)) arrendatarios.push(a);
  for (const c of extra.campos) if (!campos.some((x) => x.id === c.id)) campos.push(c);
  for (const k of extra.contratos) if (!contratos.some((x) => x.id === k.id)) contratos.push(k);
}

export const PATRONES_NDVI = { monocultivo: sojaSobreSoja, rotacion, mixto };

export interface NuevoCampoInput {
  nombre: string;
  localidad: string;
  hectareas: number;
  riesgoArroyo: Campo["riesgoArroyo"];
  cultivo: Campania["cultivo"];
  rindeTnHa: number;
  reposicionPct: number; // % de P y S que repuso el arrendatario
  rotaGraminea: boolean;
  coberturaInvierno: boolean;
  arrendatario: string;
  precioQqHa: number;
  coordenadas?: { lat: number; lng: number }; // si no se conocen, se usa la zona núcleo
  poligono?: string; // silueta 0-100 dibujada en el mapa
}

const POLIGONOS = ["16,14 82,10 88,70 46,84 10,62", "14,12 86,16 84,82 18,86", "22,16 74,10 90,46 76,84 26,86 10,48", "12,22 60,10 90,30 84,80 20,78"];

const slug = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 24) || "campo";

// Arma un campo completo a partir del formulario. El NDVI se estima con el patrón típico
// de su manejo (no hay imágenes satelitales reales del lote nuevo).
export function construirCampo(f: NuevoCampoInput): CamposCreados {
  const sufijo = Math.random().toString(36).slice(2, 6);
  const id = `${slug(f.nombre)}-${sufijo}`;
  const arrId = `${slug(f.arrendatario)}-${sufijo}`;
  const cultivo = normalizarCultivo(f.cultivo);
  const coef = coeficientes(cultivo).valores;
  const pct = Math.min(100, Math.max(0, f.reposicionPct)) / 100;
  const patron = f.rotaGraminea && f.coberturaInvierno ? "rotacion" : f.rotaGraminea || f.coberturaInvierno ? "mixto" : "monocultivo";
  const campo: Campo = {
    id,
    nombre: f.nombre.trim(),
    localidad: f.localidad.trim() || "Sin localidad",
    partidaInmobiliaria: "A completar",
    hectareas: f.hectareas,
    coordenadas: f.coordenadas ?? { lat: -33.1, lng: -61.3 },
    riesgoArroyo: f.riesgoArroyo,
    arrendatarioId: arrId,
    campaniaActual: "2024/25",
    campania: {
      cultivo,
      rindeTnHa: f.rindeTnHa,
      repuestoKgHa: { N: 0, P: Math.round(coef.P * f.rindeTnHa * pct * 10) / 10, K: 0, S: Math.round(coef.S * f.rindeTnHa * pct * 10) / 10 },
    },
    factores: {
      reposicionPct: f.reposicionPct,
      mesesConCobertura: f.coberturaInvierno ? 9 : 4,
      rotaGraminea: f.rotaGraminea,
      riesgoArroyo: f.riesgoArroyo,
    },
    rotacion: patron === "rotacion" ? "Rotación con gramíneas" : patron === "mixto" ? "Rotación parcial" : `${cultivo} sobre ${cultivo.toLowerCase()}`,
    ndviHistory: PATRONES_NDVI[patron],
    poligono: f.poligono ?? POLIGONOS[Math.floor(Math.random() * POLIGONOS.length)],
    arroyo: f.riesgoArroyo === "Bajo" ? undefined : "M0,88 C22,78 38,94 58,84 S86,72 100,80",
  };
  const arrendatario: Arrendatario = {
    id: arrId,
    nombre: f.arrendatario.trim() || "Arrendatario sin nombre",
    cuit: "A completar",
    contacto: "A completar",
    puntaje: Math.round(40 + f.reposicionPct * 0.4 + (f.rotaGraminea ? 10 : 0)),
    campos: 1,
    historial: [{ campania: "2024/25", campo: campo.nombre, cultivo, reposicionPct: f.reposicionPct, delta: f.reposicionPct >= 70 ? 4 : f.reposicionPct >= 40 ? 0 : -6 }],
  };
  const contrato: Contrato = {
    id: `c-${id}`,
    campoId: id,
    arrendatarioId: arrId,
    inicio: "01/07/2025",
    vencimiento: "30/06/2026",
    plazoCampanias: 1,
    precioQqHa: f.precioQqHa,
    estado: "Vigente",
    anexoSuelo: false,
  };
  return { campos: [campo], arrendatarios: [arrendatario], contratos: [contrato] };
}
