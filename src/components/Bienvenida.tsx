import { SignIn } from "@clerk/nextjs";
import { CloudRain, FileText, Landmark, Play, ShieldCheck, TrendingDown } from "lucide-react";

// Pantalla de entrada: iniciar sesión (Google, Microsoft, mail) o probar sin cuenta.
export default function Bienvenida({ onProbar }: { onProbar: () => void }) {
  return (
    <div className="flex min-h-screen flex-col bg-canvas lg:flex-row">
      <section className="flex flex-1 flex-col justify-center px-8 py-12 lg:px-16">
        <div className="mx-auto w-full max-w-[520px]">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand text-white">
              <ShieldCheck size={22} />
            </span>
            <span className="text-xl font-semibold tracking-tight">Hectara</span>
          </div>
          <h1 className="mt-8 text-[34px] font-semibold leading-tight tracking-tight sm:text-[40px]">Si alquilás tu campo, medí cuánta plata en suelo perdés.</h1>
          <p className="mt-4 text-[16px] leading-relaxed text-muted">
            Hectara cruza satélite, balance de nutrientes y precios de hoy para decirte cuántos dólares se lleva cada campaña y cómo protegerlos en el próximo contrato.
          </p>
          <ul className="mt-8 space-y-3 text-[14.5px]">
            {[
              [<TrendingDown key="a" size={16} />, "Pérdida de suelo en US$/ha y contra lo que cobrás de alquiler"],
              [<CloudRain key="b" size={16} />, "Clima del lote, pizarra de Rosario y dólar BCRA en vivo"],
              [<Landmark key="c" size={16} />, "Scoring de tus arrendatarios campaña a campaña"],
              [<FileText key="d" size={16} />, "Anexo contractual con cláusulas de reposición y rotación"],
            ].map(([icono, texto], i) => (
              <li key={i} className="flex items-center gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand">{icono}</span>
                {texto}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="flex flex-1 flex-col items-center justify-center border-t border-line bg-surface px-6 py-12 lg:border-l lg:border-t-0">
        <div className="flex w-full max-w-[400px] flex-col items-center">
          <SignIn routing="hash" withSignUp fallbackRedirectUrl="/" />
          <div className="my-5 flex w-full items-center gap-3 text-xs text-faint">
            <span className="h-px flex-1 bg-line" /> o <span className="h-px flex-1 bg-line" />
          </div>
          <button
            onClick={onProbar}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-line-strong bg-surface px-4 py-3 text-[15px] font-medium hover:border-brand/50 hover:text-brand"
          >
            <Play size={16} /> Probar sin cuenta
          </button>
          <p className="mt-2 text-center text-xs text-faint">Entrás con un caso de ejemplo. Lo que hagas queda solo en este navegador.</p>
        </div>
      </section>
    </div>
  );
}
