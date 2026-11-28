// Convierte "Localidad, Provincia" en coordenadas con el geocodificador gratuito de Open-Meteo.
// Funciona en el servidor y en el navegador. Devuelve null si no encuentra la localidad.

export async function geocodificar(localidad: string): Promise<{ lat: number; lng: number; lugar: string } | null> {
  const [nombre, provincia] = localidad.split(",").map((s) => s.trim());
  if (!nombre) return null;
  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(nombre)}&count=10&language=es&countryCode=AR`;
    const res = await fetch(url, { signal: AbortSignal.timeout(8_000) });
    if (!res.ok) return null;
    const j = (await res.json()) as { results?: { name: string; admin1?: string; latitude: number; longitude: number }[] };
    const opciones = j.results ?? [];
    const norm = (s = "") => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    const r = (provincia && opciones.find((o) => norm(o.admin1).includes(norm(provincia)))) || opciones[0];
    if (!r) return null;
    // Las coordenadas son las del pueblo: se corren ~4 km hacia el campo para que el satélite
    // y el clima muestren lotes y no el casco urbano.
    return { lat: Math.round((r.latitude - 0.03) * 1000) / 1000, lng: Math.round((r.longitude - 0.03) * 1000) / 1000, lugar: `${r.name}${r.admin1 ? `, ${r.admin1.replace("Provincia de ", "")}` : ""}` };
  } catch {
    return null;
  }
}
