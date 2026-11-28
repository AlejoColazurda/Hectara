import "leaflet/dist/leaflet.css";
import { Crosshair, Search, Undo2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type * as L from "leaflet";
import { geocodificar } from "@/lib/geocodificar";

export interface LoteDibujado {
  puntos: [number, number][]; // [lat, lng]
  hectareas: number;
  centro: { lat: number; lng: number };
}

// Superficie de un polígono chico en hectáreas (proyección local en metros + fórmula del área).
export function hectareasDe(puntos: [number, number][]) {
  if (puntos.length < 3) return 0;
  const lat0 = (puntos.reduce((s, p) => s + p[0], 0) / puntos.length) * (Math.PI / 180);
  const xy = puntos.map(([la, ln]) => [ln * 111_320 * Math.cos(lat0), la * 110_540]);
  let a = 0;
  for (let i = 0; i < xy.length; i++) {
    const [x1, y1] = xy[i];
    const [x2, y2] = xy[(i + 1) % xy.length];
    a += x1 * y2 - x2 * y1;
  }
  return Math.abs(a) / 2 / 10_000;
}

// Convierte el contorno real en la silueta 0-100 que usa la app para dibujar el lote.
export function siluetaDe(puntos: [number, number][]) {
  const lats = puntos.map((p) => p[0]);
  const lngs = puntos.map((p) => p[1]);
  const [minLa, maxLa, minLn, maxLn] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
  const escala = Math.max(maxLa - minLa, (maxLn - minLn) * Math.cos((minLa * Math.PI) / 180)) || 1;
  return puntos
    .map(([la, ln]) => {
      const x = 10 + (((ln - minLn) * Math.cos((minLa * Math.PI) / 180)) / escala) * 80;
      const y = 10 + ((maxLa - la) / escala) * 80;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

interface Props {
  localidad: string;
  onCambio: (lote: LoteDibujado | null) => void;
}

// Mapa satelital (Esri World Imagery, sin key) para ubicar el campo y marcar su contorno con clics.
export default function MapaLote({ localidad, onCambio }: Props) {
  const div = useRef<HTMLDivElement>(null);
  const mapa = useRef<L.Map | null>(null);
  const capa = useRef<L.LayerGroup | null>(null);
  const lib = useRef<typeof L | null>(null);
  const [puntos, setPuntos] = useState<[number, number][]>([]);
  const [buscando, setBuscando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  // Crea el mapa una sola vez (Leaflet necesita window: se importa recién en el navegador).
  useEffect(() => {
    let vivo = true;
    (async () => {
      const Lf = await import("leaflet");
      if (!vivo || !div.current || mapa.current) return;
      lib.current = Lf;
      const m = Lf.map(div.current, { center: [-33.4, -61.6], zoom: 7, zoomControl: true, attributionControl: true });
      Lf.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
        maxZoom: 18,
        attribution: "Imágenes: Esri, Maxar, Earthstar Geographics y la comunidad GIS",
      }).addTo(m);
      Lf.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}", { maxZoom: 18 }).addTo(m);
      capa.current = Lf.layerGroup().addTo(m);
      m.on("click", (e: L.LeafletMouseEvent) => setPuntos((p) => [...p, [Math.round(e.latlng.lat * 1e6) / 1e6, Math.round(e.latlng.lng * 1e6) / 1e6]]));
      mapa.current = m;
    })();
    return () => {
      vivo = false;
      mapa.current?.remove();
      mapa.current = null;
    };
  }, []);

  // Redibuja el contorno y avisa al formulario cada vez que cambian los puntos.
  useEffect(() => {
    const Lf = lib.current;
    const g = capa.current;
    if (!Lf || !g) return;
    g.clearLayers();
    if (puntos.length >= 2) Lf.polygon(puntos, { color: "#ffffff", weight: 2, fillColor: "#2E7D4A", fillOpacity: 0.35 }).addTo(g);
    for (const p of puntos) Lf.circleMarker(p, { radius: 4, color: "#ffffff", weight: 2, fillColor: "#1E4D33", fillOpacity: 1 }).addTo(g);
    if (puntos.length >= 3) {
      const centro = { lat: puntos.reduce((s, p) => s + p[0], 0) / puntos.length, lng: puntos.reduce((s, p) => s + p[1], 0) / puntos.length };
      onCambio({ puntos, hectareas: Math.round(hectareasDe(puntos)), centro });
    } else onCambio(null);
    // onCambio cambia en cada render del padre; solo importa reaccionar a los puntos.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puntos]);

  const buscar = async () => {
    if (!localidad.trim() || !mapa.current) return;
    setBuscando(true);
    setAviso(null);
    const u = await geocodificar(localidad);
    setBuscando(false);
    if (!u) {
      setAviso("No encontré esa localidad. Probá con \"Pueblo, Provincia\" o mové el mapa a mano.");
      return;
    }
    // geocodificar corre ~4 km hacia el campo; acá se centra en el pueblo para orientarse.
    mapa.current.flyTo([u.lat + 0.03, u.lng + 0.03], 13, { duration: 1 });
  };

  const hectareas = Math.round(hectareasDe(puntos));
  return (
    <div className="col-span-2 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={buscar} disabled={!localidad.trim() || buscando} className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong px-3 py-1.5 text-[13px] font-medium hover:bg-subtle disabled:opacity-40">
          <Search size={14} /> {buscando ? "Buscando…" : "Ir a la localidad"}
        </button>
        <span className="flex items-center gap-1 text-xs text-faint">
          <Crosshair size={12} /> Hacé clic en las esquinas del lote para marcar el contorno
        </span>
      </div>
      <div className="relative overflow-hidden rounded-xl border border-line">
        <div ref={div} className="h-64 w-full bg-[#1d241e]" />
        {puntos.length > 0 && (
          <div className="absolute bottom-2 left-2 z-[500] flex gap-1">
            <button type="button" onClick={() => setPuntos((p) => p.slice(0, -1))} className="inline-flex items-center gap-1 rounded-md bg-white/95 px-2 py-1 text-xs font-medium shadow hover:bg-white">
              <Undo2 size={12} /> Deshacer
            </button>
            <button type="button" onClick={() => setPuntos([])} className="inline-flex items-center gap-1 rounded-md bg-white/95 px-2 py-1 text-xs font-medium shadow hover:bg-white">
              <X size={12} /> Borrar
            </button>
          </div>
        )}
        {puntos.length >= 3 && (
          <span className="absolute right-2 top-2 z-[500] rounded-md bg-brand px-2.5 py-1 text-[13px] font-semibold text-white shadow">{hectareas.toLocaleString("es-AR")} ha</span>
        )}
      </div>
      {aviso && <p className="text-xs text-red">{aviso}</p>}
      <p className="text-[11px] text-faint">
        {puntos.length < 3 ? `${puntos.length} de 3 puntos mínimos` : "Contorno listo: la superficie y la ubicación se completan solas."} · Imágenes: Esri, Maxar, Earthstar Geographics y la comunidad GIS
      </p>
    </div>
  );
}
