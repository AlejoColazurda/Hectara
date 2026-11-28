import type { ZonaFoto } from "@/app/api/analizar-foto/route";
// Registros de cámara del lote (modo "Cámaras" del Visualizador).
// Los de abajo son ejemplos de El Ombú; cada usuario puede cargar los suyos desde la app
// (se guardan en su cuenta o, en modo demo, en el navegador).

export interface RegistroCamara {
  id: string;
  campoId: string;
  mes: string; // "AAAA-MM", el mes de la línea de tiempo donde aparece
  tipo: "foto" | "video";
  src?: string; // ruta en /public o data URL (fotos cargadas por el usuario)
  camara: string;
  titulo: string;
  deteccion?: string; // lo que "ve" la IA en la imagen
  resumen?: string; // comentario de la IA para la dueña (registros cargados)
  propio?: boolean; // true = lo cargó el usuario (se puede borrar)
  zonas?: ZonaFoto[]; // áreas que marcó la IA sobre la foto
}

const F = "/monitoreo/el-ombu";

export const registrosCamara: RegistroCamara[] = [
  { id: "ej-1", campoId: "el-ombu", mes: "2023-01", tipo: "foto", src: `${F}/soja-nacida.jpg`, camara: "Cámara 1 · cabecera norte", titulo: "Soja de primera recién emergida", deteccion: "Soja · cobertura 45% · entresurco descubierto" },
  { id: "ej-2", campoId: "el-ombu", mes: "2023-07", tipo: "foto", src: `${F}/rastrojo-1.jpg`, camara: "Cámara 1 · cabecera norte", titulo: "Invierno: rastrojo y suelo descubierto", deteccion: "Barbecho · suelo desnudo 60%" },
  { id: "ej-3", campoId: "el-ombu", mes: "2024-02", tipo: "foto", src: `${F}/soja-cerrando.jpg`, camara: "Cámara 2 · bajo del arroyo", titulo: "Soja otra vez, segundo año seguido", deteccion: "Soja · cobertura 85%" },
  { id: "ej-4", campoId: "el-ombu", mes: "2024-07", tipo: "foto", src: `${F}/rastrojo-2.jpg`, camara: "Cámara 2 · bajo del arroyo", titulo: "Invierno sin cultivo de cobertura", deteccion: "Barbecho · suelo desnudo 75%" },
  { id: "ej-5", campoId: "el-ombu", mes: "2025-02", tipo: "foto", src: `${F}/soja-cerrando.jpg`, camara: "Cámara 1 · cabecera norte", titulo: "Tercera soja consecutiva", deteccion: "Soja · cobertura 85%" },
  { id: "ej-6", campoId: "el-ombu", mes: "2025-07", tipo: "foto", src: `${F}/rastrojo-1.jpg`, camara: "Cámara 2 · bajo del arroyo", titulo: "Tercer invierno con el suelo pelado", deteccion: "Barbecho · suelo desnudo 60%" },
];

export const camarasDe = (campoId: string) => registrosCamara.filter((r) => r.campoId === campoId);
