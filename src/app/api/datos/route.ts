import { clima, mercado } from "@/lib/fuentes";

// Datos externos para la interfaz: clima del campo (Open-Meteo) y mercado (BCR + BCRA).
// GET /api/datos?lat=-33.28&lng=-62.18
export async function GET(req: Request) {
  const u = new URL(req.url);
  const lat = Number(u.searchParams.get("lat"));
  const lng = Number(u.searchParams.get("lng"));
  const coordsOk = Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
  const [c, m] = await Promise.all([coordsOk ? clima(lat, lng) : Promise.resolve(null), mercado()]);
  return Response.json({ clima: c, mercado: m }, { headers: { "Cache-Control": "no-store" } });
}
