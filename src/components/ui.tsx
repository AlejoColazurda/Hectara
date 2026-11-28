import type { ReactNode } from "react";
import type { Semaforo } from "@/lib/agronomy";
import type { Campo } from "@/data/campos";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

export const SEMAFORO_STYLE: Record<Semaforo, { label: string; text: string; bg: string; ring: string; hex: string }> = {
  ROJO: { label: "Crítico", text: "text-red", bg: "bg-red-soft", ring: "border-red", hex: "#B93A2B" },
  AMARILLO: { label: "En alerta", text: "text-amber", bg: "bg-amber-soft", ring: "border-amber", hex: "#B87A0B" },
  VERDE: { label: "Saludable", text: "text-green", bg: "bg-green-soft", ring: "border-green", hex: "#2E7D4A" },
};

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("rounded-2xl border border-line bg-surface", className)}>{children}</div>;
}

export function Badge({
  children,
  tone = "neutral",
  icon,
}: {
  children: ReactNode;
  tone?: "neutral" | "brand" | "red" | "amber" | "green" | "water" | "accent";
  icon?: ReactNode;
}) {
  const t = {
    neutral: "bg-subtle text-muted border border-line",
    brand: "bg-brand-soft text-brand",
    red: "bg-red-soft text-red",
    amber: "bg-amber-soft text-amber",
    green: "bg-green-soft text-green",
    water: "bg-water-soft text-water",
    accent: "bg-accent-soft text-accent",
  }[tone];
  return (
    <span className={cx("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium", t)}>
      {icon}
      {children}
    </span>
  );
}

export function SemaforoLuces({ estado, size = 14 }: { estado: Semaforo; size?: number }) {
  const luces: [Semaforo, string][] = [
    ["ROJO", "bg-red"],
    ["AMARILLO", "bg-amber"],
    ["VERDE", "bg-green"],
  ];
  return (
    <div className="flex flex-col items-center gap-1.5 rounded-full bg-ink px-1.5 py-2" aria-label={`Semáforo ${estado}`}>
      {luces.map(([k, c]) => (
        <span key={k} className={cx("rounded-full", c, k === estado ? "opacity-100" : "opacity-25")} style={{ width: size, height: size }} />
      ))}
    </div>
  );
}

export function ScoreRing({ score, estado, size = 96 }: { score: number; estado: Semaforo; size?: number }) {
  const s = SEMAFORO_STYLE[estado];
  const r = size / 2 - 7;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#EEEBE2" strokeWidth={8} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={s.hex}
          strokeWidth={8}
          strokeLinecap="round"
          strokeDasharray={`${(score / 100) * c} ${c}`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={cx("font-semibold tracking-tight", s.text)} style={{ fontSize: size * 0.3, lineHeight: 1 }}>
          {score}
        </span>
        <span className="text-[11px] text-faint">de 100</span>
      </div>
    </div>
  );
}

export function LoteSilueta({ campo, className }: { campo: Campo; className?: string }) {
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className={cx("block", className)} aria-label={`Silueta del lote ${campo.nombre}`}>
      <rect width="100" height="100" fill="#EEF1E8" />
      <g stroke="#DDE2D4" strokeWidth="0.5">
        {[25, 50, 75].map((v) => (
          <g key={v}>
            <line x1="0" x2="100" y1={v} y2={v} />
            <line y1="0" y2="100" x1={v} x2={v} />
          </g>
        ))}
      </g>
      {campo.arroyo && <path d={campo.arroyo} fill="none" stroke="#2B6CB0" strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />}
      <polygon points={campo.poligono} fill="#1E4D33" fillOpacity="0.14" stroke="#1E4D33" strokeWidth="1.4" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return <p className="text-xs font-semibold uppercase tracking-[0.08em] text-faint">{children}</p>;
}
