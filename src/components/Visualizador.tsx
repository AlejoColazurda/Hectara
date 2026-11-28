import { ChevronRight, FileText, Landmark, Layers, Leaf, Percent, Scale, TrendingDown, UserRound, WavesHorizontal } from "lucide-react";
import { useMemo, useState } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { getArrendatario, getCampo } from "@/data/campos";
import { fmtNum, fmtUsd, simularContrato, type VariablesContrato } from "@/lib/agronomy";
import { UMBRAL_COBERTURA, diagnosticar } from "@/lib/diagnostico";
import { VARIABLES_BASE } from "@/lib/respuestas";
import { TarjetaAlquiler, TarjetaClima, TarjetaMercado } from "./DatosExternos";
import type { RegistroCamara } from "@/data/monitoreo";
import MonitoreoLote from "./MonitoreoLote";
import ResumenCampos from "./ResumenCampos";
import SelectorCampo, { etiquetaSeleccion } from "./SelectorCampo";
import { Badge, Card, SEMAFORO_STYLE, ScoreRing, SemaforoLuces, cx } from "./ui";

interface Props {
  seleccion: string[]; // campos tildados: uno muestra su detalle; varios o ninguno, el tablero general
  onSeleccion: (ids: string[]) => void;
  onIrAlChat: () => void;
  onPreguntar: (texto: string) => void;
  registros: RegistroCamara[];
  onAgregarRegistro: (r: RegistroCamara) => void;
  onBorrarRegistro: (id: string) => void;
  onNuevoCampo: () => void;
  onVerFicha: (campoId: string) => void; // abre la ficha del arrendatario a la derecha
}

export default function Visualizador(props: Props) {
  if (props.seleccion.length === 1) return <VistaCampo {...props} campoId={props.seleccion[0]} />;
  return <VistaGeneral {...props} />;
}

// Tablero de rendimiento de los campos tildados, sin pasar por el chat.
function VistaGeneral({ seleccion, onSeleccion, onIrAlChat, onNuevoCampo, onVerFicha }: Props) {
  return (
    <div className="flex h-full">
      <button onClick={onIrAlChat} className="group hidden w-10 shrink-0 flex-col items-center gap-3 border-r border-line bg-subtle pt-3 text-faint hover:text-muted md:flex" aria-label="Volver al chat">
        <ChevronRight size={16} className="rotate-180" />
        <span className="text-[11px] font-medium tracking-wide [writing-mode:vertical-rl] rotate-180">Chat IA</span>
      </button>
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[1180px] space-y-5 px-6 py-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-faint">Visualizador · rendimiento</p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight">{etiquetaSeleccion(seleccion)}</h1>
            </div>
            <SelectorCampo seleccion={seleccion} onSeleccion={onSeleccion} onNuevo={onNuevoCampo} />
          </div>
          {seleccion.length === 0 ? (
            <Card className="flex flex-col items-center gap-2 px-6 py-14 text-center">
              <Layers size={22} className="text-faint" />
              <p className="font-semibold">No hay campos tildados</p>
              <p className="max-w-sm text-[13px] text-muted">Tildá uno o varios campos en el selector para ver su rendimiento comparado.</p>
            </Card>
          ) : (
            <ResumenCampos ids={seleccion} onCampo={(id) => onSeleccion([id])} onVerFicha={onVerFicha} />
          )}
        </div>
      </div>
    </div>
  );
}

