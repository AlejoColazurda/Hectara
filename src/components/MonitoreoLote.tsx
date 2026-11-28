import { Camera, Columns3, Eye, EyeOff, Pause, Play, Satellite, Sparkles, Trash, Upload, Video } from "lucide-react";
import { useEffect, useState } from "react";
import type { ImagenSatelital } from "@/lib/satelite";
import { getCampo, type Campo } from "@/data/campos";
import { camarasDe, type RegistroCamara } from "@/data/monitoreo";
import { fmtNum } from "@/lib/agronomy";
import type { AnalisisFoto } from "@/lib/analizarFoto";
import { medirSuelo, type MedicionSuelo } from "@/lib/sueloPixeles";
import { cx } from "./ui";

type Modo = "satelite" | "camaras";
const MESES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

// La serie NDVI arranca en diciembre de 2022: el índice i corresponde a ese mes + i.
const mesIso = (i: number) => {
  const m = (11 + i) % 12;
  const a = 2022 + Math.floor((11 + i) / 12);
  return `${a}-${String(m + 1).padStart(2, "0")}`;
};
const mesLargo = (iso: string) => {
  const [a, m] = iso.split("-").map(Number);
  return `${MESES[m - 1]} ${a}`;
};

// Escala de color del índice verde: suelo pelado (marrón) → cultivo vigoroso (verde).
function colorNdvi(v: number) {
  const paradas: [number, [number, number, number]][] = [
    [0.15, [139, 107, 71]],
    [0.3, [176, 150, 96]],
    [0.45, [190, 184, 104]],
    [0.6, [120, 160, 82]],
    [0.8, [46, 125, 74]],
  ];
  if (v <= paradas[0][0]) return `rgb(${paradas[0][1].join(",")})`;
  for (let i = 1; i < paradas.length; i++) {
    const [v1, c1] = paradas[i];
    const [v0, c0] = paradas[i - 1];
    if (v <= v1) {
      const t = (v - v0) / (v1 - v0);
      return `rgb(${c0.map((c, k) => Math.round(c + (c1[k] - c) * t)).join(",")})`;
    }
  }
  return `rgb(${paradas[paradas.length - 1][1].join(",")})`;
}

interface Props {
  campoId: string;
  registrosUsuario: RegistroCamara[];
  onAgregar: (r: RegistroCamara) => void;
  onBorrar: (id: string) => void;
}

