import { FileSpreadsheet } from "lucide-react";
import { getArrendatario, getCampo } from "@/data/campos";
import { PRECIO_USD_KG, simularContrato, type VariablesContrato } from "@/lib/agronomy";
import { diagnosticar } from "@/lib/diagnostico";
import type { ContenidoCsv } from "@/lib/respuestas";
import { Badge } from "./ui";

// Excel en español usa ";" como separador y coma decimal.
const n = (v: number, dec = 1) => v.toLocaleString("es-AR", { minimumFractionDigits: dec, maximumFractionDigits: dec, useGrouping: false });
const celda = (v: string | number) => {
  const s = String(v);
  return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const fila = (...vs: (string | number)[]) => vs.map(celda).join(";");

const NOMBRES: Record<ContenidoCsv, string> = { balance: "Balance de nutrientes", simulacion: "Simulación del contrato", ndvi: "Historial de índice verde" };

// El CSV se arma con el motor de cálculo (no con la IA), en el navegador.
export function armarCsv(campoId: string, incluir: ContenidoCsv[], variables?: VariablesContrato) {
  const campo = getCampo(campoId);
  const arr = getArrendatario(campo.arrendatarioId);
  const d = diagnosticar(campo);
  const L: string[] = [];
  L.push(fila("Hectara · exportación de datos"));
  L.push(fila("Campo", campo.nombre), fila("Localidad", campo.localidad), fila("Superficie (ha)", campo.hectareas), fila("Arrendatario", arr.nombre));
  L.push(fila("Campaña", campo.campaniaActual), fila("Cultivo", campo.campania.cultivo), fila("Rinde (t/ha)", n(campo.campania.rindeTnHa)));
  L.push(fila("Puntaje de suelo (0-100)", d.puntaje), fila("Semáforo", d.semaforo));

  if (incluir.includes("balance")) {
    L.push("", fila("BALANCE DE NUTRIENTES"));
    L.push(fila("Nutriente", "Extraído (kg/ha)", "Repuesto (kg/ha)", "Faltante (kg/ha)", "Precio (US$/kg)", "A reponer (US$/ha)", "Cuenta como deuda"));
    for (const l of d.balance.lineas) {
      L.push(fila(l.nutriente, n(l.extraidoKgHa), n(l.repuestoKgHa), n(l.faltanteKgHa), n(PRECIO_USD_KG[l.nutriente], 2), n(l.usdHa), l.cuentaEnDeuda ? "Sí" : "No"));
    }
    L.push(fila("Total a reponer (US$/ha)", "", "", "", "", n(d.balance.usdHa)));
    L.push(fila("Pérdida del lote (US$)", "", "", "", "", n(d.balance.usdTotal, 0)));
    L.push(fila("Reposición (%)", "", "", "", "", n(d.balance.reposicionPct, 0)));
  }

  if (incluir.includes("simulacion") && variables) {
    const s = simularContrato(campo.campania, campo.hectareas, campo.factores, variables);
    L.push("", fila("SIMULACIÓN DEL PRÓXIMO CONTRATO"));
    L.push(fila("Reposición exigida de P y S (%)", variables.reposicionExigidaPct));
    L.push(fila("Gramínea cada dos campañas", variables.rotacionGraminea ? "Sí" : "No"));
    L.push(fila("Cobertura de invierno", variables.coberturaInvierno ? "Sí" : "No"));
    L.push(fila("Penalidad (qq soja/ha)", n(variables.penalidadQqHa)));
    L.push(fila("Plazo (campañas)", variables.plazoCampanias));
    L.push(fila("Sigue perdiendo (US$/ha)", n(s.usdHaPerdidos)));
    L.push(fila("Recupera por campaña (US$/ha)", n(s.usdHaRecuperados)));
    L.push(fila("Recupera en todo el contrato (US$)", n(s.usdRecuperadosContrato, 0)));
    L.push(fila("Puntaje de suelo actual", d.puntaje), fila("Puntaje proyectado", s.puntajeProyectado));
  }

  if (incluir.includes("ndvi")) {
    L.push("", fila("HISTORIAL DE ÍNDICE VERDE (NDVI)"), fila("Mes", "NDVI", "Cultivo"));
    for (const p of campo.ndviHistory) L.push(fila(p.mes, n(p.ndvi, 2), p.cultivo));
  }

  L.push("", fila("Los US$ y el puntaje salen de fórmulas fijas del motor de Hectara, no de la IA."));
  return "﻿" + L.join("\r\n"); // BOM para que Excel respete los acentos
}

export const nombreCsv = (campoId: string) => `hectara-${getCampo(campoId).id}-${new Date().toISOString().slice(0, 10)}.csv`;

// Descarga el CSV en el navegador. Se llama sola cuando la IA responde con un CSV.
export function descargarCsv(campoId: string, incluir: ContenidoCsv[], variables?: VariablesContrato) {
  const blob = new Blob([armarCsv(campoId, incluir, variables)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombreCsv(campoId);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Confirmación en el chat (la descarga ya ocurrió sola al llegar la respuesta).
export default function TarjetaCsv({ campoId, incluir, variables }: { campoId: string; incluir: ContenidoCsv[]; variables?: VariablesContrato }) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface p-3.5">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-green-soft text-green">
        <FileSpreadsheet size={20} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">Descargado: {nombreCsv(campoId)}</p>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {incluir.map((c) => (
            <Badge key={c}>{NOMBRES[c]}</Badge>
          ))}
        </div>
      </div>
      <button onClick={() => descargarCsv(campoId, incluir, variables)} className="text-xs text-muted underline-offset-2 hover:text-brand hover:underline">
        ¿No se descargó? Bajalo de nuevo
      </button>
    </div>
  );
}
