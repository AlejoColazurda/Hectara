import { Check, ChevronDown, MapPin, Plus, Search } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { campos, getArrendatario } from "@/data/campos";
import { diagnosticar } from "@/lib/diagnostico";
import { cx } from "./ui";

interface Props {
  value: string;
  onChange: (id: string) => void;
  variante?: "pill" | "boton"; // pill: dentro de la caja del chat · boton: encabezado del visualizador
  abreHacia?: "arriba" | "abajo";
  onNuevo?: () => void; // "Agregar campo nuevo" al final de la lista
}

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const PUNTO: Record<string, string> = { ROJO: "bg-red", AMARILLO: "bg-amber", VERDE: "bg-green" };

// Desplegable con búsqueda: pensado para dueños con decenas de campos.
export default function SelectorCampo({ value, onChange, variante = "boton", abreHacia = "abajo", onNuevo }: Props) {
  const [abierto, setAbierto] = useState(false);
  const [q, setQ] = useState("");
  const [activo, setActivo] = useState(0);
  const raiz = useRef<HTMLDivElement>(null);
  const actual = campos.find((c) => c.id === value) ?? campos[0];

  const opciones = useMemo(() => {
    const t = norm(q.trim());
    return campos
      .map((c) => ({ c, arr: getArrendatario(c.arrendatarioId).nombre, sem: diagnosticar(c).semaforo }))
      .filter(({ c, arr }) => !t || norm(`${c.nombre} ${c.localidad} ${arr}`).includes(t));
  }, [q]);

  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => {
      if (raiz.current && !raiz.current.contains(e.target as Node)) setAbierto(false);
    };
    document.addEventListener("mousedown", fuera);
    return () => document.removeEventListener("mousedown", fuera);
  }, [abierto]);

  const elegir = (id: string) => {
    onChange(id);
    setAbierto(false);
    setQ("");
  };

  return (
    <div ref={raiz} className="relative">
      <button
        onClick={() => {
          setAbierto((v) => !v);
          setActivo(0);
        }}
        title="Elegir campo"
        aria-haspopup="listbox"
        aria-expanded={abierto}
        className={cx(
          "inline-flex max-w-[220px] items-center gap-1.5",
          variante === "pill"
            ? "rounded-full px-2.5 py-1.5 text-[13px] text-muted hover:bg-subtle"
            : "rounded-xl border border-line bg-surface px-3 py-2 text-[13.5px] font-medium hover:border-line-strong",
        )}
      >
        <MapPin size={14} className="shrink-0 text-brand" />
        <span className="truncate">{actual.nombre}</span>
        {variante === "boton" && <span className="shrink-0 font-normal text-faint">· {actual.hectareas} ha</span>}
        <ChevronDown size={14} className={cx("shrink-0 transition-transform", abierto && "rotate-180")} />
      </button>

      {abierto && (
        <div
          className={cx(
            "absolute right-0 z-30 w-[300px] overflow-hidden rounded-xl border border-line bg-surface shadow-xl",
            abreHacia === "arriba" ? "bottom-full mb-2" : "top-full mt-2",
          )}
        >
          <div className="flex items-center gap-2 border-b border-line px-3 py-2.5">
            <Search size={15} className="text-faint" />
            <input
              autoFocus
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setActivo(0);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setActivo((i) => Math.min(opciones.length - 1, i + 1));
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setActivo((i) => Math.max(0, i - 1));
                } else if (e.key === "Enter" && opciones[activo]) {
                  e.preventDefault();
                  elegir(opciones[activo].c.id);
                } else if (e.key === "Escape") {
                  setAbierto(false);
                }
              }}
              placeholder="Buscar por campo, localidad o arrendatario…"
              className="w-full bg-transparent text-[13.5px] outline-none placeholder:text-faint"
            />
          </div>
          <ul role="listbox" className="max-h-72 overflow-y-auto py-1">
            {opciones.length === 0 && <li className="px-3 py-3 text-[13px] text-faint">No hay campos que coincidan con “{q}”.</li>}
            {opciones.map(({ c, arr, sem }, i) => (
              <li key={c.id} role="option" aria-selected={c.id === value}>
                <button
                  onMouseEnter={() => setActivo(i)}
                  onClick={() => elegir(c.id)}
                  className={cx("flex w-full items-center gap-2.5 px-3 py-2 text-left", i === activo && "bg-subtle")}
                >
                  <span className={cx("h-2 w-2 shrink-0 rounded-full", PUNTO[sem])} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-medium">
                      {c.nombre} <span className="font-normal text-faint">· {c.hectareas} ha</span>
                    </span>
                    <span className="block truncate text-xs text-faint">
                      {c.localidad.split(",")[0]} · {arr}
                    </span>
                  </span>
                  {c.id === value && <Check size={15} className="shrink-0 text-brand" />}
                </button>
              </li>
            ))}
          </ul>
          {onNuevo && (
            <button
              onClick={() => {
                setAbierto(false);
                onNuevo();
              }}
              className="flex w-full items-center gap-2 border-t border-line px-3 py-2.5 text-left text-[13.5px] font-medium text-brand hover:bg-brand-soft"
            >
              <Plus size={15} /> Agregar campo nuevo
            </button>
          )}
          <p className="border-t border-line bg-subtle px-3 py-1.5 text-[11px] text-faint">
            {opciones.length} de {campos.length} campos · ↑↓ para moverte, Enter para elegir
          </p>
        </div>
      )}
    </div>
  );
}
