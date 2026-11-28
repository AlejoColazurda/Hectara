import { FileText, TrendingDown, TrendingUp } from "lucide-react";
import { arrendatarios, campos, contratos, getArrendatario, getCampo } from "@/data/campos";
import { fmtUsd } from "@/lib/agronomy";
import { diagnosticar } from "@/lib/diagnostico";
import { Badge, Card, LoteSilueta, SEMAFORO_STYLE, cx } from "./ui";

export function ContratosView({ onVerFicha, onPreguntar }: { onVerFicha: (campoId: string) => void; onPreguntar: (t: string) => void }) {
  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-[1040px] px-6 py-8">
        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-faint">Contratos</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">Tus contratos de arrendamiento</h1>
        <p className="mt-1 text-sm text-muted">Plazos, precio en quintales y si el suelo está protegido con un anexo.</p>

        <div className="mt-6 space-y-3">
          {contratos.map((c) => {
            const campo = getCampo(c.campoId);
            const a = getArrendatario(c.arrendatarioId);
            const d = diagnosticar(campo);
            const s = SEMAFORO_STYLE[d.semaforo];
            return (
              <Card key={c.id} className="flex flex-col gap-4 p-4 md:flex-row md:items-center">
                <div className="h-16 w-24 shrink-0 overflow-hidden rounded-xl">
                  <LoteSilueta campo={campo} className="h-full w-full" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{campo.nombre}</span>
                    <Badge tone={c.estado === "Por renovar" ? "amber" : "green"}>{c.estado}</Badge>
                    <Badge tone={c.anexoSuelo ? "brand" : "red"} icon={<FileText size={12} />}>
                      {c.anexoSuelo ? "Con anexo de suelo" : "Sin anexo de suelo"}
                    </Badge>
                  </div>
                  <button onClick={() => onVerFicha(campo.id)} className="mt-1 text-[13px] text-muted hover:text-brand hover:underline">
                    {a.nombre} · {a.puntaje} pts
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-6 text-[13px]">
                  <Dato k="Vigencia" v={`${c.inicio} → ${c.vencimiento}`} />
                  <Dato k="Precio" v={`${c.precioQqHa} qq/ha`} />
                  <Dato k="Suelo" v={`${d.puntaje} · ${s.label}`} tone={s.text} />
                </div>
                <button
                  onClick={() => onPreguntar(`Armá el anexo para el próximo contrato de ${campo.nombre}`)}
                  className="shrink-0 rounded-xl border border-line-strong px-3 py-2 text-[13px] font-medium hover:bg-subtle"
                >
                  {c.anexoSuelo ? "Ver anexo" : "Crear anexo"}
                </button>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Dato({ k, v, tone }: { k: string; v: string; tone?: string }) {
  return (
    <div>
      <p className="text-[11px] text-faint">{k}</p>
      <p className={cx("font-medium", tone)}>{v}</p>
    </div>
  );
}

export function ScoringView({ onVerFicha }: { onVerFicha: (campoId: string) => void }) {
  const lista = [...arrendatarios].sort((a, b) => b.puntaje - a.puntaje);
  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-[1040px] px-6 py-8">
        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-faint">Scoring</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">Puntaje de tus arrendatarios</h1>
        <p className="mt-1 max-w-[640px] text-sm text-muted">
          Cada campaña suma o resta según cómo dejó el suelo. Si agota el campo o no respalda la reposición con facturas, baja su puntaje y le cuesta más alquilar.
        </p>

        <Card className="mt-6 overflow-hidden">
          <div className="grid grid-cols-[1.6fr_0.8fr_1.6fr_1fr] gap-4 border-b border-line bg-subtle px-5 py-2.5 text-xs font-medium text-faint">
            <span>Arrendatario</span>
            <span>Puntaje</span>
            <span>Últimas campañas</span>
            <span>Campo · pérdida</span>
          </div>
          {lista.map((a) => {
            const campo = campos.find((c) => c.arrendatarioId === a.id)!;
            const d = diagnosticar(campo);
            const tono = a.puntaje >= 70 ? "bg-green" : a.puntaje >= 50 ? "bg-amber" : "bg-red";
            return (
              <button key={a.id} onClick={() => onVerFicha(campo.id)} className="grid w-full grid-cols-[1.6fr_0.8fr_1.6fr_1fr] items-center gap-4 border-b border-line px-5 py-4 text-left last:border-0 hover:bg-subtle">
                <span>
                  <span className="block text-sm font-semibold">{a.nombre}</span>
                  <span className="block text-xs text-faint">CUIT {a.cuit}</span>
                </span>
                <span className="flex items-center gap-2">
                  <span className={cx("h-2.5 w-2.5 rounded-full", tono)} />
                  <span className="text-lg font-semibold">{a.puntaje}</span>
                </span>
                <span className="flex gap-2">
                  {a.historial.map((h) => (
                    <span key={h.campania} className={cx("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium", h.delta >= 0 ? "bg-green-soft text-green" : "bg-red-soft text-red")}>
                      {h.delta >= 0 ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
                      {h.campania.slice(2)} {h.delta > 0 ? "+" : ""}
                      {h.delta}
                    </span>
                  ))}
                </span>
                <span className="text-[13px]">
                  {campo.nombre} · <span className="font-medium text-red">−{fmtUsd(d.balance.usdTotal)}</span>
                </span>
              </button>
            );
          })}
        </Card>
      </div>
    </div>
  );
}
