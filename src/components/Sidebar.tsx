import { CalendarClock, ChevronDown, Cloud, CloudCheck, CloudOff, LogIn, LogOut, ChevronsUpDown, FileText, Gauge, MapPin, MessageSquare, PanelLeft, Plus, Search, SquarePen } from "lucide-react";
import LogoHectara from "./LogoHectara";
import { useState } from "react";
import { campos, propietaria } from "@/data/campos";
import type { Chat } from "@/lib/almacen";
import { cx } from "./ui";

export type Seccion = "chat" | "contratos" | "scoring" | "tareas";

interface Props {
  seccion: Seccion;
  onSeccion: (s: Seccion) => void;
  onNuevoChat: () => void;
  chats: Chat[];
  chatActivoId: string | null;
  campoVista: string | null;
  onAbrirCampo: (campoId: string) => void;
  onAbrirChat: (chatId: string) => void;
  onCrearCampo: () => void;
  collapsed: boolean; // solo escritorio: barra angosta de iconos
  onToggle: () => void;
  mobileOpen: boolean; // solo celular: panel superpuesto
  onCloseMobile: () => void;
  usuario: { nombre: string; imagen?: string; email?: string } | null; // null = modo demo
  estadoGuardado: "ok" | "guardando" | "error" | null;
  onSalir: () => void;
}

export default function Sidebar(props: Props) {
  const { collapsed, mobileOpen, onCloseMobile, onToggle } = props;
  return (
    <>
      {/* Celular: oscurece el chat detrás del menú; tocar afuera lo cierra */}
      {mobileOpen && <button aria-label="Cerrar menú" onClick={onCloseMobile} className="fixed inset-0 z-40 bg-ink/45 backdrop-blur-[1px] md:hidden" />}
      {collapsed && <RailColapsado {...props} />}
      <PanelCompleto
        {...props}
        className={cx(
          "fixed inset-y-0 left-0 z-50 shadow-2xl transition-transform duration-200 md:shadow-none",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
          collapsed ? "md:hidden" : "md:static md:z-auto md:translate-x-0",
        )}
        onCerrar={() => (mobileOpen ? onCloseMobile() : onToggle())}
      />
    </>
  );
}

function RailColapsado({ seccion, onSeccion, onNuevoChat, onToggle, onCrearCampo }: Props) {
  return (
    <aside className="hidden w-14 shrink-0 flex-col items-center gap-2 border-r border-line bg-sidebar py-3 md:flex">
      <button onClick={onNuevoChat} title="Ir al inicio" aria-label="Hectara, ir al inicio" className="mb-1 rounded-lg p-1 hover:bg-subtle">
        <LogoHectara size={26} />
      </button>
      <IconBtn label="Abrir menú" onClick={onToggle}>
        <PanelLeft size={18} />
      </IconBtn>
      <IconBtn label="Nuevo chat" onClick={onNuevoChat}>
        <SquarePen size={18} />
      </IconBtn>
      <IconBtn label="Nuevo campo" onClick={onCrearCampo}>
        <Plus size={18} />
      </IconBtn>
      <IconBtn label="Contratos" onClick={() => onSeccion("contratos")} active={seccion === "contratos"}>
        <FileText size={18} />
      </IconBtn>
      <IconBtn label="Scoring" onClick={() => onSeccion("scoring")} active={seccion === "scoring"}>
        <Gauge size={18} />
      </IconBtn>
      <IconBtn label="Tareas" onClick={() => onSeccion("tareas")} active={seccion === "tareas"}>
        <CalendarClock size={18} />
      </IconBtn>
    </aside>
  );
}

