"use client";

import { Menu, MessageSquarePlus } from "lucide-react";
import { medirSuelo } from "@/lib/sueloPixeles";
import HectaraThinking from "./HectaraThinking";
import { useEffect, useRef, useState } from "react";
import { campos, construirCampo, getCampo, registrarCreados, type CamposCreados, type NuevoCampoInput } from "@/data/campos";
import { useClerk, useUser } from "@clerk/nextjs";
import { FRECUENCIAS, VACIO, cargar, chatsDeEjemplo, guardar, sinImagenes, tareasDeEjemplo, type Chat, type Frecuencia, type Guardado, type Tarea } from "@/lib/almacen";
import Bienvenida from "./Bienvenida";
import type { RegistroCamara } from "@/data/monitoreo";
import { geocodificar } from "@/lib/geocodificar";
import { responder, type Mensaje } from "@/lib/respuestas";
import ChatView from "./ChatView";
import type { ImagenAdjunta } from "./Composer";
import FichaArrendatario from "./FichaArrendatario";
import NuevoCampo from "./NuevoCampo";
import { ContratosView, ScoringView } from "./Secciones";
import { TODOS } from "./SelectorCampo";
import Sidebar, { type Seccion } from "./Sidebar";
import Tareas from "./Tareas";
import Visualizador from "./Visualizador";
import { cx } from "./ui";

type Vista = "chat" | "visualizador";
const CLAVE_MODO = "hectara:modo";
// Hora actual para marcar chats nuevos (solo se usa en handlers de eventos).
const marcaDeTiempo = () => Date.now();

