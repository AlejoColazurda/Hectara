import { ArrowUp, ChevronDown, Clock, FileText, Gauge, MapPin, Mic, Plus, ShieldCheck, SlidersHorizontal, Sprout, TrendingDown, WavesHorizontal } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { campos, conversaciones, getArrendatario, propietaria } from "@/data/campos";
import { fmtUsd } from "@/lib/agronomy";
import { diagnosticar } from "@/lib/diagnostico";
import type { Mensaje } from "@/lib/respuestas";
import TarjetaChat from "./TarjetasChat";
import { Badge, LoteSilueta, SEMAFORO_STYLE, SectionLabel, cx } from "./ui";

interface Props {
  mensajes: Mensaje[];
  pensando: boolean;
  onEnviar: (texto: string) => void;
  onVerTablero: (campoId: string) => void;
  onVerFicha: (campoId: string) => void;
}

const SUGERENCIAS = [
  { icon: <TrendingDown size={15} />, texto: "¿Cuánto perdió El Ombú esta campaña?" },
  { icon: <SlidersHorizontal size={15} />, texto: "¿Qué pasa si exijo reponer el 80%?" },
  { icon: <Gauge size={15} />, texto: "Ver la ficha de Los Talas" },
  { icon: <FileText size={15} />, texto: "Armá el anexo para el próximo contrato" },
];

