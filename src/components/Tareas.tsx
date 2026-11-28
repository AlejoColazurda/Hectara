import { Bell, CalendarClock, Clock, MapPin, Pause, Play, Plus, RefreshCw, Trash } from "lucide-react";
import { useState } from "react";
import { campos, getCampo } from "@/data/campos";
import { FRECUENCIAS, hace, type Frecuencia, type Tarea } from "@/lib/almacen";
import TarjetaChat from "./TarjetasChat";
import { Badge, Card, cx } from "./ui";

interface Props {
  tareas: Tarea[];
  ejecutando: string | null;
  ahora: number | null;
  onCrear: (t: { descripcion: string; frecuencia: Frecuencia; campoId?: string }) => void;
  onEjecutar: (id: string) => void;
  onAlternar: (id: string) => void;
  onBorrar: (id: string) => void;
  onVerTablero: (campoId: string) => void;
  onVerFicha: (campoId: string) => void;
}

const IDEAS = [
  "Avisame si la soja en Rosario sube más de 5% en la semana.",
  "Cada lunes, decime cuánto vale en dólares el alquiler de todos mis campos.",
  "Si se pronostican más de 40 mm en San Ramón, recordame revisar la cobertura del suelo.",
];

export default function Tareas({ tareas, ejecutando, ahora, onCrear, onEjecutar, onAlternar, onBorrar, onVerTablero, onVerFicha }: Props) {
  const [descripcion, setDescripcion] = useState("");
  const [frecuencia, setFrecuencia] = useState<Frecuencia>("dia");
  const [campoId, setCampoId] = useState<string>("");

  const crear = () => {
    if (descripcion.trim().length < 8) return;
    onCrear({ descripcion: descripcion.trim(), frecuencia, campoId: campoId || undefined });
    setDescripcion("");
  };

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-[960px] px-6 py-8">
        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-faint">Tareas</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">Tareas programadas</h1>
        <p className="mt-1 max-w-[680px] text-sm text-muted">
          Describí en palabras qué querés que Hectara vigile. La IA la ejecuta cada tanto con datos reales: clima del lote (Open-Meteo), pizarra de Rosario (BCR), dólar oficial (BCRA) y el diagnóstico de tus campos.
        </p>

        <Card className="mt-6 p-5">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <CalendarClock size={16} className="text-brand" /> Nueva tarea
          </p>
          <textarea
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
            rows={3}
            placeholder="Ej.: Todos los días revisá el pronóstico de El Ombú y avisame si va a llover fuerte."
            className="mt-3 w-full resize-none rounded-xl border border-line-strong bg-surface px-3.5 py-2.5 text-[14px] outline-none focus:border-brand"
          />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {IDEAS.map((i) => (
              <button key={i} onClick={() => setDescripcion(i)} className="rounded-full border border-line bg-subtle px-2.5 py-1 text-xs text-muted hover:border-brand/40 hover:text-brand">
                {i}
              </button>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-[13px] text-muted">
              Frecuencia
              <select value={frecuencia} onChange={(e) => setFrecuencia(e.target.value as Frecuencia)} className="rounded-lg border border-line-strong bg-surface px-2.5 py-1.5 text-[13px] text-ink outline-none">
                {(Object.keys(FRECUENCIAS) as Frecuencia[]).map((f) => (
                  <option key={f} value={f}>
                    {FRECUENCIAS[f].label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2 text-[13px] text-muted">
              Campo
              <select value={campoId} onChange={(e) => setCampoId(e.target.value)} className="rounded-lg border border-line-strong bg-surface px-2.5 py-1.5 text-[13px] text-ink outline-none">
                <option value="">Todos mis campos</option>
                {campos.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </select>
            </label>
            <button
              onClick={crear}
              disabled={descripcion.trim().length < 8}
              className="ml-auto inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-hover disabled:opacity-40"
            >
              <Plus size={16} /> Crear y ejecutar
            </button>
          </div>
        </Card>

        <div className="mt-6 space-y-4">
          {tareas.length === 0 && <p className="text-sm text-faint">Todavía no hay tareas.</p>}
          {tareas.map((t) => {
            const ultima = t.ejecuciones[0];
            const corriendo = ejecutando === t.id;
            return (
              <Card key={t.id} className="p-5">
                <div className="flex flex-wrap items-start gap-3">
                  <span className={cx("mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", t.activa ? "bg-brand-soft text-brand" : "bg-subtle text-faint")}>
                    <Bell size={17} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[14.5px] font-medium leading-snug">{t.descripcion}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <Badge tone={t.activa ? "brand" : "neutral"} icon={<RefreshCw size={11} />}>
                        {FRECUENCIAS[t.frecuencia].label}
                      </Badge>
                      <Badge icon={<MapPin size={11} />}>{t.campoId ? getCampo(t.campoId).nombre : "Todos los campos"}</Badge>
                      {!t.activa && <Badge>Pausada</Badge>}
                      {t.activa && t.proxima && ahora && (
                        <Badge icon={<Clock size={11} />}>Próxima: {t.proxima <= ahora ? "ahora" : new Date(t.proxima).toLocaleString("es-AR", { weekday: "short", hour: "2-digit", minute: "2-digit" })}</Badge>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => onEjecutar(t.id)}
                      disabled={!!ejecutando}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong px-3 py-1.5 text-[13px] font-medium hover:bg-subtle disabled:opacity-50"
                    >
                      <Play size={13} /> {corriendo ? "Ejecutando…" : "Ejecutar ahora"}
                    </button>
                    <IconBtn label={t.activa ? "Pausar" : "Reanudar"} onClick={() => onAlternar(t.id)}>
                      {t.activa ? <Pause size={15} /> : <Play size={15} />}
                    </IconBtn>
                    <IconBtn label="Borrar" onClick={() => onBorrar(t.id)}>
                      <Trash size={15} />
                    </IconBtn>
                  </div>
                </div>

                {corriendo && <p className="mt-4 animate-pulse text-sm text-faint">Consultando clima, mercado y tus campos…</p>}
                {ultima && !corriendo && (
                  <div className="mt-4 space-y-3 rounded-xl bg-subtle p-4">
                    <p className="text-xs text-faint">
                      Último resultado · {ahora ? hace(ultima.fecha, ahora) : ""}
                      {ultima.fuente === "respaldo" ? " · sin IA (respaldo)" : ""}
                    </p>
                    <p className="text-[14px] leading-relaxed">
                      {ultima.texto.split(/(\*\*[^*]+\*\*)/g).map((p, i) => (p.startsWith("**") ? <strong key={i}>{p.slice(2, -2)}</strong> : <span key={i}>{p}</span>))}
                    </p>
                    {ultima.tarjeta && <TarjetaChat tarjeta={ultima.tarjeta} onVerTablero={onVerTablero} onVerFicha={onVerFicha} />}
                    {t.ejecuciones.length > 1 && <p className="text-[11px] text-faint">{t.ejecuciones.length} ejecuciones guardadas</p>}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
        <p className="mt-6 text-xs text-faint">
          En esta versión las tareas se ejecutan mientras Hectara está abierta. El próximo paso es correrlas en el servidor para recibir los avisos por WhatsApp o mail.
        </p>
      </div>
    </div>
  );
}

function IconBtn({ children, label, onClick }: { children: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button aria-label={label} title={label} onClick={onClick} className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-subtle">
      {children}
    </button>
  );
}