export default function AppShell() {
  const [seccion, setSeccion] = useState<Seccion>("chat");
  const [vista, setVista] = useState<Vista>("chat");
  const [sidebarCerrado, setSidebarCerrado] = useState(false);
  const [menuMovil, setMenuMovil] = useState(false);
  const [chats, setChats] = useState<Chat[]>(() => chatsDeEjemplo());
  const [chatActivoId, setChatActivoId] = useState<string | null>(null);
  const [campoVista, setCampoVista] = useState<string | null>(null); // campo abierto como "proyecto"
  const [creados, setCreados] = useState<CamposCreados>(VACIO);
  const [cuentaCargada, setCuentaCargada] = useState<string | null>(null); // de qué cuenta son los datos en memoria
  const [puedeGuardar, setPuedeGuardar] = useState(false); // false si no se pudo leer la copia del servidor
  const [ahora, setAhora] = useState<number | null>(null);
  const [tareas, setTareas] = useState<Tarea[]>([]);
  const [registros, setRegistros] = useState<RegistroCamara[]>([]); // fotos de cámara cargadas por el usuario
  const [ejecutando, setEjecutando] = useState<string | null>(null);
  const [creandoCampo, setCreandoCampo] = useState(false);
  const [pensando, setPensando] = useState(false);
  // Campos tildados en el selector. null = todos (incluye los que se creen después); [] = consulta suelta.
  const [seleccionCruda, setSeleccionCruda] = useState<string[] | null>([]); // arranca sin campos tildados
  const seleccion = seleccionCruda ? seleccionCruda.filter((id) => campos.some((c) => c.id === id)) : campos.map((c) => c.id);
  // Campo en foco: solo cuando hay uno tildado; si no, TODOS (consulta general o suelta).
  const campoActivo = seleccion.length === 1 ? seleccion[0] : TODOS;
  const setCampoActivo = (id: string) => setSeleccionCruda(id === TODOS ? null : [id]);
  const elegirCampos = (ids: string[]) => {
    setSeleccionCruda(ids.length === campos.length ? null : ids);
    // En la portada de un campo, elegir otros campos lleva a la consulta general con esa selección.
    if (campoVista && !chatActivoId && !(ids.length === 1 && ids[0] === campoVista)) setCampoVista(null);
  };
  const [fichaCampo, setFichaCampo] = useState<string | null>(null);
  const idRef = useRef(0);
  const nuevoId = (p = "m") => `${p}-${Date.now().toString(36)}-${++idRef.current}`;

  // Los handlers async leen siempre el estado más reciente.
  const chatsRef = useRef<Chat[]>(chats);
  useEffect(() => {
    chatsRef.current = chats;
  }, [chats]);

  // ---------- Cuenta: sesión de Clerk o modo demo ----------
  const { isLoaded, isSignedIn, user } = useUser();
  const { signOut } = useClerk();
  const [modoDemo, setModoDemo] = useState<boolean | null>(null);
  const [estadoGuardado, setEstadoGuardado] = useState<"ok" | "guardando" | "error">("ok");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage se lee recién al montar
    setModoDemo(localStorage.getItem(CLAVE_MODO) === "demo");
  }, []);
  // "demo" guarda en este navegador; con sesión, cada usuario tiene su archivo en el servidor.
  const cuenta = isLoaded && isSignedIn && user ? user.id : modoDemo ? "demo" : null;
  // Los datos en memoria valen solo si son de la cuenta actual: si la cuenta cambia,
  // no se muestra ni se guarda nada hasta terminar de leer la nueva.
  const cargado = cuenta !== null && cuentaCargada === cuenta;

  // Al entrar: recupera chats, campos creados y tareas de la cuenta.
  useEffect(() => {
    if (!cuenta) return;
    let vivo = true;
    (async () => {
      let g: Guardado | null = null;
      let lecturaOk = true;
      if (cuenta === "demo") g = cargar();
      else {
        try {
          const r = await fetch("/api/mis-datos");
          if (r.ok) g = (await r.json()).datos ?? null;
          else lecturaOk = false;
        } catch {
          lecturaOk = false;
        }
      }
      if (!vivo) return;
      // Si no se pudo leer la copia del servidor, se muestran los ejemplos pero NO se guarda,
      // para no pisar los datos reales del usuario.
      setPuedeGuardar(lecturaOk);
      setEstadoGuardado(lecturaOk ? "ok" : "error");
      if (g) {
        registrarCreados(g.creados);
        setCreados(g.creados);
        setChats(g.chats);
        setTareas(g.tareas ?? tareasDeEjemplo(Date.now()));
        setRegistros(g.registros ?? []);
      } else {
        setChats(chatsDeEjemplo(Date.now()));
        setTareas(tareasDeEjemplo(Date.now()));
      }
      setAhora(Date.now());
      setCuentaCargada(cuenta);
    })();
    return () => {
      vivo = false;
    };
  }, [cuenta]);

  // Guarda cada cambio: al instante en el navegador (demo) o 1,5 s después en el servidor.
  useEffect(() => {
    if (!cargado || !cuenta) return;
    if (cuenta === "demo") {
      guardar({ chats, creados, tareas, registros });
      return;
    }
    if (!puedeGuardar) return;
    const t = setTimeout(async () => {
      setEstadoGuardado("guardando");
      try {
        const r = await fetch("/api/mis-datos", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chats: sinImagenes(chats), creados, tareas, registros }),
        });
        setEstadoGuardado(r.ok ? "ok" : "error");
      } catch {
        setEstadoGuardado("error");
      }
    }, 1500);
    return () => clearTimeout(t);
  }, [chats, creados, tareas, registros, cargado, cuenta, puedeGuardar]);

  const entrarDemo = () => {
    localStorage.setItem(CLAVE_MODO, "demo");
    setModoDemo(true);
  };
  const salir = async () => {
    localStorage.removeItem(CLAVE_MODO);
    if (isSignedIn) await signOut();
    // Recarga para limpiar los campos creados de la cuenta anterior que quedaron en memoria.
    window.location.reload();
  };

  const mensajes = chats.find((c) => c.id === chatActivoId)?.mensajes ?? [];

  const agregarMensaje = (chatId: string, m: Mensaje) => setChats((cs) => cs.map((c) => (c.id === chatId ? { ...c, mensajes: [...c.mensajes, m] } : c)));

  const enviar = async (texto: string, imagen?: ImagenAdjunta, chatIdForzado?: string) => {
    setSeccion("chat");
    setVista("chat");
    setFichaCampo(null);
    setMenuMovil(false);

    // Si no hay chat abierto, se crea: dentro del campo abierto o como chat suelto.
    let chat = chatsRef.current.find((c) => c.id === (chatIdForzado ?? chatActivoId));
    if (!chat) {
      chat = { id: nuevoId("chat"), titulo: texto.length > 70 ? texto.slice(0, 67) + "…" : texto, campoId: campoVista ?? undefined, creado: marcaDeTiempo(), mensajes: [] };
      const nuevo = chat;
      setChats((cs) => [nuevo, ...cs]);
    }
    const chatId = chat.id;
    setChatActivoId(chatId);
    const campoConsulta = chat.campoId ?? campoActivo;
    const camposConsulta = chat.campoId ? [chat.campoId] : seleccion;

    const msgUsuario: Mensaje = { id: nuevoId(), rol: "usuario", texto, imagen: imagen?.dataUrl };
    const historial = [...chat.mensajes, msgUsuario];
    agregarMensaje(chatId, msgUsuario);
    setPensando(true);

    let r: Omit<Mensaje, "id" | "rol">;
    try {
      // Foto adjunta: se mide la cobertura en el navegador (instantáneo) para que la IA cite números reales.
      const medicionFoto = imagen ? await medirSuelo(imagen.dataUrl) : null;
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // La imagen viaja solo en el último mensaje; los campos creados viajan para que la IA los conozca.
        body: JSON.stringify({ campoActivoId: campoConsulta, campoIds: camposConsulta, imagen: imagen?.dataUrl, medicionFoto, creados, mensajes: historial.map(({ rol, texto }) => ({ rol, texto })) }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      r = await res.json();
    } catch {
      // Sin red o servidor caído: respuesta local con los mismos números del motor.
      r = { ...responder(texto, campoConsulta), fuente: "respaldo" };
    }

    // La tarjeta de foto muestra la imagen que mandó la dueña (el servidor no la devuelve).
    if (r.tarjeta?.tipo === "foto" && imagen) r = { ...r, tarjeta: { ...r.tarjeta, imagen: imagen.dataUrl } };
    const campoId = r.tarjeta?.campoId ?? (campoConsulta === TODOS ? campos[0].id : campoConsulta);
    // En una consulta general el selector se queda en "Todos mis campos".
    if (campoConsulta !== TODOS) setCampoActivo(campoId);
    agregarMensaje(chatId, { id: nuevoId(), rol: "asistente", ...r });
    setPensando(false);
    if (r.tarjeta?.tipo === "ficha") setFichaCampo(campoId);
    // La IA dio de alta un campo: se registra y queda guardado como si se hubiera creado con el formulario.
    if (r.tarjeta?.tipo === "campo") sumarCreados(r.tarjeta.creados);
  };

  const irAlChat = () => {
    setSeccion("chat");
    setVista("chat");
    setFichaCampo(null);
    setMenuMovil(false);
  };

  const abrirCampo = (id: string) => {
    setCampoVista(id);
    setCampoActivo(id);
    setChatActivoId(null);
    irAlChat();
  };

  const abrirChat = (id: string) => {
    const chat = chatsRef.current.find((c) => c.id === id);
    if (!chat) return;
    setChatActivoId(id);
    setCampoVista(chat.campoId ?? null);
    if (chat.campoId) setCampoActivo(chat.campoId);
    irAlChat();
    // Chats de ejemplo: todavía no tienen respuesta, se hace la pregunta del título.
    if (chat.mensajes.length === 0) enviar(chat.titulo, undefined, id);
  };

  const nuevoChat = () => {
    setSeleccionCruda([]); // inicio limpio: sin campos tildados
    setChatActivoId(null);
    setCampoVista(null);
    irAlChat();
  };

  const sumarCreados = (nuevos: CamposCreados) => {
    registrarCreados(nuevos);
    setCreados((c) => ({
      campos: [...c.campos, ...nuevos.campos.filter((x) => !c.campos.some((y) => y.id === x.id))],
      arrendatarios: [...c.arrendatarios, ...nuevos.arrendatarios.filter((x) => !c.arrendatarios.some((y) => y.id === x.id))],
      contratos: [...c.contratos, ...nuevos.contratos.filter((x) => !c.contratos.some((y) => y.id === x.id))],
    }));
  };

  const crearCampo = async (f: NuevoCampoInput) => {
    setCreandoCampo(false);
    // Ubicación real desde la localidad, para que el satélite y el clima muestren su zona.
    // Si se dibujó el lote en el mapa se usa esa ubicación exacta; si no, la de la localidad.
    const ubicacion = f.coordenadas ? null : await geocodificar(f.localidad);
    const nuevos = construirCampo({ ...f, localidad: ubicacion?.lugar ?? f.localidad, coordenadas: f.coordenadas ?? (ubicacion ? { lat: ubicacion.lat, lng: ubicacion.lng } : undefined) });
    sumarCreados(nuevos);
    abrirCampo(nuevos.campos[0].id);
  };

  // ---------- Tareas programadas ----------
  const tareasRef = useRef<Tarea[]>([]);
  const creadosRef = useRef(creados);
  const ocupadoRef = useRef(false);
  useEffect(() => {
    tareasRef.current = tareas;
    creadosRef.current = creados;
  }, [tareas, creados]);

  const ejecutarTarea = async (id: string, tareaNueva?: Tarea) => {
    const t = tareaNueva ?? tareasRef.current.find((x) => x.id === id);
    if (!t || ocupadoRef.current) return;
    ocupadoRef.current = true;
    setEjecutando(id);
    const campoId = t.campoId ?? "el-ombu";
    const alcance = t.campoId ? `sobre ${getCampo(t.campoId).nombre}` : "sobre todos mis campos";
    const prompt =
      `Tarea programada ${alcance}: ${t.descripcion}\n` +
      `Ejecutala ahora con los datos de hoy (usá las herramientas que hagan falta) y respondé el resultado en 2 o 3 oraciones. Si hay algo para alertar, empezá con "Alerta:".`;
    let r: Omit<Mensaje, "id" | "rol">;
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ campoActivoId: campoId, creados: creadosRef.current, mensajes: [{ rol: "usuario", texto: prompt }] }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      r = await res.json();
    } catch {
      r = { ...responder(t.descripcion, campoId), fuente: "respaldo" };
    }
    const fin = Date.now();
    const ms = FRECUENCIAS[t.frecuencia].ms;
    setTareas((ts) =>
      ts.map((x) =>
        x.id === id
          ? {
              ...x,
              proxima: ms ? fin + ms : null,
              activa: ms ? x.activa : false,
              ejecuciones: [{ fecha: fin, texto: r.texto, tarjeta: r.tarjeta, fuente: r.fuente }, ...x.ejecuciones].slice(0, 10),
            }
          : x,
      ),
    );
    setAhora(fin);
    ocupadoRef.current = false;
    setEjecutando(null);
  };

  // Reloj: cada 20 s corre la primera tarea activa vencida (mientras la app está abierta).
  const ejecutarRef = useRef(ejecutarTarea);
  useEffect(() => {
    ejecutarRef.current = ejecutarTarea;
  });
  useEffect(() => {
    if (!cargado) return;
    const iv = setInterval(() => {
      const ahoraMs = Date.now();
      setAhora(ahoraMs);
      const vencida = tareasRef.current.find((t) => t.activa && t.proxima !== null && t.proxima <= ahoraMs);
      if (vencida) ejecutarRef.current(vencida.id);
    }, 20_000);
    return () => clearInterval(iv);
  }, [cargado]);

  const crearTarea = (f: { descripcion: string; frecuencia: Frecuencia; campoId?: string }) => {
    const t: Tarea = { id: nuevoId("tarea"), ...f, activa: true, proxima: null, ejecuciones: [] };
    setTareas((ts) => [t, ...ts]);
    ejecutarTarea(t.id, t);
  };

  const alternarTarea = (id: string) =>
    setTareas((ts) => ts.map((x) => (x.id === id ? { ...x, activa: !x.activa, proxima: !x.activa ? Date.now() + (FRECUENCIAS[x.frecuencia].ms ?? 0) : x.proxima } : x)));

  const verTablero = (campoId: string) => {
    setCampoActivo(campoId);
    setSeccion("chat");
    setVista("visualizador");
    setFichaCampo(null);
  };

  const titulo = chatActivoId ? chats.find((c) => c.id === chatActivoId)?.titulo : campoVista ? getCampo(campoVista).nombre : null;

  // Entrada: mientras se sabe si hay sesión, el logo; sin sesión ni demo, la bienvenida.
  if (!isLoaded || modoDemo === null || (cuenta && !cargado)) {
    return (
      <div className="flex h-screen items-center justify-center bg-canvas">
        <HectaraThinking size={56} />
      </div>
    );
  }
  if (!cuenta) return <Bienvenida onProbar={entrarDemo} />;

  const usuario = isSignedIn && user ? { nombre: user.fullName || user.firstName || user.primaryEmailAddress?.emailAddress || "Mi cuenta", imagen: user.imageUrl, email: user.primaryEmailAddress?.emailAddress } : null;

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar
        usuario={usuario}
        estadoGuardado={usuario ? estadoGuardado : null}
        onSalir={salir}
        seccion={seccion}
        onSeccion={(s) => {
          setSeccion(s);
          if (s === "chat") setVista("chat");
          setMenuMovil(false);
        }}
        onNuevoChat={nuevoChat}
        chats={chats}
        chatActivoId={chatActivoId}
        campoVista={campoVista}
        onAbrirCampo={abrirCampo}
        onAbrirChat={abrirChat}
        onCrearCampo={() => {
          setCreandoCampo(true);
          setMenuMovil(false);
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
          {seccion === "chat" && titulo && (
            <span className="absolute left-4 hidden max-w-[28%] truncate text-[13px] text-muted lg:block" title={titulo}>
              {campoVista && chatActivoId ? `${getCampo(campoVista).nombre} / ` : ""}
              {titulo}
            </span>
          )}
          {seccion === "chat" ? (
            <div className="flex rounded-xl border border-line bg-surface p-1 text-[13.5px]">
              {(["chat", "visualizador"] as Vista[]).map((v) => (
                <button key={v} onClick={() => setVista(v)} className={cx("rounded-lg px-3 py-1 sm:px-4", vista === v ? "bg-ink text-white" : "text-muted hover:text-ink")}>
                  {v === "chat" ? "Chat" : "Visualizador"}
                </button>
              ))}
            </div>
          ) : (
            <span className="text-sm font-medium text-muted">{seccion === "contratos" ? "Contratos" : seccion === "scoring" ? "Scoring" : "Tareas"}</span>
          )}
          <button onClick={nuevoChat} aria-label="Nuevo chat" className="absolute right-3 inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-2.5 py-1.5 text-[13px] text-ink/85 hover:border-line-strong sm:right-4 sm:px-3">
            <MessageSquarePlus size={15} /> <span className="hidden sm:inline">Nuevo</span>
          </button>
        </header>

        <div className="min-h-0 flex-1">
          {seccion === "contratos" && <ContratosView onVerFicha={setFichaCampo} onPreguntar={enviar} />}
          {seccion === "scoring" && <ScoringView onVerFicha={setFichaCampo} />}
          {seccion === "tareas" && (
            <Tareas
              tareas={tareas}
              ejecutando={ejecutando}
              ahora={ahora}
              onCrear={crearTarea}
              onEjecutar={(id) => ejecutarTarea(id)}
              onAlternar={alternarTarea}
              onBorrar={(id) => setTareas((ts) => ts.filter((x) => x.id !== id))}
              onVerTablero={verTablero}
              onVerFicha={setFichaCampo}
            />
          )}
          {seccion === "chat" && vista === "chat" && (
            <ChatView
              mensajes={mensajes}
              pensando={pensando}
              seleccion={seleccion}
              onSeleccion={elegirCampos}
              onEnviar={(t, img) => enviar(t, img)}
              onVerTablero={verTablero}
              onVerFicha={setFichaCampo}
              campoVista={campoVista}
              chats={chats}
              onAbrirChat={abrirChat}
              onAbrirCampo={abrirCampo}
              onCrearCampo={() => setCreandoCampo(true)}
              nombre={usuario?.nombre.split(" ")[0]}
              ahora={ahora}
            />
          )}
          {seccion === "chat" && vista === "visualizador" && (
            <Visualizador
              seleccion={seleccion}
              onSeleccion={elegirCampos}
              onIrAlChat={() => setVista("chat")}
              onPreguntar={(t) => enviar(t)}
              registros={registros}
              onAgregarRegistro={(r) => setRegistros((rs) => [...rs, r])}
              onBorrarRegistro={(id) => setRegistros((rs) => rs.filter((x) => x.id !== id))}
              onNuevoCampo={() => setCreandoCampo(true)}
              onVerFicha={setFichaCampo}
            />
          )}
        </div>
      </main>

      {fichaCampo && <FichaArrendatario campoId={fichaCampo} onCerrar={() => setFichaCampo(null)} onVerTablero={verTablero} onPreguntar={(t) => enviar(t)} />}
      {creandoCampo && <NuevoCampo onCrear={crearCampo} onCerrar={() => setCreandoCampo(false)} />}
    </div>
  );
}
