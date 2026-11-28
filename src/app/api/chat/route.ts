import { arrendatarios, campos, contratos, propietaria, type CamposCreados } from "@/data/campos";
import { construirTools, ejecutarHerramienta } from "@/lib/herramientas";
import { analizarFoto } from "@/lib/analizarFoto";
import { responder, sugerenciasPara, type Catalogo, type Tarjeta } from "@/lib/respuestas";

// Meta Model API (dev.meta.ai), formato compatible con OpenAI Chat Completions.
const API_URL = process.env.META_API_URL ?? "https://api.meta.ai/v1/chat/completions";
const MODEL = process.env.META_MODEL ?? "muse-spark-1.3";
const TIMEOUT_MS = 25_000;
const MAX_VUELTAS = 4;

interface Entrada {
  mensajes: { rol: "usuario" | "asistente"; texto: string }[];
  campoActivoId?: string;
  campoIds?: string[]; // campos tildados en el selector: todos, algunos o ninguno
  imagen?: string; // data URL (jpeg/png): planilla, factura o foto del lote, solo para el último mensaje
  medicionFoto?: { coberturaPct?: unknown; sueloPct?: unknown } | null; // cobertura medida por píxeles en el navegador
  creados?: Partial<CamposCreados>; // campos que la dueña creó en su navegador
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

function systemPrompt(campoActivoId: string, cat: Catalogo, general = false, tildados?: string[]) {
  const lista = cat.campos
    .map((c) => `- ${c.nombre} (id ${c.id}): ${c.hectareas} ha en ${c.localidad}, lo alquila ${cat.arrendatarios.find((a) => a.id === c.arrendatarioId)?.nombre ?? "sin datos"}`)
    .join("\n");
  return `Sos el asistente de Hectara, una herramienta para dueños de campo (arrendadores) en Argentina que alquilan su tierra.

Qué es Hectara y para qué sirve (usalo cuando te pregunten quién sos, qué hacés o cómo funciona):
- El problema: cerca del 70% del campo agrícola argentino se trabaja alquilado. El que siembra (arrendatario) se lleva nutrientes con cada cosecha y repone poco, en promedio ~40%; el dueño (arrendador) cobra el alquiler pero pierde capital en suelo sin verlo. Solo ~20% de los productores hace análisis de suelo.
- Qué hace Hectara: mide cuánta plata en suelo pierde el dueño por campaña y lo ayuda a protegerla por contrato. Sin análisis de laboratorio previo.
- Cómo: 1) cruza el historial satelital de índice verde (NDVI) del lote, que muestra rotación, monocultivo y meses de suelo pelado; 2) calcula el balance de nutrientes (N, P, K, S): lo que extrajo la cosecha según cultivo y rinde contra lo que se repuso con fertilizante, y lo traduce a US$/ha y US$ del lote; 3) da un puntaje de salud del suelo de 0 a 100 con semáforo; 4) lleva un scoring del arrendatario según cómo deja el campo cada campaña; 5) permite simular condiciones del próximo contrato (rotación, cobertura de invierno, % de reposición, penalidad en quintales, plazo) y ver cuánto recupera; 6) arma el anexo contractual con cláusulas de reposición y rotación.
- Respaldo legal: la Ley 13.246, art. 8, prohíbe la explotación irracional que agote el suelo; Hectara aporta la prueba con datos.
- Las cuentas son fórmulas fijas y transparentes; vos las explicás, no las calculás.
- También podés leer fotos de planillas de campaña o facturas de fertilizante que te manden.

Hablás con ${propietaria.nombre}, la dueña. Sus campos:
${lista}
${!general ? `Campo en foco ahora: ${campoActivoId}.` : tildados && tildados.length === 0 ? "Consulta suelta: la dueña destildó todos los campos. Respondé la pregunta en general, sin tomar ningún campo de referencia; usá las herramientas de un campo solo si lo nombra." : tildados && tildados.length < cat.campos.length ? `La dueña tildó solo estos campos: ${tildados.map((id) => cat.campos.find((c) => c.id === id)?.nombre ?? id).join(", ")} (ids ${tildados.join(", ")}). Respondé sobre esos (comparar, cuál está peor, total), consultando cada uno con las herramientas; no sumes los otros salvo que los pida.` : "Consulta general: no hay un campo en foco. Si la pregunta es sobre un campo puntual, usá su id; si es sobre todos (comparar, cuál está peor, total), consultá cada campo con las herramientas."}

Reglas:
- Español rioplatense (vos), tono de asesor financiero-agro: claro, concreto, sin vueltas. Máximo 3 oraciones cortas.
- NUNCA inventes ni calcules números: kg, US$, %, puntajes. Pedilos siempre con una herramienta y usá exactamente los valores que devuelve.
- Para "¿qué pasa si…?" o condiciones de contrato, usá simular_contrato. Para pérdidas o estado del suelo, diagnosticar_campo. Para el inquilino, ver_arrendatario. Para cláusulas o anexo, preparar_anexo. Para lluvia, pronóstico, sequía o riesgo de erosión, consultar_clima. Para precios de granos, dólar o cuánto vale un quintal, cotizaciones_mercado. Para comparar la pérdida con lo que cobra de alquiler, comparar_con_alquiler. Para pedidos de archivo, Excel, CSV, planilla o exportar datos, exportar_excel (siempre entrega Excel .xlsx). Cuando uses datos de clima o mercado, nombrá la fuente (Open-Meteo, Bolsa de Comercio de Rosario, BCRA).
- La tarjeta con el detalle aparece sola debajo de tu respuesta: no repitas tablas, destacá 1 o 2 números con **negrita**.
- No uses listas, títulos ni otro markdown que no sea **negrita**.
- Si te preguntan algo fuera de los campos y contratos, respondé breve y volvé al tema.
- Si la dueña quiere dar de alta un campo nuevo (o menciona un campo que no está en su lista), guiala paso a paso, de a una o dos preguntas por mensaje y en este orden: 1) nombre del campo y localidad con provincia; 2) hectáreas y si hay arroyo o curso de agua cerca; 3) qué se sembró la última campaña y cuánto rindió (aceptá qq/ha y pasalo a t/ha); 4) cuánto fertilizante repuso el arrendatario (si no sabe, ofrecé valores típicos: nada, poco ~30%, bien ~80%), si rotó con maíz o trigo y si hizo cobertura de invierno; 5) nombre del arrendatario y precio del alquiler en quintales por hectárea. Si no sabe un dato, proponé un valor típico y aclaralo. Cuando tengas todo, resumilo en una línea y llamá crear_campo. No inventes datos que no te dio. Aceptá cualquier cultivo que diga; si crear_campo devuelve coeficientes_genericos en true, aclarale que para ese cultivo se usaron coeficientes de extracción genéricos.
- El anexo se descarga en PDF desde la tarjeta que deja preparar_anexo; si piden el anexo en PDF, usá esa herramienta. Nunca prometas algo que la app no hace (por ejemplo, enviar mails o copiar tablas). Si no tenés una herramienta para eso, decilo claro y ofrecé lo que sí podés hacer.
- Escribí los montos así: US$ 18.693 o US$ 71,5/ha (punto de miles, coma decimal).
- Podés citar la Ley 13.246, art. 8 (prohíbe agotar el suelo) cuando sume.
- Si llega una foto de una planilla de campaña o una factura de fertilizante: contá en una oración qué leíste (cultivo, rinde, fertilizante y dosis) y después compará con el diagnóstico del campo usando diagnosticar_campo. Si no es legible, decilo.
- Si llega una foto del lote o del cultivo (no es planilla): hacé una lectura agronómica concreta en 2 o 3 oraciones. Qué cultivo y en qué etapa se ve, cómo está cubierto el suelo (entresurco, rastrojo, suelo pelado), y señales de erosión, encharcamiento, malezas o falta de nutrientes si las hay. Después decí qué implica para el suelo y el capital de la dueña. Si junto a la foto llega una "Medición de Hectara" con cobertura viva y suelo expuesto, citá esos porcentajes exactos en **negrita** (están medidos sobre la foto) e interpretalos para el suelo; nunca inventes otros porcentajes. Si la imagen no es del lote (planilla, factura u otra cosa), ignorá esa medición. Debajo de tu respuesta aparece una tarjeta con esa misma medición. Si hay un campo en foco, podés relacionarlo con su diagnóstico usando diagnosticar_campo. Si no hay campo en foco, cerrá ofreciendo darlo de alta o guardarla en el monitoreo de un campo. Nunca respondas solo que no es una planilla.
- Si la foto no es de un campo ni de un documento agro, decilo en una oración y volvé al tema.`;
}

// Si la key no tiene acceso a un modelo (404 model_not_found), se prueba el siguiente.
// El primero que funciona queda recordado mientras viva la instancia.
const MODELOS = [...new Set([MODEL, "muse-spark-1.3", "muse-spark-1.2", "muse-spark-1.1"])];
let modeloQueFunciona: string | undefined;

// Pregunta a Meta qué modelos de texto tiene habilitados esta key (los de imagen,
// voz o segmentación no sirven para el chat).
async function modelosDeLaKey(key: string, signal: AbortSignal): Promise<string[]> {
  try {
    const res = await fetch(API_URL.replace(/\/chat\/completions$/, "/models"), { headers: { Authorization: `Bearer ${key}` }, signal });
    if (!res.ok) return [];
    const json = (await res.json()) as { data?: { id?: string }[] };
    const ids = (json.data ?? []).map((m) => m.id ?? "").filter((id) => id && !/image|voice|transcribe|^sam/i.test(id));
    return ids.sort((a, b) => Number(/spark/.test(b)) - Number(/spark/.test(a)) || b.localeCompare(a));
  } catch {
    return [];
  }
}

async function llamarLLM(messages: MsgLLM[], key: string, signal: AbortSignal, tools: ReturnType<typeof construirTools>) {
  let candidatos = modeloQueFunciona ? [modeloQueFunciona] : MODELOS;
  if (!modeloQueFunciona) {
    const habilitados = await modelosDeLaKey(key, signal);
    if (habilitados.length) candidatos = [...new Set([...MODELOS.filter((m) => habilitados.includes(m)), ...habilitados])];
  }
  let ultimoError = "";
  for (const model of candidatos) {
    const res = await fetch(API_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      // Es un modelo que razona: el razonamiento consume tokens del mismo límite,
      // así que dejamos margen y pedimos esfuerzo bajo para que responda rápido.
      body: JSON.stringify({ model, messages, tools, max_tokens: 2500, reasoning_effort: "low", temperature: 0.3 }),
      signal,
    });
    if (res.status === 404) {
      ultimoError = `modelo ${model} no disponible para esta key`;
      continue;
    }
    if (!res.ok) throw new Error(`LLM HTTP ${res.status} (${model}): ${(await res.text()).slice(0, 200)}`);
    modeloQueFunciona = model;
    const json = await res.json();
    return json.choices?.[0]?.message as { content: string | null; tool_calls?: ToolCall[] };
  }
  modeloQueFunciona = undefined;
  throw new Error(`ningún modelo disponible: ${ultimoError}`);
}

