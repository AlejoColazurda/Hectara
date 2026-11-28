import { ChevronDown, ChevronsUpDown, FileText, Gauge, PanelLeft, Search, ShieldCheck, SquarePen } from "lucide-react";
import { useState } from "react";
import { campos, conversaciones, propietaria } from "@/data/campos";
import { cx } from "./ui";

export type Seccion = "chat" | "contratos" | "scoring";

interface Props {
  seccion: Seccion;
  onSeccion: (s: Seccion) => void;
  onNuevoChat: () => void;
  onAbrirConversacion: (titulo: string, campoId?: string) => void;
  collapsed: boolean;
  onToggle: () => void;
}

export default function Sidebar({ seccion, onSeccion, onNuevoChat, onAbrirConversacion, collapsed, onToggle }: Props) {
  const [abiertos, setAbiertos] = useState<Record<string, boolean>>({ "el-ombu": true, "la-esperanza": true, "san-ramon": false, sin: true });

  if (collapsed) {
    return (
      <aside className="flex w-14 shrink-0 flex-col items-center gap-2 border-r border-line bg-sidebar py-3">
        <IconBtn label="Abrir menú" onClick={onToggle}>
          <PanelLeft size={18} />
        </IconBtn>
        <IconBtn label="Nuevo chat" onClick={onNuevoChat}>
          <SquarePen size={18} />
        </IconBtn>
        <IconBtn label="Contratos" onClick={() => onSeccion("contratos")} active={seccion === "contratos"}>
          <FileText size={18} />
        </IconBtn>
        <IconBtn label="Scoring" onClick={() => onSeccion("scoring")} active={seccion === "scoring"}>
          <Gauge size={18} />
        </IconBtn>
      </aside>
    );
  }

  const grupos = [
    ...campos.map((c) => ({ id: c.id, titulo: c.nombre, items: conversaciones.filter((x) => x.campoId === c.id) })),
    { id: "sin", titulo: "Sin campo", items: conversaciones.filter((x) => !x.campoId) },
  ];

  return (
    <aside className="flex w-[264px] shrink-0 flex-col border-r border-line bg-sidebar">
      <div className="flex h-14 items-center justify-between px-3">
        <div className="flex items-center gap-2 pl-1">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand text-white">
            <ShieldCheck size={16} />
          </span>
          <span className="text-[15px] font-semibold tracking-tight">SueloSeguro</span>
        </div>
        <IconBtn label="Cerrar menú" onClick={onToggle}>
          <PanelLeft size={18} />
        </IconBtn>
      </div>

      <nav className="flex flex-col gap-0.5 px-2 pt-1">
        <NavItem icon={<SquarePen size={17} />} onClick={onNuevoChat}>
          Nuevo chat
        </NavItem>
        <NavItem icon={<Search size={17} />} onClick={() => onSeccion("chat")}>
          Buscar
        </NavItem>
        <NavItem icon={<FileText size={17} />} active={seccion === "contratos"} onClick={() => onSeccion("contratos")}>
          Contratos
        </NavItem>
        <NavItem icon={<Gauge size={17} />} active={seccion === "scoring"} onClick={() => onSeccion("scoring")}>
          Scoring
        </NavItem>
      </nav>

      <div className="mt-5 flex-1 overflow-y-auto px-2 pb-4">
        {grupos.map((g) => (
          <div key={g.id} className="mb-3">
            <button
              onClick={() => setAbiertos((a) => ({ ...a, [g.id]: !a[g.id] }))}
              className="flex w-full items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-faint hover:text-muted"
            >
              {g.titulo}
              <ChevronDown size={13} className={cx("transition-transform", !abiertos[g.id] && "-rotate-90")} />
            </button>
            {abiertos[g.id] &&
              g.items.map((c) => (
                <button
                  key={c.id}
                  onClick={() => onAbrirConversacion(c.titulo, c.campoId)}
                  className="block w-full truncate rounded-lg px-2 py-1.5 text-left text-[13.5px] text-ink/85 hover:bg-black/[0.04]"
                  title={c.titulo}
                >
                  {c.titulo}
                </button>
              ))}
          </div>
        ))}
      </div>

      <div className="border-t border-line p-2">
        <button className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 hover:bg-black/[0.04]">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-xs font-semibold text-white">
            {propietaria.iniciales}
          </span>
          <span className="flex-1 text-left">
            <span className="block text-[13.5px] font-medium leading-tight">{propietaria.nombre}</span>
            <span className="block text-xs text-faint">{propietaria.plan}</span>
          </span>
          <ChevronsUpDown size={15} className="text-faint" />
        </button>
      </div>
    </aside>
  );
}

function NavItem({ icon, children, active, onClick }: { icon: React.ReactNode; children: React.ReactNode; active?: boolean; onClick?: () => void }) {
  return (
    <button
      onClick={onClick}
      className={cx(
        "flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[14px] text-ink/90 hover:bg-black/[0.04]",
        active && "bg-black/[0.06] font-medium",
      )}
    >
      <span className="text-muted">{icon}</span>
      {children}
    </button>
  );
}

function IconBtn({ children, label, onClick, active }: { children: React.ReactNode; label: string; onClick: () => void; active?: boolean }) {
  return (
    <button
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cx("flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-black/[0.05]", active && "bg-black/[0.06] text-ink")}
    >
      {children}
    </button>
  );
}
