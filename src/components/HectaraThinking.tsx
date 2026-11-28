/**
 * HectaraThinking — "IA pensando" loader for the Hectara mark.
 *
 * Pure SVG + CSS keyframes. No animation libraries.
 * The five bars fill left-to-right like furrows; the middle bar leads,
 * then the adjacent pair, then the outer pair. Loop is 1.4s and seamless.
 * Prefers-reduced-motion: the mark stays static (no motion).
 *
 * Variants
 *   "mark" — outlined isotipo (default). Best at ~56px+ (chat hero).
 *   "app"  — filled brand tile. Preferred at 20–24px (sidebar).
 *
 * Props
 *   size   — CSS length in px (number) or any CSS size (string). Default 56.
 *   color  — "mark": middle-bar accent (default #2E7D4A).
 *            "app":  tile fill (default #1E4D33).
 *   barColor, outlineColor — optional overrides.
 *   title  — accessible label. Default "Hectara está pensando".
 */
import type { CSSProperties } from "react";

export type HectaraThinkingProps = {
  size?: number | string;
  color?: string;
  barColor?: string;
  outlineColor?: string;
  variant?: "mark" | "app";
  title?: string;
  className?: string;
  style?: CSSProperties;
};

const ACCENT = "#2E7D4A";
const BRAND = "#1E4D33";
const GRAY = "#8A8F86";
const CANVAS = "#F5F4EE";
const DURATION = "1.4s";

export function HectaraThinking({
  size = 56,
  color,
  barColor,
  outlineColor,
  variant = "mark",
  title = "Hectara está pensando",
  className,
  style,
}: HectaraThinkingProps) {
  const isApp = variant === "app";
  const accent = color ?? (isApp ? BRAND : ACCENT);
  const bars = barColor ?? (isApp ? CANVAS : GRAY);
  const outline = outlineColor ?? GRAY;
  const tile = isApp ? accent : undefined;
  const mid = isApp ? bars : accent;
  const dim = typeof size === "number" ? `${size}px` : size;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 96 96"
      width={dim}
      height={dim}
      fill="none"
      role="img"
      aria-label={title}
      className={className}
      style={{ display: "block", ...style }}
    >
      <title>{title}</title>
      <style>{`
        .ht-bar {
          transform-box: fill-box;
          transform-origin: 0% 50%;
          animation: ht-furrow-mid ${DURATION} ease-in-out infinite;
        }
        .ht-bar-2,
        .ht-bar-4 { animation-name: ht-furrow-adj; }
        .ht-bar-1,
        .ht-bar-5 { animation-name: ht-furrow-out; }
        @keyframes ht-furrow-mid {
          0%, 100% { transform: scaleX(0.36); opacity: 0.45; }
          20%, 36% { transform: scaleX(1); opacity: 1; }
        }
        @keyframes ht-furrow-adj {
          0%, 12%, 100% { transform: scaleX(0.36); opacity: 0.45; }
          32%, 48% { transform: scaleX(1); opacity: 1; }
        }
        @keyframes ht-furrow-out {
          0%, 24%, 100% { transform: scaleX(0.36); opacity: 0.45; }
          44%, 60% { transform: scaleX(1); opacity: 1; }
        }
        @media (prefers-reduced-motion: reduce) {
          .ht-bar,
          .ht-bar-1,
          .ht-bar-2,
          .ht-bar-4,
          .ht-bar-5 {
            animation: none;
            opacity: 1;
            transform: none;
          }
        }
      `}</style>
      {isApp ? (
        <rect x="0" y="0" width="96" height="96" rx="14" ry="14" fill={tile} />
      ) : (
        <rect
          x="1.5"
          y="1.5"
          width="93"
          height="93"
          rx="12.5"
          ry="12.5"
          stroke={outline}
          strokeWidth="3"
        />
      )}
      <rect className="ht-bar ht-bar-1" x="12" y="12" width="72" height="8" rx="4" fill={bars} />
      <rect className="ht-bar ht-bar-2" x="12" y="28" width="72" height="8" rx="4" fill={bars} />
      <rect className="ht-bar ht-bar-3" x="12" y="44" width="72" height="8" rx="4" fill={mid} />
      <rect className="ht-bar ht-bar-4" x="12" y="60" width="72" height="8" rx="4" fill={bars} />
      <rect className="ht-bar ht-bar-5" x="12" y="76" width="72" height="8" rx="4" fill={bars} />
    </svg>
  );
}

export default HectaraThinking;
