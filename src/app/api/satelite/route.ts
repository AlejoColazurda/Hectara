import { imagenDelMes } from "@/lib/satelite";

// GET /api/satelite?lat=-33.255&lng=-62.245&ha=200&mes=2024-07
// Devuelve la mejor imagen satelital real del mes (sin nubes) o { imagen: null }.
export async function GET(req: Request) {
  const u = new URL(req.url);
  const lat = Number(u.searchParams.get("lat"));
  const lng = Number(u.searchParams.get("lng"));
  const ha = Number(u.searchParams.get("ha") ?? 100);
  const mes = u.searchParams.get("mes") ?? "";
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180 || !/^20\d{2}-(0[1-9]|1[0-2])$/.test(mes)) {
    return Response.json({ error: "Parámetros inválidos" }, { status: 400 });
  }
  const imagen = await imagenDelMes(lat, lng, Number.isFinite(ha) ? ha : 100, mes);
  // Las imágenes de meses pasados no cambian: la CDN de Vercel las guarda un mes.
  return Response.json({ imagen }, { headers: { "Cache-Control": imagen ? "public, max-age=86400, s-maxage=2592000" : "public, max-age=3600, s-maxage=3600" } });
}
