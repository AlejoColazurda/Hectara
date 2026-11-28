import { ArrowRight, Download, FileText, LayoutDashboard, MapPin, WavesHorizontal } from "lucide-react";
import { useState } from "react";
import type { VariablesContrato } from "@/lib/agronomy";
import { armarAnexo } from "@/lib/anexo";
import { descargarAnexoPdf } from "@/lib/anexoPdf";
import { getArrendatario, getCampo } from "@/data/campos";
import { fmtUsd, simularContrato } from "@/lib/agronomy";
import { diagnosticar } from "@/lib/diagnostico";
import type { Tarjeta } from "@/lib/respuestas";
import { TarjetaAlquiler, TarjetaClima, TarjetaMercado } from "./DatosExternos";
import ArchivoExcel from "./ArchivoExcel";
import { RegistroVisto, textoDeteccion } from "./MonitoreoLote";
import { Badge, LoteSilueta, SEMAFORO_STYLE, ScoreRing, cx } from "./ui";

interface Acciones {
  onVerTablero: (campoId: string) => void;
  onVerFicha: (campoId: string) => void;
  onAbrirCampo?: (campoId: string) => void;
}

export default function TarjetaChat({ tarjeta, ...acc }: { tarjeta: Tarjeta } & Acciones) {
  switch (tarjeta.tipo) {
    case "diagnostico":
      return <Diagnostico campoId={tarjeta.campoId} {...acc} />;
    case "simulacion":
      return <Simulacion tarjeta={tarjeta} {...acc} />;
    case "anexo":
      return <Anexo campoId={tarjeta.campoId} variables={tarjeta.variables} />;
    case "clima":
      return <TarjetaClima campoId={tarjeta.campoId} />;
    case "mercado":
      return <TarjetaMercado campoId={tarjeta.campoId} />;
    case "alquiler":
      return <TarjetaAlquiler campoId={tarjeta.campoId} />;
    case "campo":
      return <CampoCreado campoId={tarjeta.campoId} {...acc} />;
    case "excel":
      return <ArchivoExcel campoId={tarjeta.campoId} incluir={tarjeta.incluir} variables={tarjeta.variables} />;
    case "ficha":
      return <FichaMini campoId={tarjeta.campoId} {...acc} />;
    case "foto":
      return <FotoAnalizada tarjeta={tarjeta} />;
  }
}

function Diagnostico({ campoId, onVerTablero }: { campoId: string } & Acciones) {
  const campo = getCampo(campoId);
  const d = diagnosticar(campo);
  const s = SEMAFORO_STYLE[d.semaforo];
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="flex items-center gap-4 p-4">
        <ScoreRing score={d.puntaje} estado={d.semaforo} size={76} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">{campo.nombre}</span>
            <Badge tone={d.semaforo === "ROJO" ? "red" : d.semaforo === "AMARILLO" ? "amber" : "green"}>Suelo {s.label.toLowerCase()}</Badge>
          </div>
          <p className="mt-1 flex items-center gap-1 text-xs text-faint">
            <MapPin size={12} /> {campo.localidad} · {campo.hectareas} ha
          </p>
        </div>
      </div>
      <div className="grid grid-cols-3 divide-x divide-line border-t border-line">
        <Kpi label="Repuesto" value={`${Math.round(d.balance.reposicionPct)}%`} tone={d.balance.reposicionPct < 50 ? "text-red" : "text-ink"} />
        <Kpi label="A reponer" value={`${fmtUsd(d.balance.usdHa, 1)}/ha`} />
        <Kpi label="Pérdida del lote" value={fmtUsd(d.balance.usdTotal)} tone="text-red" />
      </div>
      <button onClick={() => onVerTablero(campoId)} className="flex w-full items-center justify-between border-t border-line bg-subtle px-4 py-2.5 text-[13px] font-medium text-brand hover:bg-brand-soft">
        <span className="flex items-center gap-2">
          <LayoutDashboard size={15} /> Ver en el visualizador
        </span>
        <ArrowRight size={15} />
      </button>
    </div>
  );
}