export async function POST(req: Request) {
  let body: Entrada;
  try {
    body = (await req.json()) as Entrada;
  } catch {
    return Response.json({ error: "JSON inválido" }, { status: 400 });
  }
  if (!Array.isArray(body.mensajes) || body.mensajes.length === 0) return Response.json({ error: "Faltan mensajes" }, { status: 400 });
  // Catálogo de esta consulta: los campos de ejemplo + los que la dueña creó en su navegador.
  // No se guarda en el servidor, así los datos de una persona no se mezclan con los de otra.
  const lista = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v.filter((x) => x && typeof x === "object" && typeof (x as { id?: unknown }).id === "string") as T[]) : []);
  const extraCampos = lista<Catalogo["campos"][number]>(body.creados?.campos).filter((c) => Array.isArray(c.ndviHistory) && c.campania && c.factores);
  const cat: Catalogo = {
    campos: [...campos, ...extraCampos.filter((c) => !campos.some((b) => b.id === c.id))],
    arrendatarios: [...arrendatarios, ...lista<Catalogo["arrendatarios"][number]>(body.creados?.arrendatarios)],
    contratos: [...contratos, ...lista<Catalogo["contratos"][number]>(body.creados?.contratos)],
  };
  const tools = construirTools(cat.campos.map((c) => c.id));
  // "todos" (o sin campo) = consulta general: no hay campo en foco; las herramientas piden el campo_id.
  const tildados = Array.isArray(body.campoIds) ? body.campoIds.filter((id) => cat.campos.some((c) => c.id === id)) : undefined;
  const general = tildados ? tildados.length !== 1 : !cat.campos.some((c) => c.id === body.campoActivoId);
  const campoActivoId = !general ? (tildados?.[0] ?? body.campoActivoId!) : (tildados?.[0] ?? cat.campos[0].id);
  const ultimo = [...body.mensajes].reverse().find((m) => m.rol === "usuario")?.texto ?? "";
  const respaldo = (motivo: string) => {
    console.warn(`[api/chat] usando respaldo: ${motivo}`);
    // Código genérico (sin detalles del error) para saber por qué no respondió la IA.
    const codigo = /META_API_KEY/.test(motivo)
      ? "sin_key"
      : /ningún modelo|404/.test(motivo)
        ? "modelo_no_disponible"
        : /HTTP 401|HTTP 403/.test(motivo)
          ? "key_invalida"
          : /abort/i.test(motivo)
            ? "timeout"
            : "error_api";
    return Response.json({ ...responder(ultimo, campoActivoId, cat), fuente: "respaldo", isFallback: true, motivoCodigo: codigo });
  };

  const key = process.env.META_API_KEY;
  if (!key) return respaldo("falta META_API_KEY");

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const messages: MsgLLM[] = [
      { role: "system", content: systemPrompt(campoActivoId, cat, general, tildados) },
      ...body.mensajes.slice(-10).map((m): MsgLLM => (m.rol === "usuario" ? { role: "user", content: m.texto } : { role: "assistant", content: m.texto })),
    ];
    const ultimoMsg = messages[messages.length - 1];
    if (body.imagen?.startsWith("data:image/") && ultimoMsg.role === "user" && typeof ultimoMsg.content === "string") {
      const cob = Number(body.medicionFoto?.coberturaPct), sue = Number(body.medicionFoto?.sueloPct);
      const medicion =
        Number.isFinite(cob) && Number.isFinite(sue) && cob >= 0 && cob <= 100 && sue >= 0 && sue <= 100
          ? `

[Medición de Hectara sobre esta foto, píxel por píxel del terreno visible: cobertura viva ${Math.round(cob)}%, suelo expuesto ${Math.round(sue)}%.]`
          : "";
      ultimoMsg.content = [
        { type: "text", text: ultimoMsg.content + medicion },
        { type: "image_url", image_url: { url: body.imagen } },
      ];
    }

    // Foto adjunta: en paralelo se mide con el análisis de visión (cobertura y zonas) para la tarjeta.
    const lecturaFoto = body.imagen?.startsWith("data:image/") ? analizarFoto(body.imagen, key).catch(() => null) : Promise.resolve(null);

    let tarjeta: Tarjeta | undefined;
    for (let vuelta = 0; vuelta < MAX_VUELTAS; vuelta++) {
      const msg = await llamarLLM(messages, key, ctrl.signal, tools);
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
          const r = await ejecutarHerramienta(tc.function.name, args, cat, campoActivoId);
          if (r.tarjeta) tarjeta = r.tarjeta;
          messages.push({ role: "tool", tool_call_id: tc.id, content: JSON.stringify(r.datos) });
        }
        continue;
      }

      const texto = (msg.content ?? "").trim();
      if (!texto) throw new Error("texto vacío");
      const analisis = await lecturaFoto;
      if (!tarjeta && analisis && analisis.cultivo !== "No identificado") tarjeta = { tipo: "foto", campoId: campoActivoId, analisis };
      return Response.json({
        texto,
        tarjeta,
        sugerencias: sugerenciasPara(tarjeta, tarjeta?.campoId ?? campoActivoId, cat),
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
