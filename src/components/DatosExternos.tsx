import { CloudRain, DollarSign, Landmark, TrendingDown, TrendingUp, WavesHorizontal } from "lucide-react";
import { useEffect, useState } from "react";
import { contratos, getCampo } from "@/data/campos";
import { fmtNum, fmtUsd } from "@/lib/agronomy";
import { diagnosticar } from "@/lib/diagnostico";
import type { Clima, Mercado } from "@/lib/fuentes";
import { cx } from "./ui";

interface Datos {
  clima: Clima | null;
  mercado: Mercado;
}

// Caché en el navegador: varias tarjetas del mismo campo comparten un solo pedido.
const pedidos = new Map<string, Promise<Datos | null>>();

export function useDatos(campoId: string) {
  const campo = getCampo(campoId);
  const clave = `${campo.coordenadas.lat},${campo.coordenadas.lng}`;
  const [datos, setDatos] = useState<{ clave: string; d: Datos | null } | null>(null);
  useEffect(() => {
    let vivo = true;
    if (!pedidos.has(clave)) {
      pedidos.set(
        clave,
        fetch(`/api/datos?lat=${campo.coordenadas.lat}&lng=${campo.coordenadas.lng}`)
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
      );
    }
    pedidos.get(clave)!.then((d) => vivo && setDatos({ clave, d }));
    return () => {
      vivo = false;
    };
  }, [clave, campo.coordenadas.lat, campo.coordenadas.lng]);
  const actual = datos?.clave === clave ? datos : null;
  return { cargando: !actual, datos: actual?.d ?? null };
}

const pesos = (n: number) => "$ " + Math.round(n).toLocaleString("es-AR");
const dia = (iso: string) => new Date(iso + "T12:00:00").toLocaleDateString("es-AR", { weekday: "short", day: "numeric" });

function Esqueleto({ alto = 120 }: { alto?: number }) {
  return <div className="animate-pulse rounded-2xl border border-line bg-subtle" style={{ height: alto }} />;
}

function Fuente({ children }: { children: React.ReactNode }) {
  return <p className="mt-3 text-[11px] text-faint">Fuente: {children}</p>;
}