function Kpi({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="px-4 py-3">
      <p className="text-[11px] text-faint">{label}</p>
      <p className={cx("mt-0.5 text-[17px] font-semibold tracking-tight", tone)}>{value}</p>
    </div>
  );
}

function Simulacion({ tarjeta, onVerTablero }: { tarjeta: Extract<Tarjeta, { tipo: "simulacion" }> } & Acciones) {
  const campo = getCampo(tarjeta.campoId);
  const d = diagnosticar(campo);
  const sim = simularContrato(campo.campania, campo.hectareas, campo.factores, tarjeta.variables);
  const v = tarjeta.variables;
  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <p className="text-xs font-medium text-faint">Simulación · {campo.nombre}</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        <Badge tone="brand">Reponer {v.reposicionExigidaPct}% de P y S</Badge>
        {v.rotacionGraminea && <Badge tone="brand">Gramínea cada 2 campañas</Badge>}
        {v.coberturaInvierno && <Badge tone="brand">Cobertura de invierno</Badge>}
        <Badge tone="neutral">{v.plazoCampanias} campañas</Badge>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-green-soft p-3">
          <p className="text-[11px] text-green">Recuperás en el contrato</p>
          <p className="text-xl font-semibold tracking-tight text-green">{fmtUsd(sim.usdRecuperadosContrato)}</p>
          <p className="text-[11px] text-green/80">{fmtUsd(sim.usdHaRecuperados, 1)}/ha por campaña</p>
        </div>
        <div className="rounded-xl bg-subtle p-3">
          <p className="text-[11px] text-faint">Puntaje del suelo</p>
          <p className="text-xl font-semibold tracking-tight">
            <span className={SEMAFORO_STYLE[d.semaforo].text}>{d.puntaje}</span>
            <span className="mx-1.5 text-faint">→</span>
            <span className={SEMAFORO_STYLE[sim.semaforo].text}>{sim.puntajeProyectado}</span>
          </p>
          <p className="text-[11px] text-faint">proyectado</p>
        </div>
      </div>
      <button onClick={() => onVerTablero(tarjeta.campoId)} className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-brand hover:underline">
        Ajustar variables en el visualizador <ArrowRight size={14} />
      </button>
    </div>
  );
}

