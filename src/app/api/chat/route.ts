import { campos, getArrendatario, propietaria } from "@/data/campos";
import { TOOLS, ejecutarHerramienta } from "@/lib/herramientas";
import { responder, sugerenciasPara, type Tarjeta } from "@/lib/respuestas";

// Meta Model API (dev.meta.ai), formato compatible con OpenAI Chat Completions.
const API_URL = process.env.META_API_URL ?? "https://api.meta.ai/v1/chat/completions";
const MODEL = process.env.META_MODEL ?? "muse-spark-1.3";
const TIMEOUT_MS = 25_000;
const MAX_VUELTAS = 4;

interface Entrada {
  mensajes: { rol: "usuario" | "asistente"; texto: string }[];
  campoActivoId?: string;
  imagen?: string; // data URL (jpeg/png) de una planilla o factura, solo para el último mensaje
}

type ParteContenido = { type: "text"; text: string } | { type: "image_url"; image_url: { url: string } };
type MsgLLM =
  | { role: "system"; content: string }
  | { role: "user"; content: string | ParteContenido[] }
  | { role: "assistant"; content: string | null; tool_calls?: ToolCall[] }
  | { role: "tool"; tool_call_id: string; content: string };
interface ToolCall {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
}

function systemPrompt(campoActivoId: string) {
  const lista = campos
    .map((c) => `- ${c.nombre} (id ${c.id}): ${c.hectareas} ha en ${c.localidad}, lo alquila ${getArrendatario(c.arrendatarioId).nombre}`)
    .join("\n");
  return `Sos el asistente de SueloSeguro, una herramienta para dueños de campo (arrendadores) en Argentina que alquilan su tierra.
Hablás con ${propietaria.nombre}, la dueña. Sus campos:
${lista}
Campo en foco ahora: ${campoActivoId}.

Reglas:
- Español rioplatense (vos), tono de asesor financiero-agro: claro, concreto, sin vueltas. Máximo 3 oraciones cortas.
- NUNCA inventes ni calcules números: kg, US$, %, puntajes. Pedilos siempre con una herramienta y usá exactamente los valores que devuelve.
- Para "¿qué pasa si…?" o condiciones de contrato, usá simular_contrato. Para pérdidas o estado del suelo, diagnosticar_campo. Para el inquilino, ver_arrendatario. Para cláusulas o anexo, preparar_anexo.
- La tarjeta con el detalle aparece sola debajo de tu respuesta: no repitas tablas, destacá 1 o 2 números con **negrita**.
- No uses listas, títulos ni otro markdown que no sea **negrita**.
- Si te preguntan algo fuera de los campos y contratos, respondé breve y volvé al tema.
- Escribí los montos así: US$ 18.693 o US$ 71,5/ha (punto de miles, coma decimal).
- Podés citar la Ley 13.246, art. 8 (prohíbe agotar el suelo) cuando sume.
- Si llega una foto de una planilla de campaña o una factura de fertilizante: contá en una oración qué leíste (cultivo, rinde, fertilizante y dosis) y después compará con el diagnóstico del campo usando diagnosticar_campo. Si la imagen no es legible o no es una planilla, decilo.`;
}

