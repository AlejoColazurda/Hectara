"use client";

import { Menu, MessageSquarePlus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { responder, type Mensaje } from "@/lib/respuestas";
import ChatView from "./ChatView";
import type { ImagenAdjunta } from "./Composer";
import FichaArrendatario from "./FichaArrendatario";
import { ContratosView, ScoringView } from "./Secciones";
import Sidebar, { type Seccion } from "./Sidebar";
import Visualizador from "./Visualizador";
import { cx } from "./ui";

type Vista = "chat" | "visualizador";

export default function AppShell() {
  const [seccion, setSeccion] = useState<Seccion>("chat");
  const [vista, setVista] = useState<Vista>("chat");
  const [sidebarCerrado, setSidebarCerrado] = useState(false);
  const [menuMovil, setMenuMovil] = useState(false);
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [pensando, setPensando] = useState(false);
  const [campoActivo, setCampoActivo] = useState("el-ombu");
  const [fichaCampo, setFichaCampo] = useState<string | null>(null);
  const idRef = useRef(0);
  const nuevoId = () => String(++idRef.current);

  const mensajesRef = useRef<Mensaje[]>([]);
  useEffect(() => {
    mensajesRef.current = mensajes;
  }, [mensajes]);

  const enviar = async (texto: string, imagen?: ImagenAdjunta) => {
    setSeccion("chat");
    setVista("chat");
    setFichaCampo(null);
    const historial: Mensaje[] = [...mensajesRef.current, { id: nuevoId(), rol: "usuario", texto, imagen: imagen?.dataUrl }];
    setMensajes(historial);
    setPensando(true);

    let r: Omit<Mensaje, "id" | "rol">;
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // La imagen viaja solo en el último mensaje, para no reenviar fotos viejas.
        body: JSON.stringify({ campoActivoId: campoActivo, imagen: imagen?.dataUrl, mensajes: historial.map(({ rol, texto }) => ({ rol, texto })) }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      r = await res.json();
    } catch {
      // Sin red o servidor caído: respuesta local con los mismos números del motor.
      r = { ...responder(texto, campoActivo), fuente: "respaldo" };
    }

    const campoId = r.tarjeta?.campoId ?? campoActivo;
    setCampoActivo(campoId);
    setMensajes((m) => [...m, { id: nuevoId(), rol: "asistente", ...r }]);
    setPensando(false);
    if (r.tarjeta?.tipo === "ficha") setFichaCampo(campoId);
  };

  const verTablero = (campoId: string) => {
    setCampoActivo(campoId);
    setSeccion("chat");
    setVista("visualizador");
    setFichaCampo(null);
  };

  const nuevoChat = () => {
    setMensajes([]);
    setSeccion("chat");
    setVista("chat");
  };

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar
        seccion={seccion}
        onSeccion={(s) => {
          setSeccion(s);
          if (s === "chat") setVista("chat");
          setMenuMovil(false);
        }}
        onNuevoChat={() => {
          nuevoChat();
          setMenuMovil(false);
        }}
        onAbrirConversacion={(titulo, campoId) => {
          if (campoId) setCampoActivo(campoId);
          setMensajes([]);
          setMenuMovil(false);
          enviar(titulo);
        }}
        collapsed={sidebarCerrado}
        onToggle={() => setSidebarCerrado((c) => !c)}
        mobileOpen={menuMovil}
        onCloseMobile={() => setMenuMovil(false)}
      />

      <main className="flex min-w-0 flex-1 flex-col">
        <header className="relative flex h-14 shrink-0 items-center justify-center border-b border-line bg-canvas/80 px-4 backdrop-blur">
          <button aria-label="Abrir menú" onClick={() => setMenuMovil(true)} className="absolute left-3 flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-subtle md:hidden">
            <Menu size={20} />
          </button>
          {seccion === "chat" ? (
            <div className="flex rounded-xl border border-line bg-surface p-1 text-[13.5px]">
              {(["chat", "visualizador"] as Vista[]).map((v) => (
                <button key={v} onClick={() => setVista(v)} className={cx("rounded-lg px-3 py-1 sm:px-4", vista === v ? "bg-ink text-white" : "text-muted hover:text-ink")}>
                  {v === "chat" ? "Chat" : "Visualizador"}
                </button>
              ))}
            </div>
          ) : (
            <span className="text-sm font-medium text-muted">{seccion === "contratos" ? "Contratos" : "Scoring"}</span>
          )}
          <button onClick={nuevoChat} aria-label="Nuevo chat" className="absolute right-3 inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-2.5 py-1.5 text-[13px] text-ink/85 hover:border-line-strong sm:right-4 sm:px-3">
            <MessageSquarePlus size={15} /> <span className="hidden sm:inline">Nuevo</span>
          </button>
        </header>

        <div className="min-h-0 flex-1">
          {seccion === "contratos" && <ContratosView onVerFicha={setFichaCampo} onPreguntar={enviar} />}
          {seccion === "scoring" && <ScoringView onVerFicha={setFichaCampo} />}
          {seccion === "chat" && vista === "chat" && (
            <ChatView
              mensajes={mensajes}
              pensando={pensando}
              campoActivo={campoActivo}
              onCampo={setCampoActivo}
              onEnviar={enviar}
              onVerTablero={verTablero}
              onVerFicha={setFichaCampo}
            />
          )}
          {seccion === "chat" && vista === "visualizador" && (
            <Visualizador campoId={campoActivo} onCampo={setCampoActivo} onIrAlChat={() => setVista("chat")} onPreguntar={enviar} />
          )}
        </div>
      </main>

      {fichaCampo && <FichaArrendatario campoId={fichaCampo} onCerrar={() => setFichaCampo(null)} onVerTablero={verTablero} onPreguntar={enviar} />}
    </div>
  );
}