function VistaCampo({ campoId, onSeleccion, onIrAlChat, onPreguntar, registros, onAgregarRegistro, onBorrarRegistro, onNuevoCampo, onVerFicha }: Props & { campoId: string }) {
  const campo = getCampo(campoId);
  const d = useMemo(() => diagnosticar(campo), [campo]);
  const arr = getArrendatario(campo.arrendatarioId);
  const s = SEMAFORO_STYLE[d.semaforo];

  return (
    <div className="flex h-full">
      <button onClick={onIrAlChat} className="group hidden w-10 shrink-0 flex-col items-center gap-3 border-r border-line bg-subtle pt-3 text-faint hover:text-muted md:flex" aria-label="Volver al chat">
        <ChevronRight size={16} className="rotate-180" />
        <span className="text-[11px] font-medium tracking-wide [writing-mode:vertical-rl] rotate-180">Chat IA</span>
      </button>

      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[1180px] space-y-5 px-6 py-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-faint">Visualizador · campaña {campo.campaniaActual}</p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight">
                {campo.nombre} <span className="font-normal text-faint">· {campo.hectareas} ha · {campo.localidad}</span>
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => onVerFicha(campoId)}
                title="Ver la ficha del arrendatario"
                className="inline-flex max-w-[260px] items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-[13.5px] font-medium hover:border-line-strong"
              >
                <UserRound size={14} className="shrink-0 text-brand" />
                <span className="truncate">{arr.nombre}</span>
                <span className={cx("shrink-0 rounded-full px-1.5 text-xs font-semibold", arr.puntaje >= 70 ? "bg-green-soft text-green" : arr.puntaje >= 45 ? "bg-amber-soft text-amber" : "bg-red-soft text-red")}>{arr.puntaje}</span>
              </button>
              <SelectorCampo seleccion={[campoId]} onSeleccion={onSeleccion} onNuevo={onNuevoCampo} />
            </div>
          </div>

          {/* Arriba: indicadores y NDVI a la izquierda; monitoreo del lote (satélite y cámaras) a la derecha */}
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.45fr_1fr]">
            <div className="space-y-4">
              <Card className={cx("flex items-center gap-4 border p-5", s.ring)}>
                <SemaforoLuces estado={d.semaforo} />
                <ScoreRing score={d.puntaje} estado={d.semaforo} size={92} />
                <div>
                  <p className="text-xs text-faint">Salud del suelo</p>
                  <p className={cx("text-lg font-semibold", s.text)}>{s.label}</p>
                  <p className="mt-1 text-xs text-muted">{campo.rotacion}</p>
                </div>
              </Card>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Kpi icon={<Percent size={17} />} tone="red" label="Reposición" value={`${Math.round(d.balance.reposicionPct)}%`} sub="de P y S extraídos" />
              <Kpi icon={<TrendingDown size={17} />} tone="amber" label="Pérdida patrimonial" value={`${fmtUsd(d.balance.usdHa, 1)}`} sub="por hectárea y campaña" />
              <Kpi icon={<Landmark size={17} />} highlight label="Impacto en el lote" value={fmtUsd(d.balance.usdTotal)} sub={`${fmtUsd(d.balance.usdHa, 1)} × ${campo.hectareas} ha`} />
                </div>
              <Card className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">Índice verde (NDVI) · últimos 36 meses</p>
                    <p className="text-xs text-faint">Qué tan cubierto de cultivo vivo estuvo el lote, mes a mes</p>
                  </div>
                  <Badge tone={d.mesesSinCobertura >= 6 ? "amber" : "green"} icon={<Leaf size={12} />}>
                    {12 - d.mesesSinCobertura} de 12 meses con cobertura
                  </Badge>
                </div>
                <div className="mt-4 h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={campo.ndviHistory} margin={{ top: 6, right: 8, left: -18, bottom: 0 }}>
                      <defs>
                        <linearGradient id="ndvi" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#2E7D4A" stopOpacity={0.25} />
                          <stop offset="100%" stopColor="#2E7D4A" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke="#E4E1D6" vertical={false} />
                      <XAxis dataKey="mes" tick={{ fontSize: 11, fill: "#8A8F86" }} interval="preserveStartEnd" minTickGap={14} tickLine={false} axisLine={false} />
                      <YAxis domain={[0, 1]} ticks={[0, 0.25, 0.5, 0.75, 1]} tick={{ fontSize: 11, fill: "#8A8F86" }} tickLine={false} axisLine={false} />
                      <Tooltip
                        formatter={(v) => [fmtNum(Number(v), 2), "NDVI"]}
                        labelFormatter={(l, p) => `${l} · ${p?.[0]?.payload?.cultivo ?? ""}`}
                        contentStyle={{ borderRadius: 12, border: "1px solid #E4E1D6", fontSize: 12 }}
                      />
                      <ReferenceLine y={UMBRAL_COBERTURA} stroke="#2E7D4A" strokeDasharray="4 4" label={{ value: "Umbral de cobertura", position: "insideTopRight", fontSize: 10, fill: "#2E7D4A" }} />
                      <Area type="monotone" dataKey="ndvi" stroke="#2E7D4A" strokeWidth={2.2} fill="url(#ndvi)" dot={false} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
                {campo.riesgoArroyo !== "Bajo" && (
                  <div className="mt-3 flex gap-3 rounded-xl bg-water-soft px-3.5 py-2.5">
                    <WavesHorizontal size={17} className="mt-0.5 shrink-0 text-water" />
                    <p className="text-[13px] text-muted">
                      <span className="font-semibold text-water">Arroyo cercano · riesgo hídrico {campo.riesgoArroyo.toLowerCase()}.</span> Con {d.mesesSinCobertura} meses de suelo pelado por año aumenta la erosión hacia el curso de agua.
                    </p>
                  </div>
                )}
              </Card>
              </div>
            <MonitoreoLote campoId={campoId} key={campoId} registrosUsuario={registros} onAgregar={onAgregarRegistro} onBorrar={onBorrarRegistro} />
          </div>

          {/* Datos reales de hoy: alquiler vs. pérdida, mercado y clima del lote */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <TarjetaAlquiler campoId={campoId} />
            <TarjetaMercado campoId={campoId} />
            <TarjetaClima campoId={campoId} />
          </div>

          {/* Balance de nutrientes */}
            <Card className="grid grid-cols-1 gap-5 p-5 md:grid-cols-[1.3fr_1fr]">
              <div>
              <p className="font-semibold">Extraído vs. repuesto</p>
              <p className="text-xs text-faint">kg/ha por nutriente · {campo.campania.cultivo} {fmtNum(campo.campania.rindeTnHa)} t/ha</p>
              <div className="mt-4 h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={d.balance.lineas.map((l) => ({ n: l.nutriente, Extraído: Math.round(l.extraidoKgHa * 10) / 10, Repuesto: Math.round(l.repuestoKgHa * 10) / 10 }))} margin={{ top: 4, right: 0, left: -24, bottom: 0 }}>
                    <CartesianGrid stroke="#E4E1D6" vertical={false} />
                    <XAxis dataKey="n" tick={{ fontSize: 12, fill: "#5F675F" }} tickLine={false} axisLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: "#8A8F86" }} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #E4E1D6", fontSize: 12 }} formatter={(v) => `${fmtNum(Number(v))} kg/ha`} />
                    <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="Extraído" fill="#18201A" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Repuesto" fill="#2E7D4A" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              </div>
              <div className="self-center overflow-hidden rounded-xl border border-line text-[12.5px]">
                {d.balance.lineas
                  .filter((l) => l.cuentaEnDeuda)
                  .map((l) => (
                    <div key={l.nutriente} className="flex justify-between border-b border-line px-3 py-2 last:border-0">
                      <span className="text-muted">Faltan {fmtNum(l.faltanteKgHa)} kg {l.nutriente}/ha</span>
                      <span className="font-medium">{fmtUsd(l.usdHa, 1)}/ha</span>
                    </div>
                  ))}
                <div className="flex justify-between bg-brand-soft px-3 py-2 font-semibold text-brand">
                  <span>Total a reponer</span>
                  <span>{fmtUsd(d.balance.usdHa, 1)}/ha</span>
                </div>
              </div>
            </Card>

          <Simulador campoId={campoId} arrPuntaje={arr.puntaje} arrNombre={arr.nombre} onPreguntar={onPreguntar} key={campoId} />
        </div>
      </div>
    </div>
  );
}