function Anexo({ campoId, variables }: { campoId: string; variables?: VariablesContrato }) {
  const anexo = armarAnexo(campoId, variables);
  const campo = anexo.campo;
  const [bajando, setBajando] = useState(false);
  // En la tarjeta va una versión corta: la primera oración de cada cláusula.
  const clausulas = anexo.clausulas.map((c) => [c.titulo, c.texto.split(/(?<=\.)\s(?=[A-ZÁÉÍÓÚ])/)[0]]);
  return (
    <div className="flex gap-4 rounded-2xl border border-line bg-surface p-4">
      <div className="flex h-[132px] w-[100px] shrink-0 flex-col gap-1.5 rounded-md border border-line bg-subtle p-2.5 shadow-sm">
        <div className="h-1.5 w-10 rounded bg-ink/70" />
        {Array.from({ length: 9 }).map((_, i) => (
          <div key={i} className="h-1 rounded bg-line-strong" style={{ width: `${60 + ((i * 17) % 35)}%` }} />
        ))}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <FileText size={16} className="text-brand" />
          <span className="font-semibold">Anexo de custodia de suelo · {campo.nombre}</span>
        </div>
        <ul className="mt-2 space-y-1.5">
          {clausulas.map(([t, x]) => (
            <li key={t} className="text-[13px] leading-snug">
              <span className="font-medium">{t}.</span> <span className="text-muted">{x}</span>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            onClick={async () => {
              setBajando(true);
              try {
                await descargarAnexoPdf(campoId, variables);
              } finally {
                setBajando(false);
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-[13px] font-medium text-white hover:bg-brand-hover disabled:opacity-60"
            disabled={bajando}
          >
            <Download size={14} /> {bajando ? "Armando PDF…" : "Descargar PDF"}
          </button>
          <span className="text-[11px] text-faint">Borrador: revisalo con un abogado antes de firmar.</span>
        </div>
      </div>
    </div>
  );
}

function FichaMini({ campoId, onVerFicha }: { campoId: string } & Acciones) {
  const campo = getCampo(campoId);
  const a = getArrendatario(campo.arrendatarioId);
  return (
    <button onClick={() => onVerFicha(campoId)} className="flex w-full items-center gap-3 rounded-2xl border border-line bg-surface p-3 text-left hover:border-line-strong">
      <div className="h-12 w-16 overflow-hidden rounded-lg">
        <LoteSilueta campo={campo} className="h-full w-full" />
      </div>
      <div className="flex-1">
        <p className="text-sm font-semibold">{a.nombre}</p>
        <p className="flex items-center gap-1 text-xs text-faint">
          <WavesHorizontal size={12} /> Alquila {campo.nombre} · puntaje {a.puntaje}/100
        </p>
      </div>
      <ArrowRight size={16} className="text-faint" />
    </button>
  );
}

// El campo que acaba de dar de alta la IA: resumen del diagnóstico y acceso directo.
function CampoCreado({ campoId, onAbrirCampo, onVerTablero }: { campoId: string } & Acciones) {
  const campo = getCampo(campoId);
  const d = diagnosticar(campo);
  const s = SEMAFORO_STYLE[d.semaforo];
  return (
    <div className="overflow-hidden rounded-2xl border border-green/40 bg-surface">
      <div className="flex items-center gap-3 bg-green-soft/60 px-4 py-2.5 text-[13px] font-medium text-green">
        <MapPin size={15} /> Campo creado y guardado en tu cuenta
      </div>
      <div className="flex items-center gap-4 p-4">
        <div className="h-14 w-20 shrink-0 overflow-hidden rounded-lg border border-line">
          <LoteSilueta campo={campo} className="h-full w-full" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{campo.nombre}</p>
          <p className="text-xs text-faint">
            {campo.localidad} · {campo.hectareas} ha · {campo.campania.cultivo}
          </p>
        </div>
        <ScoreRing score={d.puntaje} estado={d.semaforo} size={58} />
      </div>
      <div className="grid grid-cols-3 divide-x divide-line border-t border-line">
        <Kpi label="Salud del suelo" value={s.label} tone={s.text} />
        <Kpi label="A reponer" value={`${fmtUsd(d.balance.usdHa, 1)}/ha`} />
        <Kpi label="Pérdida del lote" value={fmtUsd(d.balance.usdTotal)} tone="text-red" />
      </div>
      <div className="grid grid-cols-2 divide-x divide-line border-t border-line text-[13px] font-medium">
        <button onClick={() => onAbrirCampo?.(campoId)} className="px-4 py-2.5 text-left text-brand hover:bg-brand-soft">
          Abrir el campo
        </button>
        <button onClick={() => onVerTablero(campoId)} className="flex items-center gap-1.5 px-4 py-2.5 text-left text-muted hover:bg-subtle">
          <LayoutDashboard size={14} /> Ver en el visualizador
        </button>
      </div>
    </div>
  );
}

// Foto del lote mandada al chat: la misma lectura que el monitoreo (cobertura, zonas marcadas).
function FotoAnalizada({ tarjeta }: { tarjeta: Extract<Tarjeta, { tipo: "foto" }> }) {
  const a = tarjeta.analisis;
  return (
    <div className="max-w-[560px] overflow-hidden rounded-2xl border border-line bg-surface">
      <RegistroVisto
        registro={{ id: `chat-${a.titulo}`, campoId: tarjeta.campoId, mes: "", tipo: "foto", src: tarjeta.imagen, camara: "Foto del chat", titulo: a.titulo, deteccion: textoDeteccion(a), resumen: a.resumen, zonas: a.zonas }}
      />
    </div>
  );
}
