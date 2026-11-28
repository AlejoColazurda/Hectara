import { ArrowUp, ImagePlus, Mic, Square, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { campos } from "@/data/campos";
import SelectorCampo from "./SelectorCampo";
import { cx } from "./ui";

export interface ImagenAdjunta {
  dataUrl: string; // JPEG reducido, para mostrar y para mandar a la IA
  nombre: string;
}

interface Props {
  onEnviar: (texto: string, imagen?: ImagenAdjunta) => void;
  seleccion: string[];
  onSeleccion: (ids: string[]) => void;
  onNuevoCampo?: () => void;
  className?: string;
  compact?: boolean;
  autoFocus?: boolean;
}

// Tipos mínimos de la Web Speech API (no vienen en lib.dom de TypeScript).
interface Reconocimiento {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start(): void;
  stop(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
}
type CtorReconocimiento = new () => Reconocimiento;

function getReconocimiento(): CtorReconocimiento | undefined {
  if (typeof window === "undefined") return undefined;
  const w = window as unknown as { SpeechRecognition?: CtorReconocimiento; webkitSpeechRecognition?: CtorReconocimiento };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

// Reduce la foto a 1280 px de lado mayor (Vercel limita el cuerpo del request a 4,5 MB).
async function reducirImagen(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, err) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = err;
      i.src = url;
    });
    const escala = Math.min(1, 1280 / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * escala);
    canvas.height = Math.round(img.height * escala);
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function Composer({ onEnviar, seleccion, onSeleccion, onNuevoCampo, className, compact, autoFocus }: Props) {
  const [texto, setTexto] = useState("");
  const [imagen, setImagen] = useState<ImagenAdjunta>();
  const [escuchando, setEscuchando] = useState(false);
  const [vozDisponible, setVozDisponible] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const recRef = useRef<Reconocimiento | null>(null);
  const unico = seleccion.length === 1 ? campos.find((c) => c.id === seleccion[0]) : undefined;

  useEffect(() => {
    // Se detecta después de montar para no desincronizar el HTML del servidor.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setVozDisponible(!!getReconocimiento());
  }, []);

  const enviar = () => {
    const t = texto.trim() || (imagen ? "Leé esta planilla y decime si cambia el diagnóstico." : "");
    if (!t) return;
    onEnviar(t, imagen);
    setTexto("");
    setImagen(undefined);
  };

  const elegirArchivo = async (f?: File) => {
    if (!f || !f.type.startsWith("image/")) return;
    setImagen({ dataUrl: await reducirImagen(f), nombre: f.name });
  };

  const dictar = () => {
    const Ctor = getReconocimiento();
    if (!Ctor) return;
    if (escuchando) {
      recRef.current?.stop();
      return;
    }
    const rec = new Ctor();
    rec.lang = "es-AR";
    rec.interimResults = true;
    rec.continuous = false;
    const base = texto ? texto.trimEnd() + " " : "";
    rec.onresult = (e) => {
      let dicho = "";
      for (let i = 0; i < e.results.length; i++) dicho += e.results[i][0].transcript;
      setTexto(base + dicho);
    };
    rec.onend = () => setEscuchando(false);
    rec.onerror = () => setEscuchando(false);
    recRef.current = rec;
    setEscuchando(true);
    rec.start();
  };

  return (
    <div className={cx("w-full rounded-[22px] border border-line bg-surface shadow-[0_2px_12px_rgba(24,32,26,0.06)] focus-within:border-line-strong", className)}>
      {imagen && (
        <div className="px-3 pt-3">
          <div className="relative inline-flex items-center gap-2 rounded-xl border border-line bg-subtle p-1.5 pr-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imagen.dataUrl} alt="Planilla adjunta" className="h-12 w-12 rounded-lg object-cover" />
            <span className="max-w-[180px] truncate text-xs text-muted">{imagen.nombre}</span>
            <button aria-label="Quitar imagen" onClick={() => setImagen(undefined)} className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full bg-ink text-white">
              <X size={12} />
            </button>
          </div>
        </div>
      )}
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
        onPaste={(e) => {
          const f = [...e.clipboardData.files].find((x) => x.type.startsWith("image/"));
          if (f) {
            e.preventDefault();
            elegirArchivo(f);
          }
        }}
        rows={compact ? 1 : 2}
        placeholder={escuchando ? "Te escucho…" : imagen ? "Contame qué querés saber de esta planilla…" : unico ? `Preguntá algo sobre ${unico.nombre}…` : seleccion.length ? "Preguntá algo sobre tus campos…" : "Preguntá lo que quieras…"}
        className="block w-full resize-none bg-transparent px-4 pt-3.5 text-[15px] outline-none placeholder:text-faint"
      />
      <div className="flex items-center gap-2 px-3 pb-3 pt-1">
        <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => elegirArchivo(e.target.files?.[0])} />
        <button
          aria-label="Subir foto de planilla o factura"
          title="Subir foto de planilla o factura"
          onClick={() => fileRef.current?.click()}
          className="flex h-8 items-center gap-1.5 rounded-full border border-line px-2.5 text-[13px] text-muted hover:bg-subtle"
        >
          <ImagePlus size={15} />
          <span className="hidden sm:inline">Planilla o factura</span>
        </button>
        <div className="flex-1" />

        <SelectorCampo seleccion={seleccion} onSeleccion={onSeleccion} variante="pill" abreHacia="arriba" onNuevo={onNuevoCampo} />

        {vozDisponible && (
          <button
            aria-label={escuchando ? "Dejar de dictar" : "Dictar por voz"}
            title={escuchando ? "Dejar de dictar" : "Dictar por voz"}
            onClick={dictar}
            className={cx("flex h-8 w-8 items-center justify-center rounded-full", escuchando ? "bg-red-soft text-red" : "text-muted hover:bg-subtle")}
          >
            {escuchando ? <Square size={13} className="animate-pulse" fill="currentColor" /> : <Mic size={16} />}
          </button>
        )}
        <button
          aria-label="Enviar"
          onClick={enviar}
          disabled={!texto.trim() && !imagen}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-brand text-white transition-opacity hover:bg-brand-hover disabled:opacity-40"
        >
          <ArrowUp size={16} />
        </button>
      </div>
    </div>
  );
}