async function llamarLLM(messages: MsgLLM[], key: string, signal: AbortSignal) {
  const res = await fetch(API_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    // Es un modelo que razona: el razonamiento consume tokens del mismo límite,
    // así que dejamos margen y pedimos esfuerzo bajo para que responda rápido.
    body: JSON.stringify({ model: MODEL, messages, tools: TOOLS, max_tokens: 2500, reasoning_effort: "low", temperature: 0.3 }),
    signal,
  });
  if (!res.ok) throw new Error(`LLM HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const json = await res.json();
  return json.choices?.[0]?.message as { content: string | null; tool_calls?: ToolCall[] };
}

// ---- Protección básica del endpoint (es público y gasta la key de Meta) ----
const MAX_MENSAJES = 20;
const MAX_CHARS_MENSAJE = 2000;
const MAX_IMAGEN_CHARS = 3_000_000; // ~2,2 MB de imagen en base64 (el cliente manda ~200 KB)
const LIMITE_POR_MINUTO = 12;
// Rate limit en memoria por IP: es aproximado en serverless (cada instancia cuenta aparte),
// pero frena scripts que martillan el endpoint durante la demo.
const pedidos = new Map<string, number[]>();
function superaLimite(ip: string) {
  const ahora = Date.now();
  const recientes = (pedidos.get(ip) ?? []).filter((t) => ahora - t < 60_000);
  recientes.push(ahora);
  pedidos.set(ip, recientes);
  if (pedidos.size > 5000) pedidos.clear();
  return recientes.length > LIMITE_POR_MINUTO;
}
function origenPermitido(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return true; // pedidos sin Origin (curl, server) los limita el rate limit
  try {
    return new URL(origin).host === req.headers.get("host");
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  if (!origenPermitido(req)) return Response.json({ error: "Origen no permitido" }, { status: 403 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (superaLimite(ip)) return Response.json({ error: "Demasiadas consultas, esperá un minuto." }, { status: 429 });

  let body: Entrada;
  try {
    body = (await req.json()) as Entrada;
  } catch {
    return Response.json({ error: "JSON inválido" }, { status: 400 });
  }
  if (!Array.isArray(body.mensajes) || body.mensajes.length === 0) return Response.json({ error: "Faltan mensajes" }, { status: 400 });
  body.mensajes = body.mensajes
    .slice(-MAX_MENSAJES)
    .filter((m) => (m.rol === "usuario" || m.rol === "asistente") && typeof m.texto === "string")
    .map((m) => ({ rol: m.rol, texto: m.texto.slice(0, MAX_CHARS_MENSAJE) }));
  if (body.imagen && (typeof body.imagen !== "string" || body.imagen.length > MAX_IMAGEN_CHARS)) body.imagen = undefined;
  const campoActivoId = body.campoActivoId ?? "el-ombu";
  const ultimo = [...body.mensajes].reverse().find((m) => m.rol === "usuario")?.texto ?? "";
  const respaldo = (motivo: string) => {
    console.warn(`[api/chat] usando respaldo: ${motivo}`);
    return Response.json({ ...responder(ultimo, campoActivoId), fuente: "respaldo", isFallback: true });
  };

  const key = process.env.META_API_KEY;
  if (!key) return respaldo("falta META_API_KEY");

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const messages: MsgLLM[] = [
      { role: "system", content: systemPrompt(campoActivoId) },
      ...body.mensajes.slice(-10).map((m): MsgLLM => (m.rol === "usuario" ? { role: "user", content: m.texto } : { role: "assistant", content: m.texto })),
    ];
    const ultimoMsg = messages[messages.length - 1];
    if (body.imagen?.startsWith("data:image/") && ultimoMsg.role === "user" && typeof ultimoMsg.content === "string") {
      ultimoMsg.content = [
        { type: "text", text: ultimoMsg.content },
        { type: "image_url", image_url: { url: body.imagen } },
      ];
    }

    let tarjeta: Tarjeta | undefined;
    for (let vuelta = 0; vuelta < MAX_VUELTAS; vuelta++) {
      const msg = await llamarLLM(messages, key, ctrl.signal);
      if (!msg) throw new Error("respuesta vacía");

      if (msg.tool_calls?.length) {
        messages.push({ role: "assistant", content: msg.content ?? null, tool_calls: msg.tool_calls });
        for (const tc of msg.tool_calls) {
          let args: Record<string, unknown> = {};
          try {
            args = JSON.parse(tc.function.arguments || "{}");
          } catch {
            /* argumentos inválidos: la herramienta usa valores por defecto */
          }
          const r = ejecutarHerramienta(tc.function.name, args);
          if (r.tarjeta) tarjeta = r.tarjeta;
          messages.push({ role: "tool", tool_call_id: tc.id, content: JSON.stringify(r.datos) });
        }
        continue;
      }

      const texto = (msg.content ?? "").trim();
      if (!texto) throw new Error("texto vacío");
      return Response.json({
        texto,
        tarjeta,
        sugerencias: sugerenciasPara(tarjeta, tarjeta?.campoId ?? campoActivoId),
        fuente: "ia",
        isFallback: false,
      });
    }
    throw new Error("demasiadas vueltas de herramientas");
  } catch (e) {
    return respaldo(e instanceof Error ? e.message : String(e));
  } finally {
    clearTimeout(timer);
  }
}
