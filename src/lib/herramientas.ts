// Herramientas que el LLM puede pedir. Ejecutan el motor determinístico:
// el modelo redacta, pero nunca calcula.
import { campos, contratos, getArrendatario, getCampo } from "@/data/campos";
import { simularContrato, type VariablesContrato } from "@/lib/agronomy";
import { diagnosticar } from "@/lib/diagnostico";
import { VARIABLES_RECOMENDADAS, type Tarjeta } from "@/lib/respuestas";

const CAMPO_IDS = campos.map((c) => c.id);
const r1 = (n: number) => Math.round(n * 10) / 10;

export const TOOLS = [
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
      description: "Prepara el borrador del anexo de custodia de suelo para el próximo contrato de un campo y lo muestra en pantalla.",
      parameters: { type: "object", properties: { campo_id: { type: "string", enum: CAMPO_IDS } }, required: ["campo_id"] },
    },
  },
] as const;

export interface ResultadoHerramienta {
  datos: unknown;
  tarjeta?: Tarjeta;
}

type Args = Record<string, unknown>;
const campoValido = (id: unknown) => (typeof id === "string" && CAMPO_IDS.includes(id) ? id : "el-ombu");
const num = (v: unknown, def: number, min: number, max: number) => (typeof v === "number" && isFinite(v) ? Math.min(max, Math.max(min, v)) : def);
const bool = (v: unknown, def: boolean) => (typeof v === "boolean" ? v : def);

export function ejecutarHerramienta(nombre: string, args: Args): ResultadoHerramienta {
  const campoId = campoValido(args.campo_id);
  const campo = getCampo(campoId);
  const d = diagnosticar(campo);

  switch (nombre) {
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
      const v: VariablesContrato = {
        ...VARIABLES_RECOMENDADAS,
        reposicionExigidaPct: num(args.reposicion_exigida_pct, VARIABLES_RECOMENDADAS.reposicionExigidaPct, 0, 100),
        rotacionGraminea: bool(args.rotacion_graminea, VARIABLES_RECOMENDADAS.rotacionGraminea),
        coberturaInvierno: bool(args.cobertura_invierno, VARIABLES_RECOMENDADAS.coberturaInvierno),
        plazoCampanias: Math.round(num(args.plazo_campanias, VARIABLES_RECOMENDADAS.plazoCampanias, 1, 5)),
        penalidadQqHa: num(args.penalidad_qq_ha, VARIABLES_RECOMENDADAS.penalidadQqHa, 0, 20),
      };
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
      const a = getArrendatario(campo.arrendatarioId);
      const c = contratos.find((x) => x.campoId === campoId);
      return { tarjeta: { tipo: "ficha", campoId }, datos: { arrendatario: a, contrato: c, campo: campo.nombre } };
    }
    case "preparar_anexo":
      return {
        tarjeta: { tipo: "anexo", campoId },
        datos: {
          campo: campo.nombre,
          linea_base: { puntaje: d.puntaje, usd_ha: r1(d.balance.usdHa), reposicion_pct: Math.round(d.balance.reposicionPct) },
          clausulas: ["Línea base y estado nutricional", "Reposición mínima del 80% de P y S o ajuste de canon", "Rotación con gramíneas y cobertura invernal"],
          nota: "El borrador ya se muestra en pantalla.",
        },
      };
    default:
      return { datos: { error: `Herramienta desconocida: ${nombre}` } };
  }
}
