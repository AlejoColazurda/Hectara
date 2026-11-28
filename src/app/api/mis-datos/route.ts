import { auth } from "@clerk/nextjs/server";
import { guardarDatos, leerDatos } from "@/lib/datosUsuario";

// Datos del usuario que inició sesión (chats, campos creados y tareas).
// Cada uno solo puede leer y escribir su propio archivo: el id sale de la sesión de Clerk.

export async function GET() {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Iniciá sesión" }, { status: 401 });
  try {
    const datos = await leerDatos(userId);
    return Response.json({ datos }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[mis-datos] lectura", e);
    return Response.json({ error: "No se pudieron leer tus datos" }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Iniciá sesión" }, { status: 401 });
  let body: { chats?: unknown; creados?: unknown; tareas?: unknown; registros?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "JSON inválido" }, { status: 400 });
  }
  const c = body.creados as { campos?: unknown; arrendatarios?: unknown; contratos?: unknown } | undefined;
  if (!Array.isArray(body.chats) || !Array.isArray(body.tareas) || !c || !Array.isArray(c.campos) || !Array.isArray(c.arrendatarios) || !Array.isArray(c.contratos)) {
    return Response.json({ error: "Formato inválido" }, { status: 400 });
  }
  try {
    const actualizado = await guardarDatos(userId, {
      chats: body.chats,
      tareas: body.tareas,
      registros: Array.isArray(body.registros) ? body.registros : [],
      creados: { campos: c.campos, arrendatarios: c.arrendatarios, contratos: c.contratos },
    });
    return Response.json({ ok: true, actualizado });
  } catch (e) {
    console.error("[mis-datos] escritura", e);
    return Response.json({ error: "No se pudieron guardar tus datos" }, { status: 500 });
  }
}
