// Imágenes satelitales reales por mes (solo servidor).
// Fuente: NASA GIBS, capas HLS (Harmonized Landsat + Sentinel-2, 30 m/píxel). Sin key.
// Para cada mes se prueban varias pasadas y se elige la que muestra más lote y menos nube.
import { PNG } from "pngjs";

const WMS = "https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi";
const CAPAS = { S30: "HLS_S30_Nadir_BRDF_Adjusted_Reflectance", L30: "HLS_L30_Nadir_BRDF_Adjusted_Reflectance" } as const;
const DIAS = [2, 5, 8, 11, 14, 17, 20, 23, 26]; // fechas a probar dentro del mes
const LADO = 320; // px de la imagen devuelta

export interface ImagenSatelital {
  fecha: string; // AAAA-MM-DD de la pasada elegida
  sensor: "Sentinel-2" | "Landsat";
  nubes: number; // 0-1, estimado
  png: string; // data URL
}

// Bounding box alrededor del centro, proporcional a la superficie del lote.
export function bbox(lat: number, lng: number, hectareas: number) {
  const ladoM = Math.sqrt(Math.max(10, hectareas) * 10_000) * 1.7;
  const dLat = ladoM / 2 / 111_000;
  const dLng = dLat / Math.cos((lat * Math.PI) / 180);
  return [lat - dLat, lng - dLng, lat + dLat, lng + dLng].map((v) => v.toFixed(5)).join(",");
}

// Puntaje: 1 = lote entero visible y sin nubes. Las nubes son píxeles muy claros;
// sus sombras, muy oscuros. Imágenes con huecos (fuera de la pasada) se descartan.
function puntaje(buf: Buffer): { valor: number; nubes: number } {
  const png = PNG.sync.read(buf);
  const { data, width, height } = png;
  let validos = 0;
  let claros = 0;
  let oscuros = 0;
  const paso = 4; // muestreo cada 4 píxeles
  let total = 0;
  for (let y = 0; y < height; y += paso) {
    for (let x = 0; x < width; x += paso) {
      total++;
      const i = (y * width + x) * 4;
      if (data[i + 3] === 0) continue;
      validos++;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      if (r > 185 && g > 185 && b > 185) claros++;
      else if (r + g + b < 120) oscuros++;
    }
  }
  if (validos < total * 0.8) return { valor: -1, nubes: 1 };
  const nubes = claros / validos;
  return { valor: 1 - nubes - oscuros / validos, nubes };
}

// Tope de pedidos simultáneos hacia la NASA por instancia (no limita al usuario: solo encola).
const MAX_EN_VUELO = 12;
let enVuelo = 0;
const espera: (() => void)[] = [];
async function turno() {
  if (enVuelo < MAX_EN_VUELO) {
    enVuelo++;
    return;
  }
  await new Promise<void>((ok) => espera.push(ok));
  enVuelo++;
}
function liberar() {
  enVuelo--;
  espera.shift()?.();
}

async function pedir(capa: keyof typeof CAPAS, caja: string, fecha: string): Promise<Buffer | null> {
  await turno();
  try {
    return await pedirDirecto(capa, caja, fecha);
  } finally {
    liberar();
  }
}

async function pedirDirecto(capa: keyof typeof CAPAS, caja: string, fecha: string): Promise<Buffer | null> {
  const url = `${WMS}?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&LAYERS=${CAPAS[capa]}&CRS=EPSG:4326&BBOX=${caja}&WIDTH=${LADO}&HEIGHT=${LADO}&FORMAT=image/png&TIME=${fecha}&STYLES=`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(20_000) });
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    return buf.length < 2_000 ? null : buf; // ~1 KB = imagen vacía (sin pasada ese día)
  } catch {
    return null;
  }
}

const cache = new Map<string, ImagenSatelital | null>();
const MAX_CACHE = 400;

export async function imagenDelMes(lat: number, lng: number, hectareas: number, mes: string): Promise<ImagenSatelital | null> {
  const caja = bbox(lat, lng, hectareas);
  const clave = `${caja}|${mes}`;
  if (cache.has(clave)) return cache.get(clave)!;

  let mejor: { valor: number; nubes: number; buf: Buffer; fecha: string; capa: keyof typeof CAPAS } | null = null;
  // De a tandas de 3 días (6 pedidos en paralelo); corta apenas encuentra una pasada limpia.
  for (let t = 0; t < DIAS.length; t += 3) {
    const pedidos = DIAS.slice(t, t + 3).flatMap((d) => {
      const fecha = `${mes}-${String(d).padStart(2, "0")}`;
      return (Object.keys(CAPAS) as (keyof typeof CAPAS)[]).map(async (capa) => {
        const buf = await pedir(capa, caja, fecha);
        if (!buf) return null;
        try {
          return { ...puntaje(buf), buf, fecha, capa };
        } catch {
          return null;
        }
      });
    });
    for (const r of await Promise.all(pedidos)) if (r && (!mejor || r.valor > mejor.valor)) mejor = r;
    if (mejor && mejor.valor >= 0.97) break;
  }

  const resultado: ImagenSatelital | null =
    mejor && mejor.valor >= 0.6
      ? { fecha: mejor.fecha, sensor: mejor.capa === "S30" ? "Sentinel-2" : "Landsat", nubes: Math.round(mejor.nubes * 100) / 100, png: `data:image/png;base64,${mejor.buf.toString("base64")}` }
      : null;
  cache.delete(clave);
  cache.set(clave, resultado);
  if (cache.size > MAX_CACHE) cache.delete(cache.keys().next().value!);
  return resultado;
}
