// Herramientas que el LLM puede pedir. Ejecutan el motor determinístico:
// el modelo redacta, pero nunca calcula.
import { coeficientes, normalizarCultivo, simularContrato, type VariablesContrato } from "@/lib/agronomy";
import { diagnosticar } from "@/lib/diagnostico";
import { construirCampo } from "@/data/campos";
import { clima, mercado } from "@/lib/fuentes";
import { geocodificar } from "@/lib/geocodificar";
import { VARIABLES_RECOMENDADAS, type Catalogo, type Tarjeta } from "@/lib/respuestas";

const r1 = (n: number) => Math.round(n * 10) / 10;

export function construirTools(CAMPO_IDS: string[]) {
  return [
  {
    type: "function",
    function: {
      name: "diagnosticar_campo",
      description: "Diagnóstico de suelo de un campo en la última campaña: balance de N, P, K y S, US$/ha y US$ totales a reponer, puntaje 0-100, semáforo y cobertura NDVI.",
      parameters: { type: "object", properties: { campo_id: { type: "string", enum: CAMPO_IDS } }, required: ["campo_id"] },
    },
  },
  {
    type: "function",
    function: {
      name: "simular_contrato",
      description: "Simula condiciones para el próximo contrato de un campo y devuelve cuántos US$ recupera la dueña y el puntaje de suelo proyectado. Usala para cualquier pregunta tipo '¿qué pasa si exijo…?'.",
      parameters: {
        type: "object",
        properties: {
          campo_id: { type: "string", enum: CAMPO_IDS },
          reposicion_exigida_pct: { type: "number", description: "% de P y S extraídos que el arrendatario debe reponer (0-100)" },
          rotacion_graminea: { type: "boolean", description: "Exigir una gramínea (maíz o trigo) cada dos campañas" },
          cobertura_invierno: { type: "boolean", description: "Exigir cultivo de cobertura invernal" },
          plazo_campanias: { type: "number", description: "Plazo del contrato en campañas (1-5)" },
          penalidad_qq_ha: { type: "number", description: "Penalidad por incumplimiento en quintales de soja por ha" },
        },
        required: ["campo_id"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "ver_arrendatario",
      description: "Ficha del arrendatario de un campo: puntaje, historial de campañas y datos del contrato vigente. Abre la ficha en pantalla.",
      parameters: { type: "object", properties: { campo_id: { type: "string", enum: CAMPO_IDS } }, required: ["campo_id"] },
    },
  },
  {
    type: "function",
    function: {
      name: "preparar_anexo",
      description: "Prepara el borrador del anexo de custodia de suelo para el próximo contrato de un campo: lo muestra en pantalla con un botón para descargarlo en PDF. Si la dueña pidió condiciones (reposición, rotación, cobertura, penalidad, plazo), pasalas; si no, se usan las recomendadas.",
      parameters: {
        type: "object",
        properties: {
          campo_id: { type: "string", enum: CAMPO_IDS },
          reposicion_exigida_pct: { type: "number", description: "% de P y S extraídos que el arrendatario debe reponer (0-100)" },
          rotacion_graminea: { type: "boolean", description: "Exigir una gramínea cada dos campañas" },
          cobertura_invierno: { type: "boolean", description: "Exigir cultivo de cobertura invernal" },
          plazo_campanias: { type: "number", description: "Plazo en campañas (1-5)" },
          penalidad_qq_ha: { type: "number", description: "Penalidad en quintales de soja por ha" },
        },
        required: ["campo_id"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "consultar_clima",
      description: "Clima real del campo (Open-Meteo): pronóstico de 7 días (lluvia y temperatura), lluvia de los últimos 12 meses y días de lluvia fuerte. Útil para riesgo hídrico, erosión cerca del arroyo o planificar siembra/cobertura.",
      parameters: { type: "object", properties: { campo_id: { type: "string", enum: CAMPO_IDS } }, required: ["campo_id"] },
    },
  },
  {
    type: "function",
    function: {
      name: "cotizaciones_mercado",
      description: "Precios reales de hoy: pizarra de la Bolsa de Comercio de Rosario ($/t de soja, maíz, trigo) con variación semanal, dólar oficial del BCRA y cuánto vale un quintal de soja en US$.",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "comparar_con_alquiler",
      description: "Compara la pérdida de suelo del campo con lo que cobra la dueña de alquiler, usando el precio en quintales del contrato y la pizarra de soja de hoy. Devuelve el alquiler en US$/ha y qué % del alquiler se come la pérdida de suelo.",
      parameters: { type: "object", properties: { campo_id: { type: "string", enum: CAMPO_IDS } }, required: ["campo_id"] },
    },
  },
  {
    type: "function",
    function: {
      name: "crear_campo",
      description:
        "Da de alta un campo nuevo de la dueña y lo calcula con el motor (diagnóstico, US$, puntaje). Llamala SOLO cuando ya tengas, preguntándole paso a paso: nombre, localidad, hectáreas, si hay arroyo cerca, cultivo y rinde de la última campaña, % repuesto de fósforo y azufre, si rotó con maíz/trigo, si hizo cobertura de invierno, arrendatario y precio en quintales.",
      parameters: {
        type: "object",
        properties: {
          nombre: { type: "string", description: "Nombre del campo o lote" },
          localidad: { type: "string", description: "Localidad y provincia, ej. 'Arteaga, Santa Fe'" },
          hectareas: { type: "number" },
          riesgo_arroyo: { type: "string", enum: ["Bajo", "Medio", "Alto"], description: "Bajo = sin arroyo cerca; Medio = a cientos de metros; Alto = pegado al lote" },
          cultivo: { type: "string", description: "Cultivo de la última campaña tal como lo dice la dueña (soja, maíz, trigo, girasol, sorgo, cebada, maní, colza, arveja, etc.)" },
          rinde_t_ha: { type: "number", description: "Rinde en toneladas por hectárea (38 qq/ha = 3,8 t/ha)" },
          reposicion_pct: { type: "number", description: "% del fósforo y azufre extraídos que repuso el arrendatario (0-100)" },
          rota_graminea: { type: "boolean" },
          cobertura_invierno: { type: "boolean" },
          arrendatario: { type: "string" },
          precio_qq_ha: { type: "number", description: "Precio del alquiler en quintales de soja por hectárea" },
        },
        required: ["nombre", "localidad", "hectareas", "cultivo", "rinde_t_ha"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "exportar_excel",
      description:
        "Prepara un archivo de Excel (.xlsx) con datos del campo y lo deja adjunto en el chat para que la dueña lo descargue cuando quiera. Usala cuando pidan un archivo, CSV, Excel, planilla o exportar/descargar datos. Si piden la simulación, pasá también las condiciones.",
      parameters: {
        type: "object",
        properties: {
          campo_id: { type: "string", enum: CAMPO_IDS },
          incluir: {
            type: "array",
            items: { type: "string", enum: ["balance", "simulacion", "ndvi"] },
            description: "Qué secciones incluir: balance de nutrientes, simulación del contrato y/o historial de índice verde (NDVI). Si no está claro, incluí las tres.",
          },
          reposicion_exigida_pct: { type: "number" },
          rotacion_graminea: { type: "boolean" },
          cobertura_invierno: { type: "boolean" },
          plazo_campanias: { type: "number" },
          penalidad_qq_ha: { type: "number" },
        },
        required: ["campo_id"],
      },
    },
  },
  ];
}

export interface ResultadoHerramienta {
  datos: unknown;
  tarjeta?: Tarjeta;
}

type Args = Record<string, unknown>;
const num = (v: unknown, def: number, min: number, max: number) => (typeof v === "number" && isFinite(v) ? Math.min(max, Math.max(min, v)) : def);
const bool = (v: unknown, def: boolean) => (typeof v === "boolean" ? v : def);

// Condiciones del contrato pedidas por la IA (con topes); lo que no viene usa las recomendadas.
function variablesDe(args: Record<string, unknown>): VariablesContrato {
  return {
    ...VARIABLES_RECOMENDADAS,
    reposicionExigidaPct: num(args.reposicion_exigida_pct, VARIABLES_RECOMENDADAS.reposicionExigidaPct, 0, 100),
    rotacionGraminea: bool(args.rotacion_graminea, VARIABLES_RECOMENDADAS.rotacionGraminea),
    coberturaInvierno: bool(args.cobertura_invierno, VARIABLES_RECOMENDADAS.coberturaInvierno),
    plazoCampanias: Math.round(num(args.plazo_campanias, VARIABLES_RECOMENDADAS.plazoCampanias, 1, 5)),
    penalidadQqHa: num(args.penalidad_qq_ha, VARIABLES_RECOMENDADAS.penalidadQqHa, 0, 20),
  };
}

export async function ejecutarHerramienta(nombre: string, args: Args, cat: Catalogo, campoDefault: string): Promise<ResultadoHerramienta> {
  const campo = cat.campos.find((c) => c.id === args.campo_id) ?? cat.campos.find((c) => c.id === campoDefault) ?? cat.campos[0];
  const campoId = campo.id;
  const d = diagnosticar(campo);

  switch (nombre) {
    case "crear_campo": {
      const texto = (v: unknown, def: string) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 60) : def);
      const cultivo = normalizarCultivo(texto(args.cultivo, "Soja"));
      const riesgo = (["Bajo", "Medio", "Alto"] as const).find((r) => r === args.riesgo_arroyo) ?? "Bajo";
      const localidad = texto(args.localidad, "Sin localidad");
      const ubicacion = await geocodificar(localidad);
      const nuevos = construirCampo({
        nombre: texto(args.nombre, "Campo nuevo"),
        localidad: ubicacion?.lugar ?? localidad,
        hectareas: Math.round(num(args.hectareas, 100, 1, 100_000)),
        riesgoArroyo: riesgo,
        cultivo,
        rindeTnHa: num(args.rinde_t_ha, 3, 0.1, 20),
        reposicionPct: num(args.reposicion_pct, 30, 0, 100),
        rotaGraminea: bool(args.rota_graminea, false),
        coberturaInvierno: bool(args.cobertura_invierno, false),
        arrendatario: texto(args.arrendatario, "Arrendatario sin nombre"),
        precioQqHa: num(args.precio_qq_ha, 12, 0, 60),
        coordenadas: ubicacion ? { lat: ubicacion.lat, lng: ubicacion.lng } : undefined,
      });
      // Se suma al catálogo de esta consulta para poder diagnosticarlo enseguida.
      cat.campos.push(...nuevos.campos);
      cat.arrendatarios.push(...nuevos.arrendatarios);
      cat.contratos.push(...nuevos.contratos);
      const c = nuevos.campos[0];
      const dn = diagnosticar(c);
      return {
        tarjeta: { tipo: "campo", campoId: c.id, creados: nuevos },
        datos: {
          creado: true,
          campo_id: c.id,
          campo: c.nombre,
          localidad: c.localidad,
          ubicacion_encontrada: !!ubicacion,
          cultivo,
          coeficientes_genericos: coeficientes(cultivo).generico,
          hectareas: c.hectareas,
          puntaje_suelo: dn.puntaje,
          semaforo: dn.semaforo,
          usd_ha_a_reponer: r1(dn.balance.usdHa),
          usd_total_lote: Math.round(dn.balance.usdTotal),
          nota: "El campo ya quedó creado y guardado; abajo aparece una tarjeta para abrirlo. Contale el diagnóstico en 2 oraciones.",
        },
      };
    }
    case "consultar_clima": {
      const c = await clima(campo.coordenadas.lat, campo.coordenadas.lng);
      if (!c) return { datos: { error: "Open-Meteo no respondió; decí que no pudiste consultar el clima ahora." } };
      return {
        tarjeta: { tipo: "clima", campoId },
        datos: { campo: campo.nombre, riesgo_arroyo: campo.riesgoArroyo, ...c, lluviaPorMes: undefined },
      };
    }
    case "cotizaciones_mercado": {
      const m = await mercado();
      return {
        tarjeta: { tipo: "mercado", campoId },
        datos: {
          dolar_oficial_bcra: m.dolar,
          pizarra_rosario_pesos_por_tn: m.pizarra?.pesosPorTn,
          variacion_semanal_pct: m.pizarra?.variacionSemanalPct,
          fecha_pizarra: m.pizarra?.fecha,
          usd_por_tn_soja: m.usdPorTnSoja,
          usd_por_quintal_soja: m.usdPorQqSoja,
          nota: m.pizarra ? undefined : "La pizarra de Rosario no respondió.",
        },
      };
    }
    case "exportar_excel": {
      const validas = ["balance", "simulacion", "ndvi"] as const;
      const pedidas = Array.isArray(args.incluir) ? args.incluir.filter((x): x is (typeof validas)[number] => (validas as readonly unknown[]).includes(x)) : [];
      const incluir = pedidas.length ? [...new Set(pedidas)] : [...validas];
      const variables: VariablesContrato = {
        ...VARIABLES_RECOMENDADAS,
        reposicionExigidaPct: num(args.reposicion_exigida_pct, VARIABLES_RECOMENDADAS.reposicionExigidaPct, 0, 100),
        rotacionGraminea: bool(args.rotacion_graminea, VARIABLES_RECOMENDADAS.rotacionGraminea),
        coberturaInvierno: bool(args.cobertura_invierno, VARIABLES_RECOMENDADAS.coberturaInvierno),
        plazoCampanias: Math.round(num(args.plazo_campanias, VARIABLES_RECOMENDADAS.plazoCampanias, 1, 5)),
        penalidadQqHa: num(args.penalidad_qq_ha, VARIABLES_RECOMENDADAS.penalidadQqHa, 0, 20),
      };
      return {
        tarjeta: { tipo: "excel", campoId, incluir, variables: incluir.includes("simulacion") ? variables : undefined },
        datos: { campo: campo.nombre, secciones: incluir, nota: "El archivo de Excel queda adjunto debajo de tu respuesta. Decile en una oración que lo tiene listo para descargar cuando quiera y qué hojas incluye." },
      };
    }
    case "comparar_con_alquiler": {
      const m = await mercado();
      const contrato = cat.contratos.find((x) => x.campoId === campoId);
      if (!m.usdPorQqSoja || !contrato) return { datos: { error: "No hay pizarra o contrato para comparar." } };
      const alquilerUsdHa = contrato.precioQqHa * m.usdPorQqSoja;
      return {
        tarjeta: { tipo: "alquiler", campoId },
        datos: {
          campo: campo.nombre,
          precio_contrato_qq_ha: contrato.precioQqHa,
          usd_por_quintal_soja_hoy: m.usdPorQqSoja,
          alquiler_usd_ha: r1(alquilerUsdHa),
          alquiler_usd_total: Math.round(alquilerUsdHa * campo.hectareas),
          perdida_suelo_usd_ha: r1(d.balance.usdHa),
          perdida_como_pct_del_alquiler: Math.round((d.balance.usdHa / alquilerUsdHa) * 100),
          fuente_precios: "Pizarra BCR + dólar oficial BCRA de hoy",
        },
      };
    }
    case "diagnosticar_campo":
      return {
        tarjeta: { tipo: "diagnostico", campoId },
        datos: {
          campo: campo.nombre,
          localidad: campo.localidad,
          hectareas: campo.hectareas,
          campania: campo.campaniaActual,
          cultivo: campo.campania.cultivo,
          rinde_t_ha: campo.campania.rindeTnHa,
          rotacion: campo.rotacion,
          riesgo_arroyo: campo.riesgoArroyo,
          puntaje_suelo: d.puntaje,
          semaforo: d.semaforo,
          reposicion_pct: Math.round(d.balance.reposicionPct),
          usd_ha_a_reponer: r1(d.balance.usdHa),
          usd_total_lote: Math.round(d.balance.usdTotal),
          meses_sin_cobertura_ult_12: d.mesesSinCobertura,
          balance_kg_ha: d.balance.lineas.map((l) => ({
            nutriente: l.nutriente,
            extraido: r1(l.extraidoKgHa),
            repuesto: r1(l.repuestoKgHa),
            faltante: r1(l.faltanteKgHa),
            cuenta_como_deuda: l.cuentaEnDeuda,
          })),
        },
      };
    case "simular_contrato": {
      const v = variablesDe(args);
      const s = simularContrato(campo.campania, campo.hectareas, campo.factores, v);
      return {
        tarjeta: { tipo: "simulacion", campoId, variables: v },
        datos: {
          campo: campo.nombre,
          condiciones: v,
          usd_ha_que_sigue_perdiendo: r1(s.usdHaPerdidos),
          usd_ha_recuperados_por_campania: r1(s.usdHaRecuperados),
          usd_recuperados_en_todo_el_contrato: Math.round(s.usdRecuperadosContrato),
          puntaje_actual: d.puntaje,
          puntaje_proyectado: s.puntajeProyectado,
          semaforo_proyectado: s.semaforo,
        },
      };
    }
    case "ver_arrendatario": {
      const a = cat.arrendatarios.find((x) => x.id === campo.arrendatarioId);
      const c = cat.contratos.find((x) => x.campoId === campoId);
      return { tarjeta: { tipo: "ficha", campoId }, datos: { arrendatario: a, contrato: c, campo: campo.nombre } };
    }
    case "preparar_anexo": {
      const v = variablesDe(args);
      return {
        tarjeta: { tipo: "anexo", campoId, variables: v },
        datos: {
          campo: campo.nombre,
          linea_base: { puntaje: d.puntaje, usd_ha: r1(d.balance.usdHa), reposicion_pct: Math.round(d.balance.reposicionPct) },
          condiciones: v,
          clausulas: ["Objeto", "Línea base", `Reposición mínima del ${v.reposicionExigidaPct}% de P y S`, ...(v.rotacionGraminea ? ["Rotación con gramíneas"] : []), ...(v.coberturaInvierno ? ["Cobertura invernal"] : []), ...(v.penalidadQqHa > 0 ? [`Penalidad de ${v.penalidadQqHa} qq/ha`] : []), "Plazo y control"],
          nota: "El borrador ya se muestra en pantalla con el botón Descargar PDF.",
        },
      };
    }
    default:
      return { datos: { error: `Herramienta desconocida: ${nombre}` } };
  }
}