export default function MonitoreoLote({ campoId, registrosUsuario, onAgregar, onBorrar }: Props) {
  const campo = getCampo(campoId);
  const serie = campo.ndviHistory;
  // Ejemplos del campo + fotos que cargó el usuario, ordenados por mes.
  const registros = [...camarasDe(campoId), ...registrosUsuario.filter((r) => r.campoId === campoId)].sort((a, b) => a.mes.localeCompare(b.mes));
  const [cargando, setCargando] = useState(false);
  const [modo, setModo] = useState<Modo>("satelite");
  const [i, setI] = useState(serie.length - 5); // arranca en un invierno reciente
  const [reproduciendo, setReproduciendo] = useState(false);
  const [comparar, setComparar] = useState(false);

  useEffect(() => {
    if (!reproduciendo) return;
    const t = setInterval(() => setI((x) => (x + 1) % serie.length), 550);
    return () => clearInterval(t);
  }, [reproduciendo, serie.length]);

  const iso = mesIso(i);
  const punto = serie[i];
  // En modo cámaras se muestra el registro más reciente hasta el mes elegido.
  const registro = [...registros].reverse().find((r) => r.mes <= iso) ?? null;
  const inviernos = serie.map((_, k) => k).filter((k) => mesIso(k).endsWith("-07"));

  return (
    <div className="flex flex-col self-start rounded-2xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-semibold">Monitoreo del lote</p>
          <p className="text-xs text-faint">Recorré 36 meses del lote con la línea de tiempo</p>
        </div>
        <div className="flex rounded-lg border border-line bg-subtle p-0.5 text-[12.5px]">
          {(
            [
              ["satelite", <Satellite key="s" size={13} />, "Satélite"],
              ["camaras", <Camera key="c" size={13} />, "Cámaras"],
            ] as const
          ).map(([m, icono, texto]) => (
            <button
              key={m}
              onClick={() => {
                setModo(m);
                setComparar(false);
              }}
              className={cx("inline-flex items-center gap-1.5 rounded-md px-2.5 py-1", modo === m ? "bg-surface font-medium text-ink shadow-sm" : "text-muted hover:text-ink")}
            >
              {icono} {texto}
            </button>
          ))}
        </div>
      </div>

      {/* Vista del modo satélite: mes a mes o los tres inviernos lado a lado */}
      {modo === "satelite" && (
        <div className="mt-3 grid grid-cols-2 gap-1 whitespace-nowrap rounded-xl border border-line bg-subtle p-1 text-[12.5px] sm:text-[13px]">
          <button
            onClick={() => setComparar(false)}
            className={cx("inline-flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 font-medium sm:px-3", !comparar ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink")}
          >
            <Satellite size={14} /> Mes a mes
          </button>
          <button
            onClick={() => {
              setComparar(true);
              setReproduciendo(false);
            }}
            className={cx(
              "inline-flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 font-semibold sm:px-3",
              comparar ? "bg-brand text-white shadow-sm" : "border border-brand/30 bg-brand-soft text-brand hover:bg-brand hover:text-white",
            )}
          >
            <Columns3 size={14} /> Comparar inviernos
          </button>
        </div>
      )}

      {/* Visor */}
      <div className="mt-3 overflow-hidden rounded-xl border border-line bg-[#1d241e]">
        {modo === "satelite" && !comparar && <VistaSatelite campo={campo} mes={iso} ndvi={punto.ndvi} etiqueta={`${mesLargo(iso)} · ${punto.cultivo}`} />}
        {modo === "satelite" && comparar && (
          <div className="grid grid-cols-3 gap-px bg-black/40">
            {inviernos.map((k) => (
              <div key={k} className="relative">
                <VistaSatelite campo={campo} mes={mesIso(k)} ndvi={serie[k].ndvi} etiqueta={mesLargo(mesIso(k))} chica />
              </div>
            ))}
          </div>
        )}
        {modo === "camaras" && cargando && <CargarRegistro campoId={campoId} mesInicial={iso} meses={serie.map((_, k) => mesIso(k))} onCerrar={() => setCargando(false)} onListo={(r) => { onAgregar(r); setCargando(false); const k = serie.findIndex((_, x) => mesIso(x) === r.mes); if (k >= 0) setI(k); }} />}
        {modo === "camaras" && !cargando && <VistaCamara registro={registro} hayCamaras={registros.length > 0} onBorrar={onBorrar} onCargar={() => setCargando(true)} />}
      </div>

      {/* Leyenda del modo */}
      <div className="mt-2 flex min-h-[20px] flex-wrap items-center justify-between gap-2 text-[11.5px] text-faint">
        {modo === "satelite" ? (
          comparar ? (
            <span className="text-[12.5px] font-medium text-ink">Julio de 2023, 2024 y 2025: tres inviernos seguidos con el lote sin cobertura.</span>
          ) : (
            <span>
              Imagen real NASA HLS (Landsat / Sentinel-2) · NDVI <span className="font-semibold text-ink">{fmtNum(punto.ndvi, 2)}</span>
            </span>
          )
        ) : (
          <span>{registro ? `${registro.camara} · ${mesLargo(registro.mes)}` : "Sin registros hasta este mes"}</span>
        )}
      </div>

      {/* Línea de tiempo */}
      <div className="mt-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setComparar(false);
              setReproduciendo((v) => !v);
            }}
            aria-label={reproduciendo ? "Pausar" : "Reproducir"}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand text-white hover:bg-brand-hover"
          >
            {reproduciendo ? <Pause size={13} /> : <Play size={13} />}
          </button>
          <div className="relative flex h-7 flex-1 overflow-hidden rounded-md">
            {serie.map((p, k) => {
              const tieneCamara = registros.some((r) => r.mes === mesIso(k));
              return (
                <button
                  key={k}
                  onClick={() => {
                    setI(k);
                    setComparar(false);
                    setReproduciendo(false);
                  }}
                  title={`${mesLargo(mesIso(k))} · ${p.cultivo} · NDVI ${fmtNum(p.ndvi, 2)}`}
                  className={cx("relative flex-1 border-r border-white/30 last:border-0", k === i && "ring-2 ring-inset ring-ink")}
                  style={{ background: colorNdvi(p.ndvi) }}
                >
                  {tieneCamara && <span className="absolute left-1/2 top-0.5 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-white shadow" />}
                </button>
              );
            })}
          </div>
        </div>
        <div className="ml-9 mt-1 flex justify-between text-[10.5px] text-faint">
          {["2023", "2024", "2025"].map((a) => (
            <span key={a}>{a}</span>
          ))}
        </div>
        <p className="ml-9 mt-1 text-[10.5px] text-faint">
          Marrón = suelo pelado · verde = cultivo vivo{registros.length > 0 && " · • = registro de cámara"}
        </p>
      </div>
    </div>
  );
}

