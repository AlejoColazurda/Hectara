import { Camera, Columns3, Pause, Play, Satellite, Video } from "lucide-react";
import { useEffect, useState } from "react";
import type { ImagenSatelital } from "@/lib/satelite";
import { getCampo, type Campo } from "@/data/campos";
import { camarasDe, type RegistroCamara } from "@/data/monitoreo";
import { fmtNum } from "@/lib/agronomy";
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

export default function MonitoreoLote({ campoId }: { campoId: string }) {
  const campo = getCampo(campoId);
  const serie = campo.ndviHistory;
  const registros = camarasDe(campoId);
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
        {modo === "camaras" && <VistaCamara registro={registro} hayCamaras={registros.length > 0} />}
      </div>

      {/* Leyenda del modo */}
      <div className="mt-2 flex min-h-[20px] flex-wrap items-center justify-between gap-2 text-[11.5px] text-faint">
        {modo === "satelite" ? (
          comparar ? (
            <span>Mismo mes (julio) en tres inviernos seguidos: el lote siempre sin cobertura.</span>
          ) : (
            <span>
              Imagen real NASA HLS (Landsat / Sentinel-2) · NDVI <span className="font-semibold text-ink">{fmtNum(punto.ndvi, 2)}</span>
            </span>
          )
        ) : (
          <span>{registro ? `${registro.camara} · ${mesLargo(registro.mes)}` : "Sin registros hasta este mes"}</span>
        )}
        {modo === "satelite" && (
          <button onClick={() => setComparar((v) => !v)} className={cx("inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-medium", comparar ? "bg-brand text-white" : "text-brand hover:bg-brand-soft")}>
            <Columns3 size={12} /> {comparar ? "Volver" : "Comparar inviernos"}
          </button>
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

function VistaCamara({ registro, hayCamaras }: { registro: RegistroCamara | null; hayCamaras: boolean }) {
  if (!hayCamaras) {
    return (
      <div className="flex aspect-[16/10] flex-col items-center justify-center gap-2 bg-subtle text-center">
        <Camera size={22} className="text-faint" />
        <p className="text-sm font-medium text-muted">Sin cámaras instaladas en este campo</p>
        <p className="max-w-[240px] text-xs text-faint">Las cámaras con IA registran qué se sembró, la cobertura de invierno y la erosión.</p>
      </div>
    );
  }
  if (!registro) {
    return (
      <div className="flex aspect-[16/10] items-center justify-center bg-subtle text-sm text-faint">Todavía no hay registros de cámara en esta fecha</div>
    );
  }
  return (
    <div className="relative aspect-[16/10] w-full bg-[#2a332b]">
      {registro.src ? (
        registro.tipo === "video" ? (
          <video src={registro.src} className="h-full w-full object-cover" autoPlay muted loop playsInline />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={registro.src} alt={registro.titulo} className="h-full w-full object-cover" />
        )
      ) : (
        <div className="flex h-full flex-col items-center justify-center gap-2 text-white/70">
          {registro.tipo === "video" ? <Video size={26} /> : <Camera size={26} />}
          <p className="text-xs">Imagen de la cámara en preparación</p>
        </div>
      )}
      <span className="absolute left-2 top-2 flex items-center gap-1.5 rounded-md bg-black/60 px-2 py-0.5 text-[11px] font-medium text-white">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red" /> {registro.camara}
      </span>
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent p-3 pt-8">
        <p className="text-[13px] font-semibold text-white">{registro.titulo}</p>
        {registro.deteccion && <p className="mt-0.5 inline-block rounded bg-white/15 px-1.5 py-0.5 text-[11px] text-white">IA: {registro.deteccion}</p>}
      </div>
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
