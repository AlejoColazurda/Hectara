// Fuentes de datos externas (solo servidor). Si una falla, devuelve null y la app sigue.
// - Open-Meteo: clima (pronóstico y lluvia histórica) por coordenadas del campo. Sin key.
// - BCRA: dólar oficial (estadísticas cambiarias). Sin key.
// - Bolsa de Comercio de Rosario: precios pizarra en $/t (se lee la página pública).

const TTL_MS = 30 * 60_000; // 30 minutos de caché en memoria por instancia
const MAX_ENTRADAS = 500;
const cache = new Map<string, { hasta: number; valor: unknown }>();

async function conCache<T>(clave: string, fn: () => Promise<T>): Promise<T> {
  const c = cache.get(clave);
  if (c && c.hasta > Date.now()) return c.valor as T;
  const valor = await fn();
  if (valor !== null) {
    cache.delete(clave);
    cache.set(clave, { hasta: Date.now() + TTL_MS, valor });
    // Tope de memoria: primero salen las vencidas y, si no alcanza, las más viejas.
    if (cache.size > MAX_ENTRADAS) {
      const ahora = Date.now();
      for (const [k, v] of cache) if (v.hasta <= ahora) cache.delete(k);
      for (const k of cache.keys()) {
        if (cache.size <= MAX_ENTRADAS) break;
        cache.delete(k);
      }
    }
  }
  return valor;
}