// Lote visto "desde arriba": lotes vecinos, el arroyo y el polígono pintado según el NDVI del mes.
function VistaIlustrativa({ campo, ndvi, etiqueta, chica }: { campo: Campo; ndvi: number; etiqueta: string; chica?: boolean }) {
  const color = colorNdvi(ndvi);
  const vecinos = ["#7c8a55", "#9a8a5e", "#6f8f58", "#a08f63", "#86965c", "#8f7f58"];
  return (
    <div className={cx("relative w-full", chica ? "aspect-square" : "aspect-[16/10]")}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
        <rect width="100" height="100" fill="#5f6b48" />
        {/* lotes vecinos */}
        {[
          [0, 0, 34, 30],
          [34, 0, 33, 22],
          [67, 0, 33, 35],
          [0, 30, 20, 40],
          [80, 35, 20, 40],
          [0, 70, 45, 30],
          [45, 78, 55, 22],
        ].map(([x, y, w, h], k) => (
          <rect key={k} x={x} y={y} width={w} height={h} fill={vecinos[k % vecinos.length]} stroke="#4b5538" strokeWidth="0.6" />
        ))}
        {/* surcos sutiles */}
        <g stroke="#000" strokeOpacity="0.06" strokeWidth="0.5">
          {Array.from({ length: 25 }).map((_, k) => (
            <line key={k} x1="0" x2="100" y1={k * 4} y2={k * 4 + 6} />
          ))}
        </g>
        {campo.arroyo && <path d={campo.arroyo} fill="none" stroke="#3f7fc4" strokeWidth="2.2" strokeLinecap="round" />}
        <polygon points={campo.poligono} fill={color} stroke="#ffffff" strokeWidth="0.9" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        <polygon points={campo.poligono} fill="url(#textura)" opacity="0.35" />
        <defs>
          <pattern id="textura" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(25)">
            <line x1="0" y1="0" x2="0" y2="3" stroke="#000" strokeOpacity="0.25" strokeWidth="0.6" />
          </pattern>
        </defs>
      </svg>
      <span className={cx("absolute left-2 top-2 rounded-md bg-black/55 px-2 py-0.5 font-medium text-white", chica ? "text-[10px]" : "text-[11.5px]")}>{etiqueta}</span>
      {!chica && <span className="absolute bottom-2 right-2 rounded bg-black/45 px-1.5 py-0.5 text-[10px] text-white/85">{campo.nombre} · {campo.hectareas} ha</span>}
    </div>
  );
}