export function TarjetaClima({ campoId }: { campoId: string }) {
  const campo = getCampo(campoId);
  const { cargando, datos } = useDatos(campoId);
  if (cargando) return <Esqueleto />;
  const c = datos?.clima;
  if (!c) return <p className="rounded-2xl border border-line bg-surface p-4 text-sm text-faint">No se pudo consultar el clima ahora.</p>;
  const max = Math.max(10, ...c.pronostico.map((d) => d.lluviaMm));
  const alerta = campo.riesgoArroyo !== "Bajo" && c.pronostico.some((d) => d.lluviaMm >= 30);
  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-sm font-semibold">
          <CloudRain size={16} className="text-water" /> Clima en {campo.nombre}
        </p>
        <span className="text-xs text-faint">próximos 7 días</span>
      </div>
      <div className="mt-3 grid grid-cols-7 gap-1.5">
        {c.pronostico.map((d) => (
          <div key={d.fecha} className="flex flex-col items-center gap-1 text-center">
            <div className="flex h-14 w-full items-end justify-center rounded-md bg-subtle">
              <div className="w-3/5 rounded-t bg-water/70" style={{ height: `${Math.max(3, (d.lluviaMm / max) * 100)}%` }} />
            </div>
            <span className="text-[11px] font-medium">{fmtNum(d.lluviaMm, 0)} mm</span>
            <span className="text-[10px] capitalize text-faint">{dia(d.fecha)}</span>
            <span className="text-[10px] text-faint">
              {Math.round(d.minC)}°/{Math.round(d.maxC)}°
            </span>
          </div>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        <Mini k="Lluvia 7 días" v={`${c.lluviaProx7DiasMm} mm`} />
        <Mini k="Lluvia 12 meses" v={`${c.lluvia12MesesMm} mm`} />
        <Mini k="Días > 50 mm" v={String(c.diasLluviaFuerte12Meses)} />
      </div>
      {alerta && (
        <p className="mt-3 flex items-start gap-2 rounded-xl bg-water-soft px-3 py-2 text-[12.5px] text-water">
          <WavesHorizontal size={15} className="mt-0.5 shrink-0" /> Se esperan lluvias fuertes con arroyo cerca: suelo sin cobertura = más erosión.
        </p>
      )}
      <Fuente>Open-Meteo (pronóstico e histórico por coordenadas del lote)</Fuente>
    </div>
  );
}

export function TarjetaMercado({ campoId }: { campoId: string }) {
  const { cargando, datos } = useDatos(campoId);
  if (cargando) return <Esqueleto />;
  const m = datos?.mercado;
  if (!m?.pizarra && !m?.dolar) return <p className="rounded-2xl border border-line bg-surface p-4 text-sm text-faint">No se pudieron consultar los precios ahora.</p>;
  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <p className="flex items-center gap-1.5 text-sm font-semibold">
        <Landmark size={16} className="text-accent" /> Mercado hoy
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {(["Soja", "Maíz", "Trigo"] as const).map((g) =>
          m.pizarra?.pesosPorTn[g] ? (
            <div key={g} className="rounded-xl bg-subtle px-3 py-2">
              <p className="text-[11px] text-faint">{g} · pizarra</p>
              <p className="text-[15px] font-semibold">{pesos(m.pizarra.pesosPorTn[g]!)}/t</p>
              <Variacion v={m.pizarra.variacionSemanalPct[g]} />
            </div>
          ) : null,
        )}
        {m.dolar && (
          <div className="rounded-xl bg-subtle px-3 py-2">
            <p className="text-[11px] text-faint">Dólar oficial</p>
            <p className="text-[15px] font-semibold">{pesos(m.dolar.pesosPorUsd)}</p>
            <p className="text-[11px] text-faint">{m.dolar.fecha.split("-").reverse().join("/")}</p>
          </div>
        )}
      </div>
      {m.usdPorQqSoja && (
        <p className="mt-3 flex items-center gap-1.5 text-[13px]">
          <DollarSign size={14} className="text-brand" /> 1 quintal de soja = <span className="font-semibold">{fmtUsd(m.usdPorQqSoja, 1)}</span>
        </p>
      )}
      <Fuente>
        Bolsa de Comercio de Rosario{m.pizarra?.fecha ? ` (${m.pizarra.fecha})` : ""} · BCRA
      </Fuente>
    </div>
  );
}

export function TarjetaAlquiler({ campoId }: { campoId: string }) {
  const campo = getCampo(campoId);
  const contrato = contratos.find((c) => c.campoId === campoId);
  const { cargando, datos } = useDatos(campoId);
  if (cargando) return <Esqueleto alto={140} />;
  const qq = datos?.mercado.usdPorQqSoja;
  if (!qq || !contrato) return <p className="rounded-2xl border border-line bg-surface p-4 text-sm text-faint">No hay precio de soja o contrato para comparar.</p>;
  const d = diagnosticar(campo);
  const alquilerHa = contrato.precioQqHa * qq;
  const pct = Math.round((d.balance.usdHa / alquilerHa) * 100);
  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <p className="text-sm font-semibold">Pérdida de suelo vs. alquiler · {campo.nombre}</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Mini k={`Cobrás (${contrato.precioQqHa} qq/ha)`} v={`${fmtUsd(alquilerHa)}/ha`} />
        <Mini k="Perdés en suelo" v={`${fmtUsd(d.balance.usdHa)}/ha`} tono="text-red" />
      </div>
      <div className="mt-3">
        <div className="flex justify-between text-xs">
          <span className="text-muted">La pérdida se come</span>
          <span className={cx("font-semibold", pct >= 30 ? "text-red" : pct >= 10 ? "text-amber" : "text-green")}>{pct}% del alquiler</span>
        </div>
        <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-subtle">
          <div className={cx("h-full rounded-full", pct >= 30 ? "bg-red" : pct >= 10 ? "bg-amber" : "bg-green")} style={{ width: `${Math.min(100, pct)}%` }} />
        </div>
      </div>
      <Fuente>pizarra soja BCR + dólar BCRA de hoy ({fmtUsd(qq, 1)} por quintal)</Fuente>
    </div>
  );
}

function Mini({ k, v, tono }: { k: string; v: string; tono?: string }) {
  return (
    <div className="rounded-xl bg-subtle px-3 py-2">
      <p className="text-[11px] text-faint">{k}</p>
      <p className={cx("text-[15px] font-semibold", tono)}>{v}</p>
    </div>
  );
}

function Variacion({ v }: { v?: number }) {
  if (v === undefined) return null;
  const sube = v >= 0;
  return (
    <p className={cx("flex items-center gap-0.5 text-[11px] font-medium", sube ? "text-green" : "text-red")}>
      {sube ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
      {sube ? "+" : ""}
      {fmtNum(v, 1)}% semana
    </p>
  );
}

