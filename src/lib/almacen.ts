// Estado que se guarda en el navegador (sin base de datos): chats y campos creados.
import { conversaciones, type CamposCreados } from "@/data/campos";
import type { RegistroCamara } from "@/data/monitoreo";
import type { Mensaje } from "@/lib/respuestas";

export interface Chat {
  id: string;
  titulo: string;
  campoId?: string; // si está dentro de un campo; sin campo = chat suelto
  creado: number; // timestamp
  mensajes: Mensaje[];
}

const CLAVE = "hectara:v1";

export interface Guardado {
  chats: Chat[];
  creados: CamposCreados;
  tareas?: Tarea[];
  registros?: RegistroCamara[]; // fotos de cámara cargadas por el usuario
}

// ---------- Tareas programadas ----------
export type Frecuencia = "una-vez" | "5-min" | "hora" | "dia" | "semana";
export const FRECUENCIAS: Record<Frecuencia, { label: string; ms: number | null }> = {
  "una-vez": { label: "Una sola vez", ms: null },
  "5-min": { label: "Cada 5 minutos (demo)", ms: 5 * 60_000 },
  hora: { label: "Cada hora", ms: 3_600_000 },
  dia: { label: "Todos los días", ms: 86_400_000 },
  semana: { label: "Todas las semanas", ms: 7 * 86_400_000 },
};

export interface Ejecucion {
  fecha: number;
  texto: string;
  tarjeta?: Mensaje["tarjeta"];
  fuente?: Mensaje["fuente"];
}

export interface Tarea {
  id: string;
  descripcion: string;
  frecuencia: Frecuencia;
  campoId?: string;
  activa: boolean;
  proxima: number | null; // timestamp de la próxima ejecución
  ejecuciones: Ejecucion[]; // más reciente primero
}

export function tareasDeEjemplo(ahora: number): Tarea[] {
  const t = (id: string, descripcion: string, frecuencia: Frecuencia, campoId?: string): Tarea => ({
    id,
    descripcion,
    frecuencia,
    campoId,
    activa: true,
    proxima: ahora + (FRECUENCIAS[frecuencia].ms ?? 0),
    ejecuciones: [],
  });
  return [
    t("t-soja", "Fijate la pizarra de soja de Rosario y avisame si cayó más de 3% en la semana; decime cuánto vale hoy mi alquiler de El Ombú en dólares.", "dia", "el-ombu"),
    t("t-lluvia", "Revisá el pronóstico de El Ombú y alertame si algún día supera 30 mm, por el riesgo de erosión hacia el arroyo.", "dia", "el-ombu"),
    t("t-resumen", "Resumime la pérdida de suelo de mis campos contra lo que cobro de alquiler y decime cuál es el más urgente.", "semana"),
  ];
}

const HORA = 3_600_000;
const HACE_MS: Record<string, number> = { "Hace 2 h": 2 * HORA, "Hace 1 d": 24 * HORA, "Hace 3 d": 72 * HORA, "Hace 5 d": 120 * HORA, "Hace 8 d": 192 * HORA, "Hace 12 d": 288 * HORA };

// Los chats de ejemplo arrancan sin mensajes: al abrirlos se hace la pregunta del título.
// Fecha base fija (Next prerenderiza la página y no permite leer la hora en ese momento).
export const BASE_EJEMPLOS = Date.UTC(2026, 10, 28, 15, 0, 0);

export function chatsDeEjemplo(ahora = BASE_EJEMPLOS): Chat[] {
  return conversaciones.map((c) => ({ id: `ej-${c.id}`, titulo: c.titulo, campoId: c.campoId, creado: ahora - (HACE_MS[c.hace] ?? 0), mensajes: [] }));
}

export const VACIO: CamposCreados = { campos: [], arrendatarios: [], contratos: [] };

// Las fotos adjuntas no se guardan: ocupan mucho (en el navegador y en el servidor).
export const sinImagenes = (chats: Chat[]): Chat[] => chats.map((c) => ({ ...c, mensajes: c.mensajes.map((m) => (m.imagen ? { ...m, imagen: undefined } : m)) }));

export function cargar(): Guardado | null {
  try {
    const raw = localStorage.getItem(CLAVE);
    if (!raw) return null;
    const g = JSON.parse(raw) as Guardado;
    if (!Array.isArray(g.chats) || !g.creados) return null;
    return g;
  } catch {
    return null;
  }
}

export function guardar(g: Guardado) {
  try {
    // Las fotos adjuntas no se guardan: ocupan mucho y localStorage tiene ~5 MB.
    localStorage.setItem(CLAVE, JSON.stringify({ ...g, chats: sinImagenes(g.chats) }));
  } catch {
    /* sin espacio o modo privado: la app sigue funcionando en memoria */
  }
}

export function hace(ts: number, ahora: number) {
  const min = Math.round((ahora - ts) / 60_000);
  if (min < 1) return "Recién";
  if (min < 60) return `Hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `Hace ${h} h`;
  return `Hace ${Math.round(h / 24)} d`;
}