export default function ChatView({ mensajes, pensando, onEnviar, onVerTablero, onVerFicha }: Props) {
  const finRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    finRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [mensajes.length, pensando]);

  if (mensajes.length === 0) {
    const perdidaTotal = campos.reduce((s, c) => s + diagnosticar(c).balance.usdTotal, 0);
    return (
      <div className="h-full overflow-y-auto">
        <section className="mx-auto flex min-h-[calc(100vh-56px)] max-w-[720px] flex-col items-center justify-center px-6 pb-10 pt-6">
          <div className="relative mb-6">
            <div className="absolute inset-0 -m-4 rounded-full bg-brand/15 blur-xl" />
            <span className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-brand text-white shadow-lg shadow-brand/20">
              <ShieldCheck size={28} />
            </span>
          </div>
          <h1 className="text-center text-[34px] font-semibold tracking-tight">Hola, {propietaria.nombre.split(" ")[0]}. ¿Qué analizamos hoy?</h1>
          <p className="mt-2 max-w-[470px] text-center text-[15px] leading-relaxed text-muted">
            Preguntá por tus campos y obtené <span className="font-medium text-accent">diagnósticos, US$ en juego y cláusulas</span> para tus contratos al instante.
          </p>

          <button
            onClick={() => onEnviar("¿Cómo quedaron mis campos esta campaña?")}
            className="mt-5 inline-flex items-center gap-2 rounded-full border border-red/20 bg-red-soft px-3.5 py-1.5 text-[13px] text-red hover:border-red/40"
          >
            <TrendingDown size={14} />
            Esta campaña tus campos perdieron <span className="font-semibold">{fmtUsd(perdidaTotal)}</span> en suelo
          </button>

          <Composer onEnviar={onEnviar} className="mt-6" autoFocus />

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
              {conversaciones.slice(0, 3).map((c) => (
                <button key={c.id} onClick={() => onEnviar(c.titulo)} className="rounded-xl border border-line bg-surface p-3 text-left hover:border-line-strong">
                  <p className="truncate text-[13.5px] font-medium">{c.titulo}</p>
                  <p className="mt-1 flex items-center gap-1 text-xs text-faint">
                    <Clock size={11} /> {c.hace}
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

        <TusCampos onVerFicha={onVerFicha} onVerTablero={onVerTablero} />
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[760px] space-y-6 px-6 py-8">
          {mensajes.map((m) =>
            m.rol === "usuario" ? (
              <div key={m.id} className="flex justify-end animate-fade-up">
                <div className="max-w-[80%] rounded-2xl rounded-br-md bg-[#E9E6DC] px-4 py-2.5 text-[15px]">{m.texto}</div>
              </div>
            ) : (
              <div key={m.id} className="flex gap-3 animate-fade-up">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand text-white">
                  <ShieldCheck size={15} />
                </span>
                <div className="min-w-0 flex-1 space-y-3">
                  <p className="text-[15px] leading-relaxed text-ink/90">
                    <RichText texto={m.texto} />
                  </p>
                  {m.tarjeta && <TarjetaChat tarjeta={m.tarjeta} onVerTablero={onVerTablero} onVerFicha={onVerFicha} />}
                  {m.sugerencias && (
                    <div className="flex flex-wrap gap-2">
                      {m.sugerencias.map((s) => (
                        <button key={s} onClick={() => onEnviar(s)} className="rounded-full border border-line bg-surface px-3 py-1.5 text-[13px] text-ink/80 hover:border-brand/40 hover:text-brand">
                          {s}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ),
          )}
          {pensando && (
            <div className="flex items-center gap-3 text-sm text-faint">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand/80 text-white">
                <ShieldCheck size={15} className="animate-pulse" />
              </span>
              Analizando satélite y balance de nutrientes…
            </div>
          )}
          <div ref={finRef} />
        </div>
      </div>
      <div className="mx-auto w-full max-w-[760px] px-6 pb-5">
        <Composer onEnviar={onEnviar} compact />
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

function Composer({ onEnviar, className, compact, autoFocus }: { onEnviar: (t: string) => void; className?: string; compact?: boolean; autoFocus?: boolean }) {
  const [texto, setTexto] = useState("");
  const enviar = () => {
    const t = texto.trim();
    if (!t) return;
    onEnviar(t);
    setTexto("");
  };
  return (
    <div className={cx("w-full rounded-[22px] border border-line bg-surface shadow-[0_2px_12px_rgba(24,32,26,0.06)] focus-within:border-line-strong", className)}>
      <textarea
        value={texto}
        autoFocus={autoFocus}
        onChange={(e) => setTexto(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            enviar();
          }
        }}
        rows={compact ? 1 : 2}
        placeholder="Preguntá algo sobre tus campos…"
        className="block w-full resize-none bg-transparent px-4 pt-3.5 text-[15px] outline-none placeholder:text-faint"
      />
      <div className="flex items-center gap-2 px-3 pb-3 pt-1">
        <button aria-label="Adjuntar planilla o foto" className="flex h-8 w-8 items-center justify-center rounded-full border border-line text-muted hover:bg-subtle">
          <Plus size={16} />
        </button>
        <div className="flex-1" />
        <button className="hidden items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-[13px] text-muted hover:bg-subtle sm:inline-flex">
          <SlidersHorizontal size={14} /> Herramientas
        </button>
        <button className="hidden items-center gap-1 rounded-full px-2 py-1.5 text-[13px] text-muted hover:bg-subtle sm:inline-flex">
          <Sprout size={14} className="text-brand" /> Agro · Auto <ChevronDown size={13} />
        </button>
        <button aria-label="Dictar" className="flex h-8 w-8 items-center justify-center rounded-full text-muted hover:bg-subtle">
          <Mic size={16} />
        </button>
        <button
          aria-label="Enviar"
          onClick={enviar}
          disabled={!texto.trim()}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-brand text-white transition-opacity hover:bg-brand-hover disabled:opacity-40"
        >
          <ArrowUp size={16} />
        </button>
      </div>
    </div>
  );
}

function TusCampos({ onVerFicha, onVerTablero }: { onVerFicha: (id: string) => void; onVerTablero: (id: string) => void }) {
  return (
    <section id="tus-campos" className="border-t border-line bg-surface/60">
      <div className="mx-auto max-w-[1040px] px-6 py-12">
        <div className="flex items-end justify-between gap-4">
          <div>
            <SectionLabel>Tus campos</SectionLabel>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight">{campos.length} lotes alquilados · {campos.reduce((s, c) => s + c.hectareas, 0)} ha</h2>
          </div>
          <p className="text-sm text-faint">Tocá un campo para ver quién lo alquila</p>
        </div>
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
          {campos.map((c) => {
            const d = diagnosticar(c);
            const a = getArrendatario(c.arrendatarioId);
            const s = SEMAFORO_STYLE[d.semaforo];
            return (
              <div key={c.id} className="group overflow-hidden rounded-2xl border border-line bg-surface transition-shadow hover:shadow-[0_6px_24px_rgba(24,32,26,0.08)]">
                <button onClick={() => onVerFicha(c.id)} className="block w-full text-left">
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
                <button onClick={() => onVerTablero(c.id)} className="w-full border-t border-line px-4 py-2.5 text-left text-[13px] font-medium text-brand hover:bg-brand-soft">
                  Ver en el visualizador
                </button>
              </div>
            );
          })}
        </div>
        <p className="mt-6 text-xs text-faint">Fuente de cobertura: NDVI mensual Sentinel-2 (datos de ejemplo para la demo).</p>
      </div>
    </section>
  );
}
