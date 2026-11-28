import { ChevronDown, Clock, FileText, Gauge, LayoutDashboard, MapPin, MessageSquare, Plus, SlidersHorizontal, TrendingDown, WavesHorizontal } from "lucide-react";
import HectaraThinking from "./HectaraThinking";
import LogoHectara from "./LogoHectara";
import { useEffect, useRef } from "react";
import { campos, contratos, getArrendatario, getCampo, propietaria } from "@/data/campos";
import { hace, type Chat } from "@/lib/almacen";
import { fmtUsd } from "@/lib/agronomy";
import { diagnosticar } from "@/lib/diagnostico";
import type { Mensaje } from "@/lib/respuestas";
import Composer, { type ImagenAdjunta } from "./Composer";
import TarjetaChat from "./TarjetasChat";
import { Badge, LoteSilueta, SEMAFORO_STYLE, SectionLabel, cx } from "./ui";

interface Props {
  mensajes: Mensaje[];
  pensando: boolean;
  seleccion: string[];
  onSeleccion: (ids: string[]) => void;
  onEnviar: (texto: string, imagen?: ImagenAdjunta) => void;
  onVerTablero: (campoId: string) => void;
  onVerFicha: (campoId: string) => void;
  campoVista: string | null;
  chats: Chat[];
  onAbrirChat: (id: string) => void;
  onAbrirCampo: (id: string) => void;
  onCrearCampo: () => void;
  ahora: number | null; // hora actual, se lee al montar (null durante el pre-render)
  nombre?: string; // nombre de pila de quien inició sesión (en demo, el de la dueña de ejemplo)
}

const SUGERENCIAS = [
  { icon: <TrendingDown size={15} />, texto: "¿Cuánto perdió El Ombú esta campaña?" },
  { icon: <SlidersHorizontal size={15} />, texto: "¿Qué pasa si exijo reponer el 80%?" },
  { icon: <Gauge size={15} />, texto: "Ver la ficha de Los Talas" },
  { icon: <FileText size={15} />, texto: "Armá el anexo para el próximo contrato" },
];