function VistaCamara({ registro, hayCamaras, onBorrar, onCargar }: { registro: RegistroCamara | null; hayCamaras: boolean; onBorrar: (id: string) => void; onCargar: () => void }) {
  if (!hayCamaras) {
    return (
      <div className="flex aspect-[16/10] flex-col items-center justify-center gap-2 bg-subtle text-center">
        <Camera size={22} className="text-faint" />
        <p className="text-sm font-medium text-muted">Todavía no hay registros de cámara</p>
        <p className="max-w-[260px] text-xs text-faint">Subí una foto del lote: la IA detecta el cultivo, la cobertura y el suelo desnudo.</p>
        <button onClick={onCargar} className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-hover"><Upload size={13} /> Cargar la primera foto</button>
      </div>
    );
  }
  if (!registro) {
    return (
      <div className="flex aspect-[16/10] flex-col items-center justify-center gap-2 bg-subtle text-sm text-faint">
        Todavía no hay registros de cámara en esta fecha
        <button onClick={onCargar} className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-hover">
          <Upload size={13} /> Cargar registro
        </button>
      </div>
    );
  }
  return <RegistroVisto key={registro.id} registro={registro} onBorrar={onBorrar} onCargar={onCargar} />;
}

// Lee los números del texto de detección ("Soja · cobertura 60% · suelo desnudo 40%").
function leerDeteccion(t = "") {
  const num = (re: RegExp) => {
    const m = t.match(re);
    return m ? Number(m[1]) : null;
  };
  return { cultivo: t.split(" · ")[0] || null, cobertura: num(/cobertura (\d+)%/), desnudo: num(/suelo desnudo (\d+)%/), erosion: t.match(/erosión (\w+)/)?.[1] ?? null };
}

// Foto del registro arriba (limpia, solo con las zonas) y la lectura de la IA abajo, fácil de leer.
// Texto corto de lo detectado ("Soja · cobertura 60% · suelo desnudo 40%"), también lo usa el chat.
export function textoDeteccion(a: AnalisisFoto) {
  const partes = [a.cultivo, `cobertura ${a.coberturaPct}%`, `suelo desnudo ${a.sueloDesnudoPct}%`];
  if (a.erosion !== "sin señales") partes.push(`erosión ${a.erosion}`);
  return partes.join(" · ");
}

