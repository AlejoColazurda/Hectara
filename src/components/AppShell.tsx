"use client";

import { MessageSquarePlus } from "lucide-react";
import { useRef, useState } from "react";
import { responder, type Mensaje } from "@/lib/respuestas";
import ChatView from "./ChatView";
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
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [pensando, setPensando] = useState(false);
  const [campoActivo, setCampoActivo] = useState("el-ombu");
  const [fichaCampo, setFichaCampo] = useState<string | null>(null);
  const idRef = useRef(0);
  const nuevoId = () => String(++idRef.current);

  const enviar = (texto: string) => {
    setSeccion("chat");
    setVista("chat");
    setFichaCampo(null);
    setMensajes((m) => [...m, { id: nuevoId(), rol: "usuario", texto }]);
    setPensando(true);
    // TODO(hito IA): reemplazar por POST /api/chat con el LLM; esto queda como respaldo.
    setTimeout(() => {
      const r = responder(texto, campoActivo);
      const campoId = r.tarjeta?.campoId ?? campoActivo;
      setCampoActivo(campoId);
      setMensajes((m) => [...m, { id: nuevoId(), rol: "asistente", ...r }]);
      setPensando(false);
      if (r.tarjeta?.tipo === "ficha") setFichaCampo(campoId);
    }, 650);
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
        }}
        onNuevoChat={nuevoChat}
        onAbrirConversacion={(titulo, campoId) => {
          if (campoId) setCampoActivo(campoId);
          setMensajes([]);
          enviar(titulo);
        }}
        collapsed={sidebarCerrado}
        onToggle={() => setSidebarCerrado((c) => !c)}
      />

      <main className="flex min-w-0 flex-1 flex-col">
        <header className="relative flex h-14 shrink-0 items-center justify-center border-b border-line bg-canvas/80 px-4 backdrop-blur">
          {seccion === "chat" ? (
            <div className="flex rounded-xl border border-line bg-surface p-1 text-[13.5px]">
              {(["chat", "visualizador"] as Vista[]).map((v) => (
                <button key={v} onClick={() => setVista(v)} className={cx("rounded-lg px-4 py-1", vista === v ? "bg-ink text-white" : "text-muted hover:text-ink")}>
                  {v === "chat" ? "Chat" : "Visualizador"}
                </button>
              ))}
            </div>
          ) : (
            <span className="text-sm font-medium text-muted">{seccion === "contratos" ? "Contratos" : "Scoring"}</span>
          )}
          <button onClick={nuevoChat} className="absolute right-4 inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-3 py-1.5 text-[13px] text-ink/85 hover:border-line-strong">
            <MessageSquarePlus size={15} /> Nuevo
          </button>
        </header>

        <div className="min-h-0 flex-1">
          {seccion === "contratos" && <ContratosView onVerFicha={setFichaCampo} onPreguntar={enviar} />}
          {seccion === "scoring" && <ScoringView onVerFicha={setFichaCampo} />}
          {seccion === "chat" && vista === "chat" && (
            <ChatView mensajes={mensajes} pensando={pensando} onEnviar={enviar} onVerTablero={verTablero} onVerFicha={setFichaCampo} />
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