export default function ChatView(props: Props) {
  const { mensajes, pensando, seleccion, onSeleccion, onEnviar, onVerTablero, onVerFicha, campoVista, chats, onAbrirChat, onAbrirCampo, onCrearCampo, ahora } = props;
  const finRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    finRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [mensajes.length, pensando]);

  if (mensajes.length === 0 && campoVista) return <InicioCampo {...props} campoId={campoVista} />;

  if (mensajes.length === 0) {
    const recientes = [...chats].sort((a, b) => b.creado - a.creado).slice(0, 3);
    const perdidaTotal = campos.reduce((s, c) => s + diagnosticar(c).balance.usdTotal, 0);
    return (
      <div className="h-full overflow-y-auto">
        <section className="mx-auto flex min-h-[calc(100vh-56px)] max-w-[720px] flex-col items-center justify-center px-6 pb-10 pt-6">
          <div className="relative mb-6">
            <div className="absolute inset-0 -m-4 rounded-full bg-brand/15 blur-xl" />
            <LogoHectara size={56} className="relative rounded-2xl shadow-lg shadow-brand/20" />
          </div>
          <h1 className="text-center text-[26px] font-semibold leading-tight tracking-tight sm:text-[34px]">Hola, {props.nombre ?? propietaria.nombre.split(" ")[0]}. ¿Qué analizamos hoy?</h1>
          <p className="mt-2 max-w-[470px] text-center text-[15px] leading-relaxed text-muted">
            Preguntá por tus campos y obtené <span className="font-medium text-accent">diagnósticos, US$ en juego y cláusulas</span> para tus contratos al instante.
          </p>

          <button
            onClick={() => onEnviar("¿Cómo quedaron mis campos esta campaña?")}
            className="mt-5 inline-flex max-w-full items-center gap-2 rounded-2xl border border-red/20 bg-red-soft px-3.5 py-1.5 text-left text-[13px] text-red hover:border-red/40 sm:rounded-full"
          >
            <TrendingDown size={14} className="shrink-0" />
            <span>
              Esta campaña tus campos perdieron <span className="font-semibold">{fmtUsd(perdidaTotal)}</span> en suelo
            </span>
          </button>

          <Composer onEnviar={onEnviar} seleccion={seleccion} onSeleccion={onSeleccion} onNuevoCampo={onCrearCampo} className="mt-6" autoFocus />

          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {SUGERENCIAS.map((s) => (
              <button
                key={s.texto}
                onClick={() => onEnviar(s.texto)}
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-[13px] text-ink/85 hover:border-brand/40 hover:text-brand"
              >
                <span className="text-muted">{s.icon}</span>
                {s.texto}
              </button>
            ))}
          </div>

          <div className="mt-12 w-full">
            <SectionLabel>Conversaciones recientes</SectionLabel>
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {recientes.map((c) => (
                <button key={c.id} onClick={() => onAbrirChat(c.id)} className="rounded-xl border border-line bg-surface p-3 text-left hover:border-line-strong">
                  <p className="truncate text-[13.5px] font-medium">{c.titulo}</p>
                  <p className="mt-1 flex items-center gap-1 text-xs text-faint">
                    <Clock size={11} /> {c.campoId ? getCampo(c.campoId).nombre + " · " : ""}
                    {(ahora ? hace(c.creado, ahora) : "")}
                  </p>
                </button>
              ))}
            </div>
          </div>

          <a href="#tus-campos" className="mt-10 flex flex-col items-center gap-1 text-xs text-faint hover:text-muted">
            Tus campos
            <ChevronDown size={16} className="animate-bounce" />
          </a>
        </section>

        <TusCampos onVerFicha={onVerFicha} onVerTablero={onVerTablero} onAbrirCampo={onAbrirCampo} onCrearCampo={onCrearCampo} />
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[760px] space-y-6 px-6 py-8">
          {mensajes.map((m) =>
            m.rol === "usuario" ? (
              <div key={m.id} className="flex flex-col items-end gap-1.5 animate-fade-up">
                {m.imagen && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={m.imagen} alt="Planilla adjunta" className="max-h-48 rounded-2xl border border-line object-cover" />
                )}
                <div className="max-w-[80%] rounded-2xl rounded-br-md bg-[#E9E6DC] px-4 py-2.5 text-[15px]">{m.texto}</div>
              </div>
            ) : (
              <div key={m.id} className="flex gap-3 animate-fade-up">
                <LogoHectara size={28} className="mt-0.5 shrink-0" />
                <div className="min-w-0 flex-1 space-y-3">
                  <p className="text-[15px] leading-relaxed text-ink/90">
                    <RichText texto={m.texto} />
                  </p>
                  {m.tarjeta && <TarjetaChat tarjeta={m.tarjeta} onVerTablero={onVerTablero} onVerFicha={onVerFicha} onAbrirCampo={onAbrirCampo} />}
                  {m.sugerencias && (
                    <div className="flex flex-wrap gap-2">
                      {m.sugerencias.map((s) => (
                        <button key={s} onClick={() => onEnviar(s)} className="rounded-full border border-line bg-surface px-3 py-1.5 text-[13px] text-ink/80 hover:border-brand/40 hover:text-brand">
                          {s}
                        </button>
                      ))}
                    </div>
                  )}
                  {m.fuente === "respaldo" && <p className="text-[11px] text-faint">Respuesta en modo respaldo (sin IA)</p>}
                </div>
              </div>
            ),
          )}
          {pensando && (
            <div className="flex items-center gap-3 text-sm text-faint animate-fade-up">
              <HectaraThinking size={40} />
              <span className="animate-pulse">Hectara está pensando…</span>
            </div>
          )}
          <div ref={finRef} />
        </div>
      </div>
      <div className="mx-auto w-full max-w-[760px] px-6 pb-5">
        <Composer onEnviar={onEnviar} seleccion={seleccion} onSeleccion={onSeleccion} onNuevoCampo={props.onCrearCampo} compact />
        <p className="mt-2 text-center text-[11px] text-faint">Los US$ y el puntaje salen de fórmulas fijas, no de la IA. Revisá los anexos antes de firmar.</p>
      </div>
    </div>
  );
}

