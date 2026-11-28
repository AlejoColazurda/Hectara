// Analiza una foto de cámara del lote con la IA de Meta (visión) y devuelve qué ve.
// POST { imagen: dataURL, mes?: "AAAA-MM" } → { analisis: { ... } | null }
import { analizarFoto } from "@/lib/analizarFoto";

export async function POST(req: Request) {
  let body: { imagen?: unknown; mes?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "JSON inválido" }, { status: 400 });
  }
  const imagen = typeof body.imagen === "string" && body.imagen.startsWith("data:image/") ? body.imagen : null;
  if (!imagen) return Response.json({ error: "Falta la imagen" }, { status: 400 });
  const key = process.env.META_API_KEY;
  if (!key) return Response.json({ analisis: null, motivoCodigo: "sin_key" });

  const analisis = await analizarFoto(imagen, key);
  return analisis ? Response.json({ analisis }) : Response.json({ analisis: null, motivoCodigo: "error_api" });
}
