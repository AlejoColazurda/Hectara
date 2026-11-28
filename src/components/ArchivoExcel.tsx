import { Download, FileSpreadsheet } from "lucide-react";
import { useState } from "react";
import { getArrendatario, getCampo } from "@/data/campos";
import { PRECIO_USD_KG, simularContrato, type VariablesContrato } from "@/lib/agronomy";
import { diagnosticar } from "@/lib/diagnostico";
import type { ContenidoExcel } from "@/lib/respuestas";
import { cx } from "./ui";

const NOMBRES: Record<ContenidoExcel, string> = { balance: "Balance", simulacion: "Simulación", ndvi: "Índice verde" };
const VERDE = "FF1E4D33";

export const nombreExcel = (campoId: string) => `hectara-${getCampo(campoId).id}-${new Date().toISOString().slice(0, 10)}.xlsx`;

// Arma el .xlsx con el motor de cálculo (no con la IA). ExcelJS se carga recién al descargar.
async function armarExcel(campoId: string, incluir: ContenidoExcel[], variables?: VariablesContrato) {
  const ExcelJS = (await import("exceljs")).default;
  const campo = getCampo(campoId);
  const arr = getArrendatario(campo.arrendatarioId);
  const d = diagnosticar(campo);
  const libro = new ExcelJS.Workbook();
  libro.creator = "Hectara";

  type Hoja = ReturnType<typeof libro.addWorksheet>;
  const titulo = (h: Hoja, texto: string) => {
    const f = h.addRow([texto]);
    f.font = { bold: true, size: 14, color: { argb: VERDE } };
    h.addRow([]);
  };
  const encabezado = (h: Hoja, columnas: string[]) => {
    const f = h.addRow(columnas);
    f.eachCell((c) => {
      c.font = { bold: true, color: { argb: "FFFFFFFF" } };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: VERDE } };
    });
  };

  // Resumen
  const r = libro.addWorksheet("Resumen");
  r.columns = [{ width: 34 }, { width: 42 }];
  titulo(r, `Hectara · ${campo.nombre}`);
  const filasResumen: [string, string | number][] = [
    ["Campo", campo.nombre],
    ["Localidad", campo.localidad],
    ["Superficie (ha)", campo.hectareas],
    ["Arrendatario", arr.nombre],
    ["Campaña", campo.campaniaActual],
    ["Cultivo", campo.campania.cultivo],
    ["Rinde (t/ha)", campo.campania.rindeTnHa],
    ["Puntaje de suelo (0-100)", d.puntaje],
    ["Semáforo", d.semaforo],
    ["A reponer (US$/ha)", Math.round(d.balance.usdHa * 10) / 10],
    ["Pérdida del lote (US$)", Math.round(d.balance.usdTotal)],
    ["Reposición de P y S (%)", Math.round(d.balance.reposicionPct)],
  ];
  for (const f of filasResumen) r.addRow(f).getCell(1).font = { bold: true };
  r.addRow([]);
  r.addRow(["Los US$ y el puntaje salen de fórmulas fijas del motor de Hectara, no de la IA."]).font = { italic: true, color: { argb: "FF8A8F86" } };

  if (incluir.includes("balance")) {
    const h = libro.addWorksheet("Balance");
    h.columns = [{ width: 12 }, { width: 18 }, { width: 18 }, { width: 18 }, { width: 16 }, { width: 20 }, { width: 18 }];
    titulo(h, `Balance de nutrientes · ${campo.nombre} · campaña ${campo.campaniaActual}`);
    encabezado(h, ["Nutriente", "Extraído (kg/ha)", "Repuesto (kg/ha)", "Faltante (kg/ha)", "Precio (US$/kg)", "A reponer (US$/ha)", "Cuenta como deuda"]);
    for (const l of d.balance.lineas) {
      h.addRow([l.nutriente, l.extraidoKgHa, l.repuestoKgHa, l.faltanteKgHa, PRECIO_USD_KG[l.nutriente], l.usdHa, l.cuentaEnDeuda ? "Sí" : "No"]);
    }
    const total = h.addRow(["Total", null, null, null, null, d.balance.usdHa, null]);
    total.font = { bold: true };
    [2, 3, 4, 6].forEach((c) => (h.getColumn(c).numFmt = "0.0"));
    h.getColumn(5).numFmt = "0.00";
  }

  if (incluir.includes("simulacion") && variables) {
    const s = simularContrato(campo.campania, campo.hectareas, campo.factores, variables);
    const h = libro.addWorksheet("Simulación");
    h.columns = [{ width: 38 }, { width: 18 }];
    titulo(h, `Simulación del próximo contrato · ${campo.nombre}`);
    encabezado(h, ["Condición / resultado", "Valor"]);
    const filas: [string, string | number][] = [
      ["Reposición exigida de P y S (%)", variables.reposicionExigidaPct],
      ["Gramínea cada dos campañas", variables.rotacionGraminea ? "Sí" : "No"],
      ["Cobertura de invierno", variables.coberturaInvierno ? "Sí" : "No"],
      ["Penalidad (qq de soja/ha)", variables.penalidadQqHa],
      ["Plazo (campañas)", variables.plazoCampanias],
      ["Sigue perdiendo (US$/ha)", Math.round(s.usdHaPerdidos * 10) / 10],
      ["Recupera por campaña (US$/ha)", Math.round(s.usdHaRecuperados * 10) / 10],
      ["Recupera en todo el contrato (US$)", Math.round(s.usdRecuperadosContrato)],
      ["Puntaje de suelo actual", d.puntaje],
      ["Puntaje proyectado", s.puntajeProyectado],
    ];
    for (const f of filas) h.addRow(f);
  }

  if (incluir.includes("ndvi")) {
    const h = libro.addWorksheet("Índice verde");
    h.columns = [{ width: 12 }, { width: 10 }, { width: 14 }];
    titulo(h, `Índice verde (NDVI) mensual · ${campo.nombre}`);
    encabezado(h, ["Mes", "NDVI", "Cultivo"]);
    for (const p of campo.ndviHistory) h.addRow([p.mes, p.ndvi, p.cultivo]);
    h.getColumn(2).numFmt = "0.00";
  }

  return libro.xlsx.writeBuffer();
}

