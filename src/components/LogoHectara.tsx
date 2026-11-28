// Isotipo de Hectara: cinco surcos en un cuadrado redondeado (kit de marca, public/marca/).
// "app": tile verde brand con surcos claros (sidebar, avatar, íconos chicos).
// "mark": contorno gris con el surco del medio en verde (hero, tamaños de 56 px en adelante).
export default function LogoHectara({ size = 28, variante = "app", className }: { size?: number; variante?: "app" | "mark"; className?: string }) {
  const app = variante === "app";
  const barra = app ? "#F5F4EE" : "#8A8F86";
  return (
    <svg viewBox="0 0 96 96" width={size} height={size} fill="none" role="img" aria-label="Hectara" className={className} style={{ display: "block" }}>
      {app ? <rect width="96" height="96" rx="14" fill="#1E4D33" /> : <rect x="1.5" y="1.5" width="93" height="93" rx="12.5" stroke="#8A8F86" strokeWidth="3" />}
      {[12, 28, 44, 60, 76].map((y) => (
        <rect key={y} x="12" y={y} width="72" height="8" rx="4" fill={y === 44 && !app ? "#2E7D4A" : barra} />
      ))}
    </svg>
  );
}