async function getJson(url: string, ms = 12_000) {
  const res = await fetch(url, { signal: AbortSignal.timeout(ms), headers: { "User-Agent": "Hectara/1.0" } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

const iso = (d: Date) => d.toISOString().slice(0, 10);

// ---------- Clima (Open-Meteo) ----------
export interface Clima {
  fuente: "Open-Meteo";
  pronostico: { fecha: string; lluviaMm: number; probLluviaPct: number | null; maxC: number; minC: number }[];
  lluviaProx7DiasMm: number;
  lluvia12MesesMm: number;
  lluviaPorMes: { mes: string; mm: number }[];
  diasLluviaFuerte12Meses: number; // días con más de 50 mm
}

export function clima(lat: number, lng: number): Promise<Clima | null> {
  const k = `clima:${lat.toFixed(2)},${lng.toFixed(2)}`;
  return conCache(k, async () => {
    try {
      const tz = "America%2FArgentina%2FBuenos_Aires";
      const hoy = new Date();
      const fin = new Date(hoy.getTime() - 6 * 86_400_000); // el histórico tiene ~5 días de demora
      const ini = new Date(fin.getTime() - 365 * 86_400_000);
      const [p, h] = await Promise.all([
        getJson(
          `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&daily=precipitation_sum,precipitation_probability_max,temperature_2m_max,temperature_2m_min&timezone=${tz}&forecast_days=7`,
        ),
        getJson(`https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lng}&start_date=${iso(ini)}&end_date=${iso(fin)}&daily=precipitation_sum&timezone=${tz}`, 20_000),
      ]);
      const pronostico = (p.daily.time as string[]).map((fecha, i) => ({
        fecha,
        lluviaMm: Number(p.daily.precipitation_sum[i] ?? 0),
        probLluviaPct: p.daily.precipitation_probability_max?.[i] ?? null,
        maxC: Number(p.daily.temperature_2m_max[i]),
        minC: Number(p.daily.temperature_2m_min[i]),
      }));
      const porMes = new Map<string, number>();
      let total = 0;
      let fuertes = 0;
      (h.daily.time as string[]).forEach((fecha, i) => {
        const mm = Number(h.daily.precipitation_sum[i] ?? 0);
        total += mm;
        if (mm > 50) fuertes++;
        porMes.set(fecha.slice(0, 7), (porMes.get(fecha.slice(0, 7)) ?? 0) + mm);
      });
      return {
        fuente: "Open-Meteo" as const,
        pronostico,
        lluviaProx7DiasMm: Math.round(pronostico.reduce((s, d) => s + d.lluviaMm, 0)),
        lluvia12MesesMm: Math.round(total),
        lluviaPorMes: [...porMes].map(([mes, mm]) => ({ mes, mm: Math.round(mm) })),
        diasLluviaFuerte12Meses: fuertes,
      };
    } catch {
      return null;
    }
  });
}

// ---------- Dólar oficial (BCRA) ----------
export interface Dolar {
  fuente: "BCRA";
  fecha: string;
  pesosPorUsd: number;
}

export function dolarOficial(): Promise<Dolar | null> {
  return conCache("dolar", async () => {
    try {
      const j = await getJson("https://api.bcra.gob.ar/estadisticascambiarias/v1.0/Cotizaciones/USD");
      const r = j.results?.[0];
      const v = Number(r?.detalle?.[0]?.tipoCotizacion);
      return v > 0 ? { fuente: "BCRA" as const, fecha: String(r.fecha), pesosPorUsd: v } : null;
    } catch {
      return null;
    }
  });
}

// ---------- Pizarra Rosario (BCR) ----------
export interface Pizarra {
  fuente: "Bolsa de Comercio de Rosario";
  fecha: string;
  pesosPorTn: Partial<Record<"Soja" | "Maíz" | "Trigo" | "Girasol" | "Sorgo", number>>;
  variacionSemanalPct: Partial<Record<"Soja" | "Maíz" | "Trigo" | "Girasol" | "Sorgo", number>>;
}

const BCR_URL = "https://www.bcr.com.ar/es/mercados/mercado-de-granos/cotizaciones/cotizaciones-locales-0";

export function pizarraRosario(): Promise<Pizarra | null> {
  return conCache("pizarra", async () => {
    try {
      const res = await fetch(BCR_URL, { signal: AbortSignal.timeout(15_000), headers: { "User-Agent": "Mozilla/5.0 (Hectara)" } });
      if (!res.ok) return null;
      const texto = (await res.text())
        .replace(/<[^>]+>/g, " | ")
        .replace(/&nbsp;/g, " ")
        .replace(/&([aeiou])acute;/g, (_, v: string) => ({ a: "á", e: "é", i: "í", o: "ó", u: "ú" })[v] ?? v)
        .replace(/&#(\d+);/g, (_, n: string) => String.fromCharCode(Number(n)))
        .replace(/\s+/g, " ");
      const fechas = [...texto.matchAll(/(\d{2}\/\d{2}\/\d{4})/g)].map((m) => m[1]);
      const aNum = (s: string) => Number(s.replace(/\./g, "").replace(",", "."));
      const pesosPorTn: Pizarra["pesosPorTn"] = {};
      const variacionSemanalPct: Pizarra["variacionSemanalPct"] = {};
      for (const [prod, re] of [
        ["Soja", /Soja \| \| Soybean/],
        ["Maíz", /Maíz \| \| Yellow corn/],
        ["Trigo", /Trigo \| \| Wheat/],
        ["Girasol", /Girasol \| \| Sunseed/],
        ["Sorgo", /Sorgo \| \| Grain sorghum/],
      ] as const) {
        const m = re.exec(texto);
        if (!m) continue;
        const tramo = texto.slice(m.index, m.index + 400);
        const valores = [...tramo.matchAll(/\$ ([\d.]+,\d{2})|S\/C/g)].slice(0, 5).map((v) => (v[1] ? aNum(v[1]) : null));
        if (valores[0]) pesosPorTn[prod] = valores[0];
        const ultimo = valores.filter((v): v is number => v !== null);
        if (ultimo.length >= 2) variacionSemanalPct[prod] = Math.round(((ultimo[0] / ultimo[ultimo.length - 1]) - 1) * 1000) / 10;
      }
      if (!pesosPorTn.Soja) return null;
      return { fuente: "Bolsa de Comercio de Rosario" as const, fecha: fechas[0] ?? "", pesosPorTn, variacionSemanalPct };
    } catch {
      return null;
    }
  });
}

// ---------- Mercado combinado ----------
export interface Mercado {
  dolar: Dolar | null;
  pizarra: Pizarra | null;
  usdPorTnSoja: number | null;
  usdPorQqSoja: number | null; // 1 quintal = 100 kg
}

export async function mercado(): Promise<Mercado> {
  const [dolar, pizarra] = await Promise.all([dolarOficial(), pizarraRosario()]);
  const usdPorTnSoja = dolar && pizarra?.pesosPorTn.Soja ? pizarra.pesosPorTn.Soja / dolar.pesosPorUsd : null;
  return { dolar, pizarra, usdPorTnSoja: usdPorTnSoja && Math.round(usdPorTnSoja * 10) / 10, usdPorQqSoja: usdPorTnSoja && Math.round(usdPorTnSoja) / 10 };
}
