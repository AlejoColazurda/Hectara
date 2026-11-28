<p align="center">
  <img src="public/marca/lockup-horizontal-light.svg" alt="Hectara" width="260" />
</p>

<p align="center"><strong>Hectara mide cuánto suelo, en dólares, pierde el dueño que alquila su campo, y le da las herramientas para cuidarlo en el próximo contrato.</strong></p>

<p align="center">
  <a href="https://hectara.vercel.app">hectara.vercel.app</a> · Aleph Hackathon Rosario 2026 · track Finanzas / Legal Agro
</p>

---

## El problema

Cerca del 70% del campo agrícola argentino se trabaja alquilado. Con cada cosecha el arrendatario se lleva nutrientes del suelo y repone en promedio solo un ~40%. El dueño cobra el alquiler, pero pierde capital en suelo sin verlo y casi nunca tiene cómo demostrarlo. Solo ~20% de los productores hace análisis de suelo.

## Qué hace Hectara

**Cuánto pierde, en dólares**
- Balance de nutrientes (N, P, K, S) por campaña: lo que extrajo la cosecha según cultivo y rinde contra lo que se repuso con fertilizante.
- Lo traduce a US$ por hectárea y US$ por lote, con un puntaje de salud del suelo de 0 a 100 y semáforo.
- Compara esa pérdida con lo que el dueño cobra de alquiler.

**Cómo está el campo**
- **Satélite:** imágenes reales de la NASA (Harmonized Landsat Sentinel-2, HLS) e historial de índice verde (NDVI) de 36 meses, que muestran rotación, monocultivo y meses de suelo pelado. Incluye la vista "Comparar inviernos".
- **Fotos del lote:** la IA reconoce el cultivo y lo que se ve; la cobertura viva y el suelo expuesto se miden píxel por píxel sobre la foto.
- **Arrendatario:** un puntaje según cómo dejó el campo cada campaña.

**Las herramientas para el próximo contrato**
- **Simulador** de condiciones: reposición exigida, rotación con gramíneas, cobertura de invierno, penalidad en quintales y plazo. Muestra cuánto recupera el dueño y el puntaje proyectado.
- **Anexo de custodia de suelo** descargable en PDF, con respaldo en la Ley 13.246, art. 8 (prohíbe la explotación irracional que agote el suelo).

**Simple de usar**
- Un chat con IA, como hablar con un asesor agro-financiero. Responde en español rioplatense y deja tarjetas con el detalle (diagnóstico, simulación, anexo, clima, mercado, Excel).
- Un visualizador para ver un campo en detalle o comparar el rendimiento de varios campos tildados, sin pasar por el chat.
- Alta de campos reales paso a paso con la IA o con un formulario con mapa satelital para dibujar el lote y medir las hectáreas.
- Tareas programadas que la IA ejecuta sola (por ejemplo, alertas de clima o de mercado).
- Cuenta con Google (Clerk) y datos por usuario, o "Probar sin cuenta".

## Cómo funciona

```
Usuario ──► Chat (Next.js) ──► /api/chat ──► IA de Meta (tool calling)
                                   │               │
                                   │               ▼
                                   │      herramientas del motor
                                   │      (diagnosticar, simular, anexo,
                                   │       clima, mercado, crear campo, Excel)
                                   ▼
                       motor determinístico en TypeScript
                       (src/lib/agronomy.ts): toda cuenta de kg y US$
```

- **La IA conversa, el motor calcula.** El modelo de Meta decide qué herramienta usar y explica el resultado; todos los números (kg, US$, %, puntajes) salen de fórmulas fijas en `src/lib/agronomy.ts`. Si la IA no responde, hay un modo respaldo con respuestas armadas y los mismos números.
- **Fotos:** el modelo de visión de Meta describe el lote; la cobertura se mide en el navegador por cromaticidad verde (`src/lib/sueloPixeles.ts`), sin dibujar nada sobre la imagen.
- **Datos por usuario:** en un archivo privado de Vercel Blob (`usuarios/<userId>.json`); en modo demo, en el navegador.

## Fuentes de datos

| Dato | Fuente |
|---|---|
| Imágenes satelitales | NASA GIBS · HLS (Landsat + Sentinel-2) |
| Clima, pronóstico y lluvia histórica | Open-Meteo |
| Precios de granos (pizarra) | Bolsa de Comercio de Rosario |
| Dólar oficial | BCRA |
| Ubicación de localidades | Open-Meteo Geocoding |
| Extracción de nutrientes (soja, maíz, trigo, girasol) | Brief del equipo (Redalyc) |

## Stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · IA de Meta (API compatible con OpenAI, tool calling y visión) · Clerk · Vercel Blob · Recharts · Leaflet · ExcelJS · jsPDF · íconos Lucide.

## Correr el proyecto

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # build de producción
npm run lint
```

Variables de entorno (en `.env.local`, o `vercel env pull` si el proyecto está vinculado):

| Variable | Para qué |
|---|---|
| `META_API_KEY` | IA de Meta (chat y análisis de fotos). Sin ella, el chat responde en modo respaldo. |
| `META_MODEL`, `META_API_URL` | Opcionales: modelo y endpoint de Meta. |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | Inicio de sesión con Clerk. |
| `BLOB_READ_WRITE_TOKEN` | Guardado de datos por usuario en Vercel Blob. |

## Estructura

```
src/
  app/
    api/chat/          chat con IA y tool calling
    api/analizar-foto/ lectura de fotos del lote (visión)
    api/datos/         clima y mercado
    api/satelite/      imágenes satelitales NASA
    api/mis-datos/     datos por usuario (Clerk + Blob)
  components/          chat, visualizador, monitoreo, tablero, tarjetas
  lib/
    agronomy.ts        motor agronómico y financiero (todas las cuentas)
    herramientas.ts    herramientas que usa la IA
    anexo.ts, anexoPdf.ts   cláusulas y PDF del anexo
    sueloPixeles.ts    medición de cobertura en fotos
  data/campos.ts       campos de ejemplo
public/marca/          logo, isotipo y loader
```

## Equipo

| Integrante | Email |
|---|---|
| Pablo Perez | 2paberez@gmail.com |
| Facundo Perez | facuperez722@gmail.com |
| Julia Roco | Rocomaj1984@gmail.com |
| Alejo Colazurda | acolazurda@gmail.com |

## Licencia

El código está bajo licencia [MIT](LICENSE). Las licencias de las librerías y las condiciones de los datos externos (NASA, Open-Meteo, Esri, BCR, BCRA, Meta) están en [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). El nombre y el logo de Hectara no están incluidos en la licencia del código.

## Datos provisorios

- Los campos de ejemplo (El Ombú, La Esperanza, San Ramón) y sus arrendatarios tienen datos ficticios para la demo.
- Los precios de reposición por kg de nutriente y los coeficientes de extracción de los cultivos que no son soja, maíz, trigo o girasol son **provisorios**: falta que los valide un agrónomo.
- El anexo es un borrador: hay que revisarlo con un abogado antes de firmar.