async function descargarExcel(campoId: string, incluir: ContenidoExcel[], variables?: VariablesContrato) {
  const buf = await armarExcel(campoId, incluir, variables);
  const blob = new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombreExcel(campoId);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Adjunto en el chat: la IA lo deja listo y se descarga solo cuando la dueña lo toca.
export default function ArchivoExcel({ campoId, incluir, variables }: { campoId: string; incluir: ContenidoExcel[]; variables?: VariablesContrato }) {
  const [estado, setEstado] = useState<"listo" | "armando" | "error">("listo");
  return (
    <button
      onClick={async () => {
        setEstado("armando");
        try {
          await descargarExcel(campoId, incluir, variables);
          setEstado("listo");
        } catch {
          setEstado("error");
        }
      }}
      title="Descargar archivo de Excel"
      className="group flex w-full max-w-[420px] items-center gap-3 rounded-2xl border border-line bg-surface p-3 text-left transition-colors hover:border-green/50 hover:bg-green-soft/40"
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#1D6F42] text-white">
        <FileSpreadsheet size={22} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{nombreExcel(campoId)}</span>
        <span className="block text-xs text-faint">
          Excel · hojas: Resumen, {incluir.map((c) => NOMBRES[c]).join(", ")}
        </span>
      </span>
      <span className={cx("flex h-9 w-9 shrink-0 items-center justify-center rounded-full", estado === "error" ? "bg-red-soft text-red" : "bg-subtle text-muted group-hover:bg-green group-hover:text-white")}>
        {estado === "armando" ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" /> : <Download size={16} />}
      </span>
    </button>
  );
}
