// Analiza una foto de cámara del lote con la IA de Meta (visión) y devuelve qué ve.
// POST { imagen: dataURL, mes?: "AAAA-MM" } → { analisis: { ... } | null }

const API_URL = process.env.META_API_URL ?? "https://api.meta.ai/v1/chat/completions";
const MODELOS = [...new Set([process.env.META_MODEL ?? "muse-spark-1.3", "muse-spark-1.3", "muse-spark-1.2", "muse-spark-1.1"])];

export interface AnalisisFoto {
  cultivo: string; // "Soja", "Maíz", "Trigo", "Rastrojo / barbecho", "Cultivo de cobertura", "No identificado"
  coberturaPct: number; // % del suelo cubierto por plantas vivas
  sueloDesnudoPct: number;
  erosion: "sin señales" | "leve" | "visible";
  titulo: string; // descripción corta para la imagen
  resumen: string; // una oración para la dueña
  zonas: ZonaFoto[]; // hasta 4 áreas marcadas sobre la foto (aproximadas)
}

// Rectángulo en % de la imagen original (0-100). Es una estimación del modelo, no una medición.
export interface ZonaFoto {
  etiqueta: string;
  tipo: "cultivo" | "suelo" | "rastrojo" | "erosion" | "agua" | "otro";
  x: number;
  y: number;
  ancho: number;
  alto: number;
}

const PROMPT = `Sos un agrónomo que mira fotos de cámaras fijas en lotes agrícolas de la región pampeana.
Analizá la foto y respondé SOLO un JSON con estas claves:
{"cultivo": "Soja" | "Maíz" | "Trigo" | "Girasol" | "Rastrojo / barbecho" | "Cultivo de cobertura" | "No identificado",
 "coberturaPct": número 0-100 (plantas vivas cubriendo el suelo),
 "sueloDesnudoPct": número 0-100,
 "erosion": "sin señales" | "leve" | "visible",
 "titulo": "frase de 3 a 7 palabras que describa la escena",
 "resumen": "una oración en español rioplatense sobre qué implica para el suelo del lote",
 "zonas": [hasta 4 áreas que te llevaron a esa conclusión: {"etiqueta": "2 a 4 palabras, ej. Soja en hilera, Suelo desnudo, Rastrojo de maíz, Surco de erosión", "tipo": "cultivo" | "suelo" | "rastrojo" | "erosion" | "agua" | "otro", "x": 0-100, "y": 0-100, "ancho": 0-100, "alto": 0-100}] (x, y = esquina superior izquierda; todo en % del ancho y alto de la imagen)}
Si la imagen no es un lote agrícola, usá "No identificado" y explicalo en el resumen.`;

function extraerJson(texto: string): Partial<AnalisisFoto> | null {
  const m = texto.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    return JSON.parse(m[0]);
  } catch {
    return null;
  }
}

const TIPOS = new Set(["cultivo", "suelo", "rastrojo", "erosion", "agua", "otro"]);
function limpiarZonas(v: unknown): ZonaFoto[] {
  if (!Array.isArray(v)) return [];
  return v
    .slice(0, 4)
    .map((z) => {
      const x = pct(z?.x), y = pct(z?.y);
      return {
        etiqueta: String(z?.etiqueta ?? "").slice(0, 40),
        tipo: (TIPOS.has(z?.tipo) ? z.tipo : "otro") as ZonaFoto["tipo"],
        x,
        y,
        ancho: Math.min(100 - x, pct(z?.ancho)),
        alto: Math.min(100 - y, pct(z?.alto)),
      };
    })
    .filter((z) => z.etiqueta && z.ancho >= 3 && z.alto >= 3);
}

const pct = (v: unknown) => Math.max(0, Math.min(100, Math.round(Number(v) || 0)));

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

  for (const model of MODELOS) {
    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          max_tokens: 1500,
          reasoning_effort: "low",
          temperature: 0.2,
          messages: [{ role: "user", content: [{ type: "text", text: PROMPT }, { type: "image_url", image_url: { url: imagen } }] }],
        }),
        signal: AbortSignal.timeout(30_000),
      });
      if (res.status === 404) continue;
      if (!res.ok) break;
      const json = await res.json();
      const datos = extraerJson(json.choices?.[0]?.message?.content ?? "");
      if (!datos) break;
      const analisis: AnalisisFoto = {
        cultivo: String(datos.cultivo ?? "No identificado").slice(0, 40),
        coberturaPct: pct(datos.coberturaPct),
        sueloDesnudoPct: pct(datos.sueloDesnudoPct),
        erosion: datos.erosion === "visible" || datos.erosion === "leve" ? datos.erosion : "sin señales",
        titulo: String(datos.titulo ?? "Registro de cámara").slice(0, 80),
        resumen: String(datos.resumen ?? "").slice(0, 300),
        zonas: limpiarZonas(datos.zonas),
      };
      return Response.json({ analisis });
    } catch (e) {
      console.warn("[analizar-foto]", e instanceof Error ? e.message : e);
      break;
    }
  }
  return Response.json({ analisis: null, motivoCodigo: "error_api" });
}
