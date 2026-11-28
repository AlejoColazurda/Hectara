// Estado que se guarda en el navegador (sin base de datos): chats y campos creados.
import { conversaciones, type CamposCreados } from "@/data/campos";
import type { Mensaje } from "@/lib/respuestas";

export interface Chat {
  id: string;
  titulo: string;
  campoId?: string; // si está dentro de un campo; sin campo = chat suelto
  creado: number; // timestamp
  mensajes: Mensaje[];
}

const CLAVE = "hectara:v1";

interface Guardado {
  chats: Chat[];
  creados: CamposCreados;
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
    const chats = g.chats.map((c) => ({ ...c, mensajes: c.mensajes.map((m) => (m.imagen ? { ...m, imagen: undefined } : m)) }));
    localStorage.setItem(CLAVE, JSON.stringify({ ...g, chats }));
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
