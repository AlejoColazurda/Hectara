// Respuestas del chat sin LLM: también funcionan como respaldo si falla la API.
// Todos los números salen del motor determinístico.
import { campos, getArrendatario, getCampo } from "@/data/campos";
import { fmtNum, fmtUsd, simularContrato, type VariablesContrato } from "@/lib/agronomy";
import { diagnosticar } from "@/lib/diagnostico";

export type Tarjeta =
  | { tipo: "diagnostico"; campoId: string }
  | { tipo: "simulacion"; campoId: string; variables: VariablesContrato }
  | { tipo: "anexo"; campoId: string }
  | { tipo: "ficha"; campoId: string };

export interface Mensaje {
  id: string;
  rol: "usuario" | "asistente";
  texto: string;
  tarjeta?: Tarjeta;
  sugerencias?: string[];
  fuente?: "ia" | "respaldo";
  imagen?: string; // data URL de la foto adjunta (solo mensajes del usuario)
}

export const VARIABLES_BASE: VariablesContrato = {
  rotacionGraminea: false,
  coberturaInvierno: false,
  reposicionExigidaPct: 0,
  penalidadQqHa: 0,
  plazoCampanias: 3,
  puntajeMinimoArrendatario: 0,
};

export const VARIABLES_RECOMENDADAS: VariablesContrato = {
  rotacionGraminea: true,
  coberturaInvierno: true,
  reposicionExigidaPct: 80,
  penalidadQqHa: 4,
  plazoCampanias: 3,
  puntajeMinimoArrendatario: 60,
};

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

function campoMencionado(texto: string, activo: string): string {
  const t = norm(texto);
  const c = campos.find((c) => t.includes(norm(c.nombre)));
  return c?.id ?? activo;
}

// Preguntas de seguimiento según la tarjeta que se mostró (las usa también /api/chat).
export function sugerenciasPara(tarjeta: Tarjeta | undefined, campoId: string): string[] {
  const campo = getCampo(campoId);
  const arr = getArrendatario(campo.arrendatarioId);
  switch (tarjeta?.tipo) {
    case "simulacion":
      return ["Armá el anexo con estas condiciones", "Mostrame el tablero", "¿Y si exijo el 50%?"];
    case "anexo":
      return ["¿Qué penalidad conviene poner?", "Mostrame el tablero", `Ver la ficha de ${arr.nombre}`];
    case "ficha":
      return ["¿Le renuevo el contrato?", "¿Qué condiciones le pongo?"];
    case "diagnostico":
      return ["¿Qué pasa si exijo reponer el 80%?", `Ver la ficha de ${arr.nombre}`, "Armá el anexo para el próximo contrato"];
    default:
      return [`¿Cómo quedó ${campo.nombre} esta campaña?`, "Compará mis tres campos"];
  }
}

export function responder(texto: string, campoActivoId: string): Omit<Mensaje, "id" | "rol"> {
  const t = norm(texto);
  const campoId = campoMencionado(texto, campoActivoId);
  const campo = getCampo(campoId);
  const d = diagnosticar(campo);
  const arr = getArrendatario(campo.arrendatarioId);

  if (/anexo|clausula|contrato nuevo|blind/.test(t)) {
    return {
      texto: `Armé el borrador del **anexo de custodia de suelo** para ${campo.nombre}. Toma como línea base el diagnóstico de la campaña ${campo.campaniaActual} y exige rotación, cobertura de invierno y reposición mínima de P y S. Revisalo antes de firmar.`,
      tarjeta: { tipo: "anexo", campoId },
      sugerencias: ["¿Qué penalidad conviene poner?", "Mostrame el tablero", `Ver la ficha de ${arr.nombre}`],
    };
  }

  if (/arrendatario|inquilino|scoring|puntaje de|ficha|talas|bertolotti|mansilla/.test(t)) {
    return {
      texto: `**${arr.nombre}** tiene un puntaje de **${arr.puntaje}/100**. En las últimas ${arr.historial.length} campañas en ${campo.nombre} repuso en promedio ${Math.round(
        arr.historial.reduce((s, h) => s + h.reposicionPct, 0) / arr.historial.length,
      )}% de lo que extrajo. Te abro la ficha al costado.`,
      tarjeta: { tipo: "ficha", campoId },
      sugerencias: ["¿Le renuevo el contrato?", "¿Qué condiciones le pongo?"],
    };
  }

  if (/que pasa si|exij|exig|cobertura|rotacion|reponer|condicion|renov/.test(t)) {
    const v: VariablesContrato = { ...VARIABLES_RECOMENDADAS };
    const pct = t.match(/(\d{2,3})\s*%/);
    if (pct) v.reposicionExigidaPct = Math.min(100, Number(pct[1]));
    if (/sin rotacion/.test(t)) v.rotacionGraminea = false;
    const sim = simularContrato(campo.campania, campo.hectareas, campo.factores, v);
    return {
      texto: `Si en el próximo contrato exigís **reponer el ${v.reposicionExigidaPct}% del P y S**, una gramínea cada dos campañas y cobertura de invierno, dejás de perder ${fmtUsd(
        sim.usdHaRecuperados,
      )} por hectárea. En ${v.plazoCampanias} campañas son **${fmtUsd(sim.usdRecuperadosContrato)}** que quedan en tu suelo, y el puntaje proyectado sube de ${d.puntaje} a ${sim.puntajeProyectado}.`,
      tarjeta: { tipo: "simulacion", campoId, variables: v },
      sugerencias: ["Armá el anexo con estas condiciones", "Mostrame el tablero", "¿Y si exijo el 50%?"],
    };
  }

  // Por defecto: diagnóstico del campo.
  const p = d.balance.lineas.find((l) => l.nutriente === "P")!;
  return {
    texto: `La campaña ${campo.campaniaActual} dejó **${campo.nombre}** en **${d.semaforo.toLowerCase()}**. Se sembró ${campo.campania.cultivo.toLowerCase()} (${campo.rotacion.toLowerCase()}) con ${fmtNum(
      campo.campania.rindeTnHa,
    )} t/ha: la cosecha se llevó ${fmtNum(p.extraidoKgHa)} kg/ha de fósforo y se repuso el ${Math.round(d.balance.reposicionPct)}%. Reponer lo que falta cuesta **${fmtUsd(d.balance.usdHa, 1)} por hectárea**, o sea **${fmtUsd(
      d.balance.usdTotal,
    )}** en las ${campo.hectareas} ha.${d.mesesSinCobertura >= 6 ? ` Además, el suelo estuvo pelado ${d.mesesSinCobertura} de los últimos 12 meses.` : ""}`,
    tarjeta: { tipo: "diagnostico", campoId },
    sugerencias: ["¿Qué pasa si exijo reponer el 80%?", `Ver la ficha de ${arr.nombre}`, "Armá el anexo para el próximo contrato"],
  };
}