function PanelCompleto({
  className,
  onCerrar,
  seccion,
  onSeccion,
  onNuevoChat,
  chats,
  chatActivoId,
  campoVista,
  onAbrirCampo,
  onAbrirChat,
  onCrearCampo,
  usuario,
  estadoGuardado,
  onSalir,
}: Props & { className: string; onCerrar: () => void }) {
  const [menuCuenta, setMenuCuenta] = useState(false);
  const [cerrados, setCerrados] = useState<Record<string, boolean>>({});
  const ordenados = [...chats].sort((a, b) => b.creado - a.creado);
  const sueltos = ordenados.filter((c) => !c.campoId);

  return (
    <aside className={cx("flex w-[272px] max-w-[85vw] shrink-0 flex-col border-r border-line bg-sidebar md:w-[264px]", className)}>
      <div className="flex h-14 items-center justify-between px-3">
        {/* Logo y nombre llevan a la página principal (el inicio del chat) */}
        <button onClick={onNuevoChat} title="Ir al inicio" aria-label="Hectara, ir al inicio" className="flex items-center gap-2 rounded-lg py-1 pl-1 pr-2 hover:bg-subtle">
          <LogoHectara size={26} />
          <span className="text-[15px] font-semibold tracking-tight">Hectara</span>
        </button>
        <IconBtn label="Cerrar menú" onClick={onCerrar}>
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
        <NavItem icon={<CalendarClock size={17} />} active={seccion === "tareas"} onClick={() => onSeccion("tareas")}>
          Tareas
        </NavItem>
      </nav>

      <div className="mt-4 flex-1 overflow-y-auto px-2 pb-4">
        <div className="mb-1 flex items-center justify-between px-2">
          <span className="text-xs font-semibold uppercase tracking-[0.08em] text-faint">Campos</span>
          <button onClick={onCrearCampo} title="Crear campo" aria-label="Crear campo" className="flex h-6 w-6 items-center justify-center rounded-md text-muted hover:bg-black/[0.06] hover:text-ink">
            <Plus size={15} />
          </button>
        </div>

        {campos.map((c) => {
          const propios = ordenados.filter((x) => x.campoId === c.id);
          const abierto = !cerrados[c.id];
          const activo = campoVista === c.id && seccion === "chat";
          return (
            <div key={c.id} className="mb-1">
              <div className={cx("group flex items-center rounded-lg", activo ? "bg-black/[0.07]" : "hover:bg-black/[0.04]")}>
                <button
                  onClick={() => setCerrados((x) => ({ ...x, [c.id]: abierto }))}
                  aria-label={abierto ? `Plegar ${c.nombre}` : `Desplegar ${c.nombre}`}
                  className="flex h-8 w-7 shrink-0 items-center justify-center text-faint hover:text-muted"
                >
                  <ChevronDown size={14} className={cx("transition-transform", !abierto && "-rotate-90")} />
                </button>
                <button onClick={() => onAbrirCampo(c.id)} className="flex min-w-0 flex-1 items-center gap-1.5 py-1.5 pr-1 text-left text-[13.5px] font-medium" title={`Abrir ${c.nombre}`}>
                  <MapPin size={13} className="shrink-0 text-brand" />
                  <span className="truncate">{c.nombre}</span>
                  <span className="ml-auto shrink-0 text-[11px] font-normal text-faint group-hover:hidden">{propios.length || ""}</span>
                </button>
                {/* Nuevo chat dentro de este campo: abre el campo listo para preguntar */}
                <button
                  onClick={() => onAbrirCampo(c.id)}
                  title={`Nuevo chat en ${c.nombre}`}
                  aria-label={`Nuevo chat en ${c.nombre}`}
                  className="mr-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted hover:bg-black/[0.08] hover:text-ink md:hidden md:group-hover:flex"
                >
                  <Plus size={14} />
                </button>
              </div>
              {abierto &&
                propios.map((ch) => (
                  <ItemChat key={ch.id} chat={ch} activo={ch.id === chatActivoId} onClick={() => onAbrirChat(ch.id)} sangria />
                ))}
            </div>
          );
        })}

        <div className="mb-1 mt-5 px-2">
          <span className="text-xs font-semibold uppercase tracking-[0.08em] text-faint">Chats</span>
        </div>
        {sueltos.length === 0 && <p className="px-2 py-1 text-xs text-faint">Los chats que no estén en un campo aparecen acá.</p>}
        {sueltos.map((ch) => (
          <ItemChat key={ch.id} chat={ch} activo={ch.id === chatActivoId} onClick={() => onAbrirChat(ch.id)} />
        ))}
      </div>

      <div className="relative border-t border-line p-2">
        {menuCuenta && (
          <div className="absolute bottom-full left-2 right-2 mb-1 overflow-hidden rounded-xl border border-line bg-surface py-1 shadow-lg">
            {usuario?.email && <p className="truncate px-3 py-2 text-xs text-faint">{usuario.email}</p>}
            <button onClick={onSalir} className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13.5px] hover:bg-subtle">
              {usuario ? <LogOut size={15} /> : <LogIn size={15} />}
              {usuario ? "Cerrar sesión" : "Iniciar sesión con Google o Microsoft"}
            </button>
          </div>
        )}
        <button onClick={() => setMenuCuenta((v) => !v)} className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 hover:bg-black/[0.04]">
          {usuario?.imagen ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={usuario.imagen} alt="" className="h-7 w-7 rounded-full object-cover" />
          ) : (
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-xs font-semibold text-white">{usuario ? usuario.nombre.slice(0, 1).toUpperCase() : propietaria.iniciales}</span>
          )}
          <span className="min-w-0 flex-1 text-left">
            <span className="block truncate text-[13.5px] font-medium leading-tight">{usuario ? usuario.nombre : propietaria.nombre}</span>
            <span className="flex items-center gap-1 text-xs text-faint">
              {!usuario && "Modo demo · sin cuenta"}
              {usuario && estadoGuardado === "guardando" && (
                <>
                  <Cloud size={11} /> Guardando…
                </>
              )}
              {usuario && estadoGuardado === "ok" && (
                <>
                  <CloudCheck size={11} /> Guardado en tu cuenta
                </>
              )}
              {usuario && estadoGuardado === "error" && (
                <span className="flex items-center gap-1 text-red">
                  <CloudOff size={11} /> No se pudo guardar
                </span>
              )}
            </span>
          </span>
          <ChevronsUpDown size={15} className="text-faint" />
        </button>
      </div>
    </aside>
  );
}

function ItemChat({ chat, activo, onClick, sangria }: { chat: Chat; activo: boolean; onClick: () => void; sangria?: boolean }) {
  return (
    <button
      onClick={onClick}
      title={chat.titulo}
      className={cx(
        "flex w-full items-center gap-2 rounded-lg py-1.5 pr-2 text-left text-[13px] text-ink/85",
        sangria ? "pl-7" : "pl-2",
        activo ? "bg-black/[0.07] font-medium text-ink" : "hover:bg-black/[0.04]",
      )}
    >
      {!sangria && <MessageSquare size={13} className="shrink-0 text-faint" />}
      <span className="truncate">{chat.titulo}</span>
    </button>
  );
}

function NavItem({ icon, children, active, onClick }: { icon: React.ReactNode; children: React.ReactNode; active?: boolean; onClick?: () => void }) {
  return (
    <button onClick={onClick} className={cx("flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[14px] text-ink/90 hover:bg-black/[0.04]", active && "bg-black/[0.06] font-medium")}>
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