function Kpi({ icon, label, value, sub, tone, highlight }: { icon: React.ReactNode; label: string; value: string; sub: string; tone?: "red" | "amber"; highlight?: boolean }) {
  return (
    <div className={cx("rounded-2xl p-5", highlight ? "bg-brand text-white" : "border border-line bg-surface")}>
      <div className="flex items-center gap-2.5">
        <span className={cx("flex h-8 w-8 items-center justify-center rounded-lg", highlight ? "bg-brand-hover" : tone === "red" ? "bg-red-soft text-red" : "bg-amber-soft text-amber")}>{icon}</span>
        <span className={cx("text-[13px] font-medium", highlight ? "text-white/85" : "text-muted")}>{label}</span>
      </div>
      <p className="mt-3 text-[28px] font-semibold leading-none tracking-tight">{value}</p>
      <p className={cx("mt-2 text-xs", highlight ? "text-white/70" : "text-faint")}>{sub}</p>
    </div>
  );
}

function Simulador({ campoId, arrPuntaje, arrNombre, onPreguntar }: { campoId: string; arrPuntaje: number; arrNombre: string; onPreguntar: (t: string) => void }) {
  const campo = getCampo(campoId);
  const [v, setV] = useState<VariablesContrato>({ ...VARIABLES_BASE, reposicionExigidaPct: 40, plazoCampanias: 3, penalidadQqHa: 2, puntajeMinimoArrendatario: 50 });
  const sim = simularContrato(campo.campania, campo.hectareas, campo.factores, v);
  const d = diagnosticar(campo);
  const set = <K extends keyof VariablesContrato>(k: K, val: VariablesContrato[K]) => setV((x) => ({ ...x, [k]: val }));
  const cumpleArrendatario = arrPuntaje >= v.puntajeMinimoArrendatario;

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-semibold">Variables del próximo contrato</p>
          <p className="text-xs text-faint">Mové las condiciones y mirá cuánto recuperás antes de firmar</p>
        </div>
        <Badge tone="accent" icon={<Scale size={12} />}>
          Ley 13.246, art. 8: prohíbe agotar el suelo
        </Badge>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-[1.3fr_1fr]">
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Toggle label="Rotación mínima" desc="Una gramínea (maíz o trigo) cada dos campañas" on={v.rotacionGraminea} onChange={(x) => set("rotacionGraminea", x)} />
            <Toggle label="Cobertura de invierno" desc="Cultivo de servicio entre mayo y septiembre" on={v.coberturaInvierno} onChange={(x) => set("coberturaInvierno", x)} />
          </div>
          <Slider label="Reposición exigida de P y S" value={v.reposicionExigidaPct} min={0} max={100} step={5} suffix="%" onChange={(x) => set("reposicionExigidaPct", x)} />
          <Slider label="Penalidad por incumplimiento" value={v.penalidadQqHa} min={0} max={10} step={0.5} suffix=" qq/ha" hint="Quintales de soja a precio pizarra BCR" onChange={(x) => set("penalidadQqHa", x)} />
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Slider label="Plazo del contrato" value={v.plazoCampanias} min={1} max={5} step={1} suffix=" campañas" onChange={(x) => set("plazoCampanias", x)} />
            <Slider label="Puntaje mínimo del arrendatario" value={v.puntajeMinimoArrendatario} min={0} max={100} step={5} suffix=" pts" onChange={(x) => set("puntajeMinimoArrendatario", x)} />
          </div>
        </div>

        <div className="flex flex-col gap-3 rounded-2xl bg-subtle p-5">
          <p className="text-xs font-medium text-faint">Con estas condiciones</p>
          <div>
            <p className="text-[13px] text-muted">Recuperás en el contrato</p>
            <p className="text-4xl font-semibold tracking-tight text-green">{fmtUsd(sim.usdRecuperadosContrato)}</p>
            <p className="text-xs text-faint">
              {fmtUsd(sim.usdHaRecuperados, 1)}/ha × {campo.hectareas} ha × {v.plazoCampanias} campañas
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-surface p-3">
              <p className="text-[11px] text-faint">Sigue perdiendo</p>
              <p className="text-lg font-semibold text-red">{fmtUsd(sim.usdHaPerdidos, 1)}/ha</p>
            </div>
            <div className="rounded-xl bg-surface p-3">
              <p className="text-[11px] text-faint">Puntaje proyectado</p>
              <p className="text-lg font-semibold">
                <span className={SEMAFORO_STYLE[d.semaforo].text}>{d.puntaje}</span> <span className="text-faint">→</span>{" "}
                <span className={SEMAFORO_STYLE[sim.semaforo].text}>{sim.puntajeProyectado}</span>
              </p>
            </div>
          </div>
          <div className={cx("rounded-xl px-3 py-2 text-[12.5px]", cumpleArrendatario ? "bg-green-soft text-green" : "bg-red-soft text-red")}>
            {arrNombre} tiene {arrPuntaje} pts: {cumpleArrendatario ? "cumple el mínimo" : "no llega al mínimo que pediste"}.
          </div>
          <button
            onClick={() =>
              onPreguntar(
                `Armá el anexo para ${campo.nombre} con reposición del ${v.reposicionExigidaPct}%${v.rotacionGraminea ? ", rotación con gramíneas" : ""}${v.coberturaInvierno ? ", cobertura de invierno" : ""} y penalidad de ${v.penalidadQqHa} qq/ha`,
              )
            }
            className="mt-auto inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-hover"
          >
            <FileText size={16} /> Generar anexo con estas condiciones
          </button>
        </div>
      </div>
    </Card>
  );
}

