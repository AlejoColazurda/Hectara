import { ArrowRight, Download, Landmark, Percent, TrendingDown, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { campos, getArrendatario } from "@/data/campos";
import { fmtNum, fmtUsd } from "@/lib/agronomy";
import { diagnosticar } from "@/lib/diagnostico";
import { Card, SEMAFORO_STYLE, cx } from "./ui";

const COLOR: Record<string, string> = { ROJO: "#B93A2B", AMARILLO: "#B87A0B", VERDE: "#2E7D4A" };

function filas(ids: string[]) {
  return campos
    .filter((c) => ids.includes(c.id))
    .map((c) => {
      const d = diagnosticar(c);
      const a = getArrendatario(c.arrendatarioId);
      return { c, d, a, cobertura: 12 - d.mesesSinCobertura };
    })
    .sort((x, y) => y.d.balance.usdTotal - x.d.balance.usdTotal);
}

// Excel con una fila por campo (ExcelJS se carga recién al tocar el botón).
async function descargarExcelTodos(ids: string[]) {
  const ExcelJS = (await import("exceljs")).default;
  const libro = new ExcelJS.Workbook();
  libro.creator = "Hectara";
  const h = libro.addWorksheet("Todos mis campos");
  const cols = ["Campo", "Localidad", "Hectáreas", "Cultivo", "Rinde (t/ha)", "Puntaje", "Semáforo", "Reposición (%)", "A reponer (US$/ha)", "Pérdida del lote (US$)", "Meses con cobertura (de 12)", "Arrendatario", "Puntaje arrendatario"];
  h.columns = cols.map((c) => ({ width: Math.max(12, c.length + 2) }));
  const enc = h.addRow(cols);
  enc.eachCell((c) => {
    c.font = { bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E4D33" } };
  });
  const lista = filas(ids);
  for (const { c, d, a, cobertura } of lista) {
    h.addRow([c.nombre, c.localidad, c.hectareas, c.campania.cultivo, c.campania.rindeTnHa, d.puntaje, d.semaforo, Math.round(d.balance.reposicionPct), Math.round(d.balance.usdHa * 10) / 10, Math.round(d.balance.usdTotal), cobertura, a.nombre, a.puntaje]);
  }
  const total = lista.reduce((s, f) => s + f.d.balance.usdTotal, 0);
  h.addRow([]);
  h.addRow(["Total", null, lista.reduce((s, f) => s + f.c.hectareas, 0), null, null, null, null, null, null, Math.round(total)]).font = { bold: true };
  const buf = await libro.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  const el = document.createElement("a");
  el.href = url;
  el.download = `hectara-campos-${new Date().toISOString().slice(0, 10)}.xlsx`;
  document.body.appendChild(el);
  el.click();
  el.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Tablero general: rendimiento de todos los campos de un vistazo, sin pasar por el chat.
export default function ResumenCampos({ ids, onCampo, onVerFicha }: { ids: string[]; onCampo: (id: string) => void; onVerFicha: (campoId: string) => void }) {
  const [bajando, setBajando] = useState(false);
  const lista = filas(ids);
  const ha = lista.reduce((s, f) => s + f.c.hectareas, 0);
  const perdida = lista.reduce((s, f) => s + f.d.balance.usdTotal, 0);
  const enRojo = lista.filter((f) => f.d.semaforo === "ROJO").length;
  const reposicion = lista.reduce((s, f) => s + f.d.balance.reposicionPct * f.c.hectareas, 0) / Math.max(1, ha);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi icon={<Landmark size={17} />} destacado label="Pérdida total esta campaña" valor={fmtUsd(perdida)} sub={`${lista.length} campos · ${ha.toLocaleString("es-AR")} ha`} />
        <Kpi icon={<TrendingDown size={17} />} label="Pérdida promedio" valor={`${fmtUsd(perdida / Math.max(1, ha), 1)}/ha`} sub="ponderada por superficie" />
        <Kpi icon={<TriangleAlert size={17} />} label="Campos en rojo" valor={`${enRojo} de ${lista.length}`} sub="puntaje de suelo menor a 45" tono={enRojo ? "text-red" : undefined} />
        <Kpi icon={<Percent size={17} />} label="Reposición promedio" valor={`${Math.round(reposicion)}%`} sub="de P y S extraídos" />
      </div>

      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-semibold">Pérdida de suelo por campo</p>
            <p className="text-xs text-faint">US$ a reponer en cada lote, campaña actual · color = salud del suelo</p>
          </div>
          <button
            onClick={async () => {
              setBajando(true);
              try {
                await descargarExcelTodos(ids);
              } finally {
                setBajando(false);
              }
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-line-strong px-3 py-2 text-[13px] font-medium hover:bg-subtle"
          >
            <Download size={15} /> {bajando ? "Armando…" : "Descargar Excel"}
          </button>
        </div>
        <div className="mt-4" style={{ height: Math.max(140, lista.length * 44) }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={lista.map((f) => ({ nombre: f.c.nombre, usd: Math.round(f.d.balance.usdTotal), sem: f.d.semaforo }))} layout="vertical" margin={{ top: 0, right: 24, left: 8, bottom: 0 }}>
              <CartesianGrid stroke="#E4E1D6" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 11, fill: "#8A8F86" }} tickFormatter={(v) => `US$ ${Number(v).toLocaleString("es-AR")}`} tickLine={false} axisLine={false} />
              <YAxis type="category" dataKey="nombre" width={130} tick={{ fontSize: 12, fill: "#18201A" }} tickLine={false} axisLine={false} />
              <Tooltip formatter={(v) => [fmtUsd(Number(v)), "Pérdida"]} contentStyle={{ borderRadius: 12, border: "1px solid #E4E1D6", fontSize: 12 }} />
              <Bar dataKey="usd" radius={[0, 4, 4, 0]} barSize={20}>
                {lista.map((f) => (
                  <Cell key={f.c.id} fill={COLOR[f.d.semaforo]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card className="overflow-x-auto">
        <table className="w-full min-w-[860px] text-[13px]">
          <thead>
            <tr className="border-b border-line bg-subtle text-left text-xs text-faint">
              {["Campo", "Superficie", "Cultivo", "Suelo", "Reposición", "A reponer", "Pérdida del lote", "Cobertura", "Arrendatario", ""].map((t) => (
                <th key={t} className="px-4 py-2.5 font-medium">
                  {t}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {lista.map(({ c, d, a, cobertura }) => {
              const s = SEMAFORO_STYLE[d.semaforo];
              return (
                <tr key={c.id} className="border-b border-line last:border-0 hover:bg-subtle/60">
                  <td className="px-4 py-3">
                    <p className="font-semibold">{c.nombre}</p>
                    <p className="text-xs text-faint">{c.localidad.split(",")[0]}</p>
                  </td>
                  <td className="px-4 py-3">{c.hectareas.toLocaleString("es-AR")} ha</td>
                  <td className="px-4 py-3">
                    {c.campania.cultivo} · {fmtNum(c.campania.rindeTnHa)} t/ha
                  </td>
                  <td className="px-4 py-3">
                    <span className={cx("rounded-full px-2 py-0.5 text-xs font-semibold", s.bg, s.text)}>
                      {d.puntaje} · {s.label}
                    </span>
                  </td>
                  <td className={cx("px-4 py-3 font-medium", d.balance.reposicionPct < 50 && "text-red")}>{Math.round(d.balance.reposicionPct)}%</td>
                  <td className="px-4 py-3">{fmtUsd(d.balance.usdHa, 1)}/ha</td>
                  <td className="px-4 py-3 font-semibold text-red">{fmtUsd(d.balance.usdTotal)}</td>
                  <td className="px-4 py-3">{cobertura} de 12 meses</td>
                  <td className="px-4 py-3">
                    <button onClick={() => onVerFicha(c.id)} title="Ver la ficha del arrendatario" className="group text-left">
                      <p className="max-w-[170px] truncate font-medium group-hover:text-brand group-hover:underline">{a.nombre}</p>
                      <p className="text-xs text-faint">{a.puntaje} pts · ver ficha</p>
                    </button>
                  </td>
                  <td className="px-4 py-3">
                    <button onClick={() => onCampo(c.id)} className="inline-flex items-center gap-1 text-[13px] font-medium text-brand hover:underline">
                      Ver <ArrowRight size={13} />
                    </button>
                  </td>
                </tr>
              );
            })}
            <tr className="bg-brand-soft font-semibold text-brand">
              <td className="px-4 py-3">Total</td>
              <td className="px-4 py-3">{ha.toLocaleString("es-AR")} ha</td>
              <td colSpan={4} />
              <td className="px-4 py-3">{fmtUsd(perdida)}</td>
              <td colSpan={3} />
            </tr>
          </tbody>
        </table>
      </Card>
    </div>
  );
}

function Kpi({ icon, label, valor, sub, destacado, tono }: { icon: React.ReactNode; label: string; valor: string; sub: string; destacado?: boolean; tono?: string }) {
  return (
    <div className={cx("rounded-2xl p-5", destacado ? "bg-brand text-white" : "border border-line bg-surface")}>
      <div className="flex items-center gap-2.5">
        <span className={cx("flex h-8 w-8 items-center justify-center rounded-lg", destacado ? "bg-brand-hover" : "bg-subtle text-muted")}>{icon}</span>
        <span className={cx("text-[13px] font-medium", destacado ? "text-white/85" : "text-muted")}>{label}</span>
      </div>
      <p className={cx("mt-3 text-[26px] font-semibold leading-none tracking-tight", tono)}>{valor}</p>
      <p className={cx("mt-2 text-xs", destacado ? "text-white/70" : "text-faint")}>{sub}</p>
    </div>
  );
}
