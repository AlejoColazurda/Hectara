import { Check, ChevronDown, Layers, MapPin, MessageCircle, Minus, Plus, Search } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { campos, getArrendatario } from "@/data/campos";
import { diagnosticar } from "@/lib/diagnostico";
import { cx } from "./ui";

interface Props {
  seleccion: string[]; // ids tildados: todos, algunos o ninguno
  onSeleccion: (ids: string[]) => void;
  variante?: "pill" | "boton"; // pill: dentro de la caja del chat · boton: encabezado del visualizador
  abreHacia?: "arriba" | "abajo";
  onNuevo?: () => void; // "Agregar campo nuevo" al final de la lista
}

// Valor especial que viaja a la IA cuando no hay un único campo en foco.
export const TODOS = "todos";

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const PUNTO: Record<string, string> = { ROJO: "bg-red", AMARILLO: "bg-amber", VERDE: "bg-green" };

// Texto del botón según cuántos campos están tildados.
export function etiquetaSeleccion(ids: string[]) {
  if (ids.length === 0) return "Sin campos";
  if (ids.length === campos.length) return "Todos mis campos";
  if (ids.length === 1) return campos.find((c) => c.id === ids[0])?.nombre ?? "1 campo";
  return `${ids.length} campos`;
}

function Casilla({ estado }: { estado: "si" | "no" | "parcial" }) {
  return (
    <span
      aria-hidden
      className={cx(
        "flex h-4 w-4 shrink-0 items-center justify-center rounded border",
        estado === "no" ? "border-line-strong bg-surface" : "border-brand bg-brand text-white",
      )}
    >
      {estado === "si" && <Check size={11} strokeWidth={3} />}
      {estado === "parcial" && <Minus size={11} strokeWidth={3} />}
    </span>
  );
}

// Desplegable con búsqueda y casillas: pensado para dueños con decenas de campos.
export default function SelectorCampo({ seleccion, onSeleccion, variante = "boton", abreHacia = "abajo", onNuevo }: Props) {
  const [abierto, setAbierto] = useState(false);
  const [q, setQ] = useState("");
  const [activo, setActivo] = useState(0);
  const raiz = useRef<HTMLDivElement>(null);
  const sel = useMemo(() => new Set(seleccion), [seleccion]);
  const n = campos.filter((c) => sel.has(c.id)).length;
  const estadoTodos = n === 0 ? "no" : n === campos.length ? "si" : "parcial";
  const unico = n === 1 ? campos.find((c) => sel.has(c.id)) : undefined;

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

  // Se respeta el orden de la lista de campos para que la selección sea estable.
  const alternar = (id: string) => onSeleccion(campos.filter((c) => (c.id === id ? !sel.has(id) : sel.has(c.id))).map((c) => c.id));
  const alternarTodos = () => onSeleccion(estadoTodos === "si" ? [] : campos.map((c) => c.id));

  return (
    <div ref={raiz} className="relative">
      <button
        onClick={() => {
          setAbierto((v) => !v);
          setActivo(0);
        }}
        title="Elegir campos"
        aria-haspopup="listbox"
        aria-expanded={abierto}
        className={cx(
          "inline-flex max-w-[220px] items-center gap-1.5",
          variante === "pill"
            ? "rounded-full px-2.5 py-1.5 text-[13px] text-muted hover:bg-subtle"
            : "rounded-xl border border-line bg-surface px-3 py-2 text-[13.5px] font-medium hover:border-line-strong",
        )}
      >
        {n === 0 ? <MessageCircle size={14} className="shrink-0 text-faint" /> : unico ? <MapPin size={14} className="shrink-0 text-brand" /> : <Layers size={14} className="shrink-0 text-brand" />}
        <span className="truncate">{etiquetaSeleccion(campos.filter((c) => sel.has(c.id)).map((c) => c.id))}</span>
        {variante === "boton" && unico && <span className="shrink-0 font-normal text-faint">· {unico.hectareas} ha</span>}
        <ChevronDown size={14} className={cx("shrink-0 transition-transform", abierto && "rotate-180")} />
      </button>

      {abierto && (
        <div
          className={cx(
            "absolute right-0 z-30 w-[310px] overflow-hidden rounded-xl border border-line bg-surface shadow-xl",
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
                  alternar(opciones[activo].c.id);
                } else if (e.key === "Escape") {
                  setAbierto(false);
                }
              }}
              placeholder="Buscar por campo, localidad o arrendatario…"
              className="w-full bg-transparent text-[13.5px] outline-none placeholder:text-faint"
            />
          </div>
          {!q.trim() && (
            <button onClick={alternarTodos} className="flex w-full items-center gap-2.5 border-b border-line px-3 py-2.5 text-left hover:bg-subtle">
              <Casilla estado={estadoTodos} />
              <span className="min-w-0 flex-1">
                <span className="block text-[13.5px] font-medium">Todos mis campos</span>
                <span className="block text-xs text-faint">
                  {n === 0 ? "Ninguno tildado: consulta suelta, sin datos de campos" : n === campos.length ? "Consulta general sobre todos" : `${n} de ${campos.length} tildados`}
                </span>
              </span>
            </button>
          )}
          <ul role="listbox" aria-multiselectable className="max-h-72 overflow-y-auto py-1">
            {opciones.length === 0 && <li className="px-3 py-3 text-[13px] text-faint">No hay campos que coincidan con “{q}”.</li>}
            {opciones.map(({ c, arr, sem }, i) => (
              <li key={c.id} role="option" aria-selected={sel.has(c.id)}>
                <button
                  onMouseEnter={() => setActivo(i)}
                  onClick={() => alternar(c.id)}
                  className={cx("group flex w-full items-center gap-2.5 px-3 py-2 text-left", i === activo && "bg-subtle")}
                >
                  <Casilla estado={sel.has(c.id) ? "si" : "no"} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 truncate text-[13.5px] font-medium">
                      <span className={cx("h-2 w-2 shrink-0 rounded-full", PUNTO[sem])} />
                      {c.nombre} <span className="font-normal text-faint">· {c.hectareas} ha</span>
                    </span>
                    <span className="block truncate text-xs text-faint">
                      {c.localidad.split(",")[0]} · {arr}
                    </span>
                  </span>
                  {/* Atajo: quedarse solo con este campo */}
                  <span
                    role="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSeleccion([c.id]);
                      setAbierto(false);
                    }}
                    className="hidden shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-brand hover:bg-brand-soft group-hover:inline"
                  >
                    Solo este
                  </span>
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
            {n} de {campos.length} tildados · Enter tilda o destilda
          </p>
        </div>
      )}
    </div>
  );
}
