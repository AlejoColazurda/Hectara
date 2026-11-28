// Descarga el anexo de custodia de suelo en PDF. jsPDF se carga recién al tocar el botón.
// Helvetica estándar cubre los acentos del español (WinAnsi); evitar símbolos fuera de Latin-1.
import type { VariablesContrato } from "./agronomy";
import { armarAnexo } from "./anexo";

const BRAND: [number, number, number] = [30, 77, 51];
const ACENTO: [number, number, number] = [46, 125, 74];
const GRIS: [number, number, number] = [138, 143, 134];
const TINTA: [number, number, number] = [24, 32, 26];

export async function descargarAnexoPdf(campoId: string, variables?: VariablesContrato, arrendador?: string) {
  const { jsPDF } = await import("jspdf");
  const a = armarAnexo(campoId, variables);
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const M = 20; // margen
  const ANCHO = 210 - M * 2;
  let y = M;

  // Isotipo: tile verde con cinco surcos claros.
  doc.setFillColor(...BRAND);
  doc.roundedRect(M, y, 10, 10, 1.5, 1.5, "F");
  doc.setFillColor(245, 244, 238);
  for (let i = 0; i < 5; i++) doc.roundedRect(M + 1.25, y + 1.25 + i * 1.67, 7.5, 0.83, 0.4, 0.4, "F");
  doc.setFont("helvetica", "bold").setFontSize(15).setTextColor(...TINTA).text("Hectara", M + 13, y + 7.2);
  doc.setFont("helvetica", "normal").setFontSize(8.5).setTextColor(...GRIS).text(`Generado el ${new Date().toLocaleDateString("es-AR")}`, 210 - M, y + 7.2, { align: "right" });
  y += 20;

  doc.setFont("helvetica", "bold").setFontSize(17).setTextColor(...TINTA).text("Anexo de custodia de suelo", M, y);
  y += 7;
  doc.setFont("helvetica", "normal").setFontSize(10.5).setTextColor(...GRIS).text(`Contrato de arrendamiento · ${a.campo.nombre} · campaña ${a.campo.campaniaActual}`, M, y);
  y += 9;

  // Partes y datos del lote
  const filas: [string, string][] = [
    ["Campo", `${a.campo.nombre} · ${a.campo.hectareas} ha · ${a.campo.localidad}`],
    ["Arrendador/a", arrendador || "____________________________"],
    ["Arrendatario", `${a.arrendatario.nombre}${a.arrendatario.cuit ? ` · CUIT ${a.arrendatario.cuit}` : ""}`],
    ["Contrato", a.contrato ? `${a.contrato.plazoCampanias} campañas · ${a.contrato.precioQqHa} qq/ha · vence ${a.contrato.vencimiento}` : "A definir"],
  ];
  doc.setDrawColor(228, 225, 214).setFillColor(250, 249, 245);
  doc.roundedRect(M, y, ANCHO, filas.length * 6.5 + 4, 2, 2, "FD");
  y += 6.5;
  for (const [k, v] of filas) {
    doc.setFont("helvetica", "bold").setFontSize(9.5).setTextColor(...GRIS).text(k, M + 4, y);
    doc.setFont("helvetica", "normal").setTextColor(...TINTA).text(doc.splitTextToSize(v, ANCHO - 40)[0], M + 36, y);
    y += 6.5;
  }
  y += 8;

  // Cláusulas
  for (const c of a.clausulas) {
    const lineas = doc.setFont("helvetica", "normal").setFontSize(10.5).splitTextToSize(c.texto, ANCHO) as string[];
    if (y + 8 + lineas.length * 5 > 297 - 45) {
      doc.addPage();
      y = M;
    }
    doc.setFont("helvetica", "bold").setFontSize(11).setTextColor(...ACENTO).text(c.titulo, M, y);
    y += 5.5;
    doc.setFont("helvetica", "normal").setFontSize(10.5).setTextColor(...TINTA).text(lineas, M, y, { lineHeightFactor: 1.4 });
    y += lineas.length * 5.2 + 5;
  }

  // Firmas
  if (y > 297 - 55) {
    doc.addPage();
    y = M;
  }
  y += 14;
  const col = ANCHO / 2 - 6;
  doc.setDrawColor(...GRIS).line(M, y, M + col, y).line(M + col + 12, y, M + ANCHO, y);
  doc.setFont("helvetica", "normal").setFontSize(9.5).setTextColor(...GRIS);
  doc.text("Firma y aclaración · Arrendador/a", M, y + 5);
  doc.text(`Firma y aclaración · ${a.arrendatario.nombre}`, M + col + 12, y + 5, { maxWidth: col });

  // Aviso al pie de cada página
  const paginas = doc.getNumberOfPages();
  for (let i = 1; i <= paginas; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "italic").setFontSize(8).setTextColor(...GRIS);
    doc.text("Borrador generado por Hectara con datos del balance de nutrientes y del historial satelital. No reemplaza el asesoramiento legal: revisalo con un abogado antes de firmar.", M, 297 - 12, { maxWidth: ANCHO });
    doc.text(`${i} / ${paginas}`, 210 - M, 297 - 6, { align: "right" });
  }

  const nombre = `anexo-suelo-${a.campo.nombre.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-")}.pdf`;
  doc.save(nombre);
}