function Toggle({ label, desc, on, onChange }: { label: string; desc: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button onClick={() => onChange(!on)} className={cx("flex items-start gap-3 rounded-xl border p-3 text-left", on ? "border-brand/40 bg-brand-soft" : "border-line bg-surface hover:border-line-strong")}>
      <span className={cx("mt-0.5 flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors", on ? "bg-brand" : "bg-line-strong")}>
        <span className={cx("h-4 w-4 rounded-full bg-white shadow transition-transform", on && "translate-x-4")} />
      </span>
      <span>
        <span className="block text-[13.5px] font-medium">{label}</span>
        <span className="block text-xs text-faint">{desc}</span>
      </span>
    </button>
  );
}

function Slider({ label, value, min, max, step, suffix, hint, onChange }: { label: string; value: number; min: number; max: number; step: number; suffix: string; hint?: string; onChange: (v: number) => void }) {
  return (
    <label className="block">
      <span className="flex items-baseline justify-between">
        <span className="text-[13.5px] font-medium">{label}</span>
        <span className="text-sm font-semibold text-brand">
          {fmtNum(value, step < 1 ? 1 : 0)}
          {suffix}
        </span>
      </span>
      {hint && <span className="block text-xs text-faint">{hint}</span>}
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="mt-2 w-full accent-[#1E4D33]" />
    </label>
  );
}
