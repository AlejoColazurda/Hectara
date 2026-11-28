// Registro de cámaras del lote (modo "Cámaras" del Visualizador).
// Para sumar una imagen: copiá el archivo a public/monitoreo/<campo>/ y agregá una línea acá.
// Formato recomendado: JPG horizontal 16:9 (ej. 1280×720), menos de 500 KB. Videos: MP4 corto.

export interface RegistroCamara {
  campoId: string;
  mes: string; // "AAAA-MM", el mes de la línea de tiempo donde aparece
  tipo: "foto" | "video";
  src?: string; // ruta en /public; sin src se muestra un marco de espera
  camara: string;
  titulo: string;
  deteccion?: string; // lo que "ve" la IA en la imagen
}

export const registrosCamara: RegistroCamara[] = [
  { campoId: "el-ombu", mes: "2023-01", tipo: "foto", camara: "Cámara 1 · cabecera norte", titulo: "Soja de primera en floración", deteccion: "Soja · cobertura 85%" },
  { campoId: "el-ombu", mes: "2023-07", tipo: "foto", camara: "Cámara 1 · cabecera norte", titulo: "Rastrojo de soja, suelo descubierto", deteccion: "Barbecho · suelo desnudo 70%" },
  { campoId: "el-ombu", mes: "2024-02", tipo: "foto", camara: "Cámara 2 · bajo del arroyo", titulo: "Soja otra vez, segundo año seguido", deteccion: "Soja · cobertura 82%" },
  { campoId: "el-ombu", mes: "2024-07", tipo: "foto", camara: "Cámara 2 · bajo del arroyo", titulo: "Invierno sin cultivo de cobertura", deteccion: "Barbecho · huellas de erosión" },
  { campoId: "el-ombu", mes: "2025-02", tipo: "foto", camara: "Cámara 1 · cabecera norte", titulo: "Tercera soja consecutiva", deteccion: "Soja · cobertura 80%" },
  { campoId: "el-ombu", mes: "2025-07", tipo: "video", camara: "Cámara 2 · bajo del arroyo", titulo: "Escurrimiento hacia el arroyo tras lluvia", deteccion: "Barbecho · escurrimiento visible" },
];

export const camarasDe = (campoId: string) => registrosCamara.filter((r) => r.campoId === campoId);
