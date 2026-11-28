import { FileText, LayoutDashboard, MapPin, Receipt, TrendingDown, TrendingUp, X } from "lucide-react";
import { contratos, getArrendatario, getCampo } from "@/data/campos";
import { fmtUsd } from "@/lib/agronomy";
import { diagnosticar } from "@/lib/diagnostico";
import { Badge, LoteSilueta, cx } from "./ui";

interface Props {
  campoId: string;
  onCerrar: () => void;
  onVerTablero: (campoId: string) => void;
  onPreguntar: (texto: string) => void;
}

export default function FichaArrendatario({ campoId, onCerrar, onVerTablero, onPreguntar }: Props) {
  const campo = getCampo(campoId);
  const a = getArrendatario(campo.arrendatarioId);
  const contrato = contratos.find((c) => c.campoId === campoId)!;
  const d = diagnosticar(campo);
  const tono = a.puntaje >= 70 ? "green" : a.puntaje >= 50 ? "amber" : "red";
  const color = { green: "text-green", amber: "text-amber", red: "text-red" }[tono];

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <button aria-label="Cerrar ficha" onClick={onCerrar} className="absolute inset-0 bg-ink/20 backdrop-blur-[1px]" />
      <aside className="animate-sheet-in relative flex h-full w-full max-w-[440px] flex-col border-l border-line bg-surface shadow-2xl">
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-faint">Ficha del arrendatario</p>
          <button onClick={onCerrar} aria-label="Cerrar" className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-subtle">
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-5">
          <div className="flex items-start gap-4">
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-soft text-base font-semibold text-brand">
              {a.nombre.split(" ").slice(0, 2).map((w) => w[0]).join("")}
            </span>
            <div className="flex-1">
              <h3 className="text-lg font-semibold leading-tight">{a.nombre}</h3>
              <p className="mt-0.5 text-xs text-faint">
                CUIT {a.cuit} · {a.contacto}
              </p>
              <div className="mt-2 flex gap-1.5">
                <Badge tone={tono}>{tono === "red" ? "Riesgo alto" : tono === "amber" ? "Riesgo medio" : "Confiable"}</Badge>
                <Badge>{a.campos} campos alquilados</Badge>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-line p-4">
            <p className="text-xs text-faint">Puntaje del arrendatario</p>
            <div className="mt-1 flex items-end gap-2">
              <span className={cx("text-4xl font-semibold tracking-tight", color)}>{a.puntaje}</span>
              <span className="pb-1 text-sm text-faint">/ 100</span>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-subtle">
              <div className={cx("h-full rounded-full", { green: "bg-green", amber: "bg-amber", red: "bg-red" }[tono])} style={{ width: `${a.puntaje}%` }} />
            </div>
            <p className="mt-2 text-xs text-muted">Sube o baja cada campaña según cómo deja el suelo. Si no respalda la reposición con facturas, baja.</p>
          </div>

          <div>
            <p className="mb-2 text-sm font-semibold">Historial de campañas</p>
            <div className="overflow-hidden rounded-xl border border-line">
              {a.historial.map((h, i) => (
                <div key={h.campania} className={cx("flex items-center gap-3 px-3.5 py-2.5 text-[13px]", i > 0 && "border-t border-line")}>
                  <span className="w-14 text-faint">{h.campania}</span>
                  <span className="flex-1">
                    {h.cultivo} · repuso <span className="font-medium">{h.reposicionPct}%</span>
                  </span>
                  <span className={cx("flex items-center gap-1 font-semibold", h.delta >= 0 ? "text-green" : "text-red")}>
                    {h.delta >= 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
                    {h.delta > 0 ? "+" : ""}
                    {h.delta}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-2 text-sm font-semibold">Alquila tu campo</p>
            <div className="overflow-hidden rounded-xl border border-line">
              <div className="h-24">
                <LoteSilueta campo={campo} className="h-full w-full" />
              </div>
              <div className="space-y-1.5 p-3.5 text-[13px]">
                <div className="flex justify-between">
                  <span className="font-semibold">{campo.nombre}</span>
                  <span className="font-semibold text-red">−{fmtUsd(d.balance.usdTotal)}</span>
                </div>
                <p className="flex items-center gap-1 text-xs text-faint">
                  <MapPin size={12} /> {campo.localidad} · {campo.hectareas} ha
                </p>
                <Row k="Contrato" v={`${contrato.inicio} → ${contrato.vencimiento}`} />
                <Row k="Precio" v={`${contrato.precioQqHa} qq/ha de soja`} />
                <Row k="Estado" v={contrato.estado} />
                <Row k="Anexo de suelo" v={contrato.anexoSuelo ? "Firmado" : "Sin anexo"} />
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 border-t border-line p-4">
          <button onClick={() => onPreguntar(`¿Qué condiciones le pongo a ${a.nombre} para renovar ${campo.nombre}?`)} className="col-span-2 inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-hover">
            <FileText size={16} /> Preparar condiciones de renovación
          </button>
          <button onClick={() => onVerTablero(campoId)} className="inline-flex items-center justify-center gap-2 rounded-xl border border-line-strong px-3 py-2 text-[13px] font-medium hover:bg-subtle">
            <LayoutDashboard size={15} /> Visualizador
          </button>
          <button className="inline-flex items-center justify-center gap-2 rounded-xl border border-line-strong px-3 py-2 text-[13px] font-medium hover:bg-subtle">
            <Receipt size={15} /> Pedir facturas
          </button>
        </div>
      </aside>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between text-xs">
      <span className="text-faint">{k}</span>
      <span className="font-medium">{v}</span>
    </div>
  );
}