export function RegistroVisto({ registro, onBorrar, onCargar }: { registro: RegistroCamara; onBorrar?: (id: string) => void; onCargar?: () => void }) {
  // resaltada: índice de zona, -1 = la capa de suelo expuesto medida, null = nada.
  const [resaltada, setResaltada] = useState<number | null>(null);
  const [verZonas, setVerZonas] = useState(true);
  const [medicion, setMedicion] = useState<MedicionSuelo | null>(null);
  const esFoto = registro.tipo === "foto" && !!registro.src;
  useEffect(() => {
    if (!esFoto || !registro.src) return;
    let vivo = true;
    medirSuelo(registro.src).then((r) => vivo && setMedicion(r));
    return () => {
      vivo = false;
    };
  }, [esFoto, registro.src]);
  // Con la medición por píxeles, los recuadros de "suelo" de la IA sobran: el suelo ya está pintado entero.
  const zonas = (registro.zonas ?? []).filter((z) => !medicion || z.tipo !== "suelo");
  const m = leerDeteccion(registro.deteccion);
  const cobertura = medicion?.coberturaPct ?? m.cobertura;
  const conNumeros = cobertura !== null;
  const desnudo = medicion ? medicion.sueloPct : (m.desnudo ?? (m.cobertura !== null ? 100 - m.cobertura : 0));
  const hayCapas = zonas.length > 0 || !!medicion;

  return (
    <div>
      <div className="relative aspect-[16/10] w-full bg-[#2a332b]">
        {registro.src ? (
          registro.tipo === "video" ? (
            <video src={registro.src} className="h-full w-full object-cover" autoPlay muted loop playsInline />
          ) : (
            <FotoConZonas registro={registro} zonas={verZonas ? zonas : []} mascara={verZonas ? medicion?.mascara : undefined} resaltada={resaltada} />
          )
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-white/70">
            {registro.tipo === "video" ? <Video size={26} /> : <Camera size={26} />}
            <p className="text-xs">Imagen de la cámara en preparación</p>
          </div>
        )}
        <div className="absolute right-2 top-2 flex gap-1">
          {registro.propio && onBorrar && (
            <button onClick={() => onBorrar(registro.id)} aria-label="Borrar registro" title="Borrar registro" className="flex h-7 w-7 items-center justify-center rounded-md bg-black/60 text-white hover:bg-red">
              <Trash size={13} />
            </button>
          )}
          {onCargar && (
            <button onClick={onCargar} className="inline-flex h-7 items-center gap-1 rounded-md bg-white/90 px-2 text-[11.5px] font-medium text-ink hover:bg-white">
              <Upload size={12} /> Cargar registro
            </button>
          )}
        </div>
        <span className="absolute left-2 top-2 flex items-center gap-1.5 rounded-md bg-black/60 px-2 py-0.5 text-[11px] font-medium text-white">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red" /> {registro.camara}
        </span>
      </div>

      {/* Lectura de la IA, fuera de la foto para que no tape las zonas */}
      <div className="space-y-3 border-t border-line bg-surface px-3.5 py-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[14px] font-semibold leading-snug">{registro.titulo}</p>
            {m.cultivo && (conNumeros || m.erosion) && (
              <div className="mt-1 flex flex-wrap gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 text-[11.5px] font-medium text-brand">
                  <Sparkles size={11} /> {m.cultivo}
                </span>
                {m.erosion && <span className="rounded-full bg-red-soft px-2 py-0.5 text-[11.5px] font-medium text-red">Erosión {m.erosion}</span>}
              </div>
            )}
          </div>
          {hayCapas && (
            <button
              onClick={() => setVerZonas((v) => !v)}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-line px-2 py-1 text-[11.5px] font-medium text-muted hover:bg-subtle"
            >
              {verZonas ? <EyeOff size={12} /> : <Eye size={12} />} {verZonas ? "Ocultar zonas" : "Ver zonas"}
            </button>
          )}
        </div>

        {conNumeros ? (
          <div>
            <div className="flex h-2.5 overflow-hidden rounded-full bg-subtle">
              <div className="bg-green" style={{ width: `${cobertura}%` }} />
              <div className="bg-[#B07A3E]" style={{ width: `${desnudo}%` }} />
            </div>
            <div className="mt-1 flex justify-between text-[12px]">
              <span className="font-medium text-green">Cobertura viva {cobertura}%</span>
              <span className="font-medium text-[#8A5A26]">Suelo expuesto {desnudo}%</span>
            </div>
            {medicion && <p className="mt-0.5 text-[11px] text-faint">Medido píxel por píxel sobre el terreno visible de la foto.</p>}
          </div>
        ) : (
          registro.deteccion && <p className="text-[12px] text-muted">IA: {registro.deteccion}</p>
        )}

        {verZonas && hayCapas && (
          <div className="flex flex-wrap gap-1.5" onMouseLeave={() => setResaltada(null)}>
            {medicion && (
              <button
                onMouseEnter={() => setResaltada(-1)}
                onFocus={() => setResaltada(-1)}
                onClick={() => setResaltada((r) => (r === -1 ? null : -1))}
                className={cx("inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11.5px] font-medium transition-colors", resaltada === -1 ? "border-ink bg-subtle" : "border-line")}
              >
                <span className="h-3 w-3 rounded-sm" style={{ backgroundColor: "rgba(245,158,11,0.75)" }} />
                Suelo expuesto · medido
              </button>
            )}
            {zonas.map((z, i) => (
              <button
                key={i}
                onMouseEnter={() => setResaltada(i)}
                onFocus={() => setResaltada(i)}
                onClick={() => setResaltada((r) => (r === i ? null : i))}
                className={cx("inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11.5px] font-medium transition-colors", resaltada === i ? "border-ink bg-subtle" : "border-line")}
              >
                <span className="flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold text-black" style={{ backgroundColor: COLOR_ZONA[z.tipo] }}>
                  {i + 1}
                </span>
                {z.etiqueta}
              </button>
            ))}
          </div>
        )}

        {registro.resumen && <p className="text-[12.5px] leading-snug text-muted">{registro.resumen}</p>}
        {hayCapas && (
          <p className="text-[11px] text-faint">
            {medicion ? "El suelo expuesto se mide en la foto; las zonas numeradas las marca la IA y son aproximadas." : "Zonas marcadas por IA, aproximadas."} Pasá el mouse por cada una para resaltarla.
          </p>
        )}
      </div>
    </div>
  );
}

