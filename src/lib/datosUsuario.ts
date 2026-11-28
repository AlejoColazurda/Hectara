// Datos de cada usuario (chats, campos creados y tareas) en un archivo privado de
// Vercel Blob: usuarios/<userId>.json. Solo se usa del lado del servidor.
import { get, put } from "@vercel/blob";

export interface DatosUsuario {
  chats: unknown[];
  creados: { campos: unknown[]; arrendatarios: unknown[]; contratos: unknown[] };
  tareas: unknown[];
  registros?: unknown[];
  actualizado: number;
}

// El id viene de Clerk; igual se valida para que nunca pueda armar otra ruta.
const ruta = (userId: string) => {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(userId)) throw new Error("userId inválido");
  return `usuarios/${userId}.json`;
};

export async function leerDatos(userId: string): Promise<DatosUsuario | null> {
  const r = await get(ruta(userId), { access: "private", useCache: false });
  if (!r || r.statusCode !== 200) return null;
  return (await new Response(r.stream).json()) as DatosUsuario;
}

export async function guardarDatos(userId: string, datos: Omit<DatosUsuario, "actualizado">) {
  const cuerpo: DatosUsuario = { ...datos, actualizado: Date.now() };
  await put(ruta(userId), JSON.stringify(cuerpo), {
    access: "private",
    contentType: "application/json",
    addRandomSuffix: false,
    allowOverwrite: true,
  });
  return cuerpo.actualizado;
}
