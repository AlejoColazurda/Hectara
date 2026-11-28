import { MapPin, X } from "lucide-react";
import { useState } from "react";
import type { NuevoCampoInput } from "@/data/campos";
import { CULTIVOS_CONOCIDOS, coeficientes } from "@/lib/agronomy";
import MapaLote, { siluetaDe } from "./MapaLote";
import { cx } from "./ui";

interface Props {
  onCrear: (f: NuevoCampoInput) => void;
  onCerrar: () => void;
}


export default function NuevoCampo({ onCrear, onCerrar }: Props) {
  const [f, setF] = useState<NuevoCampoInput>({
    nombre: "",
    localidad: "",
    hectareas: 100,
    riesgoArroyo: "Bajo",
    cultivo: "Soja",
    rindeTnHa: 3.5,
    reposicionPct: 30,
    rotaGraminea: false,
    coberturaInvierno: false,
    arrendatario: "",
    precioQqHa: 12,
  });
  const set = <K extends keyof NuevoCampoInput>(k: K, v: NuevoCampoInput[K]) => setF((x) => ({ ...x, [k]: v }));
  const valido = f.nombre.trim().length > 1 && f.hectareas > 0 && f.rindeTnHa > 0 && f.cultivo.trim().length > 1;
  const generico = f.cultivo.trim().length > 1 && coeficientes(f.cultivo).generico;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <button aria-label="Cerrar" onClick={onCerrar} className="absolute inset-0 bg-ink/40 backdrop-blur-[1px]" />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (valido) onCrear(f);
        }}
        className="animate-fade-up relative flex max-h-[92vh] w-full max-w-[520px] flex-col overflow-hidden rounded-t-2xl bg-surface shadow-2xl sm:rounded-2xl"
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-soft text-brand">
              <MapPin size={16} />
            </span>
            <div>
              <p className="font-semibold">Nuevo campo</p>
              <p className="text-xs text-faint">Agrupa sus chats, su diagnóstico y su contrato</p>
            </div>
          </div>
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-subtle">
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          <Grupo titulo="El campo">
            <Campo label="Nombre" full>
              <input autoFocus required value={f.nombre} onChange={(e) => set("nombre", e.target.value)} placeholder="Ej.: Don Pedro – Lote 3" className={INPUT} />
            </Campo>
            <Campo label="Localidad" full>
              <input value={f.localidad} onChange={(e) => set("localidad", e.target.value)} placeholder="Ej.: Arteaga, Santa Fe" className={INPUT} />
            </Campo>
            <MapaLote
              localidad={f.localidad}
              onCambio={(lote) =>
                setF((x) =>
                  lote
                    ? { ...x, hectareas: lote.hectareas || x.hectareas, coordenadas: lote.centro, poligono: siluetaDe(lote.puntos) }
                    : { ...x, coordenadas: undefined, poligono: undefined },
                )
              }
            />
            <Campo label={f.poligono ? "Superficie (ha) · medida en el mapa" : "Superficie (ha)"}>
              <input type="number" min={1} value={f.hectareas} onChange={(e) => set("hectareas", Number(e.target.value))} className={INPUT} />
            </Campo>
            <Campo label="Arroyo o curso de agua cerca">
              <select value={f.riesgoArroyo} onChange={(e) => set("riesgoArroyo", e.target.value as NuevoCampoInput["riesgoArroyo"])} className={INPUT}>
                <option value="Bajo">No / lejos</option>
                <option value="Medio">A unos cientos de metros</option>
                <option value="Alto">Pegado al lote</option>
              </select>
            </Campo>
          </Grupo>

          <Grupo titulo="Última campaña">
            <Campo label="Cultivo">
              <input list="cultivos-sugeridos" value={f.cultivo} onChange={(e) => set("cultivo", e.target.value)} placeholder="Escribí el cultivo" className={INPUT} />
              <datalist id="cultivos-sugeridos">
                {CULTIVOS_CONOCIDOS.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
              {generico && <span className="mt-1 block text-[11px] text-amber">Sin coeficientes propios: se usan valores genéricos de cereal.</span>}
            </Campo>
            <Campo label="Rinde (t/ha)">
              <input type="number" min={0.1} step={0.1} value={f.rindeTnHa} onChange={(e) => set("rindeTnHa", Number(e.target.value))} className={INPUT} />
            </Campo>
            <Campo label={`Repuso de P y S: ${f.reposicionPct}%`} full>
              <input type="range" min={0} max={100} step={5} value={f.reposicionPct} onChange={(e) => set("reposicionPct", Number(e.target.value))} className="w-full accent-[#1E4D33]" />
            </Campo>
            <Chequeo label="Rotó con maíz o trigo en las últimas 2 campañas" on={f.rotaGraminea} onChange={(v) => set("rotaGraminea", v)} />
            <Chequeo label="Hizo cultivo de cobertura en invierno" on={f.coberturaInvierno} onChange={(v) => set("coberturaInvierno", v)} />
          </Grupo>

          <Grupo titulo="Contrato">
            <Campo label="Arrendatario" full>
              <input value={f.arrendatario} onChange={(e) => set("arrendatario", e.target.value)} placeholder="Nombre o razón social" className={INPUT} />
            </Campo>
            <Campo label="Precio (qq de soja/ha)">
              <input type="number" min={0} step={0.5} value={f.precioQqHa} onChange={(e) => set("precioQqHa", Number(e.target.value))} className={INPUT} />
            </Campo>
          </Grupo>
          <p className="text-xs text-faint">El historial satelital se estima con el patrón típico de ese manejo hasta conectar las imágenes reales del lote.</p>
        </div>

        <div className="flex justify-end gap-2 border-t border-line p-4">
          <button type="button" onClick={onCerrar} className="rounded-xl border border-line-strong px-4 py-2 text-sm font-medium hover:bg-subtle">
            Cancelar
          </button>
          <button type="submit" disabled={!valido} className="rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-hover disabled:opacity-40">
            Crear campo
          </button>
        </div>
      </form>
    </div>
  );
}

const INPUT = "w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-[14px] outline-none focus:border-brand";

function Grupo({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-2 text-xs font-semibold uppercase tracking-[0.08em] text-faint">{titulo}</legend>
      <div className="grid grid-cols-2 gap-3">{children}</div>
    </fieldset>
  );
}

function Campo({ label, children, full }: { label: string; children: React.ReactNode; full?: boolean }) {
  return (
    <label className={cx("block", full && "col-span-2")}>
      <span className="mb-1 block text-[13px] font-medium text-muted">{label}</span>
      {children}
    </label>
  );
}

function Chequeo({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="col-span-2 flex cursor-pointer items-center gap-2.5 text-[13.5px]">
      <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 accent-[#1E4D33]" />
      {label}
    </label>
  );
}
