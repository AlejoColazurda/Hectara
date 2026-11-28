import { calcularBalance, puntajeSuelo, semaforo, type Balance, type Semaforo } from "@/lib/agronomy";
import type { Campo } from "@/data/campos";

export interface Diagnostico {
  balance: Balance;
  puntaje: number;
  semaforo: Semaforo;
  mesesSinCobertura: number; // últimos 12 meses con NDVI < 0,4
  ndviPromedio: number;
}

export const UMBRAL_COBERTURA = 0.4;

export function diagnosticar(campo: Campo): Diagnostico {
  const balance = calcularBalance(campo.campania, campo.hectareas);
  const ult12 = campo.ndviHistory.slice(-12);
  const conCobertura = ult12.filter((p) => p.ndvi >= UMBRAL_COBERTURA).length;
  const puntaje = puntajeSuelo({
    reposicionPct: balance.reposicionPct,
    mesesConCobertura: conCobertura,
    rotaGraminea: campo.factores.rotaGraminea,
    riesgoArroyo: campo.riesgoArroyo,
  });
  return {
    balance,
    puntaje,
    semaforo: semaforo(puntaje),
    mesesSinCobertura: 12 - conCobertura,
    ndviPromedio: campo.ndviHistory.reduce((s, p) => s + p.ndvi, 0) / campo.ndviHistory.length,
  };
}