function RichText({ texto }: { texto: string }) {
  const partes = texto.split(/(\*\*[^*]+\*\*)/g);
  return (
    <>
      {partes.map((p, i) =>
        p.startsWith("**") ? (
          <strong key={i} className="font-semibold text-ink">
            {p.slice(2, -2)}
          </strong>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

function TusCampos({ onVerFicha, onVerTablero, onAbrirCampo, onCrearCampo }: { onVerFicha: (id: string) => void; onVerTablero: (id: string) => void; onAbrirCampo: (id: string) => void; onCrearCampo: () => void }) {
  return (
    <section id="tus-campos" className="border-t border-line bg-surface/60">
      <div className="mx-auto max-w-[1040px] px-6 py-12">
        <div className="flex items-end justify-between gap-4">
          <div>
            <SectionLabel>Tus campos</SectionLabel>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight">{campos.length} lotes alquilados · {campos.reduce((s, c) => s + c.hectareas, 0)} ha</h2>
          </div>
          <p className="text-sm text-faint">Tocá un campo para abrirlo con sus chats e información</p>
        </div>
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
          {campos.map((c) => {
            const d = diagnosticar(c);
            const a = getArrendatario(c.arrendatarioId);
            const s = SEMAFORO_STYLE[d.semaforo];
            return (
              <div key={c.id} className="group overflow-hidden rounded-2xl border border-line bg-surface transition-shadow hover:shadow-[0_6px_24px_rgba(24,32,26,0.08)]">
                <button onClick={() => onAbrirCampo(c.id)} className="block w-full text-left">
                  <div className="relative h-32">
                    <LoteSilueta campo={c} className="h-full w-full" />
                    <span className={cx("absolute right-3 top-3 rounded-full px-2.5 py-1 text-xs font-semibold", s.bg, s.text)}>
                      {d.puntaje}/100 · {s.label}
                    </span>
                  </div>
                  <div className="space-y-2 p-4">
                    <div className="flex items-center justify-between">
                      <p className="font-semibold">{c.nombre}</p>
                      <p className="text-sm font-semibold text-red">−{fmtUsd(d.balance.usdTotal)}</p>
                    </div>
                    <p className="flex items-center gap-1 text-xs text-faint">
                      <MapPin size={12} /> {c.localidad}
                    </p>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <Badge>{c.hectareas} ha</Badge>
                      <Badge tone={c.riesgoArroyo === "Alto" ? "red" : c.riesgoArroyo === "Medio" ? "amber" : "green"} icon={<WavesHorizontal size={12} />}>
                        Arroyo: {c.riesgoArroyo}
                      </Badge>
                    </div>
                    <div className="mt-2 flex items-center gap-2 rounded-xl bg-subtle px-3 py-2">
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-soft text-[11px] font-semibold text-brand">
                        {a.nombre.split(" ").slice(0, 2).map((w) => w[0]).join("")}
                      </span>
                      <span className="flex-1 truncate text-[13px]">{a.nombre}</span>
                      <span className="text-xs text-faint">{a.puntaje} pts</span>
                    </div>
                  </div>
                </button>
                <div className="grid grid-cols-2 divide-x divide-line border-t border-line text-[13px] font-medium">
                  <button onClick={() => onVerFicha(c.id)} className="px-4 py-2.5 text-left text-muted hover:bg-subtle">
                    Ficha del arrendatario
                  </button>
                  <button onClick={() => onVerTablero(c.id)} className="px-4 py-2.5 text-left text-brand hover:bg-brand-soft">
                    Visualizador
                  </button>
                </div>
              </div>
            );
          })}
          <button onClick={onCrearCampo} className="flex min-h-[260px] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line-strong text-muted hover:border-brand/50 hover:text-brand">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-subtle">
              <Plus size={20} />
            </span>
            <span className="text-sm font-medium">Agregar un campo</span>
            <span className="max-w-[200px] text-center text-xs text-faint">Cargá superficie, última campaña y arrendatario</span>
          </button>
        </div>
        <p className="mt-6 text-xs text-faint">Fuente de cobertura: NDVI mensual Sentinel-2 (datos de ejemplo para la demo).</p>
      </div>
    </section>
  );
}

// Inicio de un campo (como un "proyecto"): se pregunta sobre ese lote y abajo se ve
// su información y los chats que lo tienen.
function InicioCampo({ campoId, chats, onEnviar, onSeleccion, onVerFicha, onVerTablero, onAbrirChat, onCrearCampo, ahora }: Props & { campoId: string }) {
  const campo = getCampo(campoId);
  const a = getArrendatario(campo.arrendatarioId);
  const contrato = contratos.find((k) => k.campoId === campoId);
  const d = diagnosticar(campo);
  const s = SEMAFORO_STYLE[d.semaforo];
  const propios = chats.filter((c) => c.campoId === campoId).sort((x, y) => y.creado - x.creado);
  const sugerencias = [
    { icon: <TrendingDown size={15} />, texto: `¿Cuánto perdió ${campo.nombre} esta campaña?` },
    { icon: <SlidersHorizontal size={15} />, texto: `¿Qué pasa si exijo reponer el 80% en ${campo.nombre}?` },
    { icon: <Gauge size={15} />, texto: `Ver la ficha de ${a.nombre}` },
    { icon: <FileText size={15} />, texto: `Armá el anexo para ${campo.nombre}` },
  ];

  return (
    <div className="flex h-full flex-col">
      {/* Arriba, la información del campo a la vista; abajo, el chat fijo como en cualquier conversación */}
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[1040px] space-y-6 px-6 py-6">
          <header className="flex items-center gap-4">
            <div className="h-14 w-20 shrink-0 overflow-hidden rounded-xl border border-line shadow-sm">
              <LoteSilueta campo={campo} className="h-full w-full" />
            </div>
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-faint">
                <MapPin size={12} className="text-brand" /> Campo
              </p>
              <h1 className="truncate text-[24px] font-semibold leading-tight tracking-tight">{campo.nombre}</h1>
              <p className="text-[13.5px] text-muted">
                {campo.hectareas} ha · {campo.localidad} · lo alquila {a.nombre}
              </p>
            </div>
          </header>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.4fr_1fr]">
          <div className="space-y-4">
            <SectionLabel>Información del campo</SectionLabel>
            <div className={cx("flex flex-wrap items-center gap-4 rounded-2xl border bg-surface p-5", s.ring)}>
              <div className="flex items-center gap-3">
                <span className={cx("rounded-full px-3 py-1 text-sm font-semibold", s.bg, s.text)}>
                  {d.puntaje}/100 · {s.label}
                </span>
                <span className="text-xs text-faint">{campo.rotacion}</span>
              </div>
              <div className="grid w-full grid-cols-3 gap-3">
                <Dato k="Repuesto" v={`${Math.round(d.balance.reposicionPct)}%`} tono={d.balance.reposicionPct < 50 ? "text-red" : undefined} />
                <Dato k="A reponer" v={`${fmtUsd(d.balance.usdHa, 1)}/ha`} />
                <Dato k="Pérdida del lote" v={fmtUsd(d.balance.usdTotal)} tono="text-red" />
              </div>
              <div className="flex w-full flex-wrap gap-1.5">
                <Badge>
                  {campo.campania.cultivo} · {campo.campania.rindeTnHa.toLocaleString("es-AR")} t/ha
                </Badge>
                <Badge tone={campo.riesgoArroyo === "Alto" ? "red" : campo.riesgoArroyo === "Medio" ? "amber" : "green"} icon={<WavesHorizontal size={12} />}>
                  Arroyo: {campo.riesgoArroyo}
                </Badge>
                <Badge>{12 - d.mesesSinCobertura} de 12 meses con cobertura</Badge>
              </div>
              <button onClick={() => onVerTablero(campoId)} className="inline-flex items-center gap-1.5 text-[13px] font-medium text-brand hover:underline">
                <LayoutDashboard size={14} /> Ver todo en el visualizador
              </button>
            </div>

            <button onClick={() => onVerFicha(campoId)} className="flex w-full items-center gap-3 rounded-2xl border border-line bg-surface p-4 text-left hover:border-line-strong">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-sm font-semibold text-brand">
                {a.nombre.split(" ").slice(0, 2).map((w) => w[0]).join("")}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{a.nombre}</span>
                <span className="block text-xs text-faint">
                  Arrendatario · {a.puntaje} pts
                  {contrato ? ` · ${contrato.precioQqHa} qq/ha · vence ${contrato.vencimiento}` : ""}
                </span>
              </span>
              <span className="text-xs font-medium text-brand">Ver ficha</span>
            </button>
          </div>

          <div>
            <SectionLabel>Chats de este campo</SectionLabel>
            <div className="mt-3 space-y-2">
              {propios.length === 0 && <p className="rounded-xl border border-dashed border-line-strong p-4 text-sm text-faint">Todavía no hay chats. Lo que preguntes abajo se guarda acá.</p>}
              {propios.map((c) => (
                <button key={c.id} onClick={() => onAbrirChat(c.id)} className="flex w-full items-start gap-2.5 rounded-xl border border-line bg-surface p-3 text-left hover:border-line-strong">
                  <MessageSquare size={15} className="mt-0.5 shrink-0 text-faint" />
                  <span className="min-w-0">
                    <span className="block truncate text-[13.5px] font-medium">{c.titulo}</span>
                    <span className="block text-xs text-faint">
                      {(ahora ? hace(c.creado, ahora) : "")}
                      {c.mensajes.length ? ` · ${c.mensajes.length} mensajes` : ""}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </div>
          </div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-[760px] px-4 pb-4 pt-2">
        {/* En celular, una sola fila que se desliza para no comerse la pantalla */}
        <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:justify-center sm:overflow-visible sm:px-0 sm:pb-0">
          {sugerencias.map((x) => (
            <button
              key={x.texto}
              onClick={() => onEnviar(x.texto)}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-line bg-surface px-3 py-1.5 text-[13px] text-ink/85 hover:border-brand/40 hover:text-brand"
            >
              <span className="text-muted">{x.icon}</span>
              {x.texto}
            </button>
          ))}
        </div>
        {/* Dentro de un campo, el chat es sobre ese campo */}
        <Composer onEnviar={onEnviar} seleccion={[campoId]} onSeleccion={onSeleccion} onNuevoCampo={onCrearCampo} compact autoFocus />
      </div>
    </div>
  );
}

function Dato({ k, v, tono }: { k: string; v: string; tono?: string }) {
  return (
    <div className="rounded-xl bg-subtle px-3 py-2">
      <p className="text-[11px] text-faint">{k}</p>
      <p className={cx("text-[15px] font-semibold tracking-tight", tono)}>{v}</p>
    </div>
  );
}
