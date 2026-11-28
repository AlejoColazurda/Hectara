// Cláusulas del anexo de custodia de suelo. Una sola fuente para la tarjeta del chat y el PDF.
// Los números salen del motor (diagnosticar / balance); el texto es un borrador para revisar con un abogado.
import { getArrendatario, getCampo, contratos } from "@/data/campos";
import { fmtNum, fmtUsd, type VariablesContrato } from "./agronomy";
import { diagnosticar } from "./diagnostico";
import { VARIABLES_RECOMENDADAS } from "./respuestas";

const ORDINALES = ["Primera", "Segunda", "Tercera", "Cuarta", "Quinta", "Sexta", "Séptima", "Octava", "Novena"];

export interface DatosAnexo {
  campo: ReturnType<typeof getCampo>;
  arrendatario: ReturnType<typeof getArrendatario>;
  contrato?: (typeof contratos)[number];
  variables: VariablesContrato;
  clausulas: { titulo: string; texto: string }[];
}

export function armarAnexo(campoId: string, variables?: VariablesContrato): DatosAnexo {
  const campo = getCampo(campoId);
  const arrendatario = getArrendatario(campo.arrendatarioId);
  const contrato = contratos.find((k) => k.campoId === campoId);
  const v = variables ?? VARIABLES_RECOMENDADAS;
  const d = diagnosticar(campo);
  const p = d.balance.lineas.find((l) => l.nutriente === "P")!;
  const s = d.balance.lineas.find((l) => l.nutriente === "S")!;

  const items: [string, string][] = [
    [
      "Objeto",
      `El presente anexo forma parte del contrato de arrendamiento del campo ${campo.nombre} (${campo.hectareas} ha, ${campo.localidad}) y tiene por objeto preservar la fertilidad y la estructura del suelo, en línea con el art. 8 de la Ley 13.246, que prohíbe la explotación irracional que lo agote.`,
    ],
    [
      "Línea base",
      `Al firmar, el lote registra un puntaje de salud de suelo de ${d.puntaje}/100. En la campaña ${campo.campaniaActual} (${campo.campania.cultivo}, ${fmtNum(campo.campania.rindeTnHa)} t/ha) la cosecha extrajo ${fmtNum(p.extraidoKgHa)} kg/ha de fósforo (P) y ${fmtNum(s.extraidoKgHa)} kg/ha de azufre (S), con una reposición del ${Math.round(d.balance.reposicionPct)}%. Fuente: balance de nutrientes e historial satelital de índice verde (NDVI) de Hectara.`,
    ],
    [
      "Reposición mínima",
      `El arrendatario repondrá en cada campaña al menos el ${v.reposicionExigidaPct}% del fósforo y del azufre extraídos por la cosecha, y lo acreditará con facturas de fertilizante y remitos de aplicación dentro de los 60 días posteriores a la cosecha. Como referencia, el faltante actual del lote equivale a ${fmtUsd(d.balance.usdHa, 1)}/ha.`,
    ],
  ];
  if (v.rotacionGraminea) items.push(["Rotación", "El arrendatario sembrará una gramínea (maíz, trigo o sorgo) al menos una vez cada dos campañas, para cortar el monocultivo y aportar rastrojo."]);
  if (v.coberturaInvierno)
    items.push(["Cobertura invernal", "Entre cosecha y siembra el lote no quedará con suelo desnudo: se implantará un cultivo de cobertura o de invierno. Se verificará con el índice verde satelital (NDVI igual o mayor a 0,40 en los meses de invierno)."]);
  if (v.penalidadQqHa > 0)
    items.push(["Penalidad", `Si el arrendatario no cumple la reposición, la rotación o la cobertura pactadas, abonará ${fmtNum(v.penalidadQqHa, 1)} quintales de soja por hectárea y por campaña incumplida, a precio pizarra de la Bolsa de Comercio de Rosario del día del pago.`]);
  items.push([
    "Plazo y control",
    `Este anexo rige durante ${v.plazoCampanias} ${v.plazoCampanias === 1 ? "campaña" : "campañas"} o lo que dure el contrato. Al inicio y al final se podrá hacer un análisis de suelo de laboratorio; durante el contrato el cumplimiento se seguirá con el balance de nutrientes y las imágenes satelitales.`,
  ]);

  return { campo, arrendatario, contrato, variables: v, clausulas: items.map(([t, x], i) => ({ titulo: `${ORDINALES[i]} · ${t}`, texto: x })) };
}