// ---------- Foto con las zonas que marcó la IA ----------
const COLOR_ZONA: Record<string, string> = { cultivo: "#4ADE80", suelo: "#F59E0B", rastrojo: "#EAB308", erosion: "#F87171", agua: "#60A5FA", otro: "#E5E7EB" };
const ASPECTO_VISOR = 16 / 10; // el visor es aspect-[16/10] con object-cover

function FotoConZonas({ registro, zonas, mascara, resaltada }: { registro: RegistroCamara; zonas: NonNullable<RegistroCamara["zonas"]>; mascara?: string; resaltada: number | null }) {
  // Proporción real de la foto, para corregir el recorte de object-cover al ubicar las zonas.
  const [aspecto, setAspecto] = useState<number | null>(null);

  // Pasa un % de la foto original a % del visor recortado.
  const ubicar = (x: number, y: number, ancho: number, alto: number) => {
    const a = aspecto ?? ASPECTO_VISOR;
    const fx = a > ASPECTO_VISOR ? ASPECTO_VISOR / a : 1; // fracción visible del ancho
    const fy = a < ASPECTO_VISOR ? a / ASPECTO_VISOR : 1; // fracción visible del alto
    const ox = (1 - fx) / 2, oy = (1 - fy) / 2;
    const izq = (x / 100 - ox) / fx, arr = (y / 100 - oy) / fy;
    const der = ((x + ancho) / 100 - ox) / fx, abj = ((y + alto) / 100 - oy) / fy;
    const c = (v: number) => Math.max(0, Math.min(1, v)) * 100;
    return { left: `${c(izq)}%`, top: `${c(arr)}%`, width: `${c(der) - c(izq)}%`, height: `${c(abj) - c(arr)}%` };
  };

  return (
    <div key={registro.id} className="absolute inset-0 overflow-hidden">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={registro.src} alt={registro.titulo} onLoad={(e) => setAspecto(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)} className="h-full w-full object-cover" />
      {mascara && (
        // Capa de suelo expuesto: mismo encuadre que la foto (object-cover), aparece tras el barrido.
        <div className="pointer-events-none absolute inset-0 transition-opacity duration-200" style={{ opacity: resaltada === null || resaltada === -1 ? 1 : 0.25 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={mascara} alt="" className="h-full w-full object-cover" style={{ animation: "aparecer 0.5s ease-out 0.9s both" }} />
        </div>
      )}
      {(zonas.length > 0 || mascara) && aspecto && (
        <>
          {/* Barrido de "escaneo" y luego aparecen las zonas detectadas, una por una */}
          <div className="pointer-events-none absolute inset-x-0 h-0.5 bg-white/80 shadow-[0_0_14px_4px_rgba(255,255,255,0.45)]" style={{ animation: "escaneo 1.4s ease-in-out both" }} />
          {zonas.map((z, i) => {
            const activa = resaltada === null || resaltada === i;
            return (
              // La capa de afuera atenúa (transición); la de adentro hace la animación de entrada.
              <div key={i} className="pointer-events-none absolute transition-opacity duration-200" style={{ ...ubicar(z.x, z.y, z.ancho, z.alto), opacity: activa ? 1 : 0.2, zIndex: resaltada === i ? 2 : 1 }}>
                <div
                  className="h-full w-full rounded-md border-2"
                  style={{ borderColor: COLOR_ZONA[z.tipo], backgroundColor: resaltada === i ? `${COLOR_ZONA[z.tipo]}33` : `${COLOR_ZONA[z.tipo]}14`, animation: `aparecer 0.4s ease-out ${1 + i * 0.35}s both` }}
                >
                  <span
                    className="absolute left-1 top-1 flex h-5 items-center gap-1 rounded-full px-1.5 text-[11px] font-bold text-black shadow"
                    style={{ backgroundColor: COLOR_ZONA[z.tipo] }}
                  >
                    {i + 1}
                    {resaltada === i && <span className="whitespace-nowrap font-semibold">{z.etiqueta}</span>}
                  </span>
                </div>
              </div>
            );
          })}
        </>
      )}
    </div>
  );
}

// ---------- Imagen satelital real (NASA HLS) ----------
// Caché en el navegador: cada mes se pide una sola vez por campo.
const pedidosSat = new Map<string, Promise<ImagenSatelital | null>>();
function pedirSatelite(campo: Campo, mes: string) {
  const { lat, lng } = campo.coordenadas;
  const clave = `${lat},${lng},${campo.hectareas},${mes}`;
  if (!pedidosSat.has(clave)) {
    pedidosSat.set(
      clave,
      fetch(`/api/satelite?lat=${lat}&lng=${lng}&ha=${campo.hectareas}&mes=${mes}`)
        .then((r) => (r.ok ? r.json() : { imagen: null }))
        .then((j) => (j.imagen as ImagenSatelital | null) ?? null)
        .catch(() => null),
    );
  }
  return { clave, promesa: pedidosSat.get(clave)! };
}

function useSatelite(campo: Campo, mes: string) {
  const { clave, promesa } = pedirSatelite(campo, mes);
  const [estado, setEstado] = useState<{ clave: string; img: ImagenSatelital | null } | null>(null);
  useEffect(() => {
    let vivo = true;
    promesa.then((img) => vivo && setEstado({ clave, img }));
    return () => {
      vivo = false;
    };
  }, [clave, promesa]);
  return estado?.clave === clave ? { cargando: false, img: estado.img } : { cargando: true, img: null };
}

const fechaCorta = (iso: string) => iso.split("-").reverse().join("/");

// ---------- Carga de un registro de cámara (foto + mes) con análisis de IA ----------
async function reducirFoto(file: File, max = 960): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, err) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = err;
      i.src = url;
    });
    const escala = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * escala);
    c.height = Math.round(img.height * escala);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.78);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function CargarRegistro({
  campoId,
  mesInicial,
  meses,
  onCerrar,
  onListo,
}: {
  campoId: string;
  mesInicial: string;
  meses: string[];
  onCerrar: () => void;
  onListo: (r: RegistroCamara) => void;
}) {
  const [foto, setFoto] = useState<string | null>(null);
  const [mes, setMes] = useState(mesInicial);
  const [camara, setCamara] = useState("Cámara 1");
  const [estado, setEstado] = useState<"elegir" | "analizando" | "error">("elegir");

  const guardar = async () => {
    if (!foto) return;
    setEstado("analizando");
    let r: RegistroCamara = { id: `reg-${Date.now().toString(36)}`, campoId, mes, tipo: "foto", src: foto, camara, titulo: "Registro cargado", propio: true };
    try {
      const res = await fetch("/api/analizar-foto", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ imagen: foto, mes }) });
      const { analisis } = await res.json();
      if (analisis) {
        r = { ...r, titulo: analisis.titulo, deteccion: textoDeteccion(analisis), resumen: analisis.resumen, zonas: analisis.zonas };
      } else {
        r = { ...r, deteccion: "Sin análisis de IA (no disponible)" };
      }
    } catch {
      r = { ...r, deteccion: "Sin análisis de IA (no disponible)" };
    }
    onListo(r);
  };

  return (
    <div className="flex aspect-[16/10] flex-col gap-3 bg-surface p-4">
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-1.5 text-sm font-semibold">
          <Upload size={15} className="text-brand" /> Cargar registro de cámara
        </p>
        <button onClick={onCerrar} className="text-xs text-muted hover:text-ink">
          Cancelar
        </button>
      </div>
      <div className="flex min-h-0 flex-1 gap-3">
        <label className="relative flex w-1/2 cursor-pointer items-center justify-center overflow-hidden rounded-lg border-2 border-dashed border-line-strong bg-subtle text-center text-xs text-muted hover:border-brand/50">
          {foto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={foto} alt="Foto elegida" className="absolute inset-0 h-full w-full object-cover" />
          ) : (
            <span className="flex flex-col items-center gap-1 px-2">
              <Camera size={20} /> Elegí o sacá una foto del lote
            </span>
          )}
          <input
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f && f.type.startsWith("image/")) setFoto(await reducirFoto(f));
            }}
          />
        </label>
        <div className="flex w-1/2 flex-col gap-2 text-[12.5px]">
          <label className="flex flex-col gap-1">
            <span className="text-muted">Mes</span>
            <select value={mes} onChange={(e) => setMes(e.target.value)} className="rounded-lg border border-line-strong bg-surface px-2 py-1.5 outline-none">
              {meses.map((m) => (
                <option key={m} value={m}>
                  {mesLargo(m)}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-muted">Cámara o lugar</span>
            <input value={camara} onChange={(e) => setCamara(e.target.value)} className="rounded-lg border border-line-strong bg-surface px-2 py-1.5 outline-none" />
          </label>
          <button
            onClick={guardar}
            disabled={!foto || estado === "analizando"}
            className="mt-auto inline-flex items-center justify-center gap-1.5 rounded-lg bg-brand px-3 py-2 text-[13px] font-medium text-white hover:bg-brand-hover disabled:opacity-40"
          >
            <Sparkles size={14} /> {estado === "analizando" ? "La IA está mirando la foto…" : "Analizar y guardar"}
          </button>
        </div>
      </div>
    </div>
  );
}

function VistaSatelite({ campo, mes, ndvi, etiqueta, chica }: { campo: Campo; mes: string; ndvi: number; etiqueta: string; chica?: boolean }) {
  const { cargando, img } = useSatelite(campo, mes);
  const pie = cx("absolute bottom-2 rounded bg-black/55 px-1.5 py-0.5 text-white/90", chica ? "text-[9px]" : "text-[10.5px]");
  if (!img) {
    return (
      <div className="relative">
        <VistaIlustrativa campo={campo} ndvi={ndvi} etiqueta={etiqueta} chica={chica} />
        <span className={cx(pie, "left-2")}>{cargando ? "Buscando imagen satelital…" : "Sin pasada limpia: vista ilustrativa"}</span>
      </div>
    );
  }
  return (
    <div className={cx("relative w-full", chica ? "aspect-square" : "aspect-[16/10]")}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={img.png} alt={`Imagen satelital de ${campo.nombre}, ${etiqueta}`} className="absolute inset-0 h-full w-full object-cover" />
      {/* Recuadro: área aproximada del lote dentro de la imagen (la imagen cubre 1,7 veces su lado) */}
      <div className={cx("absolute left-1/2 top-1/2 aspect-square -translate-x-1/2 -translate-y-1/2 rounded-sm border-2 border-dashed border-white/80", "w-[59%]")} />
      <span className={cx("absolute left-2 top-2 rounded-md bg-black/55 px-2 py-0.5 font-medium text-white", chica ? "text-[10px]" : "text-[11.5px]")}>{etiqueta}</span>
      <span className={cx(pie, "right-2")}>
        {img.sensor} · {fechaCorta(img.fecha)}
      </span>
    </div>
  );
}
